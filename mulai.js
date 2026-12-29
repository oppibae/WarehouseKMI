'use strict';
if(!muat()){simulasi();simpan()}
render();
mulaiSinkron();
if('serviceWorker'in navigator&&/^https?:$/.test(location.protocol)&&!self.claude)navigator.serviceWorker.register('sw.js').catch(()=>{});
