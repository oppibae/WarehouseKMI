'use strict';
/* Sambungan antar HP lewat Google Sheet (google-sheet/Code.gs).
   Setiap HP menyimpan salinan lengkap dan tetap jalan tanpa internet. Perubahan diantre (tanda k pada dokumen,
   S.ubahKotor untuk part) lalu dikirim. Dokumen yang sudah dicek, ditolak, atau dibatalkan di server tidak bisa ditimpa.
   S.net = {url,kunci,epoch,rev,akhir}. epoch berganti setiap kali semua data diganti. */
const JEDA=20000;let jalan=false,ulang=false,galatNet='',tundaRender=false;
const urlSah=u=>/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u)||/^http:\/\/127\.0\.0\.1:\d+\/exec$/.test(u);
async function panggil(net,isi){
  const c=new AbortController(),t=setTimeout(()=>c.abort(),45000);
  try{const r=await fetch(net.url,{method:'POST',body:JSON.stringify({kunci:net.kunci,...isi}),signal:c.signal,redirect:'follow'});let o;try{o=await r.json()}catch(e){throw Error('Alamat tidak menjawab dengan benar. Periksa deployment: akses harus "Anyone".')}
    if(!o.ok)throw Error(o.pesan||'Server menolak permintaan.');return o}
  catch(e){if(e.name==='AbortError'||e instanceof TypeError)throw Object.assign(Error('Tidak ada sambungan internet.'),{putus:true});throw e}
  finally{clearTimeout(t)}
}
/* Tandai semuanya untuk dikirim ulang ke server yang kosong. */
function semuaKotor(){S.docs.forEach(kotor);S.ubahKotor={};for(const id of[...S.baru.map(p=>p.id),...Object.keys(S.ubah),...Object.keys(S.job),...S.docs.flatMap(d=>d.foto||[]).filter(id=>FOTO.has(id))])kotorPart(id)}
const antre=()=>S.docs.filter(d=>d.k).length+Object.keys(S.ubahKotor).length;
const kemas=d=>{const{k,...x}=d;return x};
const dataPart=id=>{if(id.startsWith('foto:'))return paketFoto(id);if(id.startsWith('job:'))return paketJob(id);const b=S.baru.find(p=>p.id===id);return{id,baru:!!b,data:{...b,...S.ubah[id]}}};
function terimaPart(x){if(String(x?.id).startsWith('foto:'))return;if(String(x?.id).startsWith('job:'))return terimaJob(x);if(!x||typeof x.data!=='object'||!x.data)return;const id=String(x.id),o=rapiPart({...x.data});delete o.id;if(typeof o.img==='string'&&o.img&&!/^(data:image\/|img\/)/.test(o.img))delete o.img;
  if(x.baru){const i=S.baru.findIndex(p=>p.id===id),b={id,name:id,model:MODEL[0],snp:1,lok:'',img:'',...o};if(i<0)S.baru.push(b);else S.baru[i]=b;delete S.ubah[id]}else S.ubah[id]=o}
function terimaDoc(d){if(!docSah(d))return false;rapiDoc(d);const i=S.docs.findIndex(x=>x.id===d.id);if(i<0){S.docs.push(d);return true}const l=S.docs[i];if(l.k&&d.status==='tunggu')return false;if(JSON.stringify(kemas(l))===JSON.stringify(d)){delete l.k;return false}S.docs[i]=d;return true}

async function sinkron(){
  if(!S.net||self.claude)return;if(jalan){ulang=true;return}jalan=true;tampilNet();let berubah=false;
  try{let lagi=true,putaran=0;
    while(lagi&&putaran++<60){const net=S.net;
      const docs=[],kirimK=new Map();let ukuran=0;for(const d of S.docs)if(d.k){const s=JSON.stringify(d).length;if(docs.length&&ukuran+s>300000)break;ukuran+=s;docs.push(kemas(d));kirimK.set(d.id,d.k)}
      const pk=Object.entries(S.ubahKotor).filter(([id])=>fotoSiapKirim(id)).slice(0,15),r=await panggil(net,{aksi:'sinkron',epoch:net.epoch,since:net.rev,docs,parts:pk.map(([id])=>dataPart(id))});
      await Promise.all(r.parts.filter(x=>String(x?.id).startsWith('foto:')&&(r.reset||!S.ubahKotor[x.id])).map(terimaFoto)); // tersimpan dulu, baru nomor rev maju
      if(S.net!==net)break; // diputus atau diganti selama menunggu
      if(r.reset){ // semua data diganti dari HP lain: buang salinan lama, kecuali kiriman yang belum pernah sampai
        const simpanan=S.docs.filter(d=>d.k&&d.status==='tunggu'&&!r.docs.some(x=>x.id===d.id)&&!S.sim);const jobBaru=Object.entries(S.ubahKotor).filter(([id])=>id.startsWith('job:')),jobLama=S.job;S.job={};S.docs=[];S.ubah={};S.baru=[];S.ubahKotor={};S.hitung={};net.epoch=r.epoch;S.sim=!!r.sim;
        r.parts.forEach(terimaPart);r.docs.forEach(terimaDoc);for(const[id,k]of jobBaru){if(jobLama[id])S.job[id]=jobLama[id];else delete S.job[id];S.ubahKotor[id]=k}
        S.docs.push(...simpanan);for(const d of simpanan)for(const id of d.foto||[])if(FOTO.has(id))kotorPart(id);buangFotoLepas();berubah=true}
      else{
        const bentrok=new Set(r.bentrok||[]);
        for(const d of S.docs)if(kirimK.has(d.id)&&d.k===kirimK.get(d.id)&&!bentrok.has(d.id))delete d.k;
        for(const[id,k]of pk)if(S.ubahKotor[id]===k)delete S.ubahKotor[id];
        for(const x of r.parts)if(!S.ubahKotor[x.id]){terimaPart(x);berubah=true}
        for(const x of r.docs)if(terimaDoc(x))berubah=true;
        for(const id of bentrok){const d=S.docs.find(x=>x.id===id);if(d){const lama=d.no;d.no='';d.no=nomor(d.jenis,d.tgl,d.petugas);if(d.no===lama)d.no+='-'+id.slice(-3);berubah=true}}
        S.sim=!!r.sim}
      net.rev=r.rev;net.akhir=Date.now();galatNet='';simpan();lagi=antre()>0&&(docs.length+pk.length>0||r.reset);
    }
  }catch(e){galatNet=e.message;if(!e.putus)console.warn(e)}
  jalan=false;if(berubah)segarkan();tampilNet();if(ulang){ulang=false;sinkron()}
}
/* Jangan gambar ulang saat orang sedang mengetik. */
const mengetik=()=>{const a=document.activeElement;return!!a&&!!a.closest('#main')&&a.matches('input,select,textarea')};
function segarkan(){_p=0;if(mengetik()){tundaRender=true;return}const y=scrollY;tundaRender=false;render();scrollTo(0,y)}
document.addEventListener('focusout',()=>setTimeout(()=>{if(tundaRender&&!mengetik()&&!document.activeElement?.closest('#main'))segarkan()},400));
function tampilNet(){const n=$('#net');if(!n)return;n.hidden=!S.net;if(!S.net)return;const a=antre();n.className=galatNet?'putus':a||jalan?'proses':'';n.textContent=galatNet?(a?`${a} belum terkirim`:'Terputus'):a?`Mengirim ${a}`:'Tersambung';n.title=galatNet||'Data tersambung antar HP';const s=$('#nets');if(s)s.innerHTML=statusNet()}
const statusNet=()=>`<b>${galatNet?h(galatNet):antre()?`${antre()} perubahan sedang dikirim`:'Semua data sudah terkirim'}</b>${S.net.akhir?`<br><span class="m">Terakhir tersambung ${new Date(S.net.akhir).toLocaleString('id-ID',{dateStyle:'short',timeStyle:'medium'})}</span>`:''}`;

/* Ganti seluruh data (kosongkan, simulasi, pulihkan). Kalau tersambung, berlaku untuk semua HP. */
async function gantiSemua(ubah,pesan){
  if(!S.net||self.claude){ubah();buangFotoLepas();simpan();render();return toast(pesan)}
  if(aktif!==PPIC)return toast(`Saat HP tersambung, hanya ${PPIC} yang bisa mengganti semua data.`);
  if(jalan)return toast('Masih mengirim data. Coba lagi sebentar.');
  const net=S.net,sebelum=JSON.stringify(S);jalan=true;
  try{ubah();S.net=net;const r=await panggil(net,{aksi:'ganti',epoch:net.epoch,sim:S.sim});net.epoch=r.epoch;net.rev=r.rev;semuaKotor();buangFotoLepas();jalan=false;lapor();render();toast(pesan)}
  catch(e){pakai(JSON.parse(sebelum));jalan=false;render();toast(`Tidak jadi: ${e.message}`)}
}

/* ---------- Tampilan sambungan ---------- */
const kode=n=>'WKMI1.'+btoa(JSON.stringify([n.url,n.kunci]));
function bukaKode(s){try{const m=String(s).trim().match(/WKMI1\.([A-Za-z0-9+/=]+)/),[url,kunci]=JSON.parse(atob(m[1]));return urlSah(url)&&typeof kunci==='string'?{url,kunci}:null}catch(e){return null}}
function vNet(){
  if(self.claude)return `<h2>Sambungan HP</h2><p style="margin-top:8px;max-width:65ch">Sambungan antar HP hanya jalan di aplikasi yang dipasang dari alamatmu sendiri, bukan di versi coba ini.</p>`;
  if(S.net)return `<div class="head"><div><h2>HP ini tersambung</h2><p>Data dari ${dan(EDITOR)} saling masuk sekitar ${JEDA/1000} detik sekali.</p></div></div><p id="nets">${statusNet()}</p>
  <div class="row" style="margin:18px 0"><button class="go" data-a="sekarang">Sinkronkan sekarang</button><button data-a="salin">Salin kode sambungan</button><button class="bad" data-a="lepas">Putuskan HP ini</button></div><p class="m" style="max-width:65ch">Tempel kode sambungan di HP lain, di menu yang sama. Siapa pun yang memegang kode ini bisa melihat dan mengubah data gudang, jadi kirim hanya ke petugas.</p><textarea id="kodeteks" readonly aria-label="Kode sambungan" hidden></textarea>`;
  return `<div class="head"><div><h2>Sambungkan HP</h2><p>Data disimpan di Google Sheet milikmu. Langkah membuatnya ada di PANDUAN.txt.</p></div></div>
  <form id="fsb" style="max-width:560px"><label><span>Kode sambungan dari HP lain</span><input name="kode" autocomplete="off" placeholder="WKMI1..."></label><p class="m">Atau, untuk HP pertama:</p><label><span>Alamat web app</span><input name="url" autocomplete="off" inputmode="url" placeholder="https://script.google.com/macros/s/.../exec"></label><label><span>Kunci</span><input name="kunci" autocomplete="off" placeholder="Sama dengan KUNCI di Code.gs"></label><p class="warn" id="serr" role="alert"></p><button class="go" id="sgo">Sambungkan</button></form>`;
}
async function sambungForm(f){
  const e=m=>{const x=$('#serr');if(x)x.textContent=m},v=f.elements,b=$('#sgo');let n;
  if(v.kode.value.trim()){n=bukaKode(v.kode.value);if(!n)return e('Kode sambungan tidak lengkap. Salin ulang dari HP pertama.')}
  else{n={url:v.url.value.trim(),kunci:v.kunci.value.trim()};if(!urlSah(n.url))return e('Alamat harus diawali https://script.google.com/macros/s/ dan berakhir /exec.');if(!n.kunci)return e('Kunci harus diisi.')}
  b.disabled=true;b.textContent='Menyambung...';
  try{const i=await panggil(n,{aksi:'info'}),pasang=()=>{S.net={...n,epoch:i.epoch,rev:0,akhir:0}};
    if(i.jumlah||i.rev)tanya('Pakai data dari HP lain?',`Google Sheet sudah berisi ${i.jumlah} dokumen. Data yang ada di HP ini diganti dengan data itu.`,'Pakai data itu',()=>{pasang();S.docs=[];S.job={};S.ubah={};S.baru=[];S.ubahKotor={};S.hitung={};S.sim=!!i.sim;buangFotoLepas();simpan();render();sinkron()});
    else if(!bisaEdit())e(`Google Sheet masih kosong. Sambungkan HP ${PPIC} dulu.`);
    else tanya('Kirim data HP ini?',`Google Sheet masih kosong. ${S.docs.length} dokumen dari HP ini${S.sim?' (termasuk contoh simulasi)':''} menjadi data awal untuk semua HP.`,'Kirim',async()=>{try{const r=await panggil(n,{aksi:'ganti',epoch:i.epoch,sim:S.sim});i.epoch=r.epoch;pasang();semuaKotor();simpan();render();sinkron()}catch(x){toast(x.message)}});
  }catch(x){e(x.message)}
  b.disabled=false;b.textContent='Sambungkan';
}
Object.assign(A,{
  sekarang:()=>sinkron(),
  salin:async()=>{const k=kode(S.net);try{await navigator.clipboard.writeText(k);toast('Kode sambungan disalin')}catch(e){const t=$('#kodeteks');t.hidden=false;t.value=k;t.select();toast('Salin kode di kotak ini')}},
  lepas:()=>tanya('Putuskan HP ini?',antre()?`${antre()} perubahan belum terkirim dan hanya akan ada di HP ini.`:'Data tetap ada di HP ini, tapi tidak lagi mengikuti HP lain.','Putuskan',()=>{S.net=null;galatNet='';simpan();render()})
});
function mulaiSinkron(){if(self.claude)return;$('#net').addEventListener('click',()=>{ui.d='net';if(view()==='data')render()});sinkron();setInterval(()=>{if(!document.hidden)sinkron()},JEDA);addEventListener('online',()=>sinkron());document.addEventListener('visibilitychange',()=>{if(!document.hidden)sinkron()})}
