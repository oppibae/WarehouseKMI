'use strict';
/* Satu bentuk dokumen dipakai untuk pratinjau/cetak (HTML) dan PDF:
   {t:judul, img, kv:[[label,isi]], head:[], w:[lebar mm], rows:[[teks atau {img}]], num:[kolom angka], sign:[[jabatan,nama]], svg} */
const PT='PT. Kitada Manufacturing Indonesia';
let sheets=[],namaPdf='';
function lembar(d){
  if(d.job)return htmlJob(d);
  const c=x=>x&&x.img!==undefined?(x.img?`<img src="${h(x.img)}" alt="">`:''):h(x);
  return `<article class="sheet"><div class="sh"><div><div class="co">${PT}, Warehouse KMI</div><h2>${h(d.t)}</h2></div>${d.img?`<img src="${h(d.img)}" alt="">`:''}</div>
  <div class="kv">${d.kv.map(([k,v])=>`<div><span>${h(k)}</span><b>: ${h(v)}</b></div>`).join('')}</div>${d.svg||''}
  <table><colgroup>${d.w.map(w=>`<col style="width:${w/1.9}%">`).join('')}</colgroup><thead><tr>${d.head.map(x=>`<th>${h(x)}</th>`).join('')}</tr></thead><tbody>${d.rows.map(r=>`<tr>${r.map((x,i)=>`<td${d.num?.includes(i)?' class="n"':''}>${c(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>
  ${d.foto?.length?`<div class="fp">${d.foto.map(u=>`<img src="${h(u)}" alt="Foto barang">`).join('')}</div>`:''}
  ${d.sign?`<div class="sg">${d.sign.map(([j,n])=>`<div><p>${h(j)}</p><b>${h(n)||'&nbsp;'}</b></div>`).join('')}</div>`:''}</article>`;
}
function pratinjau(judul,docs,nama){
  if(!docs.length)return toast('Tidak ada data untuk dicetak pada pilihan ini.');
  sheets=docs;namaPdf=nama;$('#pvt').textContent=`${judul} (${docs.length} dokumen)`;$('#sheets').innerHTML=docs.map(lembar).join('');
  $('#pvprint').hidden=!!self.claude;$('#pv').hidden=false;$('#pv').scrollTop=0;document.body.style.overflow='hidden';$('#pvx').focus();
}
function tutupPv(){$('#pv').hidden=true;$('#sheets').innerHTML='';document.body.style.overflow=''}
$('#pvx').onclick=tutupPv;$('#pvprint').onclick=async()=>{await Promise.all($$('#sheets img').map(i=>i.decode().catch(()=>{})));print()};
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#pv').hidden)tutupPv()});

/* ---------- Isi dokumen ---------- */
const kini=()=>new Date().toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'});
const isiKardus=p=>`${nf(p.kardus)} pcs`;
const pad=(rows,n,k)=>{while(rows.length<n)rows.push(Array(k).fill(''));return rows};
function docKartu(p,polos){
  const {r,awal}=polos?{r:[],awal:null}:rentang(p.id),rows=[];
  if(awal)rows.push([tgl(ui.dari),'','Saldo awal','','',nf(awal.saldo),nf(awal.S),nf(awal.K),'','','']);
  for(const x of r)rows.push([tgl(hariCek(x.d)),x.d.no,ketLine(x.d,x.l),x.masuk?nf(x.masuk):'',x.keluar?nf(x.keluar):'',nf(x.saldo),nf(x.S),nf(x.K),x.d.petugas,x.d.cekOleh,'']);
  return{t:'Stockcard',img:p.img,kv:[['Nama part',p.name],['Lokasi',namaLok(p.lok)||'-'],['Kode part',p.id],['Isi box standar',`${nf(p.snp)} pcs`],['Model',p.model+(p.note?' '+p.note:'')],['Isi box kardus',isiKardus(p)]],
    head:['Tanggal','No dokumen','Keterangan','Masuk (pcs)','Keluar (pcs)','Saldo (pcs)','Di standar','Di kardus','Petugas','Dicek','Paraf'],w:[17,23,35,14,14,15,15,15,18,14,10],num:[3,4,5,6,7],rows:pad(rows,polos?28:Math.max(24,rows.length+4),11)};
}
function docBukti(d){
  if(d.jenis==='adj')return{t:'Berita acara stok opname',kv:[['No dokumen',d.no],['Tanggal',tgl(d.tgl)],['Alasan',d.ket||'-'],['Jumlah baris',d.lines.length]],
    head:['No','Kode part','Nama part','Model','Lokasi','Jenis box','Tercatat (pcs)','Fisik (pcs)','Selisih (pcs)'],w:[8,24,52,16,15,24,17,17,17],num:[6,7,8],
    rows:d.lines.map((l,i)=>{const p=part(l.p);return[i+1,l.p,p.name,p.model,p.lok,TIPE[l.tipe],l.catat===undefined?'':nf(l.catat),l.fisik===undefined?'':nf(l.fisik),(l.cek>0?'+':'')+nf(l.cek)]}),sign:[['Yang menghitung',d.petugas===PPIC?'':d.petugas],['PPIC Warehouse',PPIC]]};
  const ok=d.status==='ok';
  return{t:'Bukti serah terima material',kv:[['No dokumen',d.no],['Jenis',JENIS[d.jenis]],['Tanggal',tgl(d.tgl)],['Shift',d.shift],['Petugas',d.petugas],['Status',STATUS[d.status]],['Keterangan',d.ket||'-'],['Catatan cek',d.cekKet||'-']],
    head:['No','Kode part','Nama part','Model','Lokasi','Jenis box','Isi/box','Box','Sisa','Total (pcs)','Dicek (pcs)'],w:[8,23,45,15,14,20,13,11,11,15,15],num:[6,7,8,9,10],
    rows:pad(d.lines.map((l,i)=>{const p=part(l.p);return[i+1,l.p,p.name,p.model,p.lok,TIPE[l.tipe]+(d.jenis==='repack'?` ke ${l.tipe==='S'?'kardus':'standar'}`:''),l.isi,l.box,l.sisa,nf(l.pcs),ok?nf(l.cek):'']}),8,11),
    foto:fotoDoc(d),sign:[['Yang menyerahkan',d.petugas],['PPIC Warehouse, dicek',PPIC]]};
}
const pilih=id=>{const m=$('#'+id).value;return[m,parts().filter(p=>!m||p.model===m)]};
Object.assign(A,{
  ckartu:()=>pratinjau(`Stockcard ${part(ui.sc).name}`,[docKartu(part(ui.sc))],`stockcard-${ui.sc}`),
  cdoc:no=>pratinjau(no,[docBukti(S.docs.find(d=>d.no===no))],no),
  cmodel:()=>{ui.dari=ui.sampai='';const[m,l]=pilih('pk');pratinjau(`Stockcard ${m||'semua model'}`,l.map(p=>docKartu(p)),`stockcard-${m||'semua'}`)},
  ckosong:()=>{const[m,l]=pilih('pk');pratinjau(`Kartu kosong ${m||'semua model'}`,l.map(p=>docKartu(p,true)),`stockcard-kosong-${m||'semua'}`)},
  cstok:()=>{const[m,l]=pilih('ps'),st=stok();let tot=0;const rows=l.map((p,i)=>{const s=stokPart(p.id,st);tot+=s.S+s.K;return[i+1,p.id,p.name,p.model,p.lok,boxTxt(s.S,p.snp),boxTxt(s.K,p.kardus),nf(s.S+s.K)]});
    pratinjau('Laporan stok',[{t:'Laporan stok',kv:[['Model',m||'Semua'],['Dicetak',kini()],['Jumlah part',l.length],['Total stok',`${nf(tot)} pcs`]],head:['No','Kode part','Nama part','Model','Lokasi','Box standar','Box kardus','Total (pcs)'],w:[9,24,55,16,15,27,27,17],num:[5,6,7],rows,sign:[['PPIC Warehouse',PPIC]]}],`laporan-stok-${iso()}`)},
  crekap:()=>{const a=$('#rd').value,b=$('#rs').value,l=S.docs.filter(d=>d.jenis!=='adj'&&d.status!=='batal'&&(!a||d.tgl>=a)&&(!b||d.tgl<=b)).sort((x,y)=>x.no.localeCompare(y.no));if(!l.length)return toast('Tidak ada serah terima pada tanggal itu.');
    pratinjau('Rekap serah terima',[{t:'Rekap serah terima',kv:[['Tanggal',`${tgl(a)||'awal'} sampai ${tgl(b)||'sekarang'}`],['Dokumen',l.length]],head:['No dokumen','Tanggal','Shift','Jenis','Kode part','Nama part','Dilaporkan','Dicek','Petugas','Status'],w:[23,18,9,20,22,37,17,13,16,15],num:[6,7],
      rows:l.flatMap(d=>d.lines.map(x=>[d.no,tgl(d.tgl),d.shift,JENIS[d.jenis],x.p,part(x.p).name,nf(x.pcs),d.status==='ok'?nf(x.cek):'',d.petugas,STATUS[d.status]])),sign:[['Petugas serah terima',''],['PPIC Warehouse',PPIC]]}],`rekap-serah-terima-${a||'awal'}-${b||iso()}`)},
  ckat:()=>{const[m,l]=pilih('pg');pratinjau('Katalog part',[{t:'Katalog part',kv:[['Model',m||'Semua'],['Jumlah part',l.length]],head:['No','Gambar','Kode part','Nama part','Model','Lokasi','Isi box standar','Isi box kardus'],w:[9,30,26,52,18,15,20,20],num:[6,7],rows:l.map((p,i)=>[i+1,{img:p.img},p.id,p.name,p.model,p.lok,nf(p.snp),nf(p.kardus)])}],`katalog-part-${m||'semua'}`)},
  chitung:()=>{const[m,l]=pilih('ph');const o=[...l].sort((a,b)=>urutLok(a,b)),area=[...new Set(o.map(p=>LOK.get(p.lok)||''))];
    pratinjau('Lembar hitung opname',area.map(a=>({t:`Lembar hitung ${a?AREA[a].n:'part tanpa lokasi'}`,kv:[['Tanggal','..............................'],['Dihitung oleh','..............................']],head:['Lokasi','Kode part','Nama part','Model','Isi/box','Box standar','Sisa pcs','Box kardus','Sisa pcs'],w:[15,25,56,17,15,17,14,17,14],num:[4],rows:o.filter(p=>(LOK.get(p.lok)||'')===a).map(p=>[p.lok,p.id,p.name,p.model,p.snp===p.kardus?p.snp:`${p.snp} / ${p.kardus}`,'','','','']),sign:[['Yang menghitung',''],['PPIC Warehouse',PPIC]]})),`lembar-hitung-${m||'semua'}`)},
  cpeta:()=>{const st=stok(),l=parts().filter(p=>p.lok).sort(urutLok);pratinjau('Peta lokasi',[{t:'Peta lokasi gudang',kv:[['Jumlah part',l.length],['Dicetak',kini()]],svg:peta(0,'',true),head:['Area','Posisi','Kode part','Nama part','Model','Stok (pcs)','Butuh/hari','Cukup (hari)','Status'],w:[23,16,23,42,16,17,17,16,20],num:[5,6,7],rows:l.map(p=>{const s=stokPart(p.id,st),v=level(p,st);return[AREA[LOK.get(p.lok)].n,p.lok,p.id,p.name,p.model,nf(s.S+s.K),p.butuh?nf(p.butuh):'-',v.hari===null?'-':nf(Math.floor(v.hari*10)/10),LEVEL[v.k][0]]})}],'peta-lokasi')}
});

/* ---------- PDF ---------- */
const skrip=u=>new Promise((y,n)=>{if($(`script[src="${u}"]`)?.dataset.ok)return y();const s=document.createElement('script');s.src=u;s.onload=()=>{s.dataset.ok=1;y()};s.onerror=()=>{s.remove();n(Error('gagal memuat '+u))};document.head.append(s)});
const cache={};
async function gambar(src,W,skala=1){ // jadikan JPEG supaya bisa masuk PDF; null kalau browser menolak (misalnya dibuka dari file://)
  if(!src)return null;if(cache[src])return cache[src];
  try{const i=new Image();i.src=src;await i.decode();const w=(W||i.naturalWidth)*skala,hh=w*i.naturalHeight/i.naturalWidth,c=document.createElement('canvas');c.width=w;c.height=hh;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,w,hh);x.drawImage(i,0,0,w,hh);const o={u:c.toDataURL('image/jpeg',.88),r:hh/w};if(skala===1)cache[src]=o;return o}catch(e){return null}
}
const muatDlm=(o,x,y,w,t)=>{let a=w,b=w*o.r;if(b>t){b=t;a=t/o.r}return[o.u,'JPEG',x+(w-a)/2,y+(t-b)/2,a,b]};
async function buatPdf(docs){
  await skrip('vendor/jspdf.umd.min.js');await skrip('vendor/jspdf.plugin.autotable.min.js');
  const pdf=new jspdf.jsPDF({unit:'mm',format:'a4',compress:true,orientation:docs[0].job?'landscape':'portrait'});let gagal=0;
  for(const[n,d]of docs.entries()){
    if(d.job){if(n)pdf.addPage('a4','landscape');gagal+=await pdfJob(pdf,d);continue}
    if(n)pdf.addPage();let y=12;
    pdf.setFont('helvetica','normal').setFontSize(9).text(`${PT}, Warehouse KMI`,10,y);pdf.setFont('helvetica','bold').setFontSize(16).text(d.t,10,y+8);
    if(d.img){const g=await gambar(d.img);if(g)pdf.addImage(...muatDlm(g,170,8,30,20),d.img);else gagal++}
    y=d.img?30:24;pdf.setLineWidth(.5).line(10,y,200,y);y+=5;pdf.setFontSize(9);
    d.kv.forEach(([k,v],i)=>{const x=i%2?108:10,yy=y+Math.floor(i/2)*5;pdf.setFont('helvetica','normal').text(String(k),x,yy);pdf.setFont('helvetica','bold').text(pdf.splitTextToSize(': '+v,64)[0],x+28,yy)});
    y+=Math.ceil(d.kv.length/2)*5;
    if(d.svg){const g=await gambar('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(d.svg),396,3);if(g){const w=110;pdf.addImage(g.u,'JPEG',10,y,w,w*g.r);y+=w*g.r+4}else gagal++}
    const pics={};for(const r of d.rows)for(const c of r)if(c&&c.img)pics[c.img]=await gambar(c.img)||(gagal++,null);
    const adaPic=Object.keys(pics).length>0;
    pdf.autoTable({startY:y,margin:{left:10,right:10,top:12,bottom:14},head:[d.head],body:d.rows.map(r=>r.map(c=>c&&c.img!==undefined?{content:'',pic:c.img}:String(c??''))),theme:'grid',rowPageBreak:'avoid',
      styles:{fontSize:7.5,cellPadding:1.1,lineColor:0,lineWidth:.15,textColor:0,minCellHeight:adaPic?13:6.6,valign:'middle'},headStyles:{fillColor:[255,222,89],textColor:0,halign:'center',minCellHeight:8},
      columnStyles:Object.fromEntries(d.w.map((w,i)=>[i,{cellWidth:w,halign:d.num?.includes(i)?'right':'left'}])),
      didDrawCell:c=>{const p=c.section==='body'&&c.cell.raw?.pic;if(p&&pics[p])pdf.addImage(...muatDlm(pics[p],c.cell.x+1,c.cell.y+.7,c.cell.width-2,c.cell.height-1.4),p)}});
    let bawah=pdf.lastAutoTable.finalY;
    if(d.foto?.length){if(bawah+56>285){pdf.addPage();bawah=8}for(const[i,u]of d.foto.entries()){const g=await gambar(u);if(g)pdf.addImage(...muatDlm(g,10+i*64,bawah+5,60,46));else gagal++}bawah+=51}
    if(d.sign){let s=bawah+6;if(s+32>285){pdf.addPage();s=14}d.sign.forEach(([j,nm],i)=>{const x=200-42*(d.sign.length-i);pdf.setLineWidth(.2).rect(x,s,42,30).line(x,s+6,x+42,s+6);pdf.setFontSize(8).setFont('helvetica','normal').text(j,x+21,s+4,{align:'center'});pdf.setFont('helvetica','bold').text(nm,x+21,s+28,{align:'center'})})}
  }
  const N=docs[0].job?0:pdf.getNumberOfPages();for(let i=1;i<=N;i++)pdf.setPage(i).setFont('helvetica','normal').setFontSize(7.5).text(`Halaman ${i} dari ${N}`,200,291,{align:'right'});
  return{blob:pdf.output('blob'),gagal};
}
$('#pvpdf').onclick=async e=>{const b=e.currentTarget;b.disabled=true;b.textContent='Membuat PDF...';
  try{const{blob,gagal}=await buatPdf(sheets);await unduh(namaPdf+'.pdf',blob);if(gagal)toast('PDF jadi tanpa foto. Pakai tombol Cetak supaya fotonya ikut.')}catch(x){console.error(x);toast('PDF gagal dibuat. Coba lagi, atau pakai Cetak.')}
  b.disabled=false;b.textContent='Unduh PDF'};
