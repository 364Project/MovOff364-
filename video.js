// MOVE 364 - video.js v60 (peta digambar sekali, overlay satu jalur, rekam MP4/WebM)
'use strict';
const $=id=>document.getElementById(id),LS=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}};
const TILE='https://tile.openstreetmap.org/{z}/{x}/{y}.png',MODES=['Timelapse','Flyover','Live'],DUR=15000;
let D=LS('last364')||{jarak:0,waktu:'--',pace:'-',elev:0,mode:'lari',nama:'Belum ada data'},T=(LS('track364')||[]).map(p=>({lat:p.lat,lon:p.lon??p.lng})).filter(p=>isFinite(p.lat)&&isFinite(p.lon));
let M=0,W=720,H=1280,bg=null,PT=[],playing=true,t0=performance.now(),pauseAt=0,rec=null,chunks=[],cam=null,stream=null,front=false,stab=true,tilt=0,tiltT=0,speed=0,paceL='--',live=[],act='map',box={},cx=null,cy=null,watch=null;
const OV={map:{x:68,y:4,w:28,on:1},speed:{x:4,y:68,w:44,on:1},data:{x:58,y:72,w:38,on:1},logo:{x:42,y:90,w:16,on:1}};
const img=s=>{const i=new Image();i.src=s;return i},IM={lari:img('assets/lari.png'),jalan:img('assets/jalan.png'),sepeda:img('assets/sepeda.png'),logo:img('assets/logo.png')};
const rr=(g,x,y,w,h,r)=>{g.beginPath();g.roundRect?g.roundRect(x,y,w,h,r):g.rect(x,y,w,h)};
const txt=(g,s,x,y,f='700 22px Arial',c='#fff',a='center')=>{g.fillStyle=c;g.font=f;g.textAlign=a;g.fillText(s,x,y)};
const wp=(x,z)=>(x+180)/360*2**z*256,hp=(y,z)=>{const r=y*Math.PI/180;return(1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*2**z*256};
async function buildBg(){
  if(T.length<2)return;const la=T.map(p=>p.lat),lo=T.map(p=>p.lon),a=Math.min(...la),A=Math.max(...la),o=Math.min(...lo),O=Math.max(...lo);let z=17;
  while(z>12&&(wp(O,z)-wp(o,z)>1400||hp(a,z)-hp(A,z)>1400))z--;
  const pad=120,x0=wp(o,z)-pad,y0=hp(A,z)-pad,w=Math.ceil(wp(O,z)-wp(o,z)+2*pad),h=Math.ceil(hp(a,z)-hp(A,z)+2*pad),c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d'),dark='filter' in g;g.fillStyle='#0E1A13';g.fillRect(0,0,w,h);if(dark)g.filter='invert(.92) hue-rotate(180deg) brightness(.85)';
  const jobs=[];for(let tx=Math.floor(x0/256);tx<=Math.floor((x0+w)/256);tx++)for(let ty=Math.floor(y0/256);ty<=Math.floor((y0+h)/256);ty++)jobs.push(new Promise(ok=>{const i=new Image();i.crossOrigin='anonymous';i.onload=()=>{g.drawImage(i,tx*256-x0,ty*256-y0);ok()};i.onerror=ok;i.src=TILE.replace('{z}',z).replace('{x}',tx).replace('{y}',ty)}));
  await Promise.all(jobs);g.filter='none';if(!dark){g.fillStyle='rgba(0,0,0,.45)';g.fillRect(0,0,w,h)}
  bg={c,w,h};PT=T.map(p=>({x:wp(p.lon,z)-x0,y:hp(p.lat,z)-y0}));$('status').textContent='Data: '+D.nama+' • '+(+D.jarak).toFixed(2)+' km'}
function rute(g,prog){
  const n=Math.max(2,Math.floor(PT.length*prog)),h=PT[n-1];let s;g.save();
  if(M===0){s=Math.min(W/bg.w,H/bg.h)*.92;g.translate((W-bg.w*s)/2,(H-bg.h*s)/2);g.scale(s,s)}
  else{s=1.5;cx=cx==null?h.x:cx+(h.x-cx)*.08;cy=cy==null?h.y:cy+(h.y-cy)*.08;g.translate(W/2-cx*s,H*.55-cy*s);g.scale(s,s)}
  g.drawImage(bg.c,0,0);g.lineCap=g.lineJoin='round';
  for(const[c,w]of[['rgba(255,255,255,.9)',10],['#00E676',6]]){g.strokeStyle=c;g.lineWidth=w/s;g.beginPath();for(let i=0;i<n;i++)i?g.lineTo(PT[i].x,PT[i].y):g.moveTo(PT[i].x,PT[i].y);g.stroke()}
  const m=IM[D.mode]||IM.lari,sz=46/s;if(m.complete&&m.naturalWidth)g.drawImage(m,h.x-sz/2,h.y-sz,sz,sz);g.fillStyle='#FFD700';g.beginPath();g.arc(h.x,h.y+4/s,6/s,0,7);g.fill();g.restore();
  const k=W*.07,y=H-170,w=W*.86;g.fillStyle='rgba(0,0,0,.68)';rr(g,k,y,w,130,18);g.fill();
  txt(g,'JARAK • '+String(D.nama).toUpperCase(),k+16,y+28,'700 15px Arial','#fff','left');txt(g,(D.jarak*prog).toFixed(2)+' km',k+16,y+72,'900 42px Arial','#fff','left');txt(g,'Waktu '+D.waktu+' • Pace '+D.pace+' • Elev '+(D.elev||0)+' m',k+16,y+104,'700 15px Arial','#fff','left')}
function liveBg(g){
  if(cam&&cam.videoWidth){const vw=cam.videoWidth,vh=cam.videoHeight,s=Math.max(W/vw,H/vh)*(stab?1.15:1);tilt+=(tiltT-tilt)*.35;g.save();g.translate(W/2,H/2);if(stab)g.rotate(-tilt);g.drawImage(cam,-vw*s/2,-vh*s/2,vw*s,vh*s);g.restore()}
  else{txt(g,'Tekan "Mulai kamera" atau upload video',W/2,H/2,'700 24px Arial')}}
function overlay(g){
  const small=rec;box={};
  if(OV.map.on){const d=W*OV.map.w/100,x=W*OV.map.x/100,y=H*OV.map.y/100,k=d/.004;box.map={x,y,w:d,h:d};g.save();g.beginPath();g.arc(x+d/2,y+d/2,d/2,0,7);g.clip();g.fillStyle='#121212';g.fillRect(x,y,d,d);
    if(live.length>1){const c=live[live.length-1];g.strokeStyle='#00E676';g.lineWidth=4;g.beginPath();live.forEach((p,i)=>{const px=x+d/2+(p.lon-c.lon)*k*Math.cos(c.lat*Math.PI/180),py=y+d/2-(p.lat-c.lat)*k;i?g.lineTo(px,py):g.moveTo(px,py)});g.stroke()}
    else txt(g,'Peta',x+d/2,y+d/2,'700 18px Arial');g.fillStyle='#FFD700';g.beginPath();g.arc(x+d/2,y+d/2,7,0,7);g.fill();g.restore();g.strokeStyle='rgba(255,255,255,.4)';g.lineWidth=3;g.beginPath();g.arc(x+d/2,y+d/2,d/2,0,7);g.stroke()}
  if(OV.speed.on){const w=W*OV.speed.w/100,h=w*.62,x=W*OV.speed.x/100,y=H*OV.speed.y/100,p=Math.min(1,speed/40);box.speed={x,y,w,h};g.fillStyle='rgba(0,0,0,.72)';rr(g,x,y,w,h,22);g.fill();g.lineWidth=w*.07;g.lineCap='round';g.strokeStyle='#333';g.beginPath();g.arc(x+w/2,y+h*.62,w*.33,Math.PI,0);g.stroke();g.strokeStyle=p<.5?'#00E676':p<.8?'#FFD700':'#FF5252';g.beginPath();g.arc(x+w/2,y+h*.62,w*.33,Math.PI,Math.PI+p*Math.PI);g.stroke();txt(g,speed.toFixed(1)+' km/jam',x+w/2,y+h*.9,'900 '+Math.round(w*.09)+'px Arial')}
  if(OV.data.on){const w=W*OV.data.w/100,h=w*.4,x=W*OV.data.x/100,y=H*OV.data.y/100;box.data={x,y,w,h};g.fillStyle='rgba(0,0,0,.72)';rr(g,x,y,w,h,16);g.fill();const f='700 '+Math.round(w*.08)+'px Arial',n=new Date(),j=[n.getHours(),n.getMinutes(),n.getSeconds()].map(v=>String(v).padStart(2,'0')).join(':');txt(g,'JAM '+j,x+w*.06,y+h*.4,f,'#fff','left');txt(g,'PACE '+paceL+' /km',x+w*.06,y+h*.78,f,'#fff','left')}
  if(OV.logo.on&&IM.logo.complete&&IM.logo.naturalWidth){const w=W*OV.logo.w/100,h=w*IM.logo.naturalHeight/IM.logo.naturalWidth,x=W*OV.logo.x/100,y=H*OV.logo.y/100;box.logo={x,y,w,h};g.drawImage(IM.logo,x,y,w,h)}
  if(!small&&box[act]){const b=box[act];g.setLineDash([8,6]);g.strokeStyle='#00E676';g.lineWidth=3;g.strokeRect(b.x-4,b.y-4,b.w+8,b.h+8);g.setLineDash([])}}
function frame(now){
  const cv=$('cv'),g=cv.getContext('2d');if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
  const el=(playing?now:pauseAt)-t0;g.fillStyle='#0E1A13';g.fillRect(0,0,W,H);
  if(M===2){liveBg(g);overlay(g)}else if(bg)rute(g,(el%DUR)/DUR);else txt(g,'Pilih aktivitas dari Riwayat dulu',W/2,H/2,'700 24px Arial');
  if(rec&&M!==2&&el>=DUR)stopRec();requestAnimationFrame(frame)}
function setMode(i){M=i;cx=cy=null;t0=performance.now();document.querySelectorAll('#modes button').forEach((b,j)=>b.className=j===i?'btn':'btn2');$('pLive').style.display=i===2?'block':'none'}
function setRasio(r){const[a,b]=r.split('/').map(Number);W=720;H=Math.round(720*b/a);if(H>1280)H=1280}
function startGPS(){if(watch!==null||!navigator.geolocation)return;watch=navigator.geolocation.watchPosition(p=>{const c=p.coords;if(c.accuracy>25)return;let s=c.speed;if(s==null||isNaN(s))s=0;speed=speed*.6+Math.max(0,s*3.6)*.4;
  paceL=speed<.8?'--':(()=>{const t=Math.round(3600/speed);return t>3599?'--':Math.floor(t/60)+"'"+String(t%60).padStart(2,'0')})();const l=live[live.length-1];if(!l||Math.abs(c.latitude-l.lat)>2e-5||Math.abs(c.longitude-l.lon)>2e-5)live.push({lat:c.latitude,lon:c.longitude});if(live.length>400)live.shift()},()=>{},{enableHighAccuracy:true,maximumAge:500,timeout:10000})}
function gyro(){const f=()=>addEventListener('deviceorientation',e=>{if(e.gamma!=null)tiltT=Math.max(-30,Math.min(30,e.gamma))*Math.PI/180});
  if(typeof DeviceOrientationEvent!=='undefined'&&DeviceOrientationEvent.requestPermission)DeviceOrientationEvent.requestPermission().then(r=>r==='granted'&&f()).catch(()=>{});else f()}
async function mulaiCam(){startGPS();gyro();
  try{if(stream)stream.getTracks().forEach(t=>t.stop());stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:front?'user':'environment',width:{ideal:1280},height:{ideal:720}},audio:false});cam=document.createElement('video');cam.muted=true;cam.playsInline=true;cam.srcObject=stream;await cam.play();setMode(2)}
  catch(e){$('status').textContent='Kamera tidak bisa dipakai. Izinkan akses kamera di browser.'}}
function toggleRec(){
  if(rec)return stopRec();const mt=['video/mp4;codecs=avc1','video/mp4','video/webm;codecs=vp9','video/webm'].find(m=>window.MediaRecorder&&MediaRecorder.isTypeSupported(m));
  if(!mt)return $('status').textContent='Browser ini belum mendukung rekam video.';
  rec=new MediaRecorder($('cv').captureStream(30),{mimeType:mt,videoBitsPerSecond:6e6});chunks=[];rec.ondataavailable=e=>e.data.size&&chunks.push(e.data);
  rec.onstop=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(chunks,{type:mt}));a.download='MOVE364-'+MODES[M].toUpperCase()+'-'+Date.now()+(mt.includes('mp4')?'.mp4':'.webm');a.click();rec=null;$('bRec').textContent='⏺ Rekam';$('status').textContent='Video tersimpan, cek folder unduhan.'};
  rec.start();t0=performance.now();playing=true;$('bPlay').textContent='⏸ Jeda';$('bRec').textContent='■ Stop';$('status').textContent=M===2?'Merekam… tekan Stop untuk selesai.':'Merekam '+DUR/1000+' detik…'}
function stopRec(){rec&&rec.state!=='inactive'&&rec.stop()}
// ---- kontrol
$('modes').innerHTML=MODES.map((m,i)=>`<button class="btn2" data-i="${i}">${m}</button>`).join('');$('modes').onclick=e=>{const b=e.target.closest('[data-i]');if(b)setMode(+b.dataset.i)};
$('rasio').onchange=e=>setRasio(e.target.value);
$('bPlay').onclick=()=>{const n=performance.now();if(playing)pauseAt=n;else t0+=n-pauseAt;playing=!playing;$('bPlay').textContent=playing?'⏸ Jeda':'▶ Putar'};
$('bRec').onclick=toggleRec;$('bCam').onclick=mulaiCam;$('bFlip').onclick=()=>{front=!front;mulaiCam()};
$('bStab').onclick=()=>{stab=!stab;$('bStab').textContent='Stabil: '+(stab?'ON':'OFF')};
$('bFile').onclick=()=>$('fVid').click();$('fVid').onchange=e=>{const f=e.target.files[0];if(!f)return;cam=document.createElement('video');cam.src=URL.createObjectURL(f);cam.loop=cam.muted=cam.playsInline=true;cam.play();setMode(2)};
document.querySelectorAll('[data-ov]').forEach(c=>c.onchange=()=>OV[c.dataset.ov].on=c.checked?1:0);
$('ovAktif').onchange=e=>{act=e.target.value;$('ovUkuran').value=OV[act].w};$('ovUkuran').oninput=e=>OV[act].w=+e.target.value;$('ovUkuran').value=OV.map.w;
const cv=$('cv');let drag=null;const pt=e=>{const r=cv.getBoundingClientRect();return{x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height}};
cv.onpointerdown=e=>{if(M!==2)return;const p=pt(e);for(const k of['logo','data','speed','map'])if(box[k]&&p.x>=box[k].x&&p.x<=box[k].x+box[k].w&&p.y>=box[k].y&&p.y<=box[k].y+box[k].h){act=k;$('ovAktif').value=k;$('ovUkuran').value=OV[k].w;drag={p,x:OV[k].x,y:OV[k].y};cv.setPointerCapture(e.pointerId);break}};
cv.onpointermove=e=>{if(!drag)return;const p=pt(e);OV[act].x=Math.max(0,Math.min(90,drag.x+(p.x-drag.p.x)/W*100));OV[act].y=Math.max(0,Math.min(92,drag.y+(p.y-drag.p.y)/H*100))};cv.onpointerup=()=>drag=null;
setRasio('9/16');setMode(0);buildBg();requestAnimationFrame(frame);
if(new URLSearchParams(location.search).get('live')==='1'){setMode(2);mulaiCam()}
