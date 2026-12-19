// MOVE 364 - studio.js v60 (posisi tidak ke-reset, rute proporsional, PNG transparan)
'use strict';
const $=id=>document.getElementById(id),LS=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}};
const TPL=[{n:'Rute + titik',r:[50,35,70],d:[50,68,80],l:[50,88,18],f:1},{n:'Rute + data besar',r:[50,30,85],d:[50,70,90],l:[50,90,14],f:1.3},{n:'Data penuh',r:[50,25,60],d:[50,60,90],l:[50,88,18],f:1.5},{n:'Minimalis',r:[50,40,70],d:[50,75,70],l:[50,92,12],f:.9},{n:'Logo besar',r:[50,30,60],d:[50,65,80],l:[50,85,30],f:1}];
const ROWS=[['Jarak','tJ',d=>(+d.jarak).toFixed(2)+' km'],['Waktu','tW',d=>d.waktu],['Pace','tP',d=>d.pace+' /km'],['Elevasi','tE',d=>(d.elev||0)+' m'],['Kalori','tK',d=>(d.kcal||0)+' kkal'],['Rute','tR',null],['Logo','tL',null]];
let D={jarak:10.87,waktu:'51:22',pace:"4'44",elev:192,kcal:0,nama:'Contoh'},R=[],tpl=0,aktif='rute',P={};
function muat(){const d=LS('last364');if(d&&d.jarak){D=d;$('info').textContent='Data: '+d.nama+' • '+(+d.jarak).toFixed(2)+' km • '+d.waktu}else $('info').textContent='Memakai data contoh. Pilih aktivitas dari Riwayat untuk data asli.';
  R=(LS('track364')||[]).map(p=>({lat:p.lat,lon:p.lon??p.lng})).filter(p=>isFinite(p.lat)&&isFinite(p.lon))}
function svgRute(){if(R.length<6)R=[0,1,2,3,4,5,6].map(i=>({lat:i*.001+(i%2)*.0004,lon:i*.0012}));
  const k=Math.max(1,Math.floor(R.length/300)),pts=R.filter((_,i)=>i%k===0),cs=Math.cos(pts[0].lat*Math.PI/180),la=pts.map(p=>p.lat),lo=pts.map(p=>p.lon*cs);
  const a=Math.min(...la),A=Math.max(...la),o=Math.min(...lo),O=Math.max(...lo),s=Math.min(280/((O-o)||1e-9),180/((A-a)||1e-9)),w=(O-o)*s+20,h=(A-a)*s+20,X=p=>((p.lon*cs-o)*s+10).toFixed(1),Y=p=>((A-p.lat)*s+10).toFixed(1);
  const f=pts[0],l=pts[pts.length-1];
  return `<svg viewBox="0 0 ${w.toFixed(0)} ${h.toFixed(0)}"><polyline points="${pts.map(p=>X(p)+','+Y(p)).join(' ')}" fill="none" stroke="#00E676" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${X(f)}" cy="${Y(f)}" r="7" fill="#FFD700" stroke="#fff" stroke-width="2"/><circle cx="${X(l)}" cy="${Y(l)}" r="8" fill="#FF5252" stroke="#fff" stroke-width="2"/></svg>`}
const on=id=>$(id).checked;
function isi(){$('L_rute').innerHTML=on('tR')?svgRute():'';$('L_logo').style.display=on('tL')?'block':'none';
  $('L_data').innerHTML=ROWS.filter(r=>r[2]&&on(r[1])).map(r=>`<div><span>${r[0]}</span><b>${r[2](D)}</b></div>`).join('');$('L_data').style.fontSize=(16*TPL[tpl].f)+'px'}
function pos(){['rute','data','logo'].forEach(k=>{const e=$('L_'+k),p=P[k];e.style.left=p.x+'%';e.style.top=p.y+'%';e.style.width=p.w+'%';e.style.transform=`translate(-50%,-50%) rotate(${p.r}deg)`;e.classList.toggle('on',k===aktif)});
  $('sUkuran').value=P[aktif].w;$('sPutar').value=P[aktif].r;document.querySelectorAll('[data-l]').forEach(b=>b.style.background=b.dataset.l===aktif?'#00E676':'')}
function setTpl(i){tpl=(i+TPL.length)%TPL.length;const t=TPL[tpl];P={rute:{x:t.r[0],y:t.r[1],w:t.r[2],r:0},data:{x:t.d[0],y:t.d[1],w:t.d[2],r:0},logo:{x:t.l[0],y:t.l[1],w:t.l[2],r:0}};$('tplNama').textContent=(tpl+1)+'/'+TPL.length+' '+t.n;isi();pos()}
function drag(k){const el=$('L_'+k),pv=$('prev');let g=null;
  el.onpointerdown=e=>{aktif=k;g={x:e.clientX,y:e.clientY,px:P[k].x,py:P[k].y};el.setPointerCapture(e.pointerId);pos()};
  el.onpointermove=e=>{if(!g)return;const r=pv.getBoundingClientRect();P[k].x=Math.max(0,Math.min(100,g.px+(e.clientX-g.x)/r.width*100));P[k].y=Math.max(0,Math.min(100,g.py+(e.clientY-g.y)/r.height*100));pos()};
  el.onpointerup=()=>g=null}
function unduh(){const pv=$('prev');pv.classList.add('ex');$('status').textContent='Membuat PNG…';
  html2canvas(pv,{backgroundColor:null,useCORS:true,scale:2}).then(c=>{const a=document.createElement('a');a.href=c.toDataURL('image/png');a.download='MOVE364-FOTO-'+Date.now()+'.png';a.click();$('status').textContent='Tersimpan, cek folder unduhan.'}).catch(()=>$('status').textContent='Gagal membuat PNG (html2canvas belum termuat, coba online sekali).').finally(()=>pv.classList.remove('ex'))}
$('tg').innerHTML=ROWS.map(r=>`<label>${r[0]}<input type="checkbox" id="${r[1]}" checked></label>`).join('');
$('tg').onchange=isi;document.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>{aktif=b.dataset.l;pos()});
$('sUkuran').oninput=e=>{P[aktif].w=+e.target.value;pos()};$('sPutar').oninput=e=>{P[aktif].r=+e.target.value;pos()};
$('bReset').onclick=()=>setTpl(tpl);$('bPrev').onclick=()=>setTpl(tpl-1);$('bNext').onclick=()=>setTpl(tpl+1);
$('bFoto').onclick=()=>$('fFoto').click();$('fFoto').onchange=e=>{const f=e.target.files[0];if(f){$('prev').style.backgroundImage='url('+URL.createObjectURL(f)+')';$('status').textContent='Foto jadi latar.'}};
$('bTerakhir').onclick=()=>{muat();isi();$('status').textContent='Data terakhir dipakai.'};$('bUnduh').onclick=unduh;
['rute','data','logo'].forEach(drag);muat();setTpl(0);
