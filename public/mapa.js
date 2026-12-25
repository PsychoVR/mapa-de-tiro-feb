{
let S=[],G=[''],EQ=[];const escudo=i=>`https://imagenes.feb.es/Imagen.aspx?i=${encodeURIComponent(i)}&ti=1`;
const ajusta=()=>{const a=document.getElementById('ape'),w=a.parentElement.clientWidth;if(!w||!a.textContent)return;a.style.display='inline-block';a.style.fontSize='100px';const k=a.offsetWidth;a.style.display='';a.style.fontSize=Math.min(innerWidth<900?104:120,96*w/k)+'px'};
addEventListener('resize',ajusta);document.fonts?.ready.then(ajusta);document.fonts?.addEventListener('loadingdone',ajusta);
const limpio=n=>n.replace(/^(ante|en la pista de) /,''),mayus=n=>n[0].toUpperCase()+n.slice(1);
const $=i=>document.getElementById(i),RIM=[0,1.575,3.05],FL=.75,calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const num=(n,d=1)=>n.toFixed(d).replace('.',',');
const col=(l,a=1)=>`hsl(${hue} ${sat}% ${l}% / ${a})`;let hue=155,sat=70;
let game=0,val=0,res=-1,t=0,speed=1,playing=!calm,sel=null,L=[],dur=1,last=0,dirty=true;
const zone=s=>s[1]==3?2:(Math.abs(s[3])<=2.47&&s[4]<=5.8?0:1);

/* línea de tiempo: temporada = ritmo del vídeo; un partido = un tiro cada 0,4 s */
function build(){
  L=S.filter(s=>!game||s[0]==game).map((s,i)=>({s,at:game?1+i*.4:s[5]?1+(s[5]-42)/24:1+i*Math.min(.4,Math.max(.05,14/S.length))}));
  dur=L[L.length-1].at+1;t=calm?dur:0;playing=!calm;sel=null;ui()}
const shown=s=>(!val||s[1]==val)&&(res<0||s[2]==res);

/* cámara de verdad: gira alrededor de la pista */
const V={'Grada':[0,56,31.8],'A pie':[.0,24,27],'Lateral':[-52,38,32],'Cenital':[0,89,34]};
const cam={y:0,p:56,d:31.8};let goal=null,W=0,H=0,P;
function setP(){
  const y=cam.y*Math.PI/180,p=cam.p*Math.PI/180,sy=Math.sin(y),cy=Math.cos(y),sp=Math.sin(p),cp=Math.cos(p),D=cam.d;
  const raw=(x,d,h)=>{d-=5;const z=D-(x*sy*cp+d*cy*cp+h*sp);return[(x*cy-d*sy)/z,(x*sy*sp+d*cy*sp-h*cp)/z,1/z]};
  let a=1e9,b=-1e9,c=1e9,e=-1e9;
  for(const q of[[-7.5,0,0],[7.5,0,0],[-7.5,10.6,0],[7.5,10.6,0],[-1,1.2,4],[1,1.2,4]]){const r=raw(...q);a=Math.min(a,r[0]);b=Math.max(b,r[0]);c=Math.min(c,r[1]);e=Math.max(e,r[1])}
  const f=Math.min((W-20)/(b-a),(H-24)/(e-c)),ox=W/2-f*(a+b)/2,oy=H/2-f*(c+e)/2;
  P=(x,d,h=0)=>{const r=raw(x,d,h);return[ox+f*r[0],oy+f*r[1],f*r[2]]}}

const cv=$('c'),g=cv.getContext('2d');
function path(pts,close){g.beginPath();pts.forEach((q,i)=>{const p=P(...q);i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])});if(close)g.closePath()}
const arc=(cx,cd,r,a,b,h=0,n=48)=>Array.from({length:n+1},(_,i)=>{const k=a+(b-a)*i/n;return[cx+r*Math.cos(k),cd+r*Math.sin(k),h]});
const glow=document.createElement('canvas');glow.width=glow.height=64;{const q=glow.getContext('2d'),r=q.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(240,250,250,.34)');r.addColorStop(1,'rgba(240,250,250,0)');q.fillStyle=r;q.fillRect(0,0,64,64)}
const A3=Math.asin((2.99-1.575)/6.75);
function court(){
  const E=11.4,far=P(0,0),near=P(0,E),fade=(c0,c1)=>{const k=g.createLinearGradient(far[0],far[1],near[0],near[1]);k.addColorStop(0,c0);k.addColorStop(.8,c0);k.addColorStop(1,c1);return k};
  g.fillStyle=fade(col(26),col(26,0));path([[-7.5,0],[7.5,0],[7.5,E],[-7.5,E]],1);g.fill();
  g.fillStyle=col(18);path([[-2.45,0],[2.45,0],[2.45,5.8],[-2.45,5.8]],1);g.fill();
  g.strokeStyle=fade('rgba(214,245,226,.85)','rgba(214,245,226,0)');g.lineWidth=1.5;g.lineJoin='round';
  path([[-7.5,E],[-7.5,0],[7.5,0],[7.5,E]]);g.stroke();path([[-2.45,0],[-2.45,5.8],[2.45,5.8],[2.45,0]]);g.stroke();
  path(arc(0,5.8,1.8,0,Math.PI));g.stroke();path([[1.25,1.2],...arc(0,1.575,1.25,0,Math.PI),[-1.25,1.2]]);g.stroke();
  path([[6.6,0],...arc(0,1.575,6.75,A3,Math.PI-A3,0,80),[-6.6,0]]);g.stroke()}
function hoop(pulse){
  g.lineWidth=1.5;g.strokeStyle='#e4f7ec';g.fillStyle='rgba(228,247,236,.2)';
  path([[-.9,1.2,2.9],[.9,1.2,2.9],[.9,1.2,3.95],[-.9,1.2,3.95]],1);g.fill();g.stroke();
  path([[-.295,1.2,3.05],[.295,1.2,3.05],[.295,1.2,3.5],[-.295,1.2,3.5]],1);g.stroke();
  g.strokeStyle='rgba(255,255,255,.5)';g.lineWidth=1;
  for(let i=0;i<8;i++){const k=i*Math.PI/4;path([[.23*Math.cos(k),1.575+.23*Math.sin(k),3.05],[.13*Math.cos(k+.4),1.575+.13*Math.sin(k+.4),2.6]]);g.stroke()}
  g.strokeStyle='#ff8b3e';g.lineWidth=2.5;path(arc(0,1.575,.24,0,6.29,3.05,24),1);g.stroke();
  for(const u of pulse){g.strokeStyle=`rgba(255,225,200,${(1-u)*.8})`;g.lineWidth=1.5;path(arc(0,1.575,.24+u*.8,0,6.29,3.05,30),1);g.stroke()}}
function ballAt(s,u){ // u 0..1 vuelo
  const D=Math.hypot(s[3],s[4]-1.575),ex=s[2]?0:(s[3]>0?.3:-.3);
  return[s[3]+(ex-s[3])*u,s[4]+(1.575-s[4])*u,2+1.1*u+4*(1+D*.17)*u*(1-u)]}
function ball(p,a=1){const q=P(...p),r=Math.max(3.2,q[2]*.16);g.globalAlpha=a;g.fillStyle='#ff8b3e';g.beginPath();g.arc(q[0],q[1],r,0,7);g.fill();g.strokeStyle='#8c3d0c';g.lineWidth=.8;g.beginPath();g.moveTo(q[0]-r,q[1]);g.lineTo(q[0]+r,q[1]);g.stroke();g.globalAlpha=1}
let hits=[];
function draw(){
  setP();g.clearRect(0,0,W,H);court();hits=[];
  const live=L.filter(o=>shown(o.s)),pulse=[];
  for(const o of live)if(o.s[2]&&t>=o.at){const q=P(o.s[3],o.s[4]),k=Math.min(1,(t-o.at)/.4),w=q[2]*1.35*k,e=P(o.s[3],o.s[4]+1),b=P(o.s[3],o.s[4]-1),v=Math.max(.25,Math.hypot(e[0]-b[0],e[1]-b[1])/2/q[2]);g.drawImage(glow,q[0]-w,q[1]-w*v,2*w,2*w*v)}
  for(const m of[0,1])for(const o of live){const s=o.s;if(s[2]!=m||t<o.at)continue;
    const q=P(s[3],s[4]),a=t-o.at,k=Math.min(1,a/.18),r=Math.max(4,q[2]*.155)*k;hits.push([q[0],q[1],s]);
    if(m){g.fillStyle=s[1]==3?'#ff8b3e':col(16);g.strokeStyle='#fff';g.lineWidth=r*.55;g.beginPath();g.arc(q[0],q[1],r*.78,0,7);g.fill();g.stroke()}
    else{g.strokeStyle=col(7);g.lineWidth=2;g.beginPath();g.moveTo(q[0]-r,q[1]-r*.75);g.lineTo(q[0]+r,q[1]+r*.75);g.moveTo(q[0]+r,q[1]-r*.75);g.lineTo(q[0]-r,q[1]+r*.75);g.stroke()}
    if(m&&a<.6){g.strokeStyle=`rgba(255,255,255,${.8*(1-a/.6)})`;g.lineWidth=1.3;g.beginPath();g.arc(q[0],q[1],r+a*q[2]*1.1,0,7);g.stroke();if(a<.45)pulse.push(a/.45)}
    if(sel==s){g.strokeStyle='#fff';g.lineWidth=2;g.beginPath();g.arc(q[0],q[1],r+6,0,7);g.stroke()}}
  hoop(pulse);
  for(const o of live){const u=(t-o.at)/FL+1;
    if(u>0&&u<1){let p=P(...ballAt(o.s,u));for(let i=1;i<9;i++){const w=u-i*.028;if(w<0)break;const q=P(...ballAt(o.s,w));g.strokeStyle=`rgba(225,255,236,${.7*(1-i/9)})`;g.lineWidth=2.4*(1-i/11);g.beginPath();g.moveTo(p[0],p[1]);g.lineTo(q[0],q[1]);g.stroke();p=q}ball(ballAt(o.s,u))}
    else if(u>=1&&t-o.at<.4){const a=(t-o.at)/.4,z=o.s[3]>0?1:-1;o.s[2]?ball([0,1.575,3.05-a*1.3],1-a):ball([z*(.3+a*1.1),1.575+a*.7,3.1+a*.9-a*a*2.4],1-a)}}
}

function stats(){
  const d=L.filter(o=>o.at<=t).map(o=>o.s),f=d.filter(shown),m=f.filter(s=>s[2]).length,th=d.filter(s=>s[1]==3);
  $('mk').textContent=m;$('at').textContent='/'+f.length;$('pc').textContent=(f.length?Math.round(100*m/f.length):0)+'%';
  $('m3').textContent=th.filter(s=>s[2]).length;$('a3').textContent='/'+th.length;
  const now=d.length?d[d.length-1][0]:0;
  [...$('games').children].forEach((b,i)=>{b.classList.toggle('now',!game&&t<dur&&i==now&&i>0)});
  $('zones').innerHTML=['Pintura','Media distancia','Triples'].map((n,i)=>{const z=d.filter(s=>zone(s)==i),k=z.filter(s=>s[2]).length,p=z.length?100*k/z.length:0;return`<div class="zone"><div><span>${n}</span><span><b>${k}</b>/${z.length} · ${Math.round(p)}%</span></div><i><i style="width:${p}%"></i></i></div>`}).join('');
  if(sel)$('info').textContent=`${mayus(G[sel[0]])}: ${sel[1]==3?'triple':'tiro de dos'} ${sel[2]?'anotado':'fallado'}, a unos ${num(Math.hypot(sel[3],sel[4]-1.575))} m del aro`;
  else if(t>=dur)$('info').textContent='Toca un tiro para ver el detalle. Arrastra para girar la pista.';
  else{const j=game||now;const q=j?S.filter(s=>s[0]==j):[];$('info').textContent=j?`${mayus(G[j])}: ${q.filter(s=>s[2]).length}/${q.length} en el partido`:'Temporada completa'}
  $('tl').value=1000*t/dur}
function seg(id,a,get,set){$(id).innerHTML=a.map(([n,v],i)=>`<button id="${id}${i}" aria-pressed="${get()===v}">${n}</button>`).join('');a.forEach(([n,v],i)=>$(id+i).onclick=()=>{set(v);ui()})}
const pi=()=>{$('pp').innerHTML=playing?'<svg viewBox="0 0 20 20"><path d="M3 2h5v16H3zM12 2h5v16h-5z"/></svg>':'<svg viewBox="0 0 20 20"><path d="M4 1l14 9-14 9z"/></svg>';$('pp').setAttribute('aria-label',playing?'Pausar':'Reproducir')};
let view='Grada';
function ui(){
  $('games').innerHTML=G.map((n,i)=>{const q=S.filter(s=>!i||s[0]==i);return`<button id="g${i}" class="${i==game?'on':''}" aria-pressed="${i==game}" aria-label="${i?'Partido '+n:'Todos los partidos'}">${EQ[i]?`<img src="${escudo(EQ[i])}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`:''}${i?limpio(n):'Todos'}<span>${q.filter(s=>s[2]).length}/${q.length}</span></button>`}).join('');
  G.forEach((n,i)=>$('g'+i).onclick=()=>{game=i;build();$('g'+i).focus({preventScroll:true})});
  seg('ft',[['Todos',0],['Dobles',2],['Triples',3]],()=>val,v=>{val=v;sel=null});
  seg('fr',[['Todos',-1],['Dentro',1],['Fuera',0]],()=>res,v=>{res=v;sel=null});
  seg('views',Object.keys(V).map(k=>[k,k]),()=>view,v=>{view=v;goal=V[v]});
  pi();dirty=true}
$('pp').onclick=()=>{if(t>=dur){t=0;sel=null;playing=true}else playing=!playing;pi();dirty=true};
$('sp').onclick=()=>{speed=speed==1?2:speed==2?.5:1;$('sp').textContent=(speed==.5?'0,5':speed)+'×'};
$('tl').oninput=e=>{t=dur*e.target.value/1000;playing=false;sel=null;pi();dirty=true};
$('file').onchange=e=>{const f=e.target.files[0];if(f){$('photo').style.backgroundImage=`url(${URL.createObjectURL(f)})`;$('photo').style.border=0;$('photo').firstElementChild.textContent=''}};
let dr=null;
cv.onpointerdown=e=>{dr={x:e.clientX,y:e.clientY,a:cam.y,p:cam.p,m:0};cv.setPointerCapture(e.pointerId)};
cv.onpointermove=e=>{if(!dr)return;const dx=e.clientX-dr.x,dy=e.clientY-dr.y;if(Math.hypot(dx,dy)>6)dr.m=1;if(!dr.m)return;goal=null;cam.y=Math.max(-75,Math.min(75,dr.a-dx*.3));if(e.pointerType=='mouse')cam.p=Math.max(15,Math.min(89,dr.p+dy*.25));dirty=true};
cv.onpointercancel=()=>dr=null;
cv.onpointerup=e=>{if(dr&&!dr.m){const b=cv.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;let k=24;sel=null;for(const h of hits){const d=Math.hypot(h[0]-x,h[1]-y);if(d<k){k=d;sel=h[2]}}if(sel){playing=false;pi()}dirty=true}dr=null};
const ro=new ResizeObserver(()=>{const r=Math.min(2.5,devicePixelRatio||1);W=cv.clientWidth;H=Math.round(W*(W<600?.8:.76));cv.style.height=H+'px';cv.width=W*r;cv.height=H*r;g.setTransform(r,0,0,r,0,0);dirty=true;if(S.length)draw()});ro.observe(cv);
function tick(n){
  const dt=Math.min(.05,(n-last)/1000);last=n;
  if(playing){t+=dt*speed;if(t>=dur){t=dur;playing=false;pi()}dirty=true}
  if(goal){const k=calm?1:1-Math.exp(-dt*7),a=['y','p','d'];let far=0;a.forEach((q,i)=>{cam[q]+=(goal[i]-cam[q])*k;far+=Math.abs(goal[i]-cam[q])});if(far<.05)goal=null;dirty=true}
  if(dirty&&W){dirty=false;draw();stats()}
  requestAnimationFrame(tick)}
$('tono').oninput=e=>{const [r,v,b]=[1,3,5].map(i=>parseInt(e.target.value.slice(i,i+2),16)/255),M=Math.max(r,v,b),m=Math.min(r,v,b),c=M-m;
  hue=c?Math.round(60*(M==r?((v-b)/c+6)%6:M==v?(b-r)/c+2:(r-v)/c+4)):0;sat=c?Math.round(Math.min(85,100*c/(1-Math.abs(M+m-1)))):0;
  document.documentElement.style.setProperty('--h',hue);document.documentElement.style.setProperty('--s',sat+'%');dirty=true};
let on=false;
/* D: {nombre, dorsal, sub, nota, partidos:[{j, rival}], tiros:[[n.º de partido, valor, anotado, x, d, fotograma?]]} */
window.verMapa=D=>{
  S=D.tiros;G=['',...D.partidos.map(p=>p.rival)];
  $('dor').textContent=D.dorsal;$('sub').textContent=D.sub;
  const [pi1,ap,ap2]=D.partes||['',D.nombre,''];$('pila').textContent=pi1;$('ape').textContent=ap;$('ape2').textContent=ap2;ajusta();
  EQ=[D.equipo,...D.partidos.map(p=>p.e)];const e=$('esc');e.hidden=!D.equipo;e.onerror=()=>e.hidden=true;if(D.equipo)e.src=escudo(D.equipo);
  let b=0,bn=0;G.forEach((_,i)=>{const n=i?S.filter(s=>s[0]==i&&s[2]).length:0;if(n>bn){bn=n;b=i}});
  $('nota').textContent=(b&&G.length>2?`Mejor partido: ${G[b]}, ${bn} canasta${bn==1?'':'s'}. `:'')+D.nota;
  $('photo').style.cssText=D.foto?`background-image:url(${D.foto});border:0`:'';$('photo').firstElementChild.textContent=D.foto?'':'Añadir foto';$('file').value='';
  game=0;val=0;res=-1;build();if(!on){on=true;requestAnimationFrame(tick)}};
}
