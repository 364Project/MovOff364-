// MOVE 364 - studio.js v62 - template overlay story, PNG transparan 1080 px
// CARA TAMBAH TEMPLATE: 1) tambah satu baris di TPL di bawah:
//   {n:'Nama',m:'kode',f:ukuranFont,on:'id baris yang dicentang',r:[x,y,lebar] rute,d:[x,y,lebar,putar] data,l:[x,y,lebar] logo}
//   (x,y,lebar dalam % preview). 2) kalau butuh tampilan data baru, tambah satu 'if(m==="kode")' di dataHTML() dan CSS-nya di studio.html.
'use strict';
const $=id=>document.getElementById(id),LS=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const c1=(n,k=2)=>(+n).toFixed(k).replace('.',','),pT=s=>String(s).split(':').reduce((a,v)=>a*60+(+v||0),0),det=d=>d.detik||pT(d.waktu);
const durasi=d=>{const s=det(d),h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h?h+'j '+m+'m':m+'m '+(s%60)+'d'};
const kec=d=>{const s=det(d);return s>0?d.jarak/(s/3600):0};
const ROWS=[['Jarak','tJ',d=>c1(d.jarak)+' km'],['Kenaikan Elev.','tE',d=>(d.elev||0)+' m'],['Waktu','tW',durasi],['Kecepatan','tV',d=>c1(kec(d),1)+' km/j'],['Elev Maks','tM',()=>(EM==null?'-':Math.round(EM))+' m'],['Pace','tP',d=>d.pace+' /km'],['Kalori','tK',d=>(d.kcal||0)+' kkal'],['Tanggal','tD',d=>String(d.tgl||new Date().toLocaleDateString('id-ID')).split(',')[0]],['Rute','tR'],['Logo','tL'],['Titik start/finish','tT']];
const A='tJ,tE,tW,tV,tM';
// r=[x,y,lebar] d=[x,y,lebar,putar] l=[x,y,lebar] (persen dari preview)
const TPL=[{n:'Vertikal tepi',m:'v',f:1,on:'tJ,tV,tE,tM,tW,tP,tR,tL',r:[30,66,40],d:[91,52,58,270],l:[16,10,20]},
{n:'Rute + tabel',m:'t',f:1,on:A+',tR,tL',r:[50,34,82],d:[50,76,88,0],l:[18,66,22]},
{n:'Data tumpuk',m:'s',f:1.15,on:A+',tR,tL',r:[58,56,62],d:[40,50,46,0],l:[40,28,24]},
{n:'Chip outline',m:'c',f:1.2,on:'tD,'+A+',tL',r:[50,70,40],d:[50,44,92,0],l:[50,34,22]},
{n:'Data besar',m:'s',f:1.7,on:'tJ,tE,tW,tR,tL',r:[50,74,38],d:[50,28,80,0],l:[50,92,26]},
{n:'Pemisahan KM',m:'k',f:1.2,on:'tL',r:[50,50,40],d:[50,48,88,0],l:[50,72,26]},
{n:'Struk lari',m:'r',f:1,on:A+',tD,tR,tL',r:[50,24,46],d:[50,58,72,0],l:[50,90,22]},
{n:'Finisher',m:'m',f:1.1,on:'tW,tV,tL',r:[50,30,40],d:[50,58,70,0],l:[50,90,24]}];
let TR=[],D={jarak:27.5,detik:7320,waktu:'2:02:00',elev:125,kcal:0,nama:'Contoh'},R=[],EM=363,tpl=0,aktif='rute',P={};
const on=id=>$(id).checked,fm=s=>{const t=Math.round(s);return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')};
const hav=(a,b)=>{const r=Math.PI/180,x=Math.sin((b.lat-a.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((b.lon-a.lon)*r/2)**2;return 12742*Math.asin(Math.sqrt(x))};
function splits(){const tr=TR.filter(p=>p.t>0);if(tr.length<2)return[];const o=[];let d=0,k=1,tk=tr[0].t;
  for(let i=1;i<tr.length;i++){const a=tr[i-1],b=tr[i],g=hav(a,b);if(g<=0)continue;while(d+g>=k){const tt=a.t+(b.t-a.t)*(k-d)/g;o.push([String(k),(tt-tk)/1000]);tk=tt;k++}d+=g}
  const rest=d-(k-1);if(rest>=.05)o.push([c1(rest,1),(tr[tr.length-1].t-tk)/1000/rest]);return o}
function muat(){const d=LS('last364'),tr=LS('track364')||[];TR=tr.map(p=>({lat:p.lat,lon:p.lon??p.lng,t:+p.t||0}));
  if(d&&d.jarak){D=d;EM=tr.reduce((m,p)=>p.ele!=null&&isFinite(p.ele)?Math.max(m===null?-1e9:m,p.ele):m,null);$('info').textContent='Data: '+d.nama+' • '+(+d.jarak).toFixed(2)+' km • '+d.waktu}
  else{EM=363;$('info').textContent='Memakai data contoh. Pilih aktivitas dari Riwayat untuk data asli.'}
  R=tr.map(p=>({lat:p.lat,lon:p.lon??p.lng})).filter(p=>isFinite(p.lat)&&isFinite(p.lon))}
function svgRute(col){if(R.length<6)R=[0,1,2,3,4,5,6].map(i=>({lat:i*.001+(i%2)*.0004,lon:i*.0012}));
  const k=Math.max(1,Math.floor(R.length/300)),pts=R.filter((_,i)=>i%k===0),cs=Math.cos(pts[0].lat*Math.PI/180),la=pts.map(p=>p.lat),lo=pts.map(p=>p.lon*cs);
  const a=Math.min(...la),A=Math.max(...la),o=Math.min(...lo),O=Math.max(...lo),s=Math.min(280/((O-o)||1e-9),360/((A-a)||1e-9)),w=(O-o)*s+20,h=(A-a)*s+20,X=p=>((p.lon*cs-o)*s+10).toFixed(1),Y=p=>((A-p.lat)*s+10).toFixed(1),f=pts[0],l=pts[pts.length-1];
  return `<svg viewBox="0 0 ${w.toFixed(0)} ${h.toFixed(0)}"><polyline points="${pts.map(p=>X(p)+','+Y(p)).join(' ')}" fill="none" stroke="${col}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>${on('tT')?`<circle cx="${X(f)}" cy="${Y(f)}" r="8" fill="#FFD700" stroke="#fff" stroke-width="2"/><circle cx="${X(l)}" cy="${Y(l)}" r="9" fill="#FF5252" stroke="#fff" stroke-width="2"/>`:''}</svg>`}
function dataHTML(m,L){
  const row=([l,v])=>`<div class="s"><small>${l}</small><b>${v}</b></div>`,dot=([l,v])=>`<div class="t"><span>${l}</span><i></i><b>${v}</b></div>`;
  if(m==='t')return L.map(dot).join('');
  if(m==='c')return '<div class="cw">'+L.map(([l,v])=>`<span class="c">${l==='Tanggal'?'':l+' '}${v}</span>`).join('')+'</div>';
  if(m==='v'){const o=['tJ','tV','tE','tM','tW','tP'],q=L.slice().sort((a,b)=>o.indexOf(a[2])-o.indexOf(b[2])),g=[];for(let i=0;i<q.length;i+=2)g.push(q.slice(i,i+2));
    return '<div class="v">'+g.map(x=>'<div>'+x.map(([l,v])=>`<p><small>${l}</small><b>${v}</b></p>`).join('')+'</div>').join('')+'</div>'}
  if(m==='k'){const S=splits();if(!S.length)return '<div class="ks"><h3>Pemisahan KM</h3><p style="font-size:.6em">Butuh data waktu GPS: rekam lewat aplikasi atau pakai GPX bertanda waktu.</p></div>';
    const mx=Math.max(...S.map(x=>x[1])),mn=Math.min(...S.map(x=>x[1]));
    return '<div class="ks"><h3>Pemisahan KM</h3>'+S.slice(0,14).map(([l,t])=>`<div class="kr"><span>${l}</span><div class="kb"><i style="width:${mx>mn?25+75*(mx-t)/(mx-mn):100}%"></i></div><b>${fm(t)}</b></div>`).join('')+'</div>'}
  if(m==='r')return `<div class="rc"><b class="rt">MOVE 364 • STRUK LARI</b><div class="rd">${esc(D.tgl||'')}</div>${L.map(dot).join('')}<div class="rd">TERIMA KASIH SUDAH BERGERAK</div></div>`;
  if(m==='m')return `<div style="text-align:center"><img src="assets/medali.png" style="width:34%" alt=""><div class="s"><small>SELESAI</small><b style="font-size:2.4em">${c1(D.jarak)} km</b></div>${L.filter(x=>x[2]!=='tJ').map(row).join('')}</div>`;
  return L.map(row).join('')}
const fit=()=>{$('L_data').style.fontSize=$('prev').clientWidth/22*TPL[tpl].f+'px'};
function isi(){$('L_rute').innerHTML=on('tR')?svgRute($('cRute').value):'';$('L_logo').style.display=on('tL')?'block':'none';
  $('L_data').innerHTML=dataHTML(TPL[tpl].m,ROWS.filter(r=>r[2]&&on(r[1])).map(r=>[r[0],esc(r[2](D)),r[1]]));$('L_data').style.color=$('cTeks').value;$('L_data').style.setProperty('--bar',$('cRute').value);fit()}
function pos(){['rute','data','logo'].forEach(k=>{const e=$('L_'+k),p=P[k];e.style.left=p.x+'%';e.style.top=p.y+'%';e.style.width=p.w+'%';e.style.transform=`translate(-50%,-50%) rotate(${p.r}deg)`;e.classList.toggle('on',k===aktif)});
  $('sUkuran').value=P[aktif].w;$('sPutar').value=P[aktif].r;document.querySelectorAll('[data-l]').forEach(b=>b.style.background=b.dataset.l===aktif?'#00E676':'')}
function setTpl(i){tpl=(i+TPL.length)%TPL.length;const t=TPL[tpl],on_=t.on.split(',');
  P={rute:{x:t.r[0],y:t.r[1],w:t.r[2],r:0},data:{x:t.d[0],y:t.d[1],w:t.d[2],r:t.d[3]},logo:{x:t.l[0],y:t.l[1],w:t.l[2],r:0}};
  ROWS.forEach(r=>$(r[1]).checked=on_.includes(r[1]));$('cRute').value='#FC5200';$('cTeks').value='#ffffff';
  $('tplNama').textContent=(tpl+1)+'/'+TPL.length+' '+t.n;isi();pos()}
function drag(k){const el=$('L_'+k),pv=$('prev');let g=null;
  el.onpointerdown=e=>{aktif=k;g={x:e.clientX,y:e.clientY,px:P[k].x,py:P[k].y};el.setPointerCapture(e.pointerId);pos()};
  el.onpointermove=e=>{if(!g)return;const r=pv.getBoundingClientRect();P[k].x=Math.max(0,Math.min(100,g.px+(e.clientX-g.x)/r.width*100));P[k].y=Math.max(0,Math.min(100,g.py+(e.clientY-g.y)/r.height*100));pos()};
  el.onpointerup=()=>g=null}
function unduh(){const pv=$('prev');pv.classList.add('ex');$('status').textContent='Membuat PNG…';
  html2canvas(pv,{backgroundColor:null,useCORS:true,scale:1080/pv.clientWidth}).then(c=>{const a=document.createElement('a');a.href=c.toDataURL('image/png');a.download='MOVE364-STORY-'+Date.now()+'.png';a.click();$('status').textContent='Tersimpan ('+c.width+'×'+c.height+'), cek folder unduhan.'}).catch(()=>$('status').textContent='Gagal membuat PNG (html2canvas belum termuat, buka sekali saat online).').finally(()=>pv.classList.remove('ex'))}
$('tg').innerHTML=ROWS.map(r=>`<label>${r[0]}<input type="checkbox" id="${r[1]}"></label>`).join('');
$('tg').onchange=isi;$('cRute').oninput=$('cTeks').oninput=isi;document.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>{aktif=b.dataset.l;pos()});
$('rasio').onchange=e=>{$('prev').style.aspectRatio=e.target.value;fit()};addEventListener('resize',fit);
$('sUkuran').oninput=e=>{P[aktif].w=+e.target.value;pos()};$('sPutar').oninput=e=>{P[aktif].r=+e.target.value;pos()};
$('bReset').onclick=()=>setTpl(tpl);$('bPrev').onclick=()=>setTpl(tpl-1);$('bNext').onclick=()=>setTpl(tpl+1);
$('bFoto').onclick=()=>$('fFoto').click();$('fFoto').onchange=e=>{const f=e.target.files[0];if(f){$('prev').style.backgroundImage='url('+URL.createObjectURL(f)+')';$('prev').classList.add('foto');$('status').textContent='Foto jadi latar.'}};
$('bTerakhir').onclick=()=>{muat();isi();$('status').textContent='Data terakhir dipakai.'};$('bUnduh').onclick=unduh;
['rute','data','logo'].forEach(drag);muat();setTpl(0);
