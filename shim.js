"use strict";
/* On-device storage that stands in for the Claude artifact services app.js expects. */
window.OFFLINE=true;
const Store=(()=>{
  let dbp;const urls={},subs={};
  const open=()=>dbp||(dbp=new Promise((ok,no)=>{const r=indexedDB.open("wardrobe",1);r.onupgradeneeded=()=>{r.result.createObjectStore("docs",{keyPath:"k"});r.result.createObjectStore("photos",{keyPath:"id"})};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}));
  const run=async(store,mode,fn)=>{const d=await open();return new Promise((ok,no)=>{const t=d.transaction(store,mode);const req=fn(t.objectStore(store));t.oncomplete=()=>ok(req&&req.result);t.onerror=t.onabort=()=>no(t.error)})};
  const docs=()=>run("docs","readonly",s=>s.getAll());
  const putDoc=rec=>run("docs","readwrite",s=>s.put(rec));
  const getDoc=k=>run("docs","readonly",s=>s.get(k));
  const photos=()=>run("photos","readonly",s=>s.getAll());
  const putPhoto=async(id,blob)=>{await run("photos","readwrite",s=>s.put({id,blob}));if(urls[id])URL.revokeObjectURL(urls[id]);urls[id]=URL.createObjectURL(blob)};
  const dropPhoto=async id=>{await run("photos","readwrite",s=>s.delete(id));delete urls[id]};
  const changed=()=>{try{localStorage.setItem("wardrobe-dirty",String(Date.now()))}catch(e){}window.dispatchEvent(new Event("wardrobe-changed"))};
  const snapshot=(all,c)=>({docs:all.filter(r=>!r.del&&r.k.startsWith(c+"/")).map(r=>({id:r.k.slice(c.length+1),data:()=>r.v}))});
  const refresh=async()=>{const all=await docs();for(const c in subs)subs[c](snapshot(all,c))};
  const ready=(async()=>{for(const p of await photos())urls[p.id]=URL.createObjectURL(p.blob);navigator.storage?.persist?.()})();
  const db={collection:c=>({onSnapshot(cb,err){subs[c]=cb;docs().then(all=>cb(snapshot(all,c)),err)}}),
    doc:k=>({async set(v){await putDoc({k,v:JSON.parse(JSON.stringify(v)),t:Date.now()});changed()},async delete(){await putDoc({k,del:true,t:Date.now()});changed()}})};
  const assets={async upload(blob,id){id=id||"p"+Date.now().toString(36)+Math.random().toString(36).slice(2,8);await putPhoto(id,blob);await putDoc({k:"photos/"+id,v:1,t:Date.now()});changed();return{id}},
    async list(){return{assets:(await photos()).map(p=>({id:p.id}))}},
    async delete(id){await dropPhoto(id);await putDoc({k:"photos/"+id,del:true,t:Date.now()});changed()}};
  const downloads={async save({filename,data}){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([data],{type:"application/json"}));a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}};
  window.photoURL=id=>urls[id]||null;
  window.claude={use:async n=>{if(n==="db"){await ready;return db}return n==="assets"?assets:n==="downloads"?downloads:null}};
  return{ready,docs,getDoc,putDoc,photos,putPhoto,dropPhoto,refresh};
})();
if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js");
