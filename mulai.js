'use strict';
if(!muat()){simulasi();simpan()}
{const n=ingat();if(n&&Object.hasOwn(ORANG,n)){aktif=n;S.user=n;if(!bisaEdit())ui.d='net'}}
render();
// Foto dibaca dulu supaya kiriman yang tertunda tidak dianggap kosong.
Promise.race([muatFoto(),new Promise(y=>setTimeout(y,5000))]).then(()=>{rapikanFoto();simpan();if(aktif&&!dlg.open)segarkan();mulaiSinkron()});
if(navigator.serviceWorker?.controller)navigator.serviceWorker.addEventListener('controllerchange',()=>toast('Versi baru siap. Tutup aplikasi lalu buka lagi.'));
if('serviceWorker'in navigator&&/^https?:$/.test(location.protocol)&&!self.claude)navigator.serviceWorker.register('sw.js').catch(()=>{});
