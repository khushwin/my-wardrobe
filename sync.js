"use strict";
/* Two-way sync with a "My Wardrobe" folder in the owner's Google Drive.
   Every device keeps a full copy. For each record the newest change wins; deletions are remembered. */
(()=>{
  const API="https://www.googleapis.com/drive/v3",UP="https://www.googleapis.com/upload/drive/v3";
  const ls={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}},del:k=>{try{localStorage.removeItem(k)}catch(e){}}};
  const clientId=()=>window.WARDROBE_CLIENT_ID||ls.get("wardrobe-client")||"";
  let busy=false,error="",timer,again=false;
  const token=()=>{const t=JSON.parse(ls.get("wardrobe-token")||"null");return t&&t.until>Date.now()+60000?t.value:null};
  const dirty=()=>+ls.get("wardrobe-dirty")>+(ls.get("wardrobe-synced")||0);

  function status(){const box=$("sync");const last=+ls.get("wardrobe-synced");
    const text=busy?"Syncing…":error?error:!navigator.onLine?"Offline. Changes are saved on this device."
      :!last?"Saved on this device only.":(dirty()?"Changes waiting to sync.":"Synced "+new Date(last).toLocaleString([], {day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}));
    box.replaceChildren(h("span",null,text),btn(clientId()?"Sync now":"Set up Drive sync",()=>clientId()?signInAndSync():setup(),"",{disabled:busy}))}
  function setup(){let v="";show(h("h2",null,"Set up Drive sync"),h("p",null,"Paste the Google client ID from the setup guide. Do this once on each device."),
    h("input",{id:"cid",placeholder:"…apps.googleusercontent.com",oninput:e=>v=e.target.value.trim()}),
    h("div",{class:"row",style:"margin-top:10px"},btn("Save and sign in",()=>{if(!v.endsWith(".apps.googleusercontent.com")){toast("That does not look like a client ID.");return}ls.set("wardrobe-client",v);close();loadGoogle().then(status,()=>{});status();toast("Saved. Now tap Sync now.")},"pri"),btn("Cancel",close)))}

  let gis;function loadGoogle(){if(window.google?.accounts)return Promise.resolve();return gis||(gis=new Promise((ok,no)=>{const s=document.createElement("script");s.src="https://accounts.google.com/gsi/client";s.onload=ok;s.onerror=()=>{gis=null;s.remove();no(new Error("load"))};document.head.append(s)}))}
  async function signInAndSync(){error="";
    try{if(!token()){await loadGoogle();await new Promise((ok,no)=>{google.accounts.oauth2.initTokenClient({client_id:clientId(),scope:"https://www.googleapis.com/auth/drive.file",
        callback:r=>{if(r.error)return no(new Error(r.error));ls.set("wardrobe-token",JSON.stringify({value:r.access_token,until:Date.now()+r.expires_in*1000}));ok()},error_callback:e=>no(new Error(e.type))}).requestAccessToken({prompt:""})})}
      await sync()}catch(e){error="Sign-in did not finish. Tap Sync now to try again.";status()}}

  async function call(url,opts={}){const r=await fetch(url,{...opts,headers:{Authorization:"Bearer "+token(),...opts.headers}});
    if(r.status===401){ls.del("wardrobe-token");throw new Error("signin")}if(!r.ok&&!(opts.method==="DELETE"&&r.status===404))throw new Error("Drive "+r.status);return r}
  async function find(q){let out=[],page="";do{const r=await(await call(API+"/files?pageSize=1000&orderBy=createdTime&fields=nextPageToken,files(id,name)&q="+encodeURIComponent(q+" and trashed=false")+(page?"&pageToken="+page:""))).json();out=out.concat(r.files);page=r.nextPageToken}while(page);return out}
  async function upload(meta,blob,id){const b="wardrobe"+Date.now();const body=new Blob(["--"+b+"\r\nContent-Type: application/json\r\n\r\n",JSON.stringify(id?{}:meta),"\r\n--"+b+"\r\nContent-Type: "+(blob.type||"application/octet-stream")+"\r\n\r\n",blob,"\r\n--"+b+"--"]);
    return(await call(UP+"/files"+(id?"/"+id:"")+"?uploadType=multipart&fields=id",{method:id?"PATCH":"POST",headers:{"Content-Type":"multipart/related; boundary="+b},body})).json()}

  function merge(a,b){if(!a)return b;if(a.k.startsWith("log/")&&!a.del&&!b.del){const items=[...new Set([...a.v.items,...b.v.items])].sort();return{k:a.k,v:{items},t:Math.max(a.t,b.t)}}return b.t>a.t?b:a}

  async function sync(){if(busy){again=true;return}if(!navigator.onLine||!token()){status();return}busy=true;error="";status();const started=Date.now();
    try{await Store.ready;
      let folder=(await find("name='My Wardrobe' and mimeType='application/vnd.google-apps.folder'"))[0];
      if(!folder)folder=await(await call(API+"/files",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:"My Wardrobe",mimeType:"application/vnd.google-apps.folder"})})).json();
      const files=await find("'"+folder.id+"' in parents");const dataFiles=files.filter(f=>f.name==="wardrobe-data.json");
      const remote={};for(const f of dataFiles){const j=await(await call(API+"/files/"+f.id+"?alt=media")).json();for(const r of j.records||[])remote[r.k]=merge(remote[r.k],r)}
      let pulled=0;const merged={};for(const r of await Store.docs())merged[r.k]=r;
      for(const k in remote){const local=await Store.getDoc(k);const m=merge(local,remote[k]);if(!local||JSON.stringify(m)!==JSON.stringify(local)){await Store.putDoc(m);pulled++}merged[k]=m}
      /* photos: upload new ones, fetch missing ones, remove deleted ones */
      const inDrive={};files.forEach(f=>{if(f.name.startsWith("photo-"))inDrive[f.name.slice(6)]=f.id});
      const local={};(await Store.photos()).forEach(p=>local[p.id]=p.blob);
      for(const r of Object.values(merged)){if(!r.k.startsWith("photos/"))continue;const id=r.k.slice(7);
        if(r.del){if(inDrive[id])await call(API+"/files/"+inDrive[id],{method:"DELETE"});if(local[id])await Store.dropPhoto(id)}
        else if(local[id]&&!inDrive[id])await upload({name:"photo-"+id,parents:[folder.id]},local[id]);
        else if(!local[id]&&inDrive[id]){await Store.putPhoto(id,await(await call(API+"/files/"+inDrive[id]+"?alt=media")).blob());pulled++}}
      /* records last, so photos they point to are already there */
      const canon=o=>JSON.stringify(Object.keys(o).sort().map(k=>o[k]));
      if(dataFiles.length!==1||canon(remote)!==canon(merged)){const blob=new Blob([JSON.stringify({records:Object.values(merged)})],{type:"application/json"});
        await upload({name:"wardrobe-data.json",parents:[folder.id]},blob,dataFiles[0]?.id);for(const f of dataFiles.slice(1))await call(API+"/files/"+f.id,{method:"DELETE"})}
      ls.set("wardrobe-synced",String(started));if(pulled)await Store.refresh()}
    catch(e){error=e.message==="signin"?"Sign in again to sync.":"Sync failed. Your changes are safe on this device."}
    finally{busy=false;status();if(again){again=false;later(1000)}}}

  const later=ms=>{clearTimeout(timer);timer=setTimeout(sync,ms)};
  addEventListener("wardrobe-changed",()=>{status();later(4000)});
  addEventListener("online",()=>{status();later(500)});addEventListener("offline",status);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)later(500)});
  if(clientId()&&navigator.onLine)loadGoogle().catch(()=>{});
  status();later(800);
})();
