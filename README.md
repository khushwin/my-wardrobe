# My Wardrobe (offline app with Google Drive sync)

Works without internet or AI. Each device keeps a full copy; a "My Wardrobe" folder in your Google Drive keeps them in step.
This folder holds only the app's code. Your clothes and photos are never put in it.

## 1. Put the app online (once)
1. On GitHub, create a public repository named `my-wardrobe`.
2. Upload every file in this folder to it (or ask Claude to push them).
3. In the repository: Settings > Pages > Deploy from a branch > `main`, `/ (root)` > Save.
4. After a few minutes the app is at https://khushwin.github.io/my-wardrobe/

## 2. Allow Drive sync (once)
1. Open https://console.cloud.google.com and create a project called "My Wardrobe".
2. APIs & Services > Library > "Google Drive API" > Enable.
3. Google Auth Platform > Branding: app name and your email. Audience: External, then add your own Gmail as a test user.
4. Google Auth Platform > Clients > Create client > Web application.
   Authorized JavaScript origins: `https://khushwin.github.io` (no path, no slash at the end).
5. Put the Client ID (ends in `.apps.googleusercontent.com`) in `config.js`. You do not need the client secret; never put it here.

## 3. Install on each device
- Android phone: open the link in Chrome > menu > Add to Home screen / Install app.
- Laptop: open the link in Chrome or Edge > install icon in the address bar.
- Tap "Sync now" and pick your Google account.

## 4. Bring your combinations across
1. In the Claude app's wardrobe: add clothes, then "Build library" or "Curate with AI".
2. Tap Backup > Download full backup.
3. In this app: Backup > choose that file. Then Sync now.
Importing again later adds new pieces and looks, and keeps this app's laundry status and wear history.

## Good to know
- Google sign-in lasts about an hour. After that, changes wait on the device until you tap "Sync now".
- If the same piece is edited on two devices before syncing, the later edit wins.
- Clearing the browser's data erases that device's copy; sync again to get it back.
