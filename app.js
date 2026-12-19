// MOVE 364 - app.js v60 (rombak: IndexedDB, peta offline nyata, GPS lebih akurat)
'use strict';
const $=id=>document.getElementById(id),Q=s=>document.querySelectorAll(s);
const TILE='https://tile.openstreetmap.org/{z}/{x}/{y}.png',TILE_MAX=1200,ZMIN=12,ZMAX=16; // ganti TILE ke penyedia yang mengizinkan unduh massal
const KCAL={lari:1.0,jalan:0.55,sepeda:0.3}; // kkal per kg per km
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LS={get:(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}},set:(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}}};
const toast=m=>{const t=document.createElement('div');t.className='toast';t.textContent=m;document.body.appendChild(t);setTimeout(()=>t.remove(),3200)};
// ---- IndexedDB
const db=new Promise((ok,no)=>{const r=indexedDB.open('move364',1);r.onupgradeneeded=()=>r.result.createObjectStore('act',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const tx=async(m,f)=>{const d=await db;return new Promise((ok,no)=>{const t=d.transaction('act',m),q=f(t.objectStore('act'));t.oncomplete=()=>ok(q&&q.result);t.onerror=()=>no(t.error)})};
const getAll=()=>tx('readonly',s=>s.getAll()),put=a=>tx('readwrite',s=>s.put(a)),del=id=>tx('readwrite',s=>s.delete(id));
// ---- util
const hav=(a,b)=>{const R=6371,r=Math.PI/180,dA=(b.lat-a.lat)*r,dO=(b.lon-a.lon)*r,h=Math.sin(dA/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dO/2)**2;return 2*R*Math.asin(Math.sqrt(h))};
const fmtT=s=>{s=Math.round(s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60);return(h?h+':'+String(m).padStart(2,'0'):String(m).padStart(2,'0'))+':'+String(s%60).padStart(2,'0')};
const pace=(km,s)=>{if(km<0.01)return'-';const t=Math.round(s/km);return Math.floor(t/60)+"'"+String(t%60).padStart(2,'0')};
const ringkas=(t,max=1500)=>{if(t.length<=max)return t;const k=t.length/max,o=[];for(let i=0;i<max;i++)o.push(t[Math.floor(i*k)]);o[max-1]=t[t.length-1];return o};
const elevGain=tr=>{let g=0,l=null;for(const p of tr){if(p.ele==null||isNaN(p.ele))continue;if(l==null){l=p.ele;continue}if(Math.abs(p.ele-l)>=3){if(p.ele>l)g+=p.ele-l;l=p.ele}}return Math.round(g)};
const berat=()=>Math.max(30,Math.min(200,+$('inBerat').value||65));
const sha=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(b=>b.toString(16).padStart(2,'0')).join('');
// ---- state
let USER=LS.get('user364',''),map,mUser,poly,pickM,pickC,saveC,pickMode=false,pick=null,radius=2,wake,mapR,kmLayer;
const S={mode:'lari',run:false,pause:false,track:[],acc:0,seg:0,dist:0,km:0};
const nama=()=>USER||$('inUsername').value.trim();
const ms=()=>S.acc+(S.run&&!S.pause?Date.now()-S.seg:0);
const ikon=(f,w,ay)=>L.divIcon({className:'',html:`<img src="assets/${f}.png" style="width:${w}px;height:${w}px;object-fit:contain" alt="">`,iconSize:[w,w],iconAnchor:[w/2,ay]});
const ikonMode=()=>L.divIcon({className:'',html:`<img src="assets/${S.mode}.png" style="width:38px;height:38px;border-radius:50%;background:#fff;border:2px solid #0C3626;padding:2px" alt="">`,iconSize:[38,38],iconAnchor:[19,19]});
function showPage(id,b){Q('.page').forEach(p=>p.classList.toggle('active',p.id===id));Q('.navBottom button[data-p]').forEach(x=>x.classList.toggle('on',x===b));if(id==='pageBeranda')setTimeout(()=>map.invalidateSize(),200);if(id==='pageRiwayat')renderRiwayat()}
// ---- tracking
function kecepatan(){const n=S.track.length;if(n<2)return 0;const b=S.track[n-1];let a=S.track[n-2];for(let i=n-2;i>=0&&b.t-S.track[i].t<=10000;i--)a=S.track[i];const dt=(b.t-a.t)/1000;return dt>0?hav(a,b)/dt*3600:0}
function hud(){const sp=S.run&&!S.pause?kecepatan():0;$('hJarak').textContent=S.dist.toFixed(2);$('hWaktu').textContent=fmtT(ms()/1000);$('hKalori').textContent=Math.round(S.dist*KCAL[S.mode]*berat());$('hSpeed').textContent=sp.toFixed(1);$('hPace').textContent=sp>1?'Pace '+pace(1,3600/sp)+' /km':'Pace -'}
function ui(){const b=$('btnMulai');b.textContent=!S.run?'▶ MULAI':S.pause?'▶ LANJUT':'⏸ JEDA';$('btnStop').style.display=S.run?'block':'none'}
async function wl(on){try{if(on&&'wakeLock' in navigator)wake=await navigator.wakeLock.request('screen');else if(wake){wake.release();wake=null}}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&S.run&&!S.pause)wl(true)});
function mulai(){
  if(!S.run){if(!nama())return toast('Isi username dulu!');Object.assign(S,{run:true,pause:false,track:[],acc:0,dist:0,km:0,seg:Date.now()});poly.setLatLngs([]);kmLayer.clearLayers();wl(true)}
  else if(!S.pause){S.acc+=Date.now()-S.seg;S.pause=true;wl(false);simpanDraft()}
  else{S.pause=false;S.seg=Date.now();wl(true)}
  ui();hud()}
const simpanDraft=()=>LS.set('draft364',{mode:S.mode,track:S.track,acc:ms(),dist:S.dist,km:S.km,user:nama()});
function tandaKM(p,label){L.marker([p.lat,p.lon],{icon:ikon('pin-km',32,32)}).addTo(kmLayer).bindTooltip(label)}
function onGPS(pos){
  const c=pos.coords,p={lat:c.latitude,lon:c.longitude,ele:c.altitude,t:Date.now()};
  if(c.accuracy>30){$('statusGPS').textContent='GPS: sinyal lemah ('+Math.round(c.accuracy)+' m), diam dulu…';return}
  if(!mUser){mUser=L.marker([p.lat,p.lon],{icon:ikonMode()}).addTo(map);map.setView([p.lat,p.lon],16)}else mUser.setLatLng([p.lat,p.lon]);
  $('statusGPS').textContent='GPS: '+p.lat.toFixed(5)+', '+p.lon.toFixed(5)+' • akurasi '+Math.round(c.accuracy)+' m';
  if(!S.run||S.pause)return;
  const l=S.track[S.track.length-1];
  if(l){const d=hav(l,p)*1000,dt=(p.t-l.t)/1000;if(d<2||(dt>0&&d/dt>15))return;S.dist+=d/1000}
  S.track.push(p);poly.setLatLngs(S.track.map(q=>[q.lat,q.lon]));
  while(S.dist>=S.km+1){S.km++;tandaKM(p,S.km+' km');toast('🏁 '+S.km+' km • '+fmtT(ms()/1000));navigator.vibrate&&navigator.vibrate(200)}
  if(S.track.length%10===0)simpanDraft();hud()}
async function stop(){
  if(!S.run)return;const acc=ms();S.run=false;S.pause=false;wl(false);localStorage.removeItem('draft364');ui();
  if(S.track.length<2||S.dist<0.01){toast('Terlalu pendek, tidak disimpan');return}
  const tr=ringkas(S.track).map(p=>({lat:p.lat,lng:p.lon,lon:p.lon,ele:p.ele,t:p.t})),s=acc/1000;
  const a={id:Date.now(),user:nama(),nama:nama(),mode:S.mode,tgl:new Date().toLocaleString('id-ID'),jarak:+S.dist.toFixed(3),detik:Math.round(s),waktu:fmtT(s),pace:pace(S.dist,s),kcal:Math.round(S.dist*KCAL[S.mode]*berat()),elev:elevGain(S.track),track:tr};
  await put(a);const e=S.track[S.track.length-1];L.marker([e.lat,e.lon],{icon:ikon('pin-finish',38,38)}).addTo(kmLayer);renderRiwayat();selesai(a)}
function selesai(a){openModal(`<div style="text-align:center"><img src="assets/medali.png" width="72" alt=""><div class="judul" style="margin-top:8px">Aktivitas selesai</div><p>${a.jarak.toFixed(2)} km • ${a.waktu} • pace ${a.pace} /km</p><p class="kecil">${a.kcal} kkal • naik ${a.elev} m</p></div><div class="row" style="margin-top:12px"><button class="btnGold" data-act="studio" data-id="${a.id}">Studio foto</button><button class="btn" data-act="video" data-id="${a.id}">Video</button><button class="btn2" data-act="tutup">Tutup</button></div>`)}
// ---- modal & riwayat
function openModal(h){$('modalBody').innerHTML=h;$('modal').classList.add('on')}
function closeModal(){$('modal').classList.remove('on');if(mapR){mapR.remove();mapR=null}}
async function renderRiwayat(){
  const u=nama(),arr=u?(await getAll()).filter(a=>a.user===u).sort((a,b)=>b.id-a.id):[];
  const km=arr.reduce((s,a)=>s+a.jarak,0),dt=arr.reduce((s,a)=>s+(a.detik||0),0),best=arr.reduce((m,a)=>Math.max(m,a.jarak),0);
  $('stat').innerHTML=arr.length?`<div class="hud" style="margin:0 0 10px"><div><b>${arr.length}</b><span>AKTIVITAS</span></div><div><b>${km.toFixed(1)}</b><span>TOTAL KM</span></div><div><b>${best.toFixed(1)}</b><span>TERJAUH</span></div><div><b>${fmtT(dt)}</b><span>TOTAL WAKTU</span></div></div>`:'';
  $('listRiwayat').innerHTML=!u?'Isi username atau login dulu.':arr.length?arr.map(a=>`<div class="item"><b>${esc(a.nama||'Aktivitas')}</b> • ${esc(a.mode.toUpperCase())}<br><b>${(+a.jarak).toFixed(2)} km</b> • ${esc(a.waktu)} • pace ${esc(a.pace)}<br>${a.kcal?a.kcal+' kkal • ':''}naik ${a.elev||0} m • ${esc(a.tgl)}<div class="act"><button data-act="rute" data-id="${a.id}">Lihat rute</button><button data-act="studio" data-id="${a.id}">Studio</button><button data-act="video" data-id="${a.id}">Video</button><button data-act="gpx" data-id="${a.id}">GPX</button><button data-act="del" data-id="${a.id}">Hapus</button></div></div>`).join(''):'Belum ada riwayat.'}
const cari1=async id=>(await getAll()).find(a=>a.id==id);
async function aksi(act,id){
  if(act==='tutup')return closeModal();
  const a=id?await cari1(id):null;if(id&&!a)return;
  if(act==='del'){if(confirm('Hapus aktivitas ini?')){await del(a.id);renderRiwayat()}}
  if(act==='gpx')gpx(a);
  if(act==='studio'||act==='video'){const{track,...info}=a;if(!LS.set('last364',info)||!LS.set('track364',track))return toast('Penyimpanan penuh');location.href=act==='studio'?'studio.html':'video.html'}
  if(act==='rute'){openModal(`<div class="judul">${esc(a.nama)} • ${(+a.jarak).toFixed(2)} km</div><div id="mapRute"></div><button class="btn2" style="width:100%" data-act="tutup">Tutup</button>`);
    mapR=L.map('mapRute');L.tileLayer(TILE,{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(mapR);
    const pts=a.track.map(p=>[p.lat,p.lon??p.lng]);const pl=L.polyline(pts,{color:'#00E676',weight:5}).addTo(mapR);mapR.fitBounds(pl.getBounds(),{padding:[20,20]});
    L.marker(pts[0],{icon:ikon('pin-start',36,36)}).addTo(mapR);L.marker(pts[pts.length-1],{icon:ikon('pin-finish',36,36)}).addTo(mapR);
    let d=0,k=1;for(let i=1;i<a.track.length;i++){d+=hav({lat:a.track[i-1].lat,lon:a.track[i-1].lon??a.track[i-1].lng},{lat:a.track[i].lat,lon:a.track[i].lon??a.track[i].lng});while(d>=k){L.marker(pts[i],{icon:ikon('pin-km',28,28)}).addTo(mapR).bindTooltip(k+' km');k++}}
    setTimeout(()=>mapR&&mapR.invalidateSize(),150)}}
function gpx(a){const s=`<?xml version="1.0"?><gpx version="1.1" creator="MOVE 364" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>${esc(a.nama)}</name><trkseg>${a.track.map(p=>`<trkpt lat="${p.lat}" lon="${p.lon??p.lng}">${p.ele!=null?`<ele>${p.ele}</ele>`:''}${p.t?`<time>${new Date(p.t).toISOString()}</time>`:''}</trkpt>`).join('')}</trkseg></trk></gpx>`;const u=URL.createObjectURL(new Blob([s],{type:'application/gpx+xml'})),l=document.createElement('a');l.href=u;l.download='MOVE364-'+a.id+'.gpx';l.click();setTimeout(()=>URL.revokeObjectURL(u),5000)}
function impor(e){
  const f=e.target.files[0];e.target.value='';if(!f)return;if(!nama())return toast('Isi username dulu');
  const r=new FileReader();r.onload=async()=>{try{
    const x=new DOMParser().parseFromString(r.result,'text/xml'),P=[...x.getElementsByTagName('trkpt')];
    const tr=P.map(p=>{const e=p.getElementsByTagName('ele')[0],t=p.getElementsByTagName('time')[0],lat=+p.getAttribute('lat'),lon=+p.getAttribute('lon');return{lat,lng:lon,lon,ele:e?+e.textContent:null,t:t?Date.parse(t.textContent)||0:0}}).filter(p=>isFinite(p.lat)&&isFinite(p.lon));
    if(tr.length<2)return toast('GPX tidak punya titik rute');
    let d=0;for(let i=1;i<tr.length;i++)d+=hav(tr[i-1],tr[i]);
    let s=(tr[tr.length-1].t-tr[0].t)/1000,est=false;if(!(s>=1)){s=d/10*3600;est=true}
    const a={id:Date.now(),user:nama(),nama:f.name.replace(/\.gpx$/i,''),mode:S.mode,tgl:new Date(tr[0].t||Date.now()).toLocaleString('id-ID'),jarak:+d.toFixed(3),detik:Math.round(s),waktu:fmtT(s),pace:pace(d,s),kcal:Math.round(d*KCAL[S.mode]*berat()),elev:elevGain(tr),track:ringkas(tr)};
    await put(a);renderRiwayat();toast('Masuk riwayat: '+a.jarak.toFixed(2)+' km'+(est?' (durasi diperkirakan)':''))}catch(err){toast('Gagal membaca GPX')}};
  r.readAsText(f)}
// ---- peta offline
function gambar(){if(pickM)map.removeLayer(pickM);if(pickC)map.removeLayer(pickC);if(!pick)return;
  pickM=L.marker([pick.lat,pick.lng],{icon:ikon('pin-start',38,38)}).addTo(map).bindPopup('Start di sini').openPopup();
  pickC=L.circle([pick.lat,pick.lng],{radius:radius*1000,color:'#FFD700',fillOpacity:.15}).addTo(map);
  $('txtPick').textContent=pick.lat.toFixed(5)+', '+pick.lng.toFixed(5)+' • radius '+radius+' km'}
async function cari(){const q=$('inCari').value.trim();if(!q)return;try{const r=await(await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q='+encodeURIComponent(q))).json();if(!r.length)return toast('Tempat tidak ketemu');pick={lat:+r[0].lat,lng:+r[0].lon};map.setView(pick,14);gambar()}catch(e){toast('Cari tempat butuh internet')}}
const lon2x=(l,n)=>Math.floor((l+180)/360*n),lat2y=(a,n)=>{const r=a*Math.PI/180;return Math.floor((1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*n)};
function daftarTile(c,r,zm){const o=[],dA=r/111.32,dO=r/(111.32*Math.cos(c.lat*Math.PI/180));for(let z=ZMIN;z<=zm;z++){const n=2**z,x0=lon2x(c.lng-dO,n),x1=lon2x(c.lng+dO,n),y0=lat2y(Math.min(85,c.lat+dA),n),y1=lat2y(Math.max(-85,c.lat-dA),n);for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)o.push([z,x,y])}return o}
async function simpanPeta(){
  if(!pick)return toast('Pilih area dulu!');if(!navigator.onLine)return toast('Unduh peta butuh internet');if(!('caches' in window))return toast('Browser tidak mendukung penyimpanan offline');
  let zm=ZMAX;while(zm>ZMIN&&daftarTile(pick,radius,zm).length>TILE_MAX)zm--;const l=daftarTile(pick,radius,zm),c=await caches.open('tiles364');let i=0,gagal=0;$('btnSimpan').disabled=true;
  const w=async()=>{while(i<l.length){const[z,x,y]=l[i++],u=TILE.replace('{z}',z).replace('{x}',x).replace('{y}',y);try{if(!await c.match(u)){const r=await fetch(u);if(!r.ok)throw 0;await c.put(u,r)}}catch(e){gagal++}$('bar').style.width=Math.round(i/l.length*100)+'%';$('statusPeta').textContent='Mengunduh '+Math.min(i,l.length)+'/'+l.length+' tile…'}};
  await Promise.all([w(),w(),w(),w(),w(),w()]);$('btnSimpan').disabled=false;
  LS.set('peta364',{lat:pick.lat,lon:pick.lng,radius,zmax:zm,n:l.length,gagal});tampilPeta();
  toast(gagal?'Selesai, '+gagal+' tile gagal. Coba lagi.':'Peta offline tersimpan')}
function tampilPeta(){const s=LS.get('peta364',null);if(!s)return $('statusPeta').textContent='Peta offline: belum disimpan.';
  $('statusPeta').textContent='✅ Peta offline: radius '+s.radius+' km, zoom '+ZMIN+'–'+(s.zmax||'?')+(s.n?', '+s.n+' tile':'')+(s.gagal?' ('+s.gagal+' gagal)':'');
  if(saveC)map.removeLayer(saveC);saveC=L.circle([s.lat,s.lon],{radius:s.radius*1000,color:'#00E676',dashArray:'6',fill:false}).addTo(map)}
// ---- login
async function login(){
  const u=$('loginUsername').value.trim(),p=$('loginPIN').value;if(!u||!/^\d{4}$/.test(p))return toast('Isi username dan PIN 4 angka');
  const us=LS.get('users364',{});
  if(us[u]){if(us[u].h!==await sha(us[u].s+p))return toast('PIN salah')}
  else{const s=[...crypto.getRandomValues(new Uint32Array(2))].join('');us[u]={s,h:await sha(s+p)};LS.set('users364',us);toast('Akun baru dibuat')}
  USER=u;LS.set('user364',u);$('inUsername').value=u;$('loginPIN').value='';$('statusLogin').textContent='Login sebagai: '+u;renderRiwayat()}
// ---- init
async function migrasi(){if(LS.get('mig364',0))return;for(const k of Object.keys(localStorage).filter(k=>k.startsWith('riwayat364_'))){const u=k.slice(11);for(const d of LS.get(k,[]))await put({...d,id:Date.now()+(Math.random()*1e6|0),user:u,jarak:+d.jarak||0,detik:0,elev:d.elev||0,track:(d.track||[]).map(p=>({lat:p.lat,lng:p.lng??p.lon,lon:p.lng??p.lon,ele:null,t:0}))})}LS.set('mig364',1)}
function init(){
  map=L.map('map').setView([-7.327,108.22],14);L.tileLayer(TILE,{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(map);
  poly=L.polyline([],{color:'#00E676',weight:5}).addTo(map);kmLayer=L.layerGroup().addTo(map);
  map.on('click',e=>{if(!pickMode)return;pick=e.latlng;gambar()});
  if(navigator.geolocation)navigator.geolocation.watchPosition(onGPS,()=>{$('statusGPS').textContent='GPS: izin lokasi ditolak atau tidak tersedia'},{enableHighAccuracy:true,maximumAge:1000,timeout:15000});
  Q('.navBottom button[data-p]').forEach(b=>b.onclick=()=>showPage(b.dataset.p,b));
  Q('.modeBtn').forEach(b=>b.onclick=()=>{S.mode=b.dataset.m;Q('.modeBtn').forEach(x=>x.classList.toggle('on',x===b));if(mUser)mUser.setIcon(ikonMode())});
  $('btnMulai').onclick=mulai;$('btnStop').onclick=stop;$('btnVideo').onclick=()=>location.href='video.html?live=1';
  $('btnTandai').onclick=()=>{const p=S.track[S.track.length-1];if(!p)return toast('Belum ada titik GPS');tandaKM(p,'Manual • '+S.dist.toFixed(2)+' km');toast('Titik ditandai')};
  $('btnPusat').onclick=()=>mUser&&map.setView(mUser.getLatLng(),16);
  $('btnPick').onclick=()=>{pickMode=!pickMode;$('btnPick').textContent=pickMode?'✕ Batal pilih':'Pilih area'};
  $('btnLokasi').onclick=()=>{if(!mUser)return toast('Lokasi belum ditemukan');const l=mUser.getLatLng();pick={lat:l.lat,lng:l.lng};map.setView(l,14);gambar()};
  $('btnHapusArea').onclick=()=>{pick=null;gambar();$('txtPick').textContent='Belum dipilih.'};
  $('sliderRadius').oninput=e=>{radius=+e.target.value;$('txtRadius').textContent=radius+' km';gambar()};
  $('btnCari').onclick=cari;$('inCari').onkeydown=e=>e.key==='Enter'&&cari();
  $('btnSimpan').onclick=simpanPeta;
  $('btnBersih').onclick=async()=>{if(!confirm('Hapus semua peta offline?'))return;await caches.delete('tiles364');localStorage.removeItem('peta364');if(saveC)map.removeLayer(saveC);$('bar').style.width='0';tampilPeta()};
  $('btnLogin').onclick=login;$('btnLogout').onclick=()=>{USER='';localStorage.removeItem('user364');$('statusLogin').textContent='Belum login.';renderRiwayat()};
  $('fileGPX').onchange=impor;
  $('btnHapusSemua').onclick=async()=>{if(!confirm('Hapus semua riwayat '+nama()+'?'))return;for(const a of(await getAll()).filter(a=>a.user===nama()))await del(a.id);renderRiwayat()};
  document.body.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b)aksi(b.dataset.act,b.dataset.id)});
  $('modal').onclick=e=>{if(e.target.id==='modal')closeModal()};
  $('inBerat').value=LS.get('berat364',65);$('inBerat').onchange=()=>LS.set('berat364',berat());
  const net=()=>{$('net').textContent=navigator.onLine?'Online':'Offline';$('net').classList.toggle('off',!navigator.onLine)};addEventListener('online',net);addEventListener('offline',net);net();
  if(USER){$('inUsername').value=USER;$('loginUsername').value=USER;$('statusLogin').textContent='Login sebagai: '+USER}
  const s=LS.get('peta364',null);if(s){pick={lat:s.lat,lng:s.lon};radius=s.radius;$('sliderRadius').value=radius;$('txtRadius').textContent=radius+' km'}tampilPeta();
  const d=LS.get('draft364',null);
  if(d&&d.track&&d.track.length>1&&confirm('Ada aktivitas yang belum disimpan. Lanjutkan?')){Object.assign(S,{run:true,pause:true,mode:d.mode,track:d.track,acc:d.acc,dist:d.dist,km:d.km});$('inUsername').value=d.user||USER;Q('.modeBtn').forEach(x=>x.classList.toggle('on',x.dataset.m===S.mode));poly.setLatLngs(S.track.map(q=>[q.lat,q.lon]));map.fitBounds(poly.getBounds())}else localStorage.removeItem('draft364');
  ui();hud();setInterval(hud,1000);migrasi().then(renderRiwayat);
  if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{})}
init();
