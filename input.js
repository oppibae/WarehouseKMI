'use strict';
/* Menu Data stok: input stok manual, stok opname, import CSV, sambungan HP, cadangan. */
Object.assign(ui,{d:'hitung',hm:MODEL[0],hq:''});
const TAB={hitung:'Input stok dan opname',csv:'Import CSV',net:'Sambungan HP',cadang:'Cadangan'};
const ALASAN=['Stok awal','Stok opname','Koreksi salah catat','Barang rusak atau hilang'];

/* Catat hasil hitung fisik. h = {kode:{S:pcs,K:pcs}}; tipe yang tidak disebut tidak diubah. Hasil: jumlah baris yang berubah. */
function catatHitung(hit,ket){
  const st=stok(),L=[];
  for(const id in hit){const p=part(id),s=stokPart(id,st);for(const t of['S','K']){const f=hit[id][t];if(f===undefined||f===s[t])continue;const n=f-s[t];L.push({p:id,tipe:t,box:0,sisa:n,isi:isiBox(p,t),pcs:n,cek:n,catat:s[t],fisik:f})}}
  const t=iso(),jam=new Date().getHours();
  for(let i=0;i<L.length;i+=200){const x=Date.now()+i/200;S.docs.push({id:acak(),k:1,no:nomor('adj',t,aktif),tgl:t,shift:jam>=7&&jam<19?1:2,jenis:'adj',petugas:aktif,ket,ts:x,status:'ok',lines:L.slice(i,i+200),cekOleh:aktif===PPIC?PPIC:'',cekTs:x,cekKet:''})}
  if(L.length)lapor();return L.length;
}
/* S.hitung = {kode:{Sb,Ss,Kb,Ks}} berisi teks isian yang belum disimpan. */
const adaIsi=(o,t)=>!!o&&(o[t+'b']!==undefined&&o[t+'b']!==''||o[t+'s']!==undefined&&o[t+'s']!=='');
const pcsHitung=(p,o,t)=>int(o[t+'b'])*isiBox(p,t)+int(o[t+'s']);
function bedaHitung(p,st){
  const o=S.hitung[p.id],s=stokPart(p.id,st);if(!adaIsi(o,'S')&&!adaIsi(o,'K'))return'<span class="m">Belum dihitung</span>';
  let n=0;for(const t of['S','K'])if(adaIsi(o,t))n+=pcsHitung(p,o,t)-s[t];
  return n?`<b class="warn">Selisih ${n>0?'+':''}${nf(n)} pcs</b>`:'<b style="color:var(--ok)">Cocok</b>';
}
const terisi=()=>Object.keys(S.hitung).filter(id=>adaIsi(S.hitung[id],'S')||adaIsi(S.hitung[id],'K')).length;
function barisHitung(){
  const st=stok();
  return parts().filter(p=>(ui.hq?true:p.model===ui.hm)&&cocok(p,ui.hq)).sort((a,b)=>urutLok(a,b)).map(p=>{const s=stokPart(p.id,st),o=S.hitung[p.id]||{},f=(k,l)=>`<label><span>${l}</span><input name="${k}" type="number" inputmode="numeric" min="0" step="1" value="${h(o[k]??'')}"></label>`;
    return `<div class="hit" data-id="${h(p.id)}"><span class="loc">${h(p.lok)||'-'}</span>${foto(p,'th')}<div><b>${h(p.name)}</b><br><small>${h(p.id)}. Tercatat ${boxTxt(s.S,p.snp)} standar, ${boxTxt(s.K,p.kardus)} kardus</small><div class="beda">${bedaHitung(p,st)}</div></div><div class="h4">${f('Sb','Box standar')}${f('Ss','Sisa pcs')}${f('Kb','Box kardus')}${f('Ks','Sisa pcs')}</div></div>`}).join('')||'<p class="empty">Tidak ada part yang cocok.</p>';
}
function vHitung(){
  const r=S.docs.filter(d=>d.jenis==='adj').sort((a,b)=>b.ts-a.ts);
  return `<div class="head"><div><h2>Input stok dan opname</h2><p>Isi jumlah yang ada di rak. Part yang dikosongkan tidak diubah. Isian tersimpan sampai kamu menekan Simpan.</p></div><button data-a="buangh"${terisi()?'':' disabled'}>Kosongkan isian</button></div>
  <div class="row" style="margin-bottom:14px"><div class="chips">${MODEL.map(m=>`<button data-a="hm" data-id="${m}" aria-pressed="${ui.hm===m}">${m}</button>`).join('')}</div><input id="hq" type="search" aria-label="Cari part" placeholder="Cari nama, kode, atau lokasi" value="${h(ui.hq)}" style="flex:1 1 200px"></div>
  <form id="fh"><div id="hbar"><div id="hrows">${barisHitung()}</div></div><div class="save"><label><span>Alasan</span><select name="ket">${opsi(ALASAN.map(x=>[x,x]),S.sim||S.docs.length?ALASAN[1]:ALASAN[0])}</select></label><button class="go" id="hsave">Simpan ${terisi()} part</button></div><p class="warn" id="herr" role="alert"></p></form>
  <h2 style="margin:28px 0 8px">Riwayat input dan opname</h2>${r.slice(0,20).map(d=>`<div class="doc"><div class="top"><b>${h(d.no)}</b><small>${tgl(d.tgl)}</small></div><p class="m">${h(d.petugas)}: ${h(d.ket)}, ${d.lines.length} baris, total ${nf(d.lines.reduce((a,l)=>a+l.cek,0))} pcs</p><div class="row"><button data-a="cdoc" data-id="${h(d.no)}">Cetak berita acara</button></div></div>`).join('')||'<p class="empty">Belum ada.</p>'}`;
}
function ubahHitung(t){const r=t.closest('.hit');if(!r)return;const id=r.dataset.id,o=S.hitung[id]||(S.hitung[id]={});o[t.name]=t.value;if(!adaIsi(o,'S')&&!adaIsi(o,'K'))delete S.hitung[id];simpan();$('.beda',r).innerHTML=bedaHitung(part(id));$('#hsave').textContent=`Simpan ${terisi()} part`;$('#herr').textContent=''}
function simpanHitung(f){
  const e=m=>{$('#herr').textContent=m};
  const hit={};for(const id in S.hitung){const o=S.hitung[id],p=parts().find(x=>x.id===id);if(!p)continue;for(const t of['S','K'])if(adaIsi(o,t)){if(int(o[t+'s'])>=isiBox(p,t)&&int(o[t+'s'])>0&&int(o[t+'b'])>0)return e(`Sisa ${p.name} harus di bawah isi satu box (${isiBox(p,t)} pcs).`);(hit[id]||(hit[id]={}))[t]=pcsHitung(p,o,t)}}
  if(!Object.keys(hit).length)return e('Belum ada part yang diisi.');
  const n=Object.keys(hit).length,c=catatHitung(hit,f.elements.ket.value);S.hitung={};simpan();render();toast(c?`${n} part disimpan, ${c} baris stok berubah`:`${n} part cocok dengan catatan`);
}

/* ---------- Import CSV ---------- */
const CSV={
  stok:{t:'Stok',d:'Masuk ke lembar input stok untuk diperiksa sebelum disimpan.',k:['kode_part','box_standar','sisa_standar','box_kardus','sisa_kardus'],c:[['M015C011',20,0,8,0],['M016C011',18,4,'','']]},
  serah:{t:'Serah terima',d:`Menjadi dokumen yang menunggu cek ${PPIC}.`,k:['tanggal','shift','jenis','petugas','kode_part','tipe_box','jumlah_box','sisa_pcs','keterangan'],c:[['HARI',1,'masuk','EDY','M015C011','standar',10,0,''],['HARI',1,'masuk','EDY','M016C011','standar',10,0,''],['HARI',2,'keluar','HILDAN','M035C00A','standar',4,0,'kirim malam']]},
  part:{t:'Part',d:`Menambah part baru atau mengubah nama, isi box, lokasi, dan kebutuhan delivery 1 hari (pcs). Cukup kolom kode_part dan kolom yang mau diubah. Kode area: ${Object.entries(AREA).map(([k,A])=>`${k} = ${A.n}`).join(', ')}.`,k:['kode_part','nama_part','model','isi_standar','isi_kardus','lokasi','kebutuhan_per_hari'],c:[['M015C011','CVR ANCHOR FR BB RH','4L45W',6,6,'BOX-1A',100]]}
};
let hasil=null;
function uraiCsv(s){
  s=s.replace(/^\uFEFF/,'');let sep='';const m=s.match(/^"?sep=(.)"?\r?\n/i);if(m){sep=m[1];s=s.slice(m[0].length)}
  if(!sep){const l=s.split(/\r?\n/).find(x=>x.trim())||'';sep=[';',',','\t'].sort((a,b)=>l.split(b).length-l.split(a).length)[0]}
  const R=[];let r=[],c='',q=false;
  for(let i=0;i<s.length;i++){const x=s[i];if(q){if(x==='"'){if(s[i+1]==='"'){c+='"';i++}else q=false}else c+=x}else if(x==='"'&&!c.trim()){q=true;c=''}else if(x===sep){r.push(c.trim());c=''}else if(x==='\n'){r.push(c.trim());R.push(r);r=[];c=''}else if(x!=='\r')c+=x}
  r.push(c.trim());R.push(r);return R;
}
function bacaTgl(s){let m,y,b,d;if(m=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))[,y,b,d]=m;else if(m=s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/))[,d,b,y]=m;else return'';const x=new Date(+y,b-1,+d);return x.getMonth()===b-1&&x.getDate()===+d?iso(x):''}
const kepala=s=>s.toLowerCase().trim().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');
/* Periksa isi CSV tanpa mengubah data. Hasil: {jenis, ok:[...], salah:[{b:nomor baris,m:pesan}]} */
function periksaCsv(teks){
  const R=uraiCsv(teks).map((r,i)=>({r,b:i+1})).filter(x=>x.r.some(c=>c));if(!R.length)return{galat:'File kosong.'};
  const H=R[0].r.map(kepala),jenis=H.includes('tipe_box')?'serah':H.includes('nama_part')||H.includes('isi_standar')||H.includes('isi_kardus')||H.includes('lokasi')||H.includes('kebutuhan_per_hari')?'part':H.includes('box_standar')||H.includes('box_kardus')?'stok':'';
  if(!jenis||!H.includes('kode_part'))return{galat:'Judul kolom tidak dikenal. Pakai file contoh supaya judulnya sama.'};
  const wajib={stok:[],serah:['tanggal','jenis','petugas','jumlah_box'],part:[]}[jenis].filter(k=>!H.includes(k));if(wajib.length)return{galat:`Kolom ${wajib.join(', ')} tidak ada.`};
  const ok=[],salah=[],ada=new Map(parts().map(p=>[p.id.toUpperCase(),p])),lihat=new Set(),butuh={},lokBaru=new Map(),iK=H.indexOf('kode_part'),iL=H.indexOf('lokasi'),pindah=new Set(iL<0?[]:R.slice(1).filter(x=>x.r[iL]).map(x=>(x.r[iK]||'').toUpperCase()));
  const bil=(v,n)=>{if(v===undefined||v==='')return 0;if(!/^\d{1,9}$/.test(v))throw`${n} "${v}" harus angka bulat`;return+v};
  for(const{r,b}of R.slice(1)){const g=k=>{const i=H.indexOf(k);return i<0?'':r[i]??''};
    try{const kode=g('kode_part').toUpperCase(),p=ada.get(kode);if(!kode)throw'kode part kosong';if(jenis!=='part'&&!p)throw`kode ${kode} tidak ada di katalog`;
      if(jenis!=='serah'){if(lihat.has(kode))throw`kode ${kode} muncul dua kali`}
      if(jenis==='stok'){const o={Sb:g('box_standar'),Ss:g('sisa_standar'),Kb:g('box_kardus'),Ks:g('sisa_kardus')};for(const k in o)bil(o[k],'jumlah');if(!Object.values(o).some(x=>x!==''))throw'jumlah kosong';
        for(const t of['S','K'])if(+o[t+'b']>0&&+o[t+'s']>=isiBox(p,t))throw`sisa ${kode} harus di bawah isi box (${isiBox(p,t)})`;ok.push({id:p.id,o})}
      else if(jenis==='serah'){const t=bacaTgl(g('tanggal'));if(!t)throw`tanggal "${g('tanggal')}" tidak terbaca, pakai 31/12/2026`;if(t>iso())throw'tanggal melewati hari ini';
        const j={masuk:'in',masuk_gudang:'in',keluar:'out',keluar_gudang:'out',repacking:'repack',repack:'repack'}[kepala(g('jenis'))];if(!j)throw`jenis "${g('jenis')}" harus masuk, keluar, atau repacking`;
        const o=g('petugas').toUpperCase();if(!PETUGAS.includes(o))throw`petugas "${g('petugas')}" harus ${PETUGAS.join(', ')}`;
        const tp={standar:'S',box_standar:'S',kardus:'K',box_kardus:'K'}[kepala(g('tipe_box')||'standar')];if(!tp)throw`tipe box "${g('tipe_box')}" harus standar atau kardus`;
        const sh=bil(g('shift')||'1','shift');if(sh!==1&&sh!==2)throw'shift harus 1 atau 2';const box=bil(g('jumlah_box'),'jumlah box'),sisa=bil(g('sisa_pcs'),'sisa'),isi=isiBox(p,tp);if(sisa>=isi)throw`sisa harus di bawah isi box (${isi})`;const pcs=box*isi+sisa;if(!pcs)throw'jumlah kosong';
        if(j!=='in'){const k=p.id+tp,a=stokPart(p.id)[tp]-pesan(p.id,tp);if((butuh[k]||0)+pcs>a)throw`stok ${kode} di ${TIPE[tp].toLowerCase()} hanya ${nf(a)} pcs`;butuh[k]=(butuh[k]||0)+pcs}
        ok.push({t,sh,j,o,ket:g('keterangan').slice(0,120),l:{p:p.id,tipe:tp,box,sisa,isi,pcs}})}
      else{const o={};if(g('nama_part'))o.name=g('nama_part').slice(0,80);if(g('model')){o.model=MODEL.find(m=>m===g('model').toUpperCase());if(!o.model)throw`model "${g('model')}" harus ${MODEL.join(', ')}`}
        for(const[k,f]of[['isi_standar','snp'],['isi_kardus','kardus']])if(g(k)!==''){o[f]=bil(g(k),k.replace('_',' '));if(!o[f])throw'isi box minimal 1'}
        const bt=g('kebutuhan_per_hari');if(bt!==''){if(!/^\d{1,9}([.,]\d{1,2})?$/.test(bt))throw`kebutuhan per hari "${bt}" harus angka tanpa titik ribuan`;o.butuh=Math.ceil(+bt.replace(',','.'))}
        if(!p){if(kode.length>24)throw'kode terlalu panjang';if(!o.name||!o.model||!o.snp)throw`part baru ${kode} perlu nama, model, dan isi standar`;if(!o.kardus)o.kardus=o.snp;o.lok=''}
        const m=o.model||p.model,l=g('lokasi').toUpperCase();
        if(l){if(!LOK.has(l))throw`lokasi "${l}" tidak ada di peta`;if(!bolehDi(l,m))throw`area ${AREA[LOK.get(l)].n} bukan untuk model ${m}`;const pk=parts().find(q=>q.lok===l&&q.id!==p?.id&&!pindah.has(q.id.toUpperCase()));if(pk||lokBaru.has(l))throw`lokasi ${l} sudah dipakai ${pk?pk.id:lokBaru.get(l)}`;lokBaru.set(l,kode);o.lok=l}
        else if(p&&o.model&&o.model!==p.model&&p.lok&&!bolehDi(p.lok,m))o.lok='';
        if(!Object.keys(o).length)throw'tidak ada yang diubah';ok.push({id:p?p.id:kode,o,baru:!p,b})}
      lihat.add(kode)}catch(x){if(typeof x!=='string')throw x;salah.push({b,m:x})}}
  // Tukar posisi dalam satu file boleh; kalau baris pemilik lama gagal, posisinya tetap dianggap terpakai.
  if(jenis==='part')for(let ulang=true;ulang;){ulang=false;const pindahOk=new Set(ok.filter(x=>x.o.lok!==undefined).map(x=>x.id)),isi=new Map(parts().filter(p=>p.lok&&!pindahOk.has(p.id)).map(p=>[p.lok,p.id]));
    for(let i=ok.length-1;i>=0;i--){const l=ok[i].o.lok;if(l&&isi.has(l)&&isi.get(l)!==ok[i].id){salah.push({b:ok[i].b,m:`lokasi ${l} sudah dipakai ${isi.get(l)}`});ok.splice(i,1);ulang=true}}}
  salah.sort((a,b)=>a.b-b.b);return{jenis,ok,salah};
}
async function bacaCsv(f){
  if(f.size>2e6)return toast('File terlalu besar, maksimal 2 MB.');
  if(/\.xlsx?$/i.test(f.name))return toast('Ini file Excel. Simpan sebagai CSV dulu lewat Save As.');
  const buf=await f.arrayBuffer();let s;try{s=new TextDecoder('utf-8',{fatal:true}).decode(buf)}catch(e){s=new TextDecoder('windows-1252').decode(buf)}
  hasil=periksaCsv(s);hasil.nama=f.name;render();$('#hcsv')?.scrollIntoView({block:'nearest'});
}
function terapkanCsv(){
  const R=hasil;if(!R?.ok?.length)return;
  if(R.jenis==='stok'){for(const x of R.ok)S.hitung[x.id]={...x.o};hasil=null;ui.d='hitung';ui.hq='';ui.hm=part(R.ok[0].id).model;simpan();render();return toast(`${R.ok.length} part masuk ke lembar input. Periksa, lalu tekan Simpan.`)}
  if(R.jenis==='part'){for(const x of R.ok)simpanBagian(x.id,x.o);hasil=null;lapor();render();return toast(`${R.ok.length} part disimpan`)}
  const G=new Map();for(const x of R.ok){const k=[x.t,x.sh,x.j,x.o,x.ket].join('|');if(!G.has(k))G.set(k,{...x,lines:[]});G.get(k).lines.push(x.l)}
  let n=0;for(const g of G.values())for(let i=0;i<g.lines.length;i+=200){S.docs.push({id:acak(),k:1,no:nomor(g.j,g.t,g.o),tgl:g.t,shift:g.sh,jenis:g.j,petugas:g.o,ket:g.ket,ts:Date.now()+n,status:'tunggu',lines:g.lines.slice(i,i+200)});n++}
  hasil=null;ui.f='tunggu';lapor();location.hash='serah';toast(`${n} dokumen dibuat, menunggu cek ${PPIC}`);
}
function vCsv(){
  const R=hasil;
  return `<div class="head"><div><h2>Import CSV</h2><p>Unduh contohnya, isi di Excel, simpan sebagai CSV, lalu pilih filenya di sini. Jenis datanya dikenali dari judul kolom.</p></div></div>
  <div class="prints">${Object.entries(CSV).map(([k,c])=>`<div class="panel"><h3>${c.t}</h3><p class="m">${c.d}</p><small>${c.k.join(', ')}</small><div class="row"><button data-a="contohcsv" data-id="${k}">Unduh contoh</button></div></div>`).join('')}</div>
  <label style="display:block;margin:20px 0"><span>File CSV</span><input type="file" id="fcsv" accept=".csv,text/csv,text/plain"></label>
  <div id="hcsv">${!R?'':R.galat?`<p class="warn">${h(R.nama)}: ${h(R.galat)}</p>`:`<h3>${h(R.nama)}: data ${CSV[R.jenis].t.toLowerCase()}, ${R.ok.length} baris siap${R.salah.length?`, ${R.salah.length} baris bermasalah`:''}</h3>
  ${R.salah.length?`<ul class="warn">${R.salah.slice(0,30).map(x=>`<li>Baris ${x.b}: ${h(x.m)}</li>`).join('')}</ul>${R.salah.length>30?`<p class="warn">dan ${R.salah.length-30} baris lain</p>`:''}<p class="m">Baris bermasalah dilewati. Perbaiki filenya kalau semuanya harus masuk.</p>`:''}
  <div class="row" style="margin-top:12px"><button class="go" data-a="pakaicsv"${R.ok.length?'':' disabled'}>${R.jenis==='stok'?'Masukkan ke lembar input':'Import'} ${R.ok.length} baris</button><button data-a="bataicsv">Batal</button></div>`}</div>`;
}
function vCadang(){
  return `<div class="head"><div><h2>Cadangan</h2><p>${S.net?'Data juga ada di Google Sheet. Cadangan ini berguna sebelum perubahan besar.':'Data hanya ada di perangkat ini. Unduh cadangan secara rutin.'}</p></div></div>
  <div class="row"><button class="go" data-a="backup">Unduh cadangan</button><button data-a="restore">Pulihkan</button><button data-a="contoh">Isi data simulasi</button><button class="bad" data-a="mulai">Kosongkan stok</button><input type="file" id="fr" accept=".json,application/json" hidden></div>`;
}
function vData(){if(!bisaEdit())return `<section>${vNet()}</section>`;return `<section class="yel" style="padding-bottom:20px"><h1>Data stok</h1><div class="chips" style="margin-top:16px">${Object.entries(TAB).map(([k,t])=>`<button data-a="tab" data-id="${k}" aria-pressed="${ui.d===k}">${t}</button>`).join('')}</div></section><section>${{hitung:vHitung,csv:vCsv,net:vNet,cadang:vCadang}[ui.d]()}</section>`}
Object.assign(A,{
  tab:id=>{ui.d=id;render()},hm:id=>{ui.hm=id;ui.hq='';render()},
  buangh:()=>tanya('Kosongkan isian?','Angka yang belum disimpan akan dihapus. Stok tidak berubah.','Kosongkan isian',()=>{S.hitung={};simpan();render()}),
  contohcsv:k=>{const c=CSV[k];unduh(`contoh-${k}.csv`,'sep=;\r\n'+[c.k,...c.c].map(r=>r.map(x=>x==='HARI'?tgl(iso()):x).join(';')).join('\r\n')+'\r\n','text/csv')},
  pakaicsv:terapkanCsv,bataicsv:()=>{hasil=null;render()}
});
document.addEventListener('input',e=>{if(e.target.id==='hq'){ui.hq=e.target.value;$('#hrows').innerHTML=barisHitung()}});
