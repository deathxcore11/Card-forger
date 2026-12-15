import {esc} from '../ui.js';
// cardstashy.com/downloads: one download, the native Android app (Randall 4 Nov 2026). No classic app.
// Launch page (pre-launch audit 7 Dec 2026, approved 7 Dec): an Android phone gets the Download button; a computer gets a
// QR code to open this page on the phone, and the file link as a second choice; every visitor can check the SHA-256.
const root=document.querySelector('#release');
const ua=navigator.userAgent||'';
const android=/Android/i.test(ua);
// iPhone and iPad (an iPad can ask for the desktop site, so it also reads as a Mac with touch): no QR, just the way to the browser app.
const ios=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&(navigator.maxTouchPoints||0)>1);
for(const el of document.querySelectorAll('[data-computer-only]'))el.hidden=android||ios;
for(const el of document.querySelectorAll('[data-phone-only]'))el.hidden=!android;
const DOWNLOAD='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/></svg>';
export const meta=nt=>`Version ${esc(nt.version)} · ${Math.round(nt.bytes/1048576)} MB · Android 8.0 or newer`;
export const shaGroups=sha=>sha.toLowerCase().match(/.{8}/g).join(' ');
async function load(){
 root.innerHTML='<p role="status">Checking the latest download…</p>';
 try{
  const r=await fetch('/api/releases/current',{cache:'no-store',credentials:'omit'});if(!r.ok)throw Error('Download information is unavailable.');
  const nt=(await r.json()).nativeTest;
  if(!nt||!/^\/downloads\/cardstashy-native-test-\d+\.\d+\.\d+\.apk$/.test(nt.href)||!/^\d+\.\d+\.\d+$/.test(nt.version||'')||!Number.isSafeInteger(nt.bytes)||nt.bytes<=0)throw Error('Download information could not be verified.');
  root.innerHTML=ios
   ?`<div class="dl-card"><h2>This app is for Android phones</h2><p class="muted">On iPhone and iPad, CardStashy runs in your browser.</p><a class="btn" href="/">Open CardStashy</a></div><p class="dl-meta">${meta(nt)}</p>`
   :android
   ?`<a class="btn dl-download" href="${esc(nt.href)}" download>${DOWNLOAD}Download for Android</a><p class="dl-meta">${meta(nt)}</p>`
   :`<div class="dl-qr"><img src="./qr.svg" alt="QR code that opens cardstashy.com/downloads"><div><b>Scan with your Android phone</b><p>You’re on a computer. Point your phone’s camera here and this page opens there, ready to download.</p></div></div><p class="dl-meta">${meta(nt)} · <a href="${esc(nt.href)}" download>Download the file to this computer instead</a></p>`;
  const fp=document.querySelector('#fingerprint');
  if(/^[a-f0-9]{64}$/i.test(nt.sha256||'')){fp.querySelector('.dl-sha').textContent=shaGroups(nt.sha256);fp.hidden=false;fp.open=!android;}
 }catch(e){root.innerHTML=`<p role="alert">${esc(e.message)}</p><button class="btn ghost" id="retry">Retry</button>`;root.querySelector('#retry').onclick=load;}
}
void load();
