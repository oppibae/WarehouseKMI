'use strict';
/* ---------- Aturan gudang ---------- */
const MODEL=['4L45W','5H45','5J45'];
/* Area sesuai denah: n nama, m model yang boleh, k jumlah kolom, b jumlah baris. Posisi ditulis KODE-barisKolom, misalnya TBJ-3A. */
const AREA={
  TBJ:{n:'Lorong TBJ',m:['5H45','5J45'],k:8,b:6},
  BQC:{n:'Belakang QC',m:['4L45W','5J45'],k:8,b:3},
  BOX:{n:'Lorong box',m:['4L45W'],k:8,b:3},
  CF:{n:'Atas CF',m:['5H45','5J45','4L45W'],k:8,b:12},
  AQC:{n:'Atas QC',m:['5H45','5J45','4L45W'],k:28,b:6}
};
const kolom=k=>k<26?String.fromCharCode(65+k):'A'+String.fromCharCode(39+k);
const posisi=a=>{const o=[];for(let r=1;r<=AREA[a].b;r++)for(let k=0;k<AREA[a].k;k++)o.push(`${a}-${r}${kolom(k)}`);return o};
const LOK=new Map(Object.keys(AREA).flatMap(a=>posisi(a).map(l=>[l,a])));
const namaLok=l=>LOK.has(l)?`${AREA[LOK.get(l)].n}, posisi ${l}`:'';
const dan=l=>l.length<2?l.join(''):l.slice(0,-1).join(', ')+' dan '+l.at(-1);
const urutLok=(a,b)=>(a.lok||'~').localeCompare(b.lok||'~','id',{numeric:true});
/* Profil di layar awal. edit: boleh mengubah data; yang lain hanya melihat dan mencetak. Hanya PPIC yang mengecek serah terima. */
const PPIC='ARROFI';
const ORANG={
  ARROFI:{j:'Staff PPIC',edit:true,w:'#1f4a3a'},EDY:{j:'Serah terima',edit:true,w:'#9a3412'},HILDAN:{j:'Serah terima',edit:true,w:'#1d4ed8'},
  FAISAL:{j:'Preparation delivery',w:'#6d28d9'},DEDEN:{j:'Preparation delivery',w:'#0f766e'},RIZKY:{j:'Preparation delivery',w:'#b45309'},REGA:{j:'Preparation delivery',w:'#be123c'}
};
const EDITOR=Object.keys(ORANG).filter(n=>ORANG[n].edit);
const PETUGAS=['EDY','HILDAN','REPACKING']; // nama yang bisa ditulis sebagai petugas di dokumen serah terima
const JENIS={in:'Masuk gudang',out:'Keluar gudang',repack:'Repacking',adj:'Stok opname'};
const TIPE={S:'Box standar',K:'Box kardus'};
const STATUS={tunggu:'Menunggu cek',ok:'Sudah dicek',tolak:'Ditolak',batal:'Dibatalkan'};
const KUNCI='warehouse-kmi-1';

/* ---------- Alat bantu ---------- */
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=n=>Number(n||0).toLocaleString('id-ID');
const iso=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const tgl=s=>s?s.split('-').reverse().join('/'):'';
const int=v=>Math.max(0,Math.floor(Number(v)||0));
let tt;const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),3500)};

/* ---------- Data ---------- */
const kosong=()=>({v:1,user:'',ubah:{},baru:[],docs:[],sim:false,draft:null,hitung:{},ubahKotor:{},net:null,job:{},jd:null});
let S=kosong(),gagalSimpan=false;
const acak=()=>'d'+Date.now().toString(36)+Math.random().toString(36).slice(2,10);
const angka=v=>Number.isFinite(+v)?+v:0;
/* Data dari cadangan atau HP lain dirapikan dulu: angka harus angka, status harus dikenal. */
const docSah=d=>d&&typeof d.no==='string'&&Object.hasOwn(JENIS,d.jenis)&&Object.hasOwn(STATUS,d.status)&&Array.isArray(d.lines);
function rapiDoc(d){if(d.foto!==undefined){d.foto=Array.isArray(d.foto)?d.foto.filter(idFoto).slice(0,FOTO_PER_DOK):[];if(!d.foto.length)delete d.foto}d.id=String(d.id||acak());d.shift=angka(d.shift)||1;d.ts=angka(d.ts);if(d.cekTs!==undefined)d.cekTs=angka(d.cekTs);for(const l of d.lines){l.p=String(l.p);l.tipe=l.tipe==='K'?'K':'S';for(const k of['box','sisa','isi','pcs'])l[k]=angka(l[k]);for(const k of['cek','catat','fisik'])if(l[k]!==undefined)l[k]=angka(l[k]);l.isi=l.isi||1}return d}
function rapiPart(o){for(const k of['snp','kardus'])if(o[k]!==undefined)o[k]=Math.max(1,int(o[k]));if(o.butuh!==undefined)o.butuh=int(o.butuh);for(const k of['gr','ct','shift'])if(o[k]!==undefined)o[k]=angka(o[k]);if(o.model!==undefined&&!MODEL.includes(o.model))o.model=MODEL[0];return o}
const sah=o=>!!o&&o.v===1&&Array.isArray(o.docs)&&Array.isArray(o.baru)&&!!o.ubah&&typeof o.ubah==='object'&&o.docs.every(docSah);
function pakai(o){S={...kosong(),...o};S.docs.forEach(rapiDoc);S.baru.forEach(rapiPart);rapiSemuaJob();Object.values(S.ubah).forEach(rapiPart);_p=0}
function muat(){try{const o=JSON.parse(localStorage.getItem(KUNCI));if(sah(o)){pakai(o);return true}}catch(e){}return false}
function simpan(){_p=0;try{localStorage.setItem(KUNCI,JSON.stringify(S));gagalSimpan=false}catch(e){if(!gagalSimpan)toast('Data tidak tersimpan: memori browser penuh atau diblokir. Buat cadangan sekarang.');gagalSimpan=true}}
/* Tandai berubah supaya dikirim ke HP lain. */
const kotor=d=>{d.k=(d.k||0)+1;return d},kotorPart=id=>{S.ubahKotor[id]=(S.ubahKotor[id]||0)+1};
const lapor=()=>{simpan();self.sinkron?.()};
/* Posisi dari denah lama (area 1-6) atau di area yang bukan untuk modelnya diganti posisi bawaan katalog. */
const bolehDi=(l,m)=>LOK.has(l)&&AREA[LOK.get(l)].m.includes(m);
function lokasiSah(p,bawaan){if(p.lok&&!bolehDi(p.lok,p.model))p.lok=bolehDi(bawaan,p.model)?bawaan:'';return p}
let _p=0;const parts=()=>_p||(_p=[...KATALOG,...S.baru].map(p=>lokasiSah({kardus:p.snp,...p,...S.ubah[p.id]},p.lok)));
const part=id=>parts().find(p=>p.id===id)||{id,name:'(part dihapus)',model:'',snp:1,kardus:1,lok:'',img:''};
const isiBox=(p,t)=>t==='K'?p.kardus:p.snp;
const boxTxt=(pcs,isi)=>{const b=Math.floor(pcs/isi),s=pcs%isi;return `${nf(b)} box${s?` + ${nf(s)} pcs`:''}`};

/* Perubahan stok (pcs) per tipe box dari satu baris dokumen. Hanya dokumen yang sudah dicek yang dihitung. */
function gerak(d,l,q=l.cek){
  if(d.jenis==='out')return{[l.tipe]:-q};
  if(d.jenis==='repack')return{[l.tipe]:-q,[l.tipe==='S'?'K':'S']:q};
  return{[l.tipe]:q};
}
const urut=()=>S.docs.filter(d=>d.status==='ok').sort((a,b)=>a.cekTs-b.cekTs);
function stok(){const o={};for(const d of urut())for(const l of d.lines){const s=o[l.p]||(o[l.p]={S:0,K:0}),g=gerak(d,l);for(const t in g)s[t]+=g[t]}return o}
const stokPart=(id,st=stok())=>st[id]||{S:0,K:0};
/* Status stok: cukup untuk berapa hari delivery. Kebutuhan 1 hari (butuh, pcs) diisi per part di aplikasi, tidak ditulis di data.js. */
const LEVEL={aman:['Aman','3 hari atau lebih','#15924a'],menipis:['Menipis','kurang dari 3 hari','#f08a00'],kritis:['Kritis','kurang dari 1 hari','#d81b1b'],kosong:['Kosong','0 pcs','#8791a5'],tanpa:['Belum diisi','tanpa kebutuhan','#fff']};
function level(p,st){const s=stokPart(p.id,st),n=s.S+s.K,hari=p.butuh?Math.max(0,n)/p.butuh:null;return{n,hari,k:n<=0?'kosong':hari===null?'tanpa':hari<1?'kritis':hari<3?'menipis':'aman'}}
/* Dibulatkan ke bawah supaya 2,97 hari tidak tertulis 3 hari padahal statusnya menipis. */
const hariTxt=v=>v.hari===null?'':`${nf(Math.floor(v.hari*10)/10)} hari`;
const badge=k=>`<span class="lv ${k}">${LEVEL[k][0]}</span>`;
/* Stok yang sudah dipesan dokumen keluar/repacking yang belum dicek. */
function pesan(id,t){let n=0;for(const d of S.docs)if(d.status==='tunggu'&&(d.jenis==='out'||d.jenis==='repack'))for(const l of d.lines)if(l.p===id&&l.tipe===t)n+=l.pcs;return n}
function kartu(id){let S0=0,K0=0;const r=[];for(const d of urut())for(const l of d.lines)if(l.p===id){const g=gerak(d,l);S0+=g.S||0;K0+=g.K||0;const net=(g.S||0)+(g.K||0);r.push({d,l,masuk:net>0?net:0,keluar:net<0?-net:0,saldo:S0+K0,S:S0,K:K0})}return r}
/* Huruf petugas ikut di nomor supaya dua HP tidak membuat nomor yang sama. */
function nomor(j,t,petugas){const pre=(j==='adj'?'SO-':'ST-')+t.slice(2).replace(/-/g,'')+'-'+petugas[0];const m=S.docs.filter(d=>d.no.startsWith(pre)).reduce((a,d)=>Math.max(a,+d.no.slice(pre.length)||0),0);return pre+String(m+1).padStart(2,'0')}
const hariCek=d=>iso(new Date(d.cekTs));
const totalBox=(id,s)=>{const p=part(id);return Math.ceil(s.S/p.snp)+Math.ceil(s.K/p.kardus)};
function ketLine(d,l){const a=[JENIS[d.jenis]];if(d.jenis==='repack')a[0]=`Repacking ${nf(l.cek)} pcs: ${l.tipe==='S'?'standar ke kardus':'kardus ke standar'}`;else a.push(TIPE[l.tipe].toLowerCase());if(d.ket)a.push(d.ket);return a.join(', ')}

/* Contoh data untuk simulasi */
function simulasi(){
  S={...kosong(),user:S.user,ubah:S.ubah,baru:S.baru,ubahKotor:S.ubahKotor,net:S.net,job:S.job,jd:S.jd,sim:true};_p=0;
  const now=Date.now(),H=864e5,at=(h,j)=>Math.min(new Date(iso(new Date(now-h*H))+'T00:00').getTime()+j*36e5,now-6e4*(5-(j%5)));
  const L=(id,tipe,box,sisa=0,cb=box,cs=sisa)=>{const p=part(id),isi=isiBox(p,tipe);return{p:id,tipe,box,sisa,isi,pcs:box*isi+sisa,cek:cb*isi+cs}};
  const D=(hr,jam,jenis,petugas,lines,status='ok',ket='',cekKet='')=>{const ts=at(hr,jam),t=iso(new Date(now-hr*H));if(status!=='ok')lines.forEach(l=>delete l.cek);S.docs.push({id:acak(),k:1,no:nomor(jenis,t,petugas),tgl:t,shift:jam<19?1:2,jenis,petugas,ket,ts,status,lines,...(status==='tunggu'?{}:{cekOleh:PPIC,cekTs:ts+(jenis==='adj'?0:9e5),cekKet})})};
  D(4,7,'adj',PPIC,KATALOG.map((p,i)=>[p,i]).filter(([,i])=>i%6!==4).map(([p,i])=>{const l=L(p.id,i%3?'S':'K',4+(i*7)%15);return{...l,catat:0,fisik:l.pcs}}),'ok','stok awal');
  D(3,9,'in','EDY',[L('M015C011','S',20),L('M016C011','S',20),L('M035C00A','S',8)]);
  D(3,15,'out','HILDAN',[L('M015C001','S',4),L('M081C801','S',3)]);
  D(2,10,'repack','REPACKING',[L('M015C011','S',12)]);
  D(2,14,'in','HILDAN',[L('M081C801','S',12),L('M085C011','K',10,0,9,4)],'ok','','Kurang 2 pcs, box terakhir tidak penuh');
  D(1,8,'in','EDY',[L('M035C700','S',14),L('M031Y001','S',10),L('M032Y001','S',10)]);
  D(1,13,'out','EDY',[L('M015C011','K',8),L('M016C011','S',8)],'ok','kirim pagi');
  D(0,7,'in','HILDAN',[L('M015C011','S',10),L('M016C011','S',10)]);
  D(0,8,'in','EDY',[L('M087C00Z','S',6),L('M088C00Z','S',6)],'tunggu');
  D(0,9,'repack','REPACKING',[L('M016C011','S',6)],'tunggu');
}

/* ---------- Tampilan ---------- */
const VIEW={peta:'Peta',katalog:'Katalog',serah:'Serah terima',stockcard:'Stockcard',data:'Data stok',cetak:'Cetak',jobdesk:'Jobdesk'};
const ui={area:'TBJ',cari:'',pm:'',ps:'',warna:'status',model:'',qk:'',f:'tunggu',sc:'M015C011',dari:'',sampai:''};
/* Profil dipilih setiap kali aplikasi dibuka; memuat ulang halaman tidak menanyakan lagi. */
let aktif='';const ingat=v=>{try{if(v===undefined)return sessionStorage.getItem('wkmi-profil');sessionStorage.setItem('wkmi-profil',v)}catch(e){}return aktif};
const bisaEdit=()=>!!ORANG[aktif]?.edit;
function masuk(n){if(!Object.hasOwn(ORANG,n))return;aktif=n;ingat(n);S.user=n;if(PETUGAS.includes(n))draf().petugas=n;ui.d=bisaEdit()?'hitung':'net';simpan();render();scrollTo(0,0)}
function vMasuk(){return `<div class="mk"><p class="mkb"><img src="icons/192.png" alt="" width="36" height="36">WAREHOUSE KMI</p><h1>Siapa yang sedang bertugas?</h1><p>Pilih profilmu untuk masuk ke gudang.</p><ul>${Object.entries(ORANG).map(([n,o])=>`<li><button data-a="masuk" data-id="${n}"><span class="av" style="--w:${o.w}">${o.i||n.slice(0,2)}${o.edit?'<i>EDIT</i>':''}</span><b>${n}</b><small>${o.j}</small></button></li>`).join('')}</ul></div>`}
const view=()=>VIEW[location.hash.slice(1)]&&(location.hash!=='#jobdesk'||bisaJob())?location.hash.slice(1):'peta';
const foto=(p,c='')=>p.img?`<img class="${c}" src="${h(p.img)}" alt="${h(p.name)}" loading="lazy">`:`<span class="noimg ${c}">Tanpa foto</span>`;
const opsiPart=v=>MODEL.map(m=>`<optgroup label="${m}">${parts().filter(p=>p.model===m).map(p=>`<option value="${h(p.id)}"${p.id===v?' selected':''}>${h(p.name)} (${h(p.id)})</option>`).join('')}</optgroup>`).join('');
const opsi=(o,v)=>o.map(([k,t])=>`<option value="${h(k)}"${String(k)===String(v)?' selected':''}>${h(t)}</option>`).join('');

function render(){
  _p=0;document.body.classList.toggle('pilih',!aktif);if(!aktif){$('#main').innerHTML=vMasuk();return}
  const v=view(),n=S.docs.filter(d=>d.status==='tunggu').length;
  $('#nav').innerHTML=Object.entries(VIEW).filter(([k])=>k!=='jobdesk'||bisaJob()).map(([k,t])=>`<a href="#${k}"${k===v?' aria-current="page"':''}>${k==='data'&&!bisaEdit()?'Sambungan':t}${k==='serah'&&n?`<i aria-label="${n} menunggu cek">${n}</i>`:''}</a>`).join('');
  $('#user').innerHTML=`<span class="av" style="--w:${ORANG[aktif].w}">${ORANG[aktif].i||aktif.slice(0,2)}</span><span>${aktif}<small>Ganti profil</small></span>`;
  $('#sim').hidden=!S.sim;$('#sim').innerHTML='Stok dan dokumen di sini contoh simulasi.'+(bisaEdit()?' <button data-a="mulai">Mulai dari kosong</button>':'');self.tampilNet?.();
  $('#main').innerHTML={peta:vPeta,katalog:vKatalog,serah:vSerah,stockcard:vKartu,data:vData,cetak:vCetak,jobdesk:vJob}[v]();
}

/* Peta mengikuti denah: atas QC memanjang di atas, empat area lain di lorong kiri. [x,y] pojok kiri atas kotak. */
const POS={AQC:[104,36],CF:[76,150],BOX:[76,330],BQC:[76,384],TBJ:[76,438]};
function peta(sel,cari,cetak){
  const stat=ui.warna==='status',st=stok(),by={};for(const p of parts())if(p.lok)by[p.lok]=p;
  const W=(x,y,w,hh)=>`<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="#ffde59"/>`,T=(x,y,t,r)=>`<text x="${x}" y="${y}" font-size="8" fill="#b01414" text-anchor="middle"${r?` transform="rotate(${r} ${x} ${y})"`:''}>${t}</text>`;
  let g='';
  for(const a in AREA){const A=AREA[a],[x,y]=POS[a],top=a==='AQC',w=A.k*10-2,hh=A.b*14;let c='',isi=0;
    posisi(a).forEach((lok,i)=>{const k=i%A.k,r=Math.floor(i/A.k),p=by[lok],q=p?stokPart(p.id,st):{S:0,K:0},n=q.S+q.K>0,v=p&&stat?level(p,st):null,X=x+Math.floor(k/2)*20+k%2*9,redup=p&&!cetak&&(ui.pm&&p.model!==ui.pm||ui.ps&&level(p,st).k!==ui.ps);if(n)isi++;
      c+=v?`<g${redup?' opacity=".18"':''}><rect x="${X}" y="${y+r*14}" width="9" height="12" fill="${LEVEL[v.k][2]}"${v.k==='tanpa'?' stroke="#17150c" stroke-width=".8"':' stroke="#fff" stroke-width=".6"'}${cari&&cocok(p,cari)?' style="stroke:#000;stroke-width:3"':''}><title>${lok}: ${h(p.name)}, ${LEVEL[v.k][0].toLowerCase()}, ${nf(v.n)} pcs${v.hari===null?'':`, cukup ${hariTxt(v)}`}</title></rect>${v.k==='kritis'?`<text x="${X+4.5}" y="${y+r*14+9.5}" font-size="10" font-weight="800" fill="#fff" text-anchor="middle" pointer-events="none">!</text>`:''}</g>`:`<rect${redup?' opacity=".18"':''} x="${x+Math.floor(k/2)*20+k%2*9}" y="${y+r*14}" width="9" height="12" fill="${n?(k%2?'#0cc0df':'#ff66c4'):p?'#fff':'#e6e2d6'}"${p&&!n?` stroke="${k%2?'#0a9cb5':'#d43f9a'}"`:''}${cari&&p&&cocok(p,cari)?' style="stroke:#000;stroke-width:3"':''}><title>${lok}${p?': '+h(p.name):': belum dipakai'}</title></rect>`});
    const [n1,n2]=A.n.split(' '),L=top?`<rect x="200" y="2" width="86" height="17" rx="2" fill="#cf1d1d"/><text x="243" y="14.5" font-size="11" font-weight="700" fill="#fff" text-anchor="middle">${A.n}</text>`:`<rect x="2" y="${y+hh/2-16}" width="58" height="32" rx="2" fill="#cf1d1d"/><text font-size="11" font-weight="700" fill="#fff" text-anchor="middle"><tspan x="31" y="${y+hh/2-3}">${n1}</tspan><tspan x="31" y="${y+hh/2+10}">${n2}</tspan></text>`;
    g+=`<g class="ar" ${cetak?'':`data-a="area" data-id="${a}" tabindex="0" role="button" aria-pressed="${sel===a}" aria-label="Area ${A.n}, model ${dan(A.m)}, ${isi} posisi berisi"`}><rect class="hit" fill="none" ${top?`x="${x-3}" y="${y-3}" width="${w+5}" height="${hh+4}"`:`x="0" y="${y-3}" width="${x+w+3}" height="${hh+4}"`} rx="3"/>${L}${c}</g>`}
  const s=W(92,22,302,10)+W(92,22,9,110)+W(385,22,9,126)+W(180,138,214,10)+W(180,138,9,396)+W(64,140,9,394)+W(64,524,125,10)
    +`<rect x="54" y="120" width="47" height="22" fill="#ffde59"/><text font-size="7.5" fill="#b01414" text-anchor="middle"><tspan x="77" y="129">pintu masuk</tspan><tspan x="77" y="138">/keluar</tspan></text>`
    +T(243,30,'tembok')+T(99,78,'tembok',-90)+T(387,78,'tembok',90)+T(290,146,'tembok')+T(71,235,'tembok',-90)+T(182,330,'tembok',90)+T(126,532,'tembok')
    +`<path d="M104 129H384M168 131V522" stroke="#000" stroke-width="2" stroke-dasharray="2 3" fill="none"/>`+g
    +`<text x="206" y="182" font-size="16" font-weight="800">Area finish good</text>`
    +Object.values(AREA).map((A,i)=>`<text x="206" y="${204+i*30}" font-size="11"><tspan font-weight="700">${A.n}</tspan><tspan x="206" dy="13">${dan(A.m)}</tspan></text>`).join('')
    +(stat?Object.entries(LEVEL).map(([k,l],i)=>`<rect x="206" y="${364+i*20}" width="12" height="14" fill="${l[2]}"${k==='tanpa'?' stroke="#17150c" stroke-width=".8"':''}/>${k==='kritis'?`<text x="212" y="${375+i*20}" font-size="11" font-weight="800" fill="#fff" text-anchor="middle">!</text>`:''}<text x="226" y="${375+i*20}" font-size="11"><tspan font-weight="700">${l[0]}</tspan> (${l[1]})</text>`).join('')+`<rect x="206" y="464" width="12" height="14" fill="#e6e2d6"/><text x="226" y="475" font-size="11">Posisi belum dipakai</text><path d="M206 491h14" stroke="#000" stroke-width="2" stroke-dasharray="2 3"/><text x="226" y="495" font-size="11">Jalur jalan kaki</text>`:`<rect x="206" y="364" width="12" height="14" fill="#ff66c4"/><rect x="218" y="364" width="12" height="14" fill="#0cc0df"/><text x="240" y="375" font-size="11">Posisi berisi box</text>
    <rect x="206.5" y="386.5" width="11" height="13" fill="#fff" stroke="#d43f9a"/><rect x="218.5" y="386.5" width="11" height="13" fill="#fff" stroke="#0a9cb5"/><text x="240" y="397" font-size="11">Ada part, stok kosong</text>
    <rect x="206" y="408" width="24" height="14" fill="#e6e2d6"/><text x="240" y="419" font-size="11">Belum dipakai</text>
    <path d="M206 437h26" stroke="#000" stroke-width="2" stroke-dasharray="2 3"/><text x="240" y="441" font-size="11">Jalur jalan kaki</text>`);
  return `<svg class="map" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 396 538" ${cetak?'width="396" height="538" font-family="Arial,sans-serif"':'role="group" aria-label="Peta gudang"'}>${s}</svg>`;
}
const cocok=(p,q)=>{q=q.toLowerCase().trim();return !q||`${p.name} ${p.id} ${p.lok} ${namaLok(p.lok)} ${p.mat||''} ${p.note||''}`.toLowerCase().includes(q)};
function daftarLok(){
  const st=stok(),q=ui.cari.trim(),A=AREA[ui.area];
  const f=q||ui.ps,hr=p=>level(p,st).hari??1e9,l=parts().filter(p=>(!ui.pm||p.model===ui.pm)&&(f?cocok(p,q)&&(!ui.ps||level(p,st).k===ui.ps):LOK.get(p.lok)===ui.area)).sort((a,b)=>ui.ps&&hr(a)-hr(b)||urutLok(a,b));
  return `<h2>${f?`${l.length} part ${ui.ps?LEVEL[ui.ps][0].toLowerCase():'cocok'}`:`Area ${A.n}`}</h2><p class="m">${ui.ps?`Dari semua area${ui.pm?`, model ${ui.pm}`:''}. Yang paling cepat habis ada di atas.`:q?'Kotak bergaris tebal di peta menunjukkan lokasinya.':`Model ${dan(A.m)}. ${parts().filter(p=>LOK.get(p.lok)===ui.area).length} dari ${A.k*A.b} posisi dipakai.`}</p>
  <ul class="locs">${l.map(p=>{const s=stokPart(p.id,st),t=s.S+s.K,v=level(p,st);return `<li><button data-a="part" data-id="${h(p.id)}"><span class="loc">${h(p.lok)}</span>${foto(p,'th')}<span><b>${h(p.name)}</b><br><small>${h(p.id)}, ${h(p.model)}</small></span><span class="n"><b>${nf(t)}</b><br><small>${t?totalBox(p.id,s)+' box':'0 box'}</small></span><span class="kt">${badge(v.k)} <small>${p.butuh?`${v.k==='kosong'?'':`cukup ${hariTxt(v)}, `}butuh ${nf(p.butuh)} per hari`:v.k==='tanpa'?'kebutuhan per hari':''}</small></span></button></li>`}).join('')||'<li class="empty">Tidak ada part yang cocok.</li>'}</ul>`;
}
function vStatus(){
  const st=stok(),l=parts().filter(p=>!ui.pm||p.model===ui.pm),j={};for(const p of l){const k=level(p,st).k;j[k]=(j[k]||0)+1}
  return `<div class="stt"><div class="row"><div class="chips" role="group" aria-label="Model">${['',...MODEL].map(m=>`<button data-a="pm" data-id="${m}" aria-pressed="${ui.pm===m}">${m||'Semua model'}</button>`).join('')}</div><button data-a="warna">${ui.warna==='status'?'Tampilkan isi posisi':'Tampilkan status stok'}</button></div>
  <h2>Status stok untuk kebutuhan delivery${ui.pm?` ${ui.pm}`:''}</h2><div class="lvs">${Object.entries(LEVEL).map(([k,t])=>`<button class="${k}" data-a="ps" data-id="${k}" aria-pressed="${ui.ps===k}"><b>${j[k]||0}</b><span>${t[0]}<small>${t[1]}</small></span></button>`).join('')}</div>
  ${parts().some(p=>p.butuh)?'':`<p class="m">Kebutuhan 1 hari belum diisi. ${bisaEdit()?'Isi lewat Data stok, Import CSV, atau tombol Ubah di setiap part.':'Datanya masuk setelah diisi dari HP petugas.'}</p>`}</div>`;
}
function vPeta(){
  const t=iso(),jum=j=>S.docs.filter(d=>d.status==='ok'&&d.jenis===j&&hariCek(d)===t).reduce((a,d)=>a+d.lines.reduce((x,l)=>x+l.cek,0),0),n=S.docs.filter(d=>d.status==='tunggu').length;
  return `<section class="yel"><div class="head"><div><h1>Peta gudang</h1><p>Pilih area untuk melihat part dan stoknya.</p></div>
  <div class="kpi"><div><b>${nf(jum('in'))}</b>pcs masuk hari ini</div><div><b>${nf(jum('out'))}</b>pcs keluar hari ini</div><div><b>${n}</b><a href="#serah">dokumen menunggu cek</a></div></div></div>
  ${vStatus()}<div class="two"><div id="map">${peta(ui.area,ui.cari)}</div><div class="panel"><label style="margin-bottom:14px;display:block"><span>Cari part</span><input id="cari" type="search" placeholder="Nama, kode, atau lokasi" value="${h(ui.cari)}"></label><div id="loks">${daftarLok()}</div></div></div></section>`;
}
function isiKat(){
  const st=stok(),l=parts().filter(p=>(!ui.model||p.model===ui.model)&&cocok(p,ui.qk));
  return l.map(p=>{const s=stokPart(p.id,st);return `<button class="card" data-a="part" data-id="${h(p.id)}">${foto(p)}<div><b>${h(p.name)}</b><small>${h(p.id)}</small><span class="row"><span class="loc">${h(p.lok)||'Tanpa lokasi'}</span><small>${h(p.model)}${p.note?' '+h(p.note):''}</small></span>
  <span class="isi"><span><b>${nf(p.snp)}</b>pcs per box standar</span><span><b>${nf(p.kardus)}</b>pcs per box kardus</span></span><small>Stok ${nf(s.S+s.K)} pcs</small></div></button>`}).join('')||'<p class="empty">Tidak ada part yang cocok.</p>';
}
function vKatalog(){
  return `<section><div class="head"><div><h1>Katalog part</h1><p>${parts().length} part untuk 3 model. Isi box kardus sama dengan box standar, kecuali yang sudah diubah.</p></div>${bisaEdit()?'<button data-a="edit" data-id="">Tambah part</button>':''}</div>
  <div class="row" style="margin-bottom:18px"><div class="chips">${['',...MODEL].map(m=>`<button data-a="model" data-id="${m}" aria-pressed="${ui.model===m}">${m||'Semua'} ${parts().filter(p=>!m||p.model===m).length}</button>`).join('')}</div><input id="qk" type="search" aria-label="Cari part" placeholder="Cari nama atau kode" value="${h(ui.qk)}" style="flex:1 1 200px"></div><div class="cards" id="kat">${isiKat()}</div></section>`;
}

/* Serah terima */
const barisBaru=()=>({p:'',tipe:'S',box:'',sisa:''});
const draf=()=>S.draft||(S.draft={jenis:'in',tgl:'',shift:new Date().getHours()>=7&&new Date().getHours()<19?1:2,petugas:PETUGAS.includes(aktif)?aktif:PETUGAS[0],ket:'',lines:[barisBaru()]});
const pcsLine=l=>l.p?int(l.box)*isiBox(part(l.p),l.tipe)+int(l.sisa):0;
function infoLine(l,j){if(!l.p)return'Pilih part dulu';const p=part(l.p),n=pcsLine(l);let t=`<b>${nf(n)} pcs</b>, isi ${nf(isiBox(p,l.tipe))} per box, lokasi ${h(p.lok)||'belum ada'}`;if(j!=='in'){const a=stokPart(l.p)[l.tipe]-pesan(l.p,l.tipe);t+=`<br><span class="${n>a?'warn':''}">Stok tersedia ${nf(a)} pcs</span>`}return t}
function vSerah(){
  const d=draf(),ds=S.docs.filter(x=>x.jenis!=='adj'&&(ui.f==='tunggu'?x.status==='tunggu':x.status!=='tunggu')).sort((a,b)=>(b.cekTs||b.ts)-(a.cekTs||a.ts)),n=S.docs.filter(x=>x.status==='tunggu').length;
  const kepala=`<div class="head" style="margin-bottom:12px"><h2>Dokumen</h2><div class="chips"><button data-a="f" data-id="tunggu" aria-pressed="${ui.f==='tunggu'}">Menunggu ${n}</button><button data-a="f" data-id="selesai" aria-pressed="${ui.f!=='tunggu'}">Selesai</button></div></div>`,isi=ds.slice(0,60).map(vDoc).join('')||`<p class="empty">${ui.f==='tunggu'?'Tidak ada dokumen yang menunggu cek.':'Belum ada dokumen selesai.'}</p>`;
  if(!bisaEdit())return `<section><div class="head"><div><h1>Serah terima</h1><p>Profil ini bisa melihat dan mencetak dokumen.</p></div></div>${kepala}${isi}</section>`;
  return `<section><div class="two"><div><div class="head"><div><h1>Serah terima</h1><p>Stok berubah setelah ${PPIC} mengecek barangnya.</p></div></div>
  <form id="fs"><div class="chips">${['in','out','repack'].map(j=>`<button type="button" data-a="jenis" data-id="${j}" aria-pressed="${d.jenis===j}">${JENIS[j]}</button>`).join('')}</div>
  <div class="f3"><label><span>Tanggal</span><input type="date" name="tgl" value="${d.tgl||iso()}" required></label><label><span>Shift</span><select name="shift">${opsi([[1,'Shift 1'],[2,'Shift 2']],d.shift)}</select></label><label><span>Petugas serah terima</span><select name="petugas">${opsi(PETUGAS.map(x=>[x,x]),d.petugas)}</select></label></div>
  ${d.lines.map((l,i)=>`<div class="line" data-i="${i}"><label><span>Part ${i+1}</span><select name="p"><option value="">Pilih part</option>${opsiPart(l.p)}</select></label>
  <div class="g"><label><span>${d.jenis==='repack'?'Dari':'Jenis box'}</span><select name="tipe">${opsi(Object.entries(TIPE),l.tipe)}</select></label><label><span>Jumlah box</span><input name="box" type="number" inputmode="numeric" min="0" step="1" value="${h(l.box)}"></label><label><span>Sisa pcs</span><input name="sisa" type="number" inputmode="numeric" min="0" step="1" value="${h(l.sisa)}"></label></div>
  <div class="foot"><span class="m info">${infoLine(l,d.jenis)}</span>${d.lines.length>1?`<button type="button" data-a="hapusline" data-id="${i}">Hapus</button>`:''}</div></div>`).join('')}
  <button type="button" data-a="tambahline">Tambah part</button>
  <label><span>Keterangan (boleh kosong)</span><input name="ket" value="${h(d.ket)}" maxlength="120"></label><div class="fw"><b>Foto barang (boleh kosong)</b><small>Dari kamera atau galeri, paling banyak ${FOTO_PER_DOK} foto.</small><div id="fdraf">${vFotoDraf()}</div></div><p class="warn" id="err" role="alert"></p><button class="go">Kirim untuk dicek ${PPIC}</button></form></div>
  <div>${kepala}
  ${ui.f==='tunggu'&&n&&aktif!==PPIC?`<p class="m" style="margin-bottom:10px">Pengecekan dilakukan dari profil ${PPIC}.</p>`:''}
  ${isi}</div></div></section>`;
}
function vDoc(d){
  return `<article class="doc"><div class="top"><b>${h(d.no)}</b><span class="st ${d.status}">${STATUS[d.status]}</span></div><p class="m">${JENIS[d.jenis]} oleh ${h(d.petugas)}, ${tgl(d.tgl)} shift ${h(d.shift)}${d.ket?', '+h(d.ket):''}</p>
  <ul>${d.lines.map(l=>{const p=part(l.p),b=d.status==='ok'&&l.cek!==l.pcs;return `<li><span>${h(p.name)} <small>${h(l.p)}, ${TIPE[l.tipe].toLowerCase()}</small>${b?`<br><span class="warn">Selisih ${l.cek>l.pcs?'+':''}${nf(l.cek-l.pcs)} pcs</span>`:''}</span><span class="n"><b>${nf(d.status==='ok'?l.cek:l.pcs)} pcs</b><br><small>${boxTxt(d.status==='ok'?l.cek:l.pcs,l.isi)}</small></span></li>`}).join('')}</ul>${vFoto(d)}
  ${d.cekOleh?`<p class="m">${d.status==='ok'?'Dicek':'Ditolak'} ${h(d.cekOleh)}, ${new Date(d.cekTs).toLocaleString('id-ID',{dateStyle:'short',timeStyle:'short'})}${d.cekKet?`. ${h(d.cekKet)}`:''}</p>`:''}
  <div class="row">${d.status==='tunggu'&&bisaEdit()?(aktif===PPIC?`<button class="go" data-a="cek" data-id="${h(d.no)}">Cek barang</button>`:`<button data-a="batal" data-id="${h(d.no)}">Batalkan</button>`):''}<button data-a="cdoc" data-id="${h(d.no)}">Cetak bukti</button></div></article>`;
}
function kirim(){
  const d=draf(),e=m=>{$('#err').textContent=m},t=d.tgl||iso(),butuh={};
  const L=d.lines.filter(l=>l.p||l.box||l.sisa),foto=(d.foto||[]).filter(id=>FOTO.has(id));
  if(fotoSibuk)return e('Foto masih diproses. Tunggu sebentar.');
  if(!L.length)return e('Isi minimal satu part.');
  if(t>iso())return e('Tanggal tidak boleh melewati hari ini.');
  for(const l of L){if(!l.p)return e('Ada baris yang belum dipilih partnya.');const p=part(l.p),n=pcsLine(l);if(!n)return e(`Isi jumlah box atau sisa untuk ${p.name}.`);
    if(int(l.sisa)>=isiBox(p,l.tipe))return e(`Sisa ${p.name} harus di bawah isi satu box (${isiBox(p,l.tipe)} pcs). Tambahkan ke jumlah box.`);
    if(d.jenis!=='in'){const k=l.p+'|'+l.tipe;butuh[k]=(butuh[k]||0)+n;const a=stokPart(l.p)[l.tipe]-pesan(l.p,l.tipe);if(butuh[k]>a)return e(`Stok ${p.name} di ${TIPE[l.tipe].toLowerCase()} hanya ${nf(a)} pcs, diminta ${nf(butuh[k])} pcs.`)}}
  const no=nomor(d.jenis,t,d.petugas);
  S.docs.push({id:acak(),k:1,no,tgl:t,shift:+d.shift,jenis:d.jenis,petugas:d.petugas,ket:d.ket.trim(),ts:Date.now(),status:'tunggu',...(foto.length?{foto}:{}),lines:L.map(l=>({p:l.p,tipe:l.tipe,box:int(l.box),sisa:int(l.sisa),isi:isiBox(part(l.p),l.tipe),pcs:pcsLine(l)}))});
  foto.forEach(kotorPart);S.draft=null;ui.f='tunggu';lapor();render();toast(`${no} dikirim ke ${PPIC}`);
}
function cekDialog(no){
  const d=S.docs.find(x=>x.no===no);
  buka(`<form id="fc" data-no="${h(no)}"><div><h2>Cek ${h(no)}</h2><p class="m">${JENIS[d.jenis]} oleh ${h(d.petugas)}. Hitung barang, lalu ubah angkanya kalau tidak sama.</p></div>${vFoto(d)}
  ${d.lines.map((l,i)=>{const p=part(l.p);return `<div class="line" data-i="${i}"><div class="row" style="flex-wrap:nowrap">${foto(p,'th')}<div><b>${h(p.name)}</b><br><small>${h(l.p)}, lokasi ${h(p.lok)}, ${TIPE[l.tipe].toLowerCase()} isi ${l.isi}</small></div></div><div class="f2"><label><span>Box dihitung</span><input name="box" type="number" inputmode="numeric" min="0" step="1" value="${l.box}" required></label><label><span>Sisa pcs</span><input name="sisa" type="number" inputmode="numeric" min="0" step="1" value="${l.sisa}"></label></div><span class="m info">Dilaporkan ${nf(l.pcs)} pcs, dihitung ${nf(l.pcs)} pcs</span></div>`}).join('')}
  <label><span>Catatan cek</span><input name="ket" maxlength="120" placeholder="Wajib diisi kalau ada selisih atau ditolak"></label><p class="warn" id="cerr" role="alert"></p>
  <div class="acts"><button type="button" data-a="tutup">Tutup</button><button type="button" class="bad" data-a="tolak">Tolak</button><button class="go">Terima dan catat stok</button></div></form>`);
}
function putus(ok){
  if(aktif!==PPIC)return toast(`Pengecekan hanya dari profil ${PPIC}.`);
  const f=$('#fc'),d=S.docs.find(x=>x.no===f.dataset.no),e=m=>{$('#cerr').textContent=m},ket=f.elements.ket.value.trim();
  if(!d||d.status!=='tunggu'){tutup();render();return toast('Dokumen ini sudah diproses.')}
  if(!ok){if(!ket)return e('Tulis alasan penolakan di catatan.')}
  else{const q=$$('.line',f).map((r,i)=>int($('[name=box]',r).value)*d.lines[i].isi+int($('[name=sisa]',r).value));
    if(!q.some(x=>x))return e('Semua jumlah nol. Pakai Tolak kalau barangnya tidak ada.');
    if(q.some((x,i)=>x!==d.lines[i].pcs)&&!ket)return e('Ada selisih. Tulis penyebabnya di catatan.');
    if(d.jenis!=='in'){const st=stok(),b={};for(let i=0;i<q.length;i++){const l=d.lines[i],k=l.p+l.tipe;b[k]=(b[k]||0)+q[i];if(b[k]>stokPart(l.p,st)[l.tipe])return e(`Stok ${part(l.p).name} tidak cukup, tersisa ${nf(stokPart(l.p,st)[l.tipe])} pcs.`)}}
    d.lines.forEach((l,i)=>l.cek=q[i])}
  Object.assign(d,{status:ok?'ok':'tolak',cekOleh:PPIC,cekTs:Date.now(),cekKet:ket});kotor(d);lapor();tutup();render();toast(ok?`${d.no} dicek, stok sudah dicatat`:`${d.no} ditolak, stok tidak berubah`);
}

/* Stockcard */
function rentang(id){const all=kartu(id),r=all.filter(x=>(!ui.dari||hariCek(x.d)>=ui.dari)&&(!ui.sampai||hariCek(x.d)<=ui.sampai)),pra=ui.dari?all.filter(x=>hariCek(x.d)<ui.dari).at(-1):null;return{r,awal:ui.dari?(pra||{saldo:0,S:0,K:0}):null}}
function vKartu(){
  const p=part(ui.sc),{r,awal}=rentang(p.id),s=stokPart(p.id);
  return `<section class="yel"><div class="head"><h1>Stockcard</h1><label style="flex:0 1 460px"><span>Part</span><select id="sc">${opsiPart(p.id)}</select></label></div>
  <div class="phead">${foto(p)}<div><h2>${h(p.name)}</h2><p>${h(p.id)}, model ${h(p.model)}, lokasi ${h(p.lok)||'belum ada'}</p><p>Isi box standar ${nf(p.snp)} pcs, box kardus ${nf(p.kardus)} pcs</p></div>
  <div class="kpi"><div><b>${nf(s.S+s.K)}</b>pcs total</div><div><b>${boxTxt(s.S,p.snp)}</b>standar</div><div><b>${boxTxt(s.K,p.kardus)}</b>kardus</div></div></div></section>
  <section><div class="head"><div class="f2"><label><span>Dari tanggal</span><input type="date" id="dari" value="${ui.dari}"></label><label><span>Sampai</span><input type="date" id="sampai" value="${ui.sampai}"></label></div><div class="row">${bisaEdit()?'<button data-a="opname">Stok opname</button>':''}<button class="go" data-a="ckartu">Cetak stockcard</button></div></div>
  <div class="scroll"><table><thead><tr><th>Dicatat</th><th>Dokumen</th><th>Keterangan</th><th class="n">Masuk</th><th class="n">Keluar</th><th class="n">Saldo</th><th class="n">Standar</th><th class="n">Kardus</th><th>Petugas</th><th>Dicek</th></tr></thead><tbody>
  ${awal?`<tr><td>${tgl(ui.dari)}</td><td></td><td>Saldo awal</td><td></td><td></td><td class="n big">${nf(awal.saldo)}</td><td class="n">${nf(awal.S)}</td><td class="n">${nf(awal.K)}</td><td></td><td></td></tr>`:''}
  ${r.map(x=>`<tr><td>${tgl(hariCek(x.d))}</td><td style="white-space:nowrap">${h(x.d.no)}</td><td>${h(ketLine(x.d,x.l))}${x.d.cekKet&&x.l.cek!==x.l.pcs?`<br><span class="warn">${h(x.d.cekKet)}</span>`:''}</td><td class="n">${x.masuk?nf(x.masuk):''}</td><td class="n">${x.keluar?nf(x.keluar):''}</td><td class="n big">${nf(x.saldo)}</td><td class="n">${nf(x.S)}</td><td class="n">${nf(x.K)}</td><td>${h(x.d.petugas)}</td><td>${h(x.d.cekOleh)}</td></tr>`).join('')||'<tr><td colspan="10" class="m">Belum ada gerakan stok pada rentang ini.</td></tr>'}</tbody></table></div></section>`;
}
function opname(){
  const p=part(ui.sc),s=stokPart(p.id),f=(t,isi)=>`<div class="line"><b>${TIPE[t]}, isi ${isi}</b><div class="f2"><label><span>Jumlah box</span><input name="${t}b" type="number" inputmode="numeric" min="0" step="1" value="${Math.floor(s[t]/isi)}"></label><label><span>Sisa pcs</span><input name="${t}s" type="number" inputmode="numeric" min="0" step="1" value="${s[t]%isi}"></label></div><span class="m">Tercatat ${nf(s[t])} pcs</span></div>`;
  buka(`<form id="fo"><div><h2>Stok opname ${h(p.name)}</h2><p class="m">Masukkan hasil hitung fisik. Selisihnya dicatat di stockcard.</p></div>${f('S',p.snp)}${f('K',p.kardus)}<label><span>Alasan</span><input name="ket" maxlength="120" required placeholder="Contoh: stok awal, salah hitung"></label><div class="acts"><button type="button" data-a="tutup">Tutup</button><button class="go">Catat opname</button></div></form>`);
}
function simpanOpname(f){
  const p=part(ui.sc),v=f.elements,n=catatHitung({[p.id]:{S:int(v.Sb.value)*p.snp+int(v.Ss.value),K:int(v.Kb.value)*p.kardus+int(v.Ks.value)}},v.ket.value.trim());
  tutup();render();toast(n?'Stok opname dicatat':'Hasil hitung sama dengan catatan. Tidak ada yang diubah.');
}

/* Part */
function partDialog(id){
  const p=part(id),s=stokPart(id),v=level(p),b=n=>nf(Math.ceil(n*10)/10);
  buka(`<div style="display:grid;gap:14px">${p.img?`<img class="pic" src="${h(p.img)}" alt="${h(p.name)}">`:''}<div><h2>${h(p.name)}</h2><p class="m">${h(p.id)}</p></div>
  <span class="isi"><span><b>${nf(p.snp)} pcs</b>per box standar</span><span><b>${nf(p.kardus)} pcs</b>per box kardus</span></span>
  <dl><dt>Stok</dt><dd>${nf(s.S+s.K)} pcs (${boxTxt(s.S,p.snp)} standar, ${boxTxt(s.K,p.kardus)} kardus)</dd><dt>Status</dt><dd>${badge(v.k)}${v.k!=='kosong'&&v.hari!==null?` cukup ${hariTxt(v)}`:''}</dd><dt>Kebutuhan delivery</dt><dd>${p.butuh?`${nf(p.butuh)} pcs per hari, ${nf(p.butuh*3)} pcs untuk 3 hari`:'Belum diisi'}</dd><dt>Model</dt><dd>${h(p.model)}${p.note?' '+h(p.note):''}</dd><dt>Lokasi</dt><dd>${namaLok(p.lok)||'Belum ada'}</dd>
  ${p.mat?`<dt>Material</dt><dd>${h(p.mat)}</dd>`:''}${p.gr?`<dt>Berat part</dt><dd>${nf(p.gr)} gr</dd>`:''}${p.ct?`<dt>Cycle time</dt><dd>${nf(p.ct)} detik</dd>`:''}${p.shift?`<dt>Target 1 shift</dt><dd>${nf(p.shift)} pcs, butuh ${b(p.shift/p.snp)} box standar</dd>`:''}</dl>
  <div class="acts"><button data-a="tutup">Tutup</button>${bisaEdit()?`<button data-a="edit" data-id="${h(id)}">Ubah</button>`:''}<button class="go" data-a="kesc" data-id="${h(id)}">Lihat stockcard</button></div></div>`);
}
let fotoBaru;
function opsiLok(p,m){const pakai={};for(const x of parts())if(x.id!==p.id&&x.lok)pakai[x.lok]=x.name;
  return '<option value="">Belum ada lokasi</option>'+Object.entries(AREA).filter(([,A])=>A.m.includes(m)).map(([a,A])=>`<optgroup label="${A.n}">${posisi(a).map(l=>`<option value="${l}"${p.lok===l?' selected':''}${pakai[l]?' disabled':''}>${l}${pakai[l]?' dipakai '+h(pakai[l]):''}</option>`).join('')}</optgroup>`).join('')}
function editDialog(id){
  fotoBaru=null;const p=id?part(id):{id:'',name:'',model:MODEL[0],snp:'',kardus:'',lok:''};
  buka(`<form id="fp" data-id="${h(id)}"><h2>${id?'Ubah part':'Tambah part'}</h2><label><span>Nama part</span><input name="name" required maxlength="80" value="${h(p.name)}"></label>
  <div class="f2"><label><span>Kode part</span><input name="id" required maxlength="24" value="${h(p.id)}"${id?' readonly':''}></label><label><span>Model</span><select name="model">${opsi(MODEL.map(m=>[m,m]),p.model)}</select></label>
  <label><span>Isi box standar (pcs)</span><input name="snp" type="number" min="1" step="1" required value="${p.snp}"></label><label><span>Isi box kardus (pcs)</span><input name="kardus" type="number" min="1" step="1" required value="${p.kardus}"></label></div>
  <label><span>Kebutuhan delivery 1 hari (pcs, boleh kosong)</span><input name="butuh" type="number" inputmode="numeric" min="0" step="1" value="${p.butuh||''}"></label>
  <div class="f2"><label><span>Cycle time (detik, boleh kosong)</span><input name="ct" type="number" inputmode="decimal" min="0" step="any" value="${p.ct||''}"></label><label><span>Target 1 shift (pcs, boleh kosong)</span><input name="shift" type="number" inputmode="numeric" min="0" step="1" value="${p.shift||''}"></label></div>
  <label><span>Lokasi</span><select name="lok">${opsiLok(p,p.model)}</select></label><label><span>Ganti foto</span><input name="foto" type="file" accept="image/*"></label>
  <p class="warn" id="perr" role="alert"></p><div class="acts"><button type="button" data-a="tutup">Tutup</button><button class="go">Simpan</button></div></form>`);
}
function simpanPart(f){
  const v=f.elements,id=f.dataset.id||v.id.value.trim().toUpperCase(),e=m=>{$('#perr').textContent=m};
  if(!f.dataset.id&&parts().some(p=>p.id===id))return e('Kode ini sudah ada di katalog.');
  const o={name:v.name.value.trim(),model:v.model.value,snp:int(v.snp.value),kardus:int(v.kardus.value),lok:v.lok.value};if(int(v.butuh.value)!==(id&&parts().find(p=>p.id===id)?.butuh||0))o.butuh=int(v.butuh.value);
  const lama=parts().find(p=>p.id===id)||{},ct=Math.max(0,angka(v.ct.value)),shift=int(v.shift.value);if(ct!==(lama.ct||0))o.ct=ct;if(shift!==(lama.shift||0))o.shift=shift;if(fotoBaru)o.img=fotoBaru;
  if(!o.name||!id)return e('Nama dan kode harus diisi.');
  simpanBagian(id,o);lapor();tutup();render();toast('Part disimpan');
}
function simpanBagian(id,o){if(parts().some(p=>p.id===id))S.ubah[id]={...S.ubah[id],...o};else S.baru.push({id,note:'',mat:'',img:'',...o});kotorPart(id);_p=0}
/* Kecilkan gambar jadi JPEG: coba ukuran dan mutu makin rendah sampai panjang teksnya di bawah batas. */
async function kecilkan(file,ukuran,batas){
  const u=URL.createObjectURL(file);
  try{const i=new Image();i.src=u;await i.decode();
    for(const m of ukuran){const k=Math.min(1,m/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(i.width*k));c.height=Math.max(1,Math.round(i.height*k));const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(i,0,0,c.width,c.height);
      for(let q=.8;q>.35;q-=.1){const o=c.toDataURL('image/jpeg',q);if(o.length<=batas)return o}}
    throw Error('foto terlalu besar')}
  finally{URL.revokeObjectURL(u)}
}
const bacaFoto=f=>kecilkan(f,[400,300,200],42000);

/* Cetak dan data */
function vCetak(){
  const pm=opsi([['','Semua model'],...MODEL.map(m=>[m,m])],'');
  return `<section><div class="head"><div><h1>Cetak</h1><p>Semua lembar berukuran A4. Pratinjau muncul dulu sebelum dicetak.</p></div></div><div class="prints">
  <div class="panel"><h2>Stockcard</h2><p class="m">Satu lembar per part, dengan foto dan baris kosong untuk ditulis tangan.</p><select id="pk" aria-label="Model stockcard">${pm}</select><div class="row"><button class="go" data-a="cmodel">Dengan riwayat</button><button data-a="ckosong">Kartu kosong</button></div></div>
  <div class="panel"><h2>Laporan stok</h2><p class="m">Stok semua part saat ini, dalam pcs dan box.</p><select id="ps" aria-label="Model laporan">${pm}</select><div class="row"><button class="go" data-a="cstok">Pratinjau</button></div></div>
  <div class="panel"><h2>Rekap serah terima</h2><p class="m">Dokumen menurut tanggal serah terima.</p><div class="f2"><label><span>Dari</span><input type="date" id="rd" value="${iso()}"></label><label><span>Sampai</span><input type="date" id="rs" value="${iso()}"></label></div><div class="row"><button class="go" data-a="crekap">Pratinjau</button></div></div>
  <div class="panel"><h2>Katalog part</h2><p class="m">Daftar bergambar dengan isi box standar dan kardus.</p><select id="pg" aria-label="Model katalog">${pm}</select><div class="row"><button class="go" data-a="ckat">Pratinjau</button></div></div>
  <div class="panel"><h2>Lembar hitung opname</h2><p class="m">Formulir kosong per area untuk ditulis saat menghitung fisik.</p><select id="ph" aria-label="Model lembar hitung">${pm}</select><div class="row"><button class="go" data-a="chitung">Pratinjau</button></div></div>
  <div class="panel"><h2>Peta lokasi</h2><p class="m">Denah gudang dan daftar part di tiap area.</p><div class="row"><button class="go" data-a="cpeta">Pratinjau</button></div></div></div></section>`;
}
async function unduh(nama,data,mime){
  if(self.claude?.use){try{const d=await claude.use('downloads');if(!d)return toast('Unduhan tidak tersedia di tampilan ini.');await d.save({filename:nama,data});toast('File diunduh')}catch(e){if(e.code!=='declined')toast('File tidak bisa diunduh di sini.')}return}
  const a=document.createElement('a');a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type:mime}));a.download=nama;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3e4);
}

/* ---------- Dialog dan kejadian ---------- */
const dlg=$('#dlg');
function buka(x){dlg.innerHTML=x;if(!dlg.open)dlg.showModal();dlg.scrollTop=0}
function tutup(){dlg.close();dlg.innerHTML=''}
let _ya;function tanya(j,t,b,ya){_ya=ya;buka(`<div style="display:grid;gap:14px"><h2>${h(j)}</h2><p>${h(t)}</p><div class="acts"><button data-a="tutup">Tidak jadi</button><button class="bad" data-a="ya">${h(b)}</button></div></div>`)}
/* Tindakan yang mengubah data; profil tanpa akses edit ditolak walaupun tombolnya muncul. */
const UBAH=new Set(['edit','jenis','tambahline','hapusline','cek','tolak','batal','opname','mulai','contoh','restore','buangh','pakaicsv']);
const boleh=()=>bisaEdit()||(toast('Profil ini hanya bisa melihat dan mencetak.'),false);
const A={
  masuk,ganti:()=>{aktif='';ingat('');render();scrollTo(0,0)},
  area:id=>{ui.area=id;ui.cari=ui.ps='';render()},pm:id=>{ui.pm=id;render()},ps:id=>{ui.ps=ui.ps===id?'':id;if(ui.ps)ui.warna='status';render()},warna:()=>{ui.warna=ui.warna==='status'?'posisi':'status';render()},part:partDialog,edit:editDialog,tutup,model:id=>{ui.model=id;render()},
  kesc:id=>{tutup();ui.sc=id;ui.dari=ui.sampai='';if(view()==='stockcard')render();else location.hash='stockcard'},
  f:id=>{ui.f=id;render()},jenis:id=>{draf().jenis=id;simpan();render()},tambahline:()=>{draf().lines.push(barisBaru());simpan();render();$$('.line select[name=p]').at(-1)?.focus()},hapusline:i=>{draf().lines.splice(+i,1);simpan();render()},
  cek:cekDialog,tolak:()=>putus(false),batal:no=>tanya('Batalkan dokumen?',`${no} ditandai dibatalkan. Stok tidak berubah karena belum dicek.`,'Batalkan dokumen',()=>{const d=S.docs.find(x=>x.no===no);if(d?.status==='tunggu'){d.status='batal';kotor(d);lapor()}render()}),
  opname,ya:()=>{const f=_ya;tutup();f()},
  mulai:()=>tanya('Kosongkan stok?','Semua dokumen dan stok dihapus. Katalog, isi box, foto, lokasi, dan jobdesk tetap ada. Unduh cadangan dulu kalau datanya masih dipakai.','Kosongkan',()=>gantiSemua(()=>{S.docs=[];S.sim=false;S.draft=null;S.hitung={}},'Stok kosong. Isi stok awal di menu Data stok.')),
  contoh:()=>tanya('Isi data simulasi?','Dokumen dan stok sekarang diganti dengan data contoh.','Ganti',()=>gantiSemua(simulasi,'Data simulasi dimuat')),
  backup:()=>unduh(`warehouse-kmi-${iso()}.json`,JSON.stringify({...S,net:null,gambar:Object.fromEntries(FOTO)}),'application/json'),restore:()=>$('#fr').click()
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b&&A[b.dataset.a]&&(!UBAH.has(b.dataset.a)||boleh()))A[b.dataset.a](b.dataset.id)});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('g[data-a]')){e.preventDefault();const id=e.target.dataset.id;A.area(id);$(`g[data-id="${id}"]`)?.focus()}});
document.addEventListener('submit',e=>{e.preventDefault();if(e.target.getAttribute('id')!=='fsb'&&!boleh())return;({fs:kirim,fh:simpanHitung,fsb:sambungForm,fc:()=>putus(true),fo:simpanOpname,fp:simpanPart,fj:simpanJob,fja:simpanAturJob})[e.target.getAttribute('id')]?.(e.target)});
function ubahDraf(t){const d=draf(),r=t.closest('.line');if(r){const l=d.lines[+r.dataset.i];l[t.name]=t.value;$('.info',r).innerHTML=infoLine(l,d.jenis)}else if(t.name)d[t.name]=t.value;$('#err').textContent='';simpan()}
document.addEventListener('input',e=>{const t=e.target;
  if(t.id==='cari'){ui.cari=t.value;$('#map').innerHTML=peta(ui.area,ui.cari);$('#loks').innerHTML=daftarLok()}
  else if(t.id==='qk'){ui.qk=t.value;$('#kat').innerHTML=isiKat()}
  else if(t.closest('#fs'))ubahDraf(t);
  else if(t.closest('#fh'))ubahHitung(t);
  else if(t.closest('#fc .line')){const r=t.closest('.line'),l=S.docs.find(x=>x.no===$('#fc').dataset.no).lines[+r.dataset.i],n=int($('[name=box]',r).value)*l.isi+int($('[name=sisa]',r).value),i=$('.info',r);i.textContent=`Dilaporkan ${nf(l.pcs)} pcs, dihitung ${nf(n)} pcs`+(n!==l.pcs?`, selisih ${n>l.pcs?'+':''}${nf(n-l.pcs)}`:'');i.className='info '+(n!==l.pcs?'warn':'m')}
});
document.addEventListener('change',async e=>{const t=e.target;
  if(t.id==='sc'){ui.sc=t.value;render()}
  else if(t.id==='dari'||t.id==='sampai'){ui[t.id]=t.value;render()}
  else if(t.name==='model'&&t.closest('#fp')){const f=t.form,id=f.dataset.id;f.elements.lok.innerHTML=opsiLok(id?part(id):{id:'',lok:''},t.value)}
  else if(t.name==='foto'&&t.files[0]){try{fotoBaru=await bacaFoto(t.files[0])}catch(x){t.value='';$('#perr').textContent='Foto tidak bisa dibaca. Pakai JPG atau PNG.'}}
  else if(t.id==='fcsv'&&t.files[0]){const f=t.files[0];await bacaCsv(f);t.value=''}
  else if(t.id==='fr'&&t.files[0]){const s=await t.files[0].text();t.value='';let o;try{o=JSON.parse(s)}catch(x){}if(!sah(o))return toast('File ini bukan cadangan Warehouse KMI.');tanya('Pulihkan cadangan?',`Data${S.net?' di semua HP yang tersambung':' di perangkat ini'} diganti dengan isi cadangan (${o.docs.length} dokumen).`,'Pulihkan',()=>gantiSemua(()=>{const{net,user,job}=S;pakai(o);if(!o.job)S.job=job;S.net=net;S.user=user;delete S.gambar;for(const id in o.gambar||{})terimaFoto({id,data:o.gambar[id]});S.docs.forEach(kotor);for(const id of[...S.baru.map(p=>p.id),...Object.keys(S.ubah),...Object.keys(S.job)])kotorPart(id)},'Cadangan dipulihkan'))}
});
addEventListener('hashchange',()=>{render();scrollTo(0,0)});
addEventListener('storage',e=>{if(e.key===KUNCI&&!dlg.open){muat();S.user=aktif||S.user;render()}});

