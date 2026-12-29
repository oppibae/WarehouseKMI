'use strict';
/* Jobdesk activity anak PKL, dicetak sesuai master "Log Daily Report Activity Man Power".
   Catatan ada di S.job = {'job:<id>': baris}, daftar nama di S.job['job:atur']. Dikirim ke HP lain lewat baris Part di
   Google Sheet, jadi Code.gs tidak perlu diubah. Nama orang diisi di aplikasi, jangan ditulis di file ini (repository publik). */
const JOB_PENGISI=['ARROFI'];           // profil yang bisa membuka menu Jobdesk
const JOB_DEPT='PPIC & DELIVERY';
const JOB_BARIS=20;                     // baris per lembar, sama dengan master
const bisaJob=()=>JOB_PENGISI.includes(aktif);
const idJob=id=>typeof id==='string'&&/^job:[a-z0-9]{4,40}$/.test(id);
const teks=(v,n)=>String(v??'').slice(0,n);
const jamSah=v=>/^([01]\d|2[0-3]):[0-5]\d$/.test(v)?v:'';
const bulat=v=>v===''||v===null||v===undefined?'':int(v);
function rapiJob(id,d){
  if(!idJob(id)||!d||typeof d!=='object'||d.hapus)return null;
  if(id==='job:atur')return{nama:(Array.isArray(d.nama)?d.nama:[]).map(x=>teks(x,40)).filter(Boolean).slice(0,40),periksa:teks(d.periksa,40)};
  if(!/^\d{4}-\d\d-\d\d$/.test(d.tgl)||!d.nama)return null;
  return{tgl:d.tgl,nama:teks(d.nama,40),job:teks(d.job,50),desk:teks(d.desk,100),part:teks(d.part,24),rh:bulat(d.rh),lh:bulat(d.lh),box:bulat(d.box),mulai:jamSah(d.mulai),selesai:jamSah(d.selesai),ts:angka(d.ts)};
}
function rapiSemuaJob(){
  const o={};for(const id in S.job||{}){const x=rapiJob(id,S.job[id]);if(x)o[id]=x}
  for(const id of Object.keys(S.ubah))if(id.startsWith('job:')){const x=rapiJob(id,S.ubah[id]);if(x&&!o[id])o[id]=x;delete S.ubah[id]} // sempat diterima versi lama
  S.job=o;
}
function terimaJob(x){if(!idJob(x.id))return;const d=rapiJob(x.id,x.data);if(d)S.job[x.id]=d;else if(x.data?.hapus)delete S.job[x.id]}
const paketJob=id=>{const d=S.job[id];return{id,baru:false,data:!d?{name:'Jobdesk dihapus',hapus:true}:id==='job:atur'?{name:'Daftar nama jobdesk',...d}:{name:`Jobdesk ${d.nama} ${tgl(d.tgl)}`,...d}}};
const aturJob=()=>S.job['job:atur']||{nama:[],periksa:''};
const semuaJob=()=>Object.entries(S.job).filter(([id])=>id!=='job:atur').map(([id,d])=>({id,...d})).sort((a,b)=>a.tgl.localeCompare(b.tgl)||(a.mulai||'99').localeCompare(b.mulai||'99')||a.ts-b.ts);

/* Minggu ke berapa dalam bulan itu, Senin sebagai awal minggu. */
const BULAN=['JANUARI','FEBRUARI','MARET','APRIL','MEI','JUNI','JULI','AGUSTUS','SEPTEMBER','OKTOBER','NOVEMBER','DESEMBER'];
function mingguBulan(t){const[y,b,d]=t.split('-').map(Number),awal=(new Date(y,b-1,1).getDay()+6)%7;return`${Math.ceil((d+awal)/7)} / ${BULAN[b-1]} ${y}`}
function mingguIni(){const d=new Date(),a=new Date(d);a.setDate(d.getDate()-(d.getDay()+6)%7);const b=new Date(a);b.setDate(a.getDate()+6);return[iso(a),iso(b)]}
{const[a,b]=mingguIni();Object.assign(ui,{ja:a,jb:b,jn:'',jm:null,jid:''})}

/* ---------- Tampilan ---------- */
const drafJob=()=>S.jd||(S.jd={tgl:iso(),nama:'',job:'',desk:'',part:'',rh:'',lh:'',box:'',mulai:'',selesai:''});
const pilihanJob=()=>semuaJob().filter(x=>(!ui.ja||x.tgl>=ui.ja)&&(!ui.jb||x.tgl<=ui.jb)&&(!ui.jn||x.nama===ui.jn));
const namaPkl=()=>[...new Set([...aturJob().nama,...semuaJob().map(x=>x.nama)])];
function vJob(){
  const a=aturJob();
  if(!a.nama.length||ui.jatur)return `<section><h1>Jobdesk PKL</h1><p>Isi daftar nama sekali saja. Nama tersimpan di HP dan Google Sheet, tidak ikut ke GitHub.</p>
  <form id="fja" style="max-width:560px;margin-top:18px"><label><span>Nama anak PKL, pisahkan dengan koma</span><textarea name="nama" rows="3" required>${h(a.nama.join(', '))}</textarea></label><label><span>Diperiksa oleh</span><input name="periksa" maxlength="40" required value="${h(a.periksa)}"></label><p class="warn" id="jaerr" role="alert"></p><div class="row"><button class="go">Simpan nama</button>${a.nama.length?'<button type="button" data-a="jatur">Tidak jadi</button>':''}</div></form></section>`;
  const d=drafJob(),l=pilihanJob(),usul=k=>[...new Set(semuaJob().reverse().map(x=>x[k]).filter(Boolean))].slice(0,30).map(x=>`<option value="${h(x)}">`).join('');
  const nm=v=>opsi([['','Pilih nama'],...[...new Set([...a.nama,...(v?[v]:[])])].map(x=>[x,x])],v),nq=(k,t)=>`<label><span>${t}</span><input name="${k}" type="number" inputmode="numeric" min="0" step="1" value="${h(d[k])}"></label>`;
  return `<section><div class="two"><div><div class="head"><div><h1>Jobdesk PKL</h1><p>Isi satu baris untuk setiap pekerjaan.</p></div><button data-a="jatur">Atur nama</button></div>
  <form id="fj">${ui.jid?'<p class="m"><b>Mengubah baris yang sudah disimpan.</b></p>':''}<div class="f2"><label><span>Tanggal</span><input type="date" name="tgl" value="${h(d.tgl)}" required></label><label><span>Nama</span><select name="nama" required>${nm(d.nama)}</select></label></div>
  <label><span>Job / activity</span><input name="job" list="ljob" maxlength="50" required value="${h(d.job)}"></label><datalist id="ljob">${usul('job')}</datalist>
  <label><span>Description (boleh kosong)</span><input name="desk" list="ldesk" maxlength="100" value="${h(d.desk)}"></label><datalist id="ldesk">${usul('desk')}</datalist>
  <label><span>Part number (boleh kosong)</span><select name="part"><option value="">Tanpa part</option>${opsiPart(d.part)}</select></label>
  <div class="f3 q3">${nq('rh','Qty RH')}${nq('lh','Qty LH')}${nq('box','Qty box')}</div>
  <div class="f2"><label><span>Jam mulai</span><input type="time" name="mulai" value="${h(d.mulai)}"></label><label><span>Jam selesai</span><input type="time" name="selesai" value="${h(d.selesai)}"></label></div>
  <p class="warn" id="jerr" role="alert"></p><div class="row"><button class="go">${ui.jid?'Simpan perubahan':'Simpan jobdesk'}</button>${ui.jid?'<button type="button" data-a="jbatal">Tidak jadi ubah</button>':''}</div></form></div>
  <div><h2>Daftar dan cetak</h2><div class="f2" style="margin-top:12px"><label><span>Dari</span><input type="date" id="ja" value="${h(ui.ja)}"></label><label><span>Sampai</span><input type="date" id="jb" value="${h(ui.jb)}"></label>
  <label><span>Anak PKL</span><select id="jn">${opsi([['','Semua'],...namaPkl().map(x=>[x,x])],ui.jn)}</select></label><label><span>Dibuat (di cetakan)</span><select id="jm">${opsi([['','Kosong'],...namaPkl().map(x=>[x,x])],ui.jm??ui.jn)}</select></label></div>
  <div class="row" style="margin:12px 0"><button class="go" data-a="cjob"${l.length?'':' disabled'}>Cetak ${l.length} baris</button></div>
  ${l.slice().reverse().slice(0,100).map(x=>`<article class="doc"><div class="top"><b>${h(x.nama)}</b><small>${tgl(x.tgl)}${x.mulai||x.selesai?`, ${x.mulai||'?'} sampai ${x.selesai||'?'}`:''}</small></div><p><b>${h(x.job)}</b>${x.desk?`<br>${h(x.desk)}`:''}</p>${x.part||x.rh!==''||x.lh!==''||x.box!==''?`<p class="m">${[x.part&&h(x.part),x.rh!==''&&`RH ${nf(x.rh)}`,x.lh!==''&&`LH ${nf(x.lh)}`,x.box!==''&&`${nf(x.box)} box`].filter(Boolean).join(', ')}</p>`:''}<div class="row"><button data-a="jubah" data-id="${x.id}">Ubah</button><button data-a="jsalin" data-id="${x.id}">Salin</button><button class="bad" data-a="jhapus" data-id="${x.id}">Hapus</button></div></article>`).join('')||'<p class="empty">Belum ada jobdesk pada tanggal ini.</p>'}${l.length>100?`<p class="m">Menampilkan 100 baris terbaru. Cetakan tetap memuat semuanya.</p>`:''}</div></div></section>`;
}
function simpanJob(f){
  if(!bisaJob())return;const e=m=>{$('#jerr').textContent=m},v=Object.fromEntries(['tgl','nama','job','desk','part','rh','lh','box','mulai','selesai'].map(k=>[k,f.elements[k].value.trim()]));
  if(!v.nama)return e('Pilih nama dulu.');if(!v.job)return e('Job / activity harus diisi.');
  if(v.mulai&&v.mulai===v.selesai)return e('Jam mulai dan selesai sama.');
  const id=ui.jid&&S.job[ui.jid]?ui.jid:'job:'+acak(),d=rapiJob(id,{...v,ts:S.job[id]?.ts||Date.now()});if(!d)return e('Tanggal tidak terbaca.');
  S.job[id]=d;kotorPart(id);const ubah=!!ui.jid;ui.jid='';
  S.jd={tgl:v.tgl,nama:v.nama,job:'',desk:'',part:'',rh:'',lh:'',box:'',mulai:ubah?'':v.selesai,selesai:''}; // baris berikutnya biasanya lanjut dari jam selesai
  if(v.tgl<ui.ja)ui.ja=v.tgl;if(v.tgl>ui.jb)ui.jb=v.tgl;if(ui.jn&&ui.jn!==v.nama)ui.jn='';
  lapor();render();toast(ubah?'Perubahan disimpan':`Jobdesk ${v.nama} disimpan`);
}
function simpanAturJob(f){
  if(!bisaJob())return;const nama=[...new Set(f.elements.nama.value.split(/[,;\n]+/).map(x=>x.replace(/^\s*\d+[.)]\s*/,'').trim().toUpperCase().slice(0,40)).filter(Boolean))].slice(0,40),periksa=f.elements.periksa.value.trim().toUpperCase();
  if(!nama.length)return void($('#jaerr').textContent='Isi minimal satu nama.');
  S.job['job:atur']={nama,periksa};kotorPart('job:atur');ui.jatur=false;lapor();render();toast('Daftar nama disimpan');
}
Object.assign(A,{
  jatur:()=>{ui.jatur=!ui.jatur;render()},
  jubah:id=>{const{ts,...d}=S.job[id];S.jd=d;ui.jid=id;simpan();render();scrollTo(0,0)},
  jsalin:id=>{const{ts,...d}=S.job[id];S.jd=d;ui.jid='';simpan();render();scrollTo(0,0);toast('Disalin ke form. Ubah nama atau tanggalnya, lalu simpan.')},
  jbatal:()=>{ui.jid='';S.jd=null;simpan();render()},
  jhapus:id=>{const d=S.job[id];tanya('Hapus jobdesk?',`${d.nama}, ${tgl(d.tgl)}: ${d.job}`,'Hapus',()=>{delete S.job[id];kotorPart(id);if(ui.jid===id){ui.jid='';S.jd=null}lapor();render()})},
  cjob:()=>{const l=pilihanJob(),buat=$('#jm').value;pratinjau('Jobdesk PKL',lembarJob(l,buat),`jobdesk-${(ui.jn||'pkl').toLowerCase().replace(/[^a-z0-9]+/g,'-')}-${ui.ja||l[0]?.tgl}-${ui.jb||l.at(-1)?.tgl}`)}
});
document.addEventListener('input',e=>{const t=e.target;if(t.form?.getAttribute('id')==='fj'&&t.name){drafJob()[t.name]=t.value;$('#jerr').textContent='';simpan()}});
document.addEventListener('change',e=>{const t=e.target,k=t.getAttribute('id');if(['ja','jb','jn','jm'].includes(k)){ui[k]=t.value;if(k==='jn')ui.jm=null;render()}});

/* ---------- Cetakan sesuai master ---------- */
const JOB_LEBAR=[5.9,21.5,29,43.1,72.6,23.9,13.1,13.1,13.5,13.1,13.5,10.5,14.2]; // mm, perbandingan kolom master, total 287
/* Satu lembar hanya untuk satu minggu, karena kolom WEEK / MONTH cuma satu. */
function lembarJob(l,buat){
  const G=new Map();for(const x of l){const m=mingguBulan(x.tgl);if(!G.has(m))G.set(m,[]);G.get(m).push(x)}
  const q=v=>v===''?'':nf(v),o=[];
  for(const[m,b]of G)for(let i=0;i<b.length;i+=JOB_BARIS){const s=b.slice(i,i+JOB_BARIS);
    o.push({job:true,minggu:m,buat,periksa:aturJob().periksa,rows:Array.from({length:JOB_BARIS},(_,n)=>{const x=s[n];return x?[n+1,tgl(x.tgl),x.nama,x.job,x.desk,x.part,q(x.rh),q(x.lh),q(x.box),x.mulai,x.selesai,'','']:[n+1,...Array(12).fill('')]})})}
  return o;
}
const JOB_KIRI=[2,3,4];
function htmlJob(d){
  return `<article class="sheet lebar"><div class="jh"><img src="logo-kmi.jpg" alt="PT Kitada Manufacturing Indonesia"><h2>LOG DAILY REPORT ACTIVITY MAN POWER</h2><dl><dt>DEPT</dt><dd>: ${h(JOB_DEPT)}</dd><dt>WEEK / MONTH</dt><dd>: ${h(d.minggu)}</dd></dl></div>
  <table><colgroup>${JOB_LEBAR.map(w=>`<col style="width:${w/2.87}%">`).join('')}</colgroup><thead><tr>${['NO','TANGGAL','NAMA','JOB/ ACTIVITY','DESCRIPTION','PART NUMBER'].map(x=>`<th rowspan="2">${x}</th>`).join('')}<th colspan="3">QUANTITY</th><th colspan="2">TIME</th><th colspan="2">PARAF</th></tr><tr>${['RH','LH','BOX','START','FINISH','MP','LEADER'].map(x=>`<th>${x}</th>`).join('')}</tr></thead>
  <tbody>${d.rows.map(r=>`<tr>${r.map((x,i)=>`<td${JOB_KIRI.includes(i)?'':' class="c"'}>${h(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>
  <div class="sg">${[['DIPERIKSA',d.periksa],['DIBUAT',d.buat]].map(([j,n])=>`<div><p>${j}</p><b>${h(n)||'&nbsp;'}</b></div>`).join('')}</div></article>`;
}
async function pdfJob(pdf,d){
  const g=await gambar('logo-kmi.jpg');if(g)pdf.addImage(g.u,'JPEG',5,7,60,60*g.r,'logo-kmi');
  pdf.setTextColor(0).setFont('helvetica','bold').setFontSize(14).text('LOG DAILY REPORT ACTIVITY MAN POWER',148.5,13,{align:'center'});
  pdf.setFontSize(8.5);[['DEPT',JOB_DEPT],['WEEK / MONTH',d.minggu]].forEach(([k,v],i)=>{pdf.text(k,226,14+i*5);pdf.text(': '+v,252,14+i*5)});
  const H=(content,x={})=>({content,...x});
  pdf.autoTable({startY:22,margin:{left:5,right:5,top:8,bottom:8},theme:'grid',rowPageBreak:'avoid',
    head:[[...['NO','TANGGAL','NAMA','JOB/ ACTIVITY','DESCRIPTION','PART NUMBER'].map(x=>H(x,{rowSpan:2})),H('QUANTITY',{colSpan:3}),H('TIME',{colSpan:2}),H('PARAF',{colSpan:2})],['RH','LH','BOX','START','FINISH','MP','LEADER']],
    body:d.rows.map(r=>r.map(String)),styles:{fontSize:8,cellPadding:.7,lineColor:0,lineWidth:.15,textColor:0,minCellHeight:6.7,valign:'middle'},
    headStyles:{fillColor:255,textColor:0,halign:'center',fontStyle:'bold',fontSize:7.5,minCellHeight:5.5,lineWidth:.15,lineColor:0},
    columnStyles:Object.fromEntries(JOB_LEBAR.map((w,i)=>[i,{cellWidth:w,halign:JOB_KIRI.includes(i)?'left':'center'}]))});
  let s=pdf.lastAutoTable.finalY+3;if(s+25>205){pdf.addPage('a4','landscape');s=10}
  [['DIPERIKSA',d.periksa],['DIBUAT',d.buat]].forEach(([j,n],i)=>{const x=228+i*32;pdf.setLineWidth(.2).rect(x,s,32,24).line(x,s+5,x+32,s+5).line(x,s+18.5,x+32,s+18.5);pdf.setFont('helvetica','normal').setFontSize(8).text(j,x+16,s+3.6,{align:'center'});pdf.setFont('helvetica','bold').setFontSize(n&&n.length>17?6.5:8).text(n||'',x+16,s+22.3,{align:'center',maxWidth:31})});
  return g?0:1;
}
