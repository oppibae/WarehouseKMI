'use strict';
/* Foto barang di dokumen serah terima. Gambarnya disimpan di IndexedDB (bukan di S) dan dikirim ke HP lain lewat
   baris Part di Google Sheet dengan id "foto:...", jadi Code.gs tidak perlu diubah. Dokumen hanya mencatat id-nya (d.foto).
   Supaya Google Sheet tetap ringan, yang disimpan paling banyak FOTO_MAKS foto terbaru dan paling lama FOTO_HARI hari. */
const FOTO_PER_DOK=3,FOTO_MAKS=150,FOTO_HARI=30,FOTO_KAR=30000;
const FOTO=new Map(); // id -> {img,ts}
const idFoto=id=>typeof id==='string'&&/^foto:[a-z0-9]{6,40}$/.test(id);
const imgSah=s=>typeof s==='string'&&s.length<50000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s);
let _db;const db=()=>_db||(_db=new Promise((y,n)=>{const r=indexedDB.open('warehouse-kmi',1);r.onupgradeneeded=()=>r.result.createObjectStore('foto');r.onsuccess=()=>y(r.result);r.onerror=()=>n(r.error)}));
async function idb(mode,f){try{const d=await db();return await new Promise((y,n)=>{const t=d.transaction('foto',mode),r=f(t.objectStore('foto'));t.oncomplete=()=>y(r?.result);t.onerror=t.onabort=()=>n(t.error)})}catch(e){return null}}
let fotoTerbaca=false; // selama belum terbaca, foto yang tidak ada di memori tidak boleh dianggap dihapus
const fotoSiapKirim=id=>!id.startsWith('foto:')||fotoTerbaca||FOTO.has(id);
async function muatFoto(){
  fotoTerbaca=await idb('readonly',s=>{s.openCursor().onsuccess=e=>{const c=e.target.result;if(c){if(idFoto(c.key)&&imgSah(c.value?.img))FOTO.set(c.key,c.value);c.continue()}}})!==null;
  for(const id of Object.keys(S.ubah))if(id.startsWith('foto:')){terimaFoto({id,data:S.ubah[id]});delete S.ubah[id]} // sempat diterima versi lama
}
/* Hasil false kalau foto hanya tersimpan sementara di memori. */
async function simpanFoto(id,img,ts=Date.now()){const v={img,ts};FOTO.set(id,v);return await idb('readwrite',s=>s.put(v,id))!==null}
function hapusFoto(id){FOTO.delete(id);return idb('readwrite',s=>s.delete(id))}
function terimaFoto(x){if(!idFoto(x.id))return;if(imgSah(x.data?.img))return simpanFoto(x.id,x.data.img,angka(x.data.ts)||Date.now());if(x.data?.hapus)return hapusFoto(x.id)}
const paketFoto=id=>{const f=FOTO.get(id),d=S.docs.find(d=>d.foto?.includes(id));return{id,baru:false,data:f?{name:`Foto ${d?d.no:''}`,img:f.img,ts:f.ts}:{name:'Foto dihapus',hapus:true}}};
/* Buang foto yang tidak lagi dipakai dokumen mana pun (setelah data dikosongkan atau diganti). */
function buangFotoLepas(){const pakai=new Set([...S.docs.flatMap(d=>d.foto||[]),...(S.draft?.foto||[])]);for(const id of[...FOTO.keys()])if(!pakai.has(id))hapusFoto(id)}
/* Batasi jumlah dan umur foto. HP ARROFI yang mengosongkan salinannya di Google Sheet. */
function rapikanFoto(){
  const kini=Date.now(),batas=kini-FOTO_HARI*864e5;let n=0,ada=false;const pakai=new Set(S.draft?.foto||[]);
  for(const d of[...S.docs].filter(d=>d.foto).sort((a,b)=>b.ts-a.ts))for(const id of d.foto){pakai.add(id);if(!FOTO.has(id))continue;n++;
    if((d.ts<batas||n>FOTO_MAKS)&&d.status!=='tunggu'&&!S.ubahKotor[id]){hapusFoto(id);if(S.net&&aktif===PPIC){kotorPart(id);ada=true}}}
  for(const[id,f]of[...FOTO])if(!pakai.has(id)&&f.ts<kini-2*864e5)hapusFoto(id);
  if(ada)simpan();
}
const fotoDoc=d=>(d.foto||[]).map(id=>FOTO.get(id)?.img).filter(Boolean);
function vFoto(d){
  if(!d.foto?.length)return'';const lama=d.ts<Date.now()-FOTO_HARI*864e5,kurang=d.foto.filter(id=>!FOTO.has(id)).length;
  return `<div class="ft">${d.foto.filter(id=>FOTO.has(id)).map((id,i)=>`<button type="button" data-a="lihatfoto" data-id="${id}" aria-label="Perbesar foto ${i+1} ${h(d.no)}"><img src="${FOTO.get(id).img}" alt="Foto barang ${i+1}"></button>`).join('')}${kurang?`<small>${kurang} foto ${lama?`sudah dihapus (lewat ${FOTO_HARI} hari)`:'belum masuk dari HP pengirim, atau sudah dihapus'}</small>`:''}</div>`;
}
function vFotoDraf(){
  const f=(draf().foto||[]).filter(id=>FOTO.has(id));
  return `<div class="ft">${f.map((id,i)=>`<span><button type="button" data-a="lihatfoto" data-id="${id}" aria-label="Perbesar foto ${i+1}"><img src="${FOTO.get(id).img}" alt="Foto barang ${i+1}"></button><button type="button" class="x" data-a="buangfoto" data-id="${id}" aria-label="Hapus foto ${i+1}">Hapus</button></span>`).join('')}</div>${f.length<FOTO_PER_DOK?`<div class="row"><label class="fb">Buka kamera<input type="file" data-foto accept="image/*" capture="environment"></label><label class="fb">Pilih dari galeri<input type="file" id="fotodoc" data-foto accept="image/*" multiple></label></div>`:`<small>Paling banyak ${FOTO_PER_DOK} foto per dokumen.</small>`}`;
}
let fotoSibuk=0;
async function tambahFoto(files){
  const d=draf(),e=$('#err');fotoSibuk++;let gagal=0,sementara=false;d.foto=(d.foto||[]).filter(id=>FOTO.has(id));const muat=FOTO_PER_DOK-d.foto.length;
  if(e)e.textContent='Memproses foto...';
  for(const f of files.slice(0,muat)){try{const img=await kecilkan(f,[640,520,400,300],FOTO_KAR),id='foto:'+acak();if(!await simpanFoto(id,img))sementara=true;if(S.draft!==d){hapusFoto(id);break}d.foto.push(id)}catch(x){gagal++}}
  fotoSibuk--;simpan();const k=$('#fdraf');if(k)k.innerHTML=vFotoDraf();
  if($('#err'))$('#err').textContent=gagal?`${gagal} foto tidak bisa dibaca. Pakai JPG atau PNG.`:files.length>muat?`Hanya ${FOTO_PER_DOK} foto per dokumen, sisanya dilewati.`:sementara?'Memori HP penuh. Foto hilang kalau aplikasi ditutup sebelum terkirim.':'';
}
const lihat=document.createElement('dialog');lihat.id='lihat';document.body.append(lihat);lihat.addEventListener('click',()=>lihat.close());
Object.assign(A,{
  lihatfoto:id=>{const f=FOTO.get(id);if(!f)return;lihat.innerHTML=`<img src="${f.img}" alt="Foto barang"><button class="go">Tutup</button>`;lihat.showModal()},
  buangfoto:id=>{const d=draf();d.foto=(d.foto||[]).filter(x=>x!==id);hapusFoto(id);simpan();$('#fdraf').innerHTML=vFotoDraf()}
});
document.addEventListener('change',e=>{if(e.target.matches('[data-foto]')&&e.target.files.length&&boleh()){const f=[...e.target.files];e.target.value='';tambahFoto(f)}});
