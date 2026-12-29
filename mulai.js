'use strict';
if(!muat()){simulasi();simpan()}
{const n=ingat();if(n&&Object.hasOwn(ORANG,n)){aktif=n;S.user=n;if(!bisaEdit())ui.d='net'}}
render();
mulaiSinkron();
if(navigator.serviceWorker?.controller)navigator.serviceWorker.addEventListener('controllerchange',()=>toast('Versi baru siap. Tutup aplikasi lalu buka lagi.'));
if('serviceWorker'in navigator&&/^https?:$/.test(location.protocol)&&!self.claude)navigator.serviceWorker.register('sw.js').catch(()=>{});
