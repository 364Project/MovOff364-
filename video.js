// MOVE 364 - video.js v61 (kamera depan cermin, peta digambar sekali, overlay satu jalur, rekam MP4/WebM)
'use strict';
const $=id=>document.getElementById(id),LS=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}};
const TILE='https://tile.openstreetmap.org/{z}/{x}/{y}.png',MODES=['Timelapse','Flyover','Live','Live HUD'],DUR=15000;
let D=LS('last364')||{jarak:0,waktu:'--',pace:'-',elev:0,mode:'lari',nama:'Belum ada data'},T=(LS('track364')||[]).map(p=>({lat:p.lat,lon:p.lon??p.lng})).filter(p=>isFinite(p.lat)&&isFinite(p.lon));
let M=0,W=720,H=1280,bg=null,PT=[],playing=true,t0=performance.now(),pauseAt=0,rec=null,chunks=[],cam=null,stream=null,front=false,stab=true,tilt=0,tiltT=0,speed=0,paceL='--',live=[],act='map',box={},cx=null,cy=null,watch=null;
let liveDist=0,liveT0=0,alt=null,slope=0;
const OV={map:{x:68,y:4,w:28,on:1},speed:{x:4,y:68,w:44,on:1},data:{x:58,y:60,w:38,on:1},logo:{x:40,y:84,w:20,on:1}};
const img=s=>{const i=new Image();i.src=s;return i},IM={lari:img('assets/lari.png'),jalan:img('assets/jalan.png'),sepeda:img('assets/sepeda.png'),logo:img('assets/logo.png'),start:img('assets/pin-start.png'),finish:img('assets/pin-finish.png')};
const rr=(g,x,y,w,h,r)=>{g.beginPath();g.roundRect?g.roundRect(x,y,w,h,r):g.rect(x,y,w,h)};
const txt=(g,s,x,y,f='700 22px Arial',c='#fff',a='center')=>{g.fillStyle=c;g.font=f;g.textAlign=a;g.fillText(s,x,y)};
const pT=s=>String(s).split(':').reduce((a,v)=>a*60+(+v||0),0),det=()=>D.detik||pT(D.waktu),P2=v=>String(v).padStart(2,'0');
const fT=s=>{s=Math.round(s);const h=Math.floor(s/3600);return(h?h+':':'')+P2(Math.floor(s%3600/60))+':'+P2(s%60)};
const hav=(a,b)=>{const r=Math.PI/180,x=Math.sin((b.lat-a.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((b.lon-a.lon)*r/2)**2;return 12742*Math.asin(Math.sqrt(x))};
const wp=(x,z)=>(x+180)/360*2**z*256,hp=(y,z)=>{const r=y*Math.PI/180;return(1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*2**z*256};
async function buildBg(){
  if(T.length<2)return;const la=T.map(p=>p.lat),lo=T.map(p=>p.lon),a=Math.min(...la),A=Math.max(...la),o=Math.min(...lo),O=Math.max(...lo);let z=17;
  while(z>12&&(wp(O,z)-wp(o,z)>W*.78||hp(a,z)-hp(A,z)>H*.5))z--;
  const bw=Math.round(W*1.7),bh=Math.round(H*1.7),mx=(wp(o,z)+wp(O,z))/2,my=(hp(A,z)+hp(a,z))/2,x0=mx-bw/2,y0=my-bh/2,c=document.createElement('canvas');c.width=bw;c.height=bh;
  const g=c.getContext('2d'),dark='filter' in g;g.fillStyle='#0E1A13';g.fillRect(0,0,bw,bh);if(dark)g.filter='invert(.92) hue-rotate(180deg) brightness(.85)';
  const jobs=[];for(let tx=Math.floor(x0/256);tx<=Math.floor((x0+bw)/256);tx++)for(let ty=Math.floor(y0/256);ty<=Math.floor((y0+bh)/256);ty++)jobs.push(new Promise(ok=>{const i=new Image();i.crossOrigin='anonymous';i.onload=()=>{g.drawImage(i,tx*256-x0,ty*256-y0);ok()};i.onerror=ok;i.src=TILE.replace('{z}',z).replace('{x}',tx).replace('{y}',ty)}));
  await Promise.all(jobs);g.filter='none';if(!dark){g.fillStyle='rgba(0,0,0,.45)';g.fillRect(0,0,bw,bh)}
  bg={c,w:bw,h:bh,mx:mx-x0,my:my-y0,rw:wp(O,z)-wp(o,z)||1,rh:hp(a,z)-hp(A,z)||1};PT=T.map(p=>({x:wp(p.lon,z)-x0,y:hp(p.lat,z)-y0}));$('status').textContent='Data: '+D.nama+' • '+(+D.jarak).toFixed(2)+' km'}
function rute(g,prog){
  const n=Math.max(2,Math.floor(PT.length*prog)),h=PT[n-1];let s;g.save();
  if(M===0){s=Math.max(.75,Math.min(1.3,W*.8/bg.rw,H*.58/bg.rh));g.translate(W/2-bg.mx*s,H*.44-bg.my*s);g.scale(s,s)}
  else{s=1.5;cx=cx==null?h.x:cx+(h.x-cx)*.08;cy=cy==null?h.y:cy+(h.y-cy)*.08;g.translate(W/2-cx*s,H*.55-cy*s);g.scale(s,s)}
  g.drawImage(bg.c,0,0);g.lineCap=g.lineJoin='round';
  g.strokeStyle='rgba(255,255,255,.22)';g.lineWidth=6/s;g.beginPath();PT.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.stroke();
  for(const[c,w]of[['rgba(255,255,255,.95)',11],['#00E676',7]]){g.strokeStyle=c;g.lineWidth=w/s;g.beginPath();for(let i=0;i<n;i++)i?g.lineTo(PT[i].x,PT[i].y):g.moveTo(PT[i].x,PT[i].y);g.stroke()}
  const pin=(im,p)=>{if(im.complete&&im.naturalWidth){const z=46/s;g.drawImage(im,p.x-z/2,p.y-z,z,z)}};pin(IM.start,PT[0]);if(prog>.97)pin(IM.finish,PT[PT.length-1]);
  const m=IM[D.mode]||IM.lari,sz=52/s;g.shadowColor='rgba(0,0,0,.6)';g.shadowBlur=10;if(m.complete&&m.naturalWidth)g.drawImage(m,h.x-sz/2,h.y-sz*.9,sz,sz);g.shadowBlur=0;g.fillStyle='#FFD700';g.beginPath();g.arc(h.x,h.y+4/s,6/s,0,7);g.fill();g.restore();
  kartu(g,prog)}
function kartu(g,prog){
  const k=Math.min(1,H/1100),cw=W/k;g.save();g.translate(0,H);g.scale(k,k);
  const gr=g.createLinearGradient(0,-560,0,0);gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(1,'rgba(0,0,0,.82)');g.fillStyle=gr;g.fillRect(0,-560,cw,560);
  const dj=(D.jarak*prog).toFixed(2);txt(g,dj,48,-250,'900 120px Arial','#fff','left');const nw=g.measureText(dj).width;txt(g,'KM',48+nw+14,-250,'800 40px Arial','#00E676','left');
  const cols=[['WAKTU',fT(det()*prog)],['PACE',D.pace+' /km'],['ELEVASI',Math.round((D.elev||0)*prog)+' m']],cwid=(cw-96)/3;
  cols.forEach(([l,v],i)=>{const x=48+i*cwid;txt(g,l,x,-186,'700 22px Arial','rgba(255,255,255,.6)','left');txt(g,v,x,-140,'800 40px Arial','#fff','left')});
  g.fillStyle='rgba(255,255,255,.22)';rr(g,48,-84,cw-96,12,6);g.fill();g.fillStyle='#00E676';rr(g,48,-84,Math.max(12,(cw-96)*prog),12,6);g.fill();g.restore();
  g.save();const t=String(D.nama).toUpperCase().slice(0,28);g.font='800 24px Arial';const w=g.measureText(t).width+86;g.fillStyle='rgba(0,0,0,.55)';rr(g,28,34,w,60,30);g.fill();
  const m=IM[D.mode]||IM.lari;if(m.complete&&m.naturalWidth)g.drawImage(m,40,42,44,44);txt(g,t,96,73,'800 24px Arial','#fff','left');
  if(IM.logo.complete&&IM.logo.naturalWidth){const lw=W*.2,lh=lw*IM.logo.naturalHeight/IM.logo.naturalWidth;g.drawImage(IM.logo,W-lw-28,34,lw,lh)}g.restore()}
function arc(g,x,y,r,a0,a1,p,w){g.lineCap='round';g.lineWidth=w;g.strokeStyle='rgba(255,255,255,.28)';g.beginPath();g.arc(x,y,r,a0,a1);g.stroke();
  const gr=g.createLinearGradient(0,y-r,0,y+r);gr.addColorStop(0,'#FFD54A');gr.addColorStop(.6,'#FF9A2E');gr.addColorStop(1,'#FF5252');g.strokeStyle=gr;g.beginPath();g.arc(x,y,r,a0,a0+(a1-a0)*Math.max(.01,Math.min(1,p)));g.stroke()}
function hud(g){
  const gold='#F0B90B',x=W/2,y=H*.52,R=W*.47,d=Math.PI/180;g.save();if('letterSpacing' in g)g.letterSpacing='3px';g.shadowColor='rgba(0,0,0,.55)';g.shadowBlur=10;
  arc(g,x,y,R,160*d,200*d,speed/40,10);arc(g,x,y,R,-20*d,20*d,liveDist%1,10);
  [[W*.18,'SPD',Math.round(speed),'KM/H'],[W*.82,'PACE',paceL,'MIN/KM']].forEach(([cx_,l,v,u])=>{txt(g,l,cx_,y-70,'700 30px Arial',gold);txt(g,String(v),cx_,y+30,'900 110px Arial','#fff');txt(g,u,cx_,y+86,'700 30px Arial',gold)});
  const R_=W-36,sl=(slope>=0?'+ ':'- ')+Math.abs(slope).toFixed(0)+' %';
  txt(g,'ELEVATION',R_,H*.085,'700 28px Arial',gold,'right');txt(g,alt==null?'-- M':Math.round(alt)+' M',R_,H*.085+64,'800 64px Arial','#fff','right');
  txt(g,'SLOPE',R_,H*.185,'700 28px Arial',gold,'right');txt(g,sl,R_,H*.185+64,'800 64px Arial','#fff','right');
  txt(g,'WAKTU',36,H*.895,'700 28px Arial',gold,'left');txt(g,fT(liveT0?(Date.now()-liveT0)/1000:0),36,H*.945,'800 56px Arial','#fff','left');
  const bw=W*.3,bh=W*.2,bx=R_-bw,by=H*.73;
  if(live.length>1){const cs=Math.cos(live[0].lat*Math.PI/180),xs=live.map(p=>p.lon*cs),ys=live.map(p=>p.lat),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),sc=Math.min(bw/((x1-x0)||1e-9),bh/((y1-y0)||1e-9)),ox=bx+(bw-(x1-x0)*sc)/2,oy=by+(bh-(y1-y0)*sc)/2,X=p=>ox+(p.lon*cs-x0)*sc,Y=p=>oy+(y1-p.lat)*sc;
    g.strokeStyle='#fff';g.lineWidth=5;g.lineJoin=g.lineCap='round';g.beginPath();live.forEach((p,i)=>i?g.lineTo(X(p),Y(p)):g.moveTo(X(p),Y(p)));g.stroke();
    const e=live[live.length-1];g.fillStyle='#fff';g.beginPath();g.arc(X(e),Y(e),9,0,7);g.fill();g.strokeStyle=gold;g.lineWidth=4;g.stroke()}
  const n=new Date();txt(g,liveDist.toFixed(1)+' KM',R_,H*.915,'800 66px Arial','#fff','right');
  txt(g,n.getFullYear()+'/'+P2(n.getMonth()+1)+'/'+P2(n.getDate())+' '+P2(n.getHours())+':'+P2(n.getMinutes())+':'+P2(n.getSeconds()),R_,H*.955,'700 28px Arial',gold,'right');g.restore()}
function liveBg(g){
  if(cam&&cam.videoWidth){const vw=cam.videoWidth,vh=cam.videoHeight,s=Math.max(W/vw,H/vh)*(stab?1.15:1);tilt+=(tiltT-tilt)*.35;g.save();g.translate(W/2,H/2);
    if(front)g.scale(-1,1);
    if(stab)g.rotate(front?tilt:-tilt);
    g.drawImage(cam,-vw*s/2,-vh*s/2,vw*s,vh*s);g.restore()}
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
  if(M>=2){liveBg(g);M===2?overlay(g):hud(g)}else if(bg)rute(g,(el%DUR)/DUR);else txt(g,'Pilih aktivitas dari Riwayat dulu',W/2,H/2,'700 24px Arial');
  if(rec&&M<2&&el>=DUR)stopRec();requestAnimationFrame(frame)}
function setMode(i){M=i;cx=cy=null;t0=performance.now();document.querySelectorAll('#modes button').forEach((b,j)=>b.className=j===i?'btn':'btn2');$('pLive').style.display=i>=2?'block':'none'}
function setRasio(r){const[a,b]=r.split('/').map(Number);W=720;H=Math.round(720*b/a);if(H>1280)H=1280}
function startGPS(){if(watch!==null||!navigator.geolocation)return;watch=navigator.geolocation.watchPosition(p=>{const c=p.coords;if(c.accuracy>25)return;let s=c.speed;if(s==null||isNaN(s))s=0;speed=speed*.6+Math.max(0,s*3.6)*.4;
  paceL=speed<.8?'--':(()=>{const t=Math.round(3600/speed);return t>3599?'--':Math.floor(t/60)+"'"+String(t%60).padStart(2,'0')})();const l=live[live.length-1],np={lat:c.latitude,lon:c.longitude,alt:c.altitude};if(c.altitude!=null)alt=c.altitude;if(!liveT0)liveT0=Date.now();if(!l||Math.abs(np.lat-l.lat)>2e-5||Math.abs(np.lon-l.lon)>2e-5){if(l){const g_=hav(l,np);liveDist+=g_;if(np.alt!=null&&l.alt!=null&&g_>.002)slope=slope*.7+(np.alt-l.alt)/(g_*1000)*100*.3}live.push(np)}if(live.length>400)live.shift()},()=>{},{enableHighAccuracy:true,maximumAge:500,timeout:10000})}
function gyro(){const f=()=>addEventListener('deviceorientation',e=>{if(e.gamma!=null)tiltT=Math.max(-30,Math.min(30,e.gamma))*Math.PI/180});
  if(typeof DeviceOrientationEvent!=='undefined'&&DeviceOrientationEvent.requestPermission)DeviceOrientationEvent.requestPermission().then(r=>r==='granted'&&f()).catch(()=>{});else f()}
async function mulaiCam(){startGPS();gyro();
  try{if(stream)stream.getTracks().forEach(t=>t.stop());stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:front?'user':'environment',width:{ideal:1280},height:{ideal:720}},audio:false});cam=document.createElement('video');cam.muted=true;cam.playsInline=true;cam.srcObject=stream;await cam.play();$('status').textContent='Kamera '+(front?'DEPAN (cermin)':'BELAKANG')+' v61';if(M<2)setMode(2)}
  catch(e){$('status').textContent='Kamera tidak bisa dipakai. Izinkan akses kamera di browser.'}}
function toggleRec(){
  if(rec)return stopRec();const mt=['video/mp4;codecs=avc1','video/mp4','video/webm;codecs=vp9','video/webm'].find(m=>window.MediaRecorder&&MediaRecorder.isTypeSupported(m));
  if(!mt)return $('status').textContent='Browser ini belum mendukung rekam video.';
  rec=new MediaRecorder($('cv').captureStream(30),{mimeType:mt,videoBitsPerSecond:6e6});chunks=[];rec.ondataavailable=e=>e.data.size&&chunks.push(e.data);
  rec.onstop=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(chunks,{type:mt}));a.download='MOVE364-'+MODES[M].toUpperCase()+'-'+Date.now()+(mt.includes('mp4')?'.mp4':'.webm');a.click();rec=null;$('bRec').textContent='⏺ Rekam';$('status').textContent='Video tersimpan, cek folder unduhan.'};
  rec.start();t0=performance.now();playing=true;$('bPlay').textContent='⏸ Jeda';$('bRec').textContent='■ Stop';$('status').textContent=M>=2?'Merekam… tekan Stop untuk selesai.':'Merekam '+DUR/1000+' detik…'}
function stopRec(){rec&&rec.state!=='inactive'&&rec.stop()}
// ---- kontrol
$('modes').innerHTML=MODES.map((m,i)=>`<button class="btn2" data-i="${i}">${m}</button>`).join('');$('modes').onclick=e=>{const b=e.target.closest('[data-i]');if(b)setMode(+b.dataset.i)};
$('rasio').onchange=e=>setRasio(e.target.value);
$('bPlay').onclick=()=>{const n=performance.now();if(playing)pauseAt=n;else t0+=n-pauseAt;playing=!playing;$('bPlay').textContent=playing?'⏸ Jeda':'▶ Putar'};
$('bRec').onclick=toggleRec;$('bCam').onclick=mulaiCam;$('bFlip').onclick=()=>{front=!front;mulaiCam()};
$('bStab').onclick=()=>{stab=!stab;$('bStab').textContent='Stabil: '+(stab?'ON':'OFF')};
$('bFile').onclick=()=>$('fVid').click();$('fVid').onchange=e=>{const f=e.target.files[0];if(!f)return;front=false;if(stream)stream.getTracks().forEach(t=>t.stop());cam=document.createElement('video');cam.src=URL.createObjectURL(f);cam.loop=cam.muted=cam.playsInline=true;cam.play();if(M<2)setMode(2)};
document.querySelectorAll('[data-ov]').forEach(c=>c.onchange=()=>OV[c.dataset.ov].on=c.checked?1:0);
$('ovAktif').onchange=e=>{act=e.target.value;$('ovUkuran').value=OV[act].w};$('ovUkuran').oninput=e=>OV[act].w=+e.target.value;$('ovUkuran').value=OV.map.w;
const cv=$('cv');let drag=null;const pt=e=>{const r=cv.getBoundingClientRect();return{x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height}};
cv.onpointerdown=e=>{if(M!==2)return;const p=pt(e);for(const k of['logo','data','speed','map'])if(box[k]&&p.x>=box[k].x&&p.x<=box[k].x+box[k].w&&p.y>=box[k].y&&p.y<=box[k].y+box[k].h){act=k;$('ovAktif').value=k;$('ovUkuran').value=OV[k].w;drag={p,x:OV[k].x,y:OV[k].y};cv.setPointerCapture(e.pointerId);break}};
cv.onpointermove=e=>{if(!drag)return;const p=pt(e);OV[act].x=Math.max(0,Math.min(90,drag.x+(p.x-drag.p.x)/W*100));OV[act].y=Math.max(0,Math.min(92,drag.y+(p.y-drag.p.y)/H*100))};cv.onpointerup=()=>drag=null;
setRasio('9/16');setMode(0);buildBg();requestAnimationFrame(frame);
if(new URLSearchParams(location.search).get('live')==='1'){setMode(2);mulaiCam()}
