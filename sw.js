// Simpan seluruh aplikasi supaya bisa dibuka tanpa internet. Naikkan VERSI setiap kali file diubah.
importScripts('data.js');
const VERSI='wkmi-10';
const FILE=['./','index.html','app.css','data.js','app.js','foto.js','input.js','sinkron.js','jobdesk.js','cetak.js','mulai.js','manifest.webmanifest','icons/192.png','icons/512.png','logo-kmi.jpg',
  'vendor/archivo.woff2','fraunces.woff2','vendor/jspdf.umd.min.js','vendor/jspdf.plugin.autotable.min.js',...KATALOG.map(p=>p.img)];
self.addEventListener('install',e=>e.waitUntil(caches.open(VERSI).then(c=>c.addAll(FILE.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('wkmi-')&&x!==VERSI).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(caches.open(VERSI).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)));
});
