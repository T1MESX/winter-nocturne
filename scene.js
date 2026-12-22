(()=>{
'use strict';
const options=window.NOCTURNE;
const {sin,cos,abs,pow,min,max,floor,ceil,exp,sqrt,hypot,atan2,PI:P}=Math,T=2*P;
const clamp=(x,a=0,b=1)=>min(b,max(a,x)),mix=(a,b,t)=>a+(b-a)*t;
function smooth(a,b,x){let u=clamp((x-a)/(b-a));return u*u*(3-2*u)}
let seed=251226;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),noise=()=>rand()+rand()+rand()-1.5;
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/(sqrt(dot(a,a))||1)),blend=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],O=[0,0,0];
function xf(pos=O,yaw=0,pitch=0,roll=0,scale=1){
 const y=sin(yaw),c=cos(yaw),s=sin(pitch),k=cos(pitch),v=sin(roll),g=cos(roll);
 return [mul([c*g+y*s*v,k*v,-y*g+c*s*v],scale),mul([-c*v+y*s*g,k*g,y*v+c*s*g],scale),mul([y*k,-s,c*k],scale),pos]
}
const turn=(m,a)=>[m[0][0]*a[0]+m[1][0]*a[1]+m[2][0]*a[2],m[0][1]*a[0]+m[1][1]*a[1]+m[2][1]*a[2],m[0][2]*a[0]+m[1][2]*a[1]+m[2][2]*a[2]],map=(m,a)=>add(turn(m,a),m[3]),chain=(a,b)=>[turn(a,b[0]),turn(a,b[1]),turn(a,b[2]),map(a,b[3])];
const rgb=h=>[h>>16,(h>>8)&255,h&255],mat=(h,metal=0,shine=.1,glow=0)=>[...(typeof h==='number'?rgb(h):h),metal,shine,glow];
const brass=mat(0xe6ac60,.91,.84),antique=mat(0x99532a,.85,.64),gold=mat(0xffd084,.89,.94,.085),silk=mat(0xffd392,.56,.63),lit=mat(0xffe4ad,.48,.62,.76),porcelain=mat(0xffefce,.1,.52),steel=mat(0x192734,.62,.52),velvet=mat(0xa3112a,.06,.24),ruby=mat(0xc3122b,.36,.86);
const spline=(keys,t)=>{
 const j=clamp(t)*(keys.length-1),i=min(keys.length-2,floor(j)),k=j-i,a=keys[max(0,i-1)],b=keys[i],c=keys[i+1],d=keys[min(keys.length-1,i+2)];
 return b.map((v,h)=>v+.5*k*(c[h]-a[h]+k*(2*a[h]-5*v+4*c[h]-d[h]+k*(3*(v-c[h])+d[h]-a[h]))))
};
const objects=[],parts=[];
class Obj{
 constructor(id,x,z,yaw,r,h,move=true){
  Object.assign(this,{id,x,z,yaw,r,h,move,y:0,parts:[],initial:[x,z,yaw]});objects.push(this);
 }
 part(id='',local=xf()){const m=new Part(this.id+id,local);this.parts.push(m);return m}
 pose(){this.matrix=xf([this.x,this.y,this.z],this.yaw,0,0,this.scale||1);for(let m of this.parts)m.m=chain(this.matrix,m.local)}
 reset(){[this.x,this.z,this.yaw]=this.initial;this.y=0;this.pose()}
}
class Part{
 constructor(id,local){this.id=id;this.local=local;this.v=[];this.i=[];this.tint=1;this.hide=false;parts.push(this)}
 vertex(pt,n,p){this.v.push(...pt,...n,...p);return this.v.length/12-1}
 facet(a,b,c,p,dir){let n=unit(cross(sub(b,a),sub(c,a)));if(dir&&dot(n,dir)<0)n=mul(n,-1);for(let v of [a,b,c])this.i.push(this.vertex(v,n,p))}
 surf(N,K,f,p,paint,inside=false,loop=true,local=null){
  const b=this.v.length/12,n=N+1,grid=[];
  for(let j=0;j<=K;j++)for(let i=0;i<=N;i++)grid.push(f(i/N,j/K,i,j));
  for(let j=0;j<=K;j++)for(let i=0;i<=N;i++){
   const at=i+j*n,u=i/N,v=j/K,pt=grid[at];
   let hi=i<N?1:(loop?1-N:0),lo=i>0?-1:(loop?N-1:0);
   let row=at,du=sub(grid[row+hi],grid[row+lo]);
   if(dot(du,du)<1e-15){row+=j===0?n:-n;du=sub(grid[row+hi],grid[row+lo])}
   let dv=sub(grid[at+(j<K?n:0)],grid[at-(j>0?n:0)]);
   let norm=unit(inside?cross(dv,du):cross(du,dv));
   const q=paint?paint(pt,u,v,norm):null;
   this.vertex(local?map(local,pt):pt,local?unit(turn(local,norm)):norm,q?[q[0],q[1],q[2],p[3],p[4],p[5]]:p);
   if(i*j){let t=b+at;this.i.push(t-n-1,t-n,t-1,t-1,t-n,t)}
  }
 }
 ball(pos,s,p,N=16,rot=null,paint=null,shape=null){
  let [a,b,c]=typeof s==='number'?[s,s,s]:s;
  this.surf(N,max(6,N*2/3|0),(u,v)=>{
   let l=P*(v-.5),w=cos(l),x=w*sin(T*u),y=sin(l),z=w*cos(T*u);
   return shape?shape(x,y,z):[a*x,b*y,c*z]
  },p,paint,false,true,rot?xf(pos,...rot):xf(pos));
 }
 tube(path,r,p,N=20,K=7,paint=null){
  let f=typeof path==='function'?path:v=>spline(path,v);
  let basis=[],a;
  for(let j=0;j<=N;j++){
   let t=j/N,b=f(t),d=unit(sub(f(min(1,t+.0001)),f(max(0,t-.0001))));
   if(!a)a=abs(d[1])<.88?Y:X;
   const h=unit(cross(d,a));a=unit(cross(h,d));basis.push([b,a,h,typeof r==='function'?r(t):r])
  }
  this.surf(K,N,(u,v,i,j)=>{let [pt,x,z,r]=basis[j];return add(pt,add(mul(x,r*cos(T*u)),mul(z,r*sin(T*u))))},p,paint)
 }
 ring(pos,r,w,p,n=48,rot=[0,0,0],scaleZ=1,K=7){
  this.surf(n,K,(u,v)=>{const a=r+w*cos(T*v);return [sin(T*u)*a,w*sin(T*v),cos(T*u)*a*scaleZ]},p,null,false,true,xf(pos,...rot))
 }
 revolve(pos,profile,p,n=48,phase=0,flat=false){
  const point=(i,j)=>{const [r,y]=profile[j],a=i*T/n+phase;return add(pos,[sin(a)*r,y,cos(a)*r])};
  if(flat){for(let j=1;j<profile.length;j++)for(let i=0;i<n;i++){
   const a=point(i,j-1),b=point(i+1,j-1),c=point(i,j),d=point(i+1,j);this.facet(a,b,c,p);this.facet(c,b,d,p)
  }}else this.surf(n,profile.length-1,(u,v,i,j)=>point(i,j),p);
 }
 drum(pos,a,b,h,p,n=36,phase=0){
  const v=h*.5;
  this.revolve(pos,[[.00001,-v],[b,-v]],p,n,phase);
  this.revolve(pos,[[b,-v],[a,v]],p,n,phase,n<12);
  this.revolve(pos,[[a,v],[.00001,v]],p,n,phase)
 }
 box(pos,size,p,r=.01,rot=O){
  const m=xf(pos,...rot),h=size.map(x=>x*.5);r=min(...h,r);
  for(let k=0;k<3;k++)for(let side of [-1,1]){
   let a=(k+1)%3,b=(k+2)%3;
   const q=i=>[0,.293,1,1,.293,0][i];
   const w=(i,k)=>(i<3?-1:1)*(h[k]-r*q(i));
   this.surf(5,5,(u,v,i,j)=>{
    let f=[];f[k]=h[k]*side;f[a]=w(i,a);f[b]=w(j,b);
    let inner=f.map((x,k)=>clamp(x,r-h[k],h[k]-r));
    return add(inner,mul(unit(sub(f,inner)),r))
   },p,null,side<0,false,m)
  }
 }
 finish(){this.v=new Float32Array(this.v);this.i=new Uint32Array(this.i);this.buffer=new Float32Array(this.v.length/2)}
}
// Silver tabby. Cheek markings and forehead stripes wrap around the skull.
const cat=new Obj('cat',1.112,1.25,-.47,.485,1.54),fur=mat(0xacb0b6,-.28,.08),cream=mat(0xfff1dc,-.13,.12),charcoal=mat(0x353138,-.18,.16), scarf=mat(0xb30d29,-.12,.13);
cat.scale=.834;
const ash=rgb(0xbcbaba),stripes=rgb(0x494751), ivory=rgb(0xffeed7);
let caress=0,waveAt=0,lookUp=0,restingTime=0;const raising=cat.part('.paw');const body=cat.part(), face=cat.part('.head'),eyes=[],lidPairs=[], ears=[],tail=cat.part('.tail');
const shapeHead=(x,y,z)=>[x*(.51+.018*y+.049*exp(-10*(y+.195)**2)),y*.428,z*.444*(1-.02*y)+.065*smooth(.74,1,z)*exp(-11*(y+.21)**2)];
function headPattern([x,y,z]){
 let a=abs(x),q=clamp(.49-y*1.08);
 let c=blend(rgb(0xa7aab3),rgb(0xe3dacc),q);
 let f=smooth(.02,.27,z);
 c=blend(c,ivory,clamp(.96*f*smooth(.007,-.18,y)+f*.92*exp(-33*(a*a+(y+.101)**2))+.57*f*exp(-117*((a-.211)**2+(y+.074)**2))));
 let cheeks=0;
 for(let j=0;j<3;j++){
  let offset=.071-j*.088+.24*(a-.31)+.022*sin(a*18+1+j*.8);
  cheeks=max(cheeks, smooth(.036,.008,abs(y-offset))*smooth(.296+j*.022,.443,a)*smooth(-.17,.16,z));
 }
 let stripesTop=0;
 for(let j=0;j<4;j++){
  let v=.03+j*.105+.036*sin(10*y+j)+.038*(.4-z);
  const w=max(.005,.031-.012*cos(16*y+j));
  stripesTop=max(stripesTop,smooth(w+.014,w*.42,abs(a-v))*smooth(.105+.018*j-.27*min(z-.35,0),.26+j*.026-.25*min(z-.35,0),y));
 }
 let back=smooth(.08,-.34,z)*pow(max(0,cos(34*x+3*y+1.6*sin(y*8))),2);
 let rim=f*.46*exp(-((a-.2)**2+(y-.004)**2)*52);
 const letter=smooth(.041,.012,abs(y-(.165+.086*(1-abs(a-.095)/.095))))*smooth(.18,.12,a)*f;
 c=blend(c,rgb(0xffc0aa),.43*f*exp(-116*((a-.29)**2+(y+.105)**2)));
 return mul(blend(c,stripes,max(cheeks*.87,stripesTop*.82,back*.73,rim*.65,letter*.9)),.968+rand()*.068)
}
face.ball(O,1,fur,96,null,headPattern,shapeHead);
const dark=mat(0x241923,0,.15),mouth=mat(0x562a2d,0,.05),pupil=mat(0x110e15,.12,.74),eyeLight=mat(0xfff8e5,.12,.25,.82);
for(let s of [-1,1]){
 let ear=cat.part('.ear'+s);ears.push(ear);
 ear.surf(28,18,(u,v)=>{
  let a=T*u,k=pow(1-v,.72),w=.191*k,n=.114*k;
  return [s*.127*v+w*sin(a),.405*v-.016*cos(a)*(1-v),-.062*v+n*cos(a)-.053*pow(max(0,cos(a)),2)*sin(v*P)]
 },fur,([x,y,z],u,v)=>{
  let q=cos(T*u);
  let a=blend(ash,stripes,.38+v*.28);
  a=blend(a,ivory,smooth(.02,.58,q)*.95);
  return blend(a,blend(rgb(0xa45155),rgb(0xf5b2a1),v),smooth(.48,.72,q)*smooth(.06,.22,v)*smooth(.99,.77,v))
 });
 for(let k of [-1,1]){
  ear.tube(t=>[s*.127*t+.143*k*(1-t)**.74,.405*t,-.062*t+.061*(1-t)**.66],t=>.014*(1-.72*t),cream,14,5)
 }
 let E=cat.part('.eye'+s);eyes.push(E);
 let lid=cat.part('.lid'+s);lidPairs.push(lid);
 lid.tube(t=>{let x=2*t-1;return [.105*x,.021-.032*x*x+.006*x*s,.004-.024*x*x]},t=>.0028+.007*sin(t*P)**.5,dark,14,6);
 const lens=(w,h,b,d,col,pigment)=>E.ball([0,0,b],1,col,24,null,pigment,(x,y,z)=>[x*w,h*y*(1-.068*x*x)+s*x*.009,d*z-.023*x*x]);
 lens(.112,.105,0,.028,mat(0x261f25,0,.1));
 lens(.103,.096,.007,.033,mat(0xbbbd6c,0,.13),([x,y,z])=>blend(rgb(0x52644b),rgb(0xf6de8f),smooth(.053,-.089,y)));
 E.ball([-.018*s,.005,.026],[.069,.08,.022],mat(0x17161e,.05,.25),20,null,([x,y])=>blend(rgb(0x161522),rgb(0x363941),smooth(.012,.085,y)));
 E.ball([-.032-.016*s,.045,.049],[.021,.019,.007],eyeLight,10);
 E.ball([-.007-.016*s,.065,.049],.007,eyeLight,8);
 E.ball([.033-.016*s,-.039,.045],.008,mat(0xbee6db,0,.16,.56),8);
 E.tube([[s*.082,.07,.012],[s*.104,.043,-.013],[s*.124,.043,-.024]],t=>.008*(1.01-t),dark,10,5);
 for(let j=0;j<3;j++){
  const y=-.105-j*.029;
  face.ball([s*(.126+.016*(j%2)),y,.481-j*.011],.0046,mat(0xa58876),7);
  face.tube([[s*.147,y,.454],[s*.282,y+.018-j*.016,.477],[s*.427,y+.01-j*.026,.461],[s*(.599-.026*j),y-.004-j*.05,.39]],t=>.00275*(1-.85*t),mat(0xfff1d9,0,.07,.15),9,5)
 }
 face.tube([[0,-.136,.489],[s*.027,-.153,.483],[s*.062,-.155,.479],[s*.089,-.141,.477]],t=>.0068*(1-.76*t),mouth,10,5);
}
face.tube([[0,-.11,.497],[0,-.139,.488]],.0053,mouth,5);
face.ball([0,-.093,.496],1,mat(0xb76a62,0,.16),20,null,null,(x,y,z)=>[x*(.044+.016*y),.031*y,.023*z]);
face.ball([-.008,-.081,.516],[.018,.004,.005],mat(0xffc6ab),8);
function stripe([x,y,z],o=0){
 let k=sin(28*y+8*z+1.23*sin(z*12+4*y)+o);
 return blend(blend(ash,ivory,.26*smooth(-.04,.22,z)),stripes,.94*smooth(.04,.61,k)*smooth(.064,.15,abs(x)+.095-z*.37));
}
body.ball([0,.453,-.052],1,fur,40,null,([x,y,z])=>blend(stripe([x,y,z]),ivory,smooth(.21,.37,z)*smooth(.31,.05,abs(x))), (x,y,z)=>[x*(.371-.082*y),y*.512,z*(.38-.059*y)+.086*y]);
for(let s of [-1,1]){
 body.ball([s*.258,.292,-.119],[.2,.279,.271],fur,30,[0,0,s*.14],pt=>stripe(pt,.25));
 body.ball([s*.283,.094,.049],[.162,.09,.21],fur,18);
 (s<0?raising:body).ball([s*.148,.349,.224],[.135,.336,.142],fur,30,[0,.122,s*.034],([x,y,z])=>blend(ash,stripes,smooth(.09,.7,sin(41*y+z*12+s*x*7))*smooth(-.254,-.174,y)*.54));
 (s<0?raising:body).ball([s*.149,.092,.282],[.142,.097,.173],cream,22);
 for(let j=-1;j<=1;j++)(s<0?raising:body).ball([s*.147+.062*j,.069,.373-abs(j)*.013],[.054,.058,.073],cream,14)
}

for(let s of [-1,1]){
 face.tube([[.36*s,.016,.251],[.473*s,-.021,.143],[.541*s,-.013,.085]],v=>.042*(1-v),fur,10,6);
 for(let j=0;j<4;j++){
  ears[s>0?1:0].tube([[.036*s,.076+j*.029,.057],[.056*s,.106+j*.022,.084],[.014*s,.147+j*.017,.092]],v=>.007*(1-v),cream,6,4)
 }
}
for(let j=-1;j<=1;j++)raising.ball([-.148+.059*j,.021,.346-.011*abs(j)],[.021,.011,.022],mat(0xcb837a),9);
raising.ball([-.148,.004,.271],[.051,.018,.047],mat(0xc3867a),12);
for(let n=0;n<9;n++){
 let a=n*T/9;
 body.ball([.019+.051*sin(a),.671+.05*cos(a),.47],.006,lit,6)
}
body.tube([[-.011,.657,.491],[.018,.645,.499],[.048,.657,.491]],.0045,antique,6,4);
const tailPoints=[[.1,.158,-.314],[.432,.144,-.407],[.587,.117,-.223],[.619,.104,.087],[.535,.097,.366],[.352,.102,.531],[.159,.151,.612]];
tail.tube(tailPoints,t=>.093+.014*sin(t*P)+.005*t,fur,80,15,(_,u,v)=>blend(rgb(0xb6b3b1),stripes,max(smooth(-.12,.32,cos(v*33+.4*sin(u*T))),smooth(.83,.88,v))));
tail.ball(tailPoints[6],.101,charcoal,20);
for(let i=0;i<3;i++)body.ring([0,.764+i*.063,.025],.346+i*.008,.079,mat([146+i*15,9,32+i*4],-.12,.19),48,[0,-.075+i*.05,.066-i*.046],.96,12);
for(let j=0;j<64;j++){
 const a=T*j/64;
 body.tube(t=>{const u=a+.044*sin(2.9*P*t),r=.422+.018*t-.012*cos(t*T*3);
  return [r*sin(u),.725+.194*t+.017*sin(a),.025+.97*r*cos(u)]},.006,mat(0xc72035,-.08,.14),9,4);
}
for(let j=0;j<2;j++){
 let ends=[[.25,.852,-.205],[.373,.71,-.227],[.444,.551,-.235+j*.105],[.522,.392+j*.092,-.334+.153*j]];
 body.tube(ends,.078,scarf,18,10);
 for(let k=0;k<7;k++){
  const a=k*T/7,b=add(ends[3],[.049*cos(a),.019,.049*sin(a)]);
  body.tube([b,add(b,[.022,-.063,-.011]),add(b,[.036+.016*cos(a),-.121+.009*sin(a),-.028+.014*sin(a)])],.012,scarf,8,6)
 }
}
body.ring([.02,.74,.437],.035,.009,brass,18,[0,P/2,0]);
body.ball([.02,.672,.44],.059,gold,18);body.ring([.02,.67,.44],.058,.005,antique,24);
body.ball([.02,.645,.492],[.013,.013,.005],mat(0x532617),10);
function poseCat(t,blink=1,watch=0,tilt=0){
 let stretch=caress*(.784+.19*sin(7*t));raising.local=chain(xf([0,.546,.211],0,-stretch*1.289,-.166*stretch),xf([0,-.546,-.211]));
 face.local=xf([-.028*watch,1.232+.011*sin(t*1.92)+.022*tilt,.062],-.036-.405*watch+.21*caress+.059*sin(t*1.66),-.192-.284*lookUp+.011*sin(t*1.8)-.19*watch,.061+.037*watch+.111*tilt-.195*caress);
 for(let i=0;i<2;i++){
  const s=i?1:-1,E=eyes[i];
  E.local=chain(face.local,xf([s*.208,-.009,.452],s*.519,-.091));
  lidPairs[i].local=E.local.slice();
  E.hide=blink<.196;lidPairs[i].hide=!E.hide;
  E.local[1]=mul(E.local[1],blink);
  ears[i].local=chain(face.local,xf([s*.282,.192,-.032],s*.342,0,-s*(.037+.072*tilt+.104*caress+.089*max(0,sin(t*3+s))**8)));
 }
 tail.local=xf([.003*tilt,0,0],-.043*tilt+.058*sin(2*t),-.043*tilt-.064*caress,.017*sin(3.28*t));
 cat.pose()
}
poseCat(0);

// Parcels, lantern, yarn and the lacquer music-box base.
const parcels=[];
function gift(x,z,yaw,size,h,col,ribbon){
 const box=new Obj('gift'+parcels.length,x,z,yaw,.6*size,h+.15),wrap=box.part(),cap=box.part('.lid',xf([0,h,0]));
 const d=size*.86;
 wrap.box([0,h*.45,0],[size,.9*h,d],col,.026);
 cap.box([0,-h*.074,0],[size+.035,.154*h,d+.035],col,.014);
 wrap.box([0,h*.845,0],[size+.001,.023*h,d+.002],mat(mul(col,.55),.18,.25),.004);
 for(let s of [-1,1]){
  wrap.box([0,h*.44,s*d*.5],[size*.151,h*.86,.008],ribbon,.003);
  wrap.box([s*size*.5,h*.44,0],[.009,h*.86,size*.151],ribbon,.003);
  cap.box([0,-h*.074,s*(d*.5+.018)],[size*.15,h*.154,.007],ribbon,.003);
  cap.box([s*(size*.5+.018),-h*.074,0],[.007,h*.154,size*.15],ribbon,.003)
 }
 cap.box([0,.005,0],[size+.034,.007,.136*size],ribbon,.003);
 cap.box([0,.006,0],[.134*size,.009,d+.035],ribbon,.003);
 for(let s of [-1,1]){
  const path=[[0,.06,0],[s*.193,.203,s*.02],[s*.292,.181,s*.074],[s*.296,.095,s*.074],[s*.181,.049,s*.054],[0,.052,0]];
  const f=(u,v)=>{let [x,y,z]=spline(path,v);return mul([x+.024*(u-.5),y+.012*cos(u*P),z+(u-.5)*.141],size)};
  cap.surf(7,28,f,ribbon,null,s===1,false);
  for(let u of [.015,.985])cap.tube(t=>f(u,t),.0037,gold,18,5);
  const f2=(u,v)=>{
   const t=v*(1-.082*(1-abs(u*2-1)));
   return mul([s*(.026+.291*t)+(u-.5)*.12,.049+.012*sin(P*2*t)-.016*t-.18*smooth(.74,1,t),s*(-.569*t+.022*sin(t*6))],size)
  };
  cap.surf(9,18,f2,ribbon,null,s>0,false);
 }
 cap.ball([0,.066*size,0],[size*.092,size*.073,size*.082],ribbon,14);
 parcels.push({box,cap,h,size});
}
gift(-1.165,.92,.31,.694,.671,mat(0x9d1129,.08,.33),silk);
gift(-.82,1.428,-.24,.432,.391,mat(0xffe2b1,.06,.41),ruby);
const lamp=new Obj('lamp',-.356,1.337,.17,.268,1.042),cage=lamp.part(),wick=lamp.part('.wick');
let lanternPos=[lamp.x,.419,lamp.z];
cage.drum([0,.04,0],.222,.238,.076,antique,8,P/8);
cage.drum([0,.087,0],.211,.226,.034,gold,8,P/8);
cage.drum([0,.119,0],.197,.204,.045,steel,8,P/8);
cage.drum([0,.149,0],.207,.213,.021,brass,8,P/8);
for(let j=0;j<8;j++){
 const a=(j+.5)*T/8,u=sin(a),v=cos(a);
 cage.tube([[u*.185,.14,v*.185],[u*.211,.626,v*.211]],.0115,brass,2,7);
 cage.ball([u*.21,.625,v*.21],.019,gold,8);
 const q=(t,r,h)=>[r*sin(a+t*P/4),h,r*cos(a+t*P/4)];
 cage.tube(t=>q(t,.202,.555+.056*sin(t*P)**.5),.006,brass,12,5);
 cage.tube(t=>q(t,.185,.204-.036*sin(t*P)),.005,brass,12,5)
}
cage.drum([0,.64,0],.237,.236,.035,brass,8,P/8);
cage.drum([0,.668,0],.228,.246,.02,lit,8,P/8);
cage.revolve(O,[[.23,.678],[.184,.707],[.091,.789],[.075,.785]],steel,8,P/8,true);
for(let j=0;j<8;j++){
 const a=T*(j+.5)/8;
 cage.tube([[.232*sin(a),.676,.232*cos(a)],[.184*sin(a),.707,.184*cos(a)],[.082*sin(a),.79,.082*cos(a)]],.008,gold,6,6)
}
cage.drum([0,.795,0],.083,.084,.052,antique,20);
cage.ring([0,.813,0],.083,.009,gold,24);
cage.ball([0,.835,0],[.095,.043,.095],brass,18);
cage.ball([0,.879,0],.035,gold,14);
cage.ring([0,.933,0],.109,.012,brass,30,[.21,P/2,0]);
cage.drum([0,.255,0],.085,.092,.199,mat(0xffcf8e,0,.2,.24),28);
cage.tube([[0,.354,0],[.004,.397,0]],.006,antique,2,5);
wick.ball([0,.446,0],1,mat(0xffdf8d,.04,.15,.97),17,null,null,(x,y,z)=>[x*.039*(1-.56*y)+.014*y,y*.088,z*.044*(1-.48*y)]);
const wool=new Obj('wool',1.636,1.359,0,.187,.36),skein=wool.part();
skein.ball([0,.173,0],.17,mat(0x890e27,-.1,.12),26);
for(let j=0;j<4;j++){
 const m=xf([0,.173,0],j*1.78,j*.67,.44+j*.46);
 for(let k=-4;k<=4;k++){
  let r=sqrt((.17+j*.0011)**2-(k*.012)**2);
  skein.tube(t=>map(m,[r*sin(T*t),k*.012+.014*sin(2*T*t),r*cos(T*t)]),.0074,k%3?velvet:mat(0xc22033),26,4)
 }
}
const base=new Obj('base',0,0,0,2.38,0,false),disc=base.part(),ground=base.part('Inlay');
disc.id='platter';
disc.surf(124,36,(u,v)=>[2.342*v*sin(T*u),.002,2.342*v*cos(T*u)],mat(0x0d222e,-1,0),null,true);
disc.revolve(O,[[0,-.184],[2.205,-.184],[2.293,-.136],[2.365,-.077],[2.383,-.027],[2.342,.002]],mat(0x112130,.56,.64),140);
ground.ring([0,-.031,0],2.376,.0135,brass,140);
ground.ring([0,-.118,0],2.316,.008,antique,140);
ground.ring([0,.003,0],2.273,.006,silk,140);
ground.ring([0,.003,0],2.098,.003,brass,140);
for(let j=0;j<120;j++){
 let a=j*T/120,r=2.197,y=.008;
 if(j%10===0)ground.ball([sin(a)*r,y,cos(a)*r],[.019,.009,.019],gold,8);
 else if(j%2===0)ground.tube([[r*sin(a),y,r*cos(a)],[(r+.025)*sin(a),y,(r+.025)*cos(a)]],.0034,antique,1,4)
}
const movables=objects.filter(o=>o.move);
// A ten-ridge, five-point star. Raised ridges front and back meet along an enamel band.
const crown=new Obj('crown',0,-.13,0,.418,.76,false),star=crown.part(),topY=5.377;crown.y=topY;
const vertices=Array.from({length:10},(_,i)=>{
 let a=i*P/5,r=i%2?.187:.412;
 return [r*sin(a),r*cos(a),0]
});
const honeyGold=mat(0xffcd70,.84,.71,.255),peachGold=mat(0xe59a40,.94,.57,.054),paleGold=mat(0xffefbc,.58,.5,.292);
for(let j=0;j<10;j++){
 const A=vertices[j],B=vertices[(j+1)%10],out=blend(A,B,.5);
 const edge=(p,z,f=1)=>[p[0]*f,p[1]*f,z];
 for(let s of [1,-1]){
  const a=edge(A,.034*s,.929),b=edge(B,.034*s,.929);
  const u=edge(A,.018*s),v=edge(B,.018*s);
  const M=[0,0,.193*s],d=[0,0,s];
  star.facet(a,b,M, (j%2?[peachGold,brass,honeyGold,peachGold,gold]:[paleGold,honeyGold,lit,honeyGold,paleGold])[j>>1],d);
  star.facet(u,v,a,j%2?lit:honeyGold,d);star.facet(v,b,a,j%2?paleGold:lit,d);
  if(j%2===0)star.tube([a,M],.0035,lit,1,5);
  star.tube([u,v],.0049,lit,1,5)
 }
 star.facet(edge(A,.018),edge(B,.018),edge(A,-.018),brass,out);
 star.facet(edge(A,-.018),edge(B,.018),edge(B,-.018),antique,out);
}
star.drum([0,-.264,0],.014,.024,.196,brass,12);
for(let i=0;i<4;i++)star.ring([0,-.282-i*.026,0],.019+i*.006,.005,gold,12);
star.ball([0,-.354,0],.032,honeyGold,10);
const tree=new Obj('fir',0,0,0,1.85,5.15,false),baubles=tree.part('.drops'),ornaments=[];
for(let j=0;j<43;j++){
 let v=((j+4)/47)**.73, a=T*j*.381966+.63;
 let r=.042+v*1.685,sz=(.033+rand()*.044)*(.47+.75*v);
 let x=r*sin(a),z=r*cos(a)-.13,y=5.028-v*4.31+noise()*.063;
 if(z>.34&&x>.7&&y<1.72)continue;
 if(x>1.16&&x<1.37&&y<1.57&&z<-.6){x-=.27;y+=.261;sz*=.74}
 let p=[x,y,z],pigment=[ruby,brass,porcelain,gold,ruby,mat(0x518181,.61,.74)][j%6];
 baubles.ball(p,sz,pigment,14);baubles.drum([x,y+sz,z],sz*.192,sz*.26,sz*.31,brass,8);
 baubles.tube([[x,y+sz,z],[x*.976,y+sz+.073+rand()*.066,z*.97]],.0025,silk,1,4);
 ornaments.push([x,y+sz*.67,z,sz]);
}
// A pair of glazed red cherries tied to one stem.
for(let s of [-1,1]){
 baubles.tube([[-.72,2.527,.774],[-.735+s*.064,2.44,.8],[-.728+s*.079,2.378+s*.027,.824]],.007,brass,12,5);
 baubles.ball([-.728+s*.081,2.335+s*.027,.823],.076,ruby,18)
}
baubles.ball([-.644,2.558,.772],[.107,.03,.017],mat(0x699284,.56,.39),14,[.22,.15,.33]);

// Small suspended objects, each with a pivot at the thread, including clappers.
const pendants=[],frost=mat(0xbcf7ff,.53,.71,.24),sapphire=mat(0x468da9,.66,.82,.09),holly=mat(0x137666,.17,.26);
function charm(a,y,type,scale=1){
 const r=.16+(5.16-y)*.411,pt=[sin(a)*r,y,cos(a)*r-.13],p=tree.part('.'+type,xf(pt,a,0,0,scale)),bell=type==='bell',sock=type==='sock';
 const q=bell?tree.part('.heart'):null;
 const thread=[pt[0]*.876,y+.138,pt[2]*.876-.014];
 baubles.tube([thread,pt],.0031,brass,2,5);
 p.ring([0,-.017,0],.026,.006,brass,14,[0,P/2,0]);
 if(bell){
  p.revolve(O,[[.01,-.247],[.102,-.236],[.112,-.22],[.106,-.207],[.09,-.18],[.075,-.115],[.057,-.082],[.016,-.066]],gold,22);
  p.ring([0,-.223,0],.113,.008,honeyGold,24);
  p.ring([0,-.196,0],.102,.005,antique,24);
  p.ring([0,-.119,0],.075,.006,paleGold,20);
  q.tube([[0,-.16,0],[0,-.27,0]],.008,antique,1,6);
  q.ball([0,-.267,0],.028,brass,12);
  for(let s of [-1,1]){
   p.ball([s*.06,-.044,0],[.07,.036,.018],velvet,12,[0,0,s*.46]);
   p.tube([[0,-.066,.026],[s*.051,-.102,.067],[s*.096,-.143,.048]],t=>.022*(1-.43*t),velvet,10,6)
  }
  p.ball([0,-.056,.031],.032,ruby,10)
 }else if(sock){
  p.tube([[0,-.061,0],[-.004,-.163,0],[.01,-.24,0],[.09,-.265,0],[.132,-.259,0]],t=>.077-.021*t,velvet,18,12);
  p.ball([.136,-.258,0],[.061,.056,.054],cream,12);
  p.ball([-.005,-.24,0],.065,cream,12);
  p.ball([0,-.058,0],[.105,.05,.089],cream,16);
  p.ring([0,-.087,0],.082,.004,brass,18,O,.916);
  for(let i=0;i<3;i++){let u=i*P/3;p.tube([[-.035*cos(u),-.147-.035*sin(u),.07],[.035*cos(u),-.147+.035*sin(u),.07]],.0055,paleGold,1,5)}
  for(let s of [-1,1])p.ball([-.026+s*.029,-.048,.083],[.035,.011,.008],holly,10,[0,0,s*.42]);
  p.ball([-.026,-.055,.092],.016,ruby,8)
 }else{
  for(let i=0;i<6;i++){
   const A=i*T/6,B=A+T/6;
   const pt=a=>[sin(a)*.074,-.133,cos(a)*.074];
   const lo=[0,-.273,0],hi=[0,-.037,0];
   p.facet(lo,pt(B),pt(A),i%2?frost:sapphire,pt(A));
   p.facet(hi,pt(A),pt(B),i%2?paleGold:frost,pt(A));
   p.tube([hi,pt(A),lo],.0025,frost,2,4);
  }
  p.ring([0,-.135,0],.074,.004,gold,6);
  p.ball([0,-.279,0],.017,lit,8)
 }
 pendants.push({pt,p,q,a,scale,type})
}
for(const item of [[-.91,3.76,'bell',.92],[.68,3.133,'sock',.92],[-1.19,2.345,'sock',1.05],[1.17,2.32,'bell',1.17],[-.46,1.604,'bell',1.12],[-1.04,1.175,'drop',1.21],[.075,2.942,'drop'],[1.43,4.15,'drop',.86],[-2.92,3.18,'bell'],[2.72,1.531,'sock',1.12],[-2.28,1.853,'drop',1.22],[2.094,2.732,'drop'],[-2.71,4.105,'sock',.74]])charm(...item);
function sway(t){
 const w=t<0?0:smooth(0,.32,t)*smooth(4.42,2,t);
 for(let {pt,p,q,a,scale} of pendants){
  const h=w*sin(11*t+a*2.6);
  p.local=xf(pt,a+.52*w*sin(4*t+a),.13*w*cos(a+t*5),.472*h+.083*sin(a*5),scale);
  if(q)q.local=chain(p.local,xf(O,0,0,-h*.36))
 }
 tree.pose()
}
sway(-1);
// A miniature articulated visitor. Painted face, individual tapered locks and cherry pins.
const guest=new Obj('visitor',.103,1.625,.52,.345,2.29,false);
const coat=guest.part('.coat'),portrait=guest.part('.portrait'),bob=guest.part('.bob'),fringe=guest.part('.fringe'),gaze=[],legs=[],arms=[];
const cocoa=mat(0x30212b,0,.12),ink=mat(0x1b121d,0,.05),chestnut=mat(0x412933,0,.17),rosewood=mat(0x682b39,.05,.16),plum=mat(0x730e26,.03,.21),whipped=mat(0xffefdc,-.24,.09),winter=mat(0xf9e2c2,-.09,.11),leather=mat(0x452a32,.14,.36),biscuit=mat(0xffcaa4,0,.08),snow=mat(0xfff5e8,-.12,.12);
portrait.toon=true;
portrait.ball(O,1,biscuit,60,null,([x,y,z])=>{
 let r=smooth(.01,.33,z);
 return blend(blend(rgb(0xffc294),rgb(0xffdfbc),r*.87),rgb(0xff8b81),r*(.59*exp(-150*((abs(x)-.231)**2+(y+.149)**2))+.25*exp(-400*(x*x+(y+.149)**2))))
},(x,y,z)=>[x*.439*(1-.145*smooth(-.19,-1,y)),y*.435,z*.432+.021*smooth(-.35,-.95,y)]);
for(let s of [-1,1]){
 portrait.ball([s*.393,-.076,0],[.066,.085,.051],biscuit,12);
 portrait.ball([s*.429,-.147,.021],.022,paleGold,10);
 let E=guest.part('.gaze'+s);E.toon=true;gaze.push(E);
 // The lash line and iris follow the curvature of the cheek.
 E.ball(O,1,snow,22,null,null,(x,y,z)=>[x*.103,y*.076*(1-.25*x*x)+.011*s*x,.024*z-.014*x*x]);
 const ir=(x,y,z)=>[ .069*x,.075*y,.019*z-.011*x*x];
 E.ball([-.013*s,.006,.018],1,cocoa,24,null,([x,y])=>{
   let r=hypot(x/.069,y/.075),c=blend(rgb(0x231520),rgb(0xc56b3c),smooth(.028,-.081,y));
   return blend(c,rgb(0x25131b),max(smooth(.82,1,r),smooth(.67,.46,r)*.95))
 },ir);
 E.tube([[-s*.095,.012,0],[-s*.059,.061,.018],[s*.008,.077,.025],[s*.078,.059,.012],[s*.121,.057,-.014]],u=>.002+.014*pow(sin(P*u),.66),ink,18,6);
 E.tube([[s*.096,.04,.006],[s*.102,.066,.004],[s*.107,.078,-.006]],t=>.009*(1-t),ink,5,5);
 E.tube([[s*.1,.043,-.007],[s*.098,.001,-.005],[s*.078,-.037,.001],[s*.029,-.066,.008]],t=>.007*(1-.69*t),ink,10,5);
 E.ball([-.023-.012*s,.036,.037],[.021,.017,.006],eyeLight,10);
 E.ball([.034-.012*s,-.031,.033],.009,eyeLight,9);
 E.tube([[-.033-.012*s,-.049,.021],[.001-.012*s,-.057,.03],[.026-.012*s,-.051,.022]],.005,mat(0xffbd60,.13,.13,.18),7,5);
 portrait.tube([[s*.086,.064,.427],[s*.155,.089,.403],[s*.223,.088,.369],[s*.268,.064,.343]],t=>.012*(1-.74*t*t),cocoa,10,5);
 for(let i=0;i<3;i++){
  let x=.215+i*.02,y=-.174+i*.005,z=.432*sqrt(1-(x/.434)**2-(y/.435)**2);
  portrait.tube([[s*x,y,z+.003],[s*(x+.009),y+.019,z+.002]],.0028,mat(0xe89080),3,4)
 }
}
portrait.ball([0,-.146,.405],[.018,.014,.01],biscuit,12);
portrait.tube([[-.061,-.208,.377],[-.025,-.226,.373],[.017,-.227,.373],[.051,-.216,.375],[.065,-.203,.379]],t=>.003+.004*sin(t*P),mat(0xa04442),13,5);
const hairLight=rgb(0x714540),hairDark=rgb(0x281c29),hairMid=rgb(0x412933);
function sheen([x,y,z],u,v){
 const h=.48+.28*cos(8*x+.7)+.15*sin(42*x+3*y)+.07*sin(76*x);
 return blend(blend(hairDark,hairMid,h),hairLight,(.086+.524*exp(-210*(y-.225-.055*sin(x*9))**2))*(.56+.35*cos(31*x+2*y)+.06*sin(65*x)))
}
bob.surf(64,22,(u,v)=>{
 const a=T*u,low=-.46+(.87+.066*sin(a*5))*smooth(.2,.82,cos(a));
 const b=mix(low,1.571,v);
 return [.492*sin(a)*cos(b),.042+.488*sin(b),.475*cos(a)*cos(b)-.025]
},cocoa,sheen);
bob.surf(52,19,(u,v)=>{
 let a=1.076+(T-2.152)*u+(.092*sin(u*24+1.5)+.021)*v;
 const k=1+.065*v+.075*sin(v*P)-.07*v**4+.024*sin(45*u+2*v);
 return [.477*k*sin(a),.141-.789*v+(.038*cos(45*u)-.052*sin(9*u))*v**4,.45*k*cos(a)-.031-.078*v*v]
},cocoa,sheen,true,false);
function lock(part,nodes,width,thick,angle=0,hue=0){
 part.surf(10,19,(u,v)=>{
  let p=spline(nodes,v),d=sub(spline(nodes,v+.002),spline(nodes,v-.002));
  let out=[sin(angle),0,cos(angle)],side=unit(cross(out,d)),up=unit(cross(d,side));
  const f=(.36+.64*smooth(0,.31,v))*(1-.996*pow(v,3.5));
  return add(p,add(mul(side,width*sin(T*u)*f),mul(up,thick*cos(T*u)*f)))
 },cocoa,(pt,u,v)=>mul(sheen(pt,u,v),1+hue+.047*sin(21*u-.52*v)),true);
}
for(let i=0;i<9;i++){
 let a=1.22+i*(T-2.44)/8,w=sin(i*3.8)*.032;
 let nodes=[.0,.26,.52,.78,1].map(t=>{
   let b=a+(.088+.058*cos(i))*t,r=.433+.077*sin(t*2.9)+.056*t**6;
   return [sin(b)*r,.16-t*(.844+w),cos(b)*r-.054-.088*t*t]
 });
 lock(bob,nodes,.132,.058,a,i%2?.03:-.09)
}
for(let s of [-1,1]){
 lock(fringe,[[.15*s,.41,.136],[.365*s,.264,.226],[.432*s,-.066,.188],[.423*s,-.422,.151],[.525*s,-.58,.086],[.602*s,-.599,.085]],.117,.074,s*.91,.034);
 lock(fringe,[[s*.344,.278,.195],[s*.386,.106,.233],[s*.383,-.163,.243],[s*.363,-.36,.201],[s*.408,-.486,.159]],.066,.043,s*.59,.16);
 lock(fringe,[[s*.323,.278,.18],[s*.47,.089,.052],[s*.483,-.223,.017],[s*.486,-.533,-.026],[s*.555,-.628,-.11]],.093,.06,s*1.28,-.082)
}
lock(fringe,[[.134,.458,.118],[.025,.399,.257],[-.126,.294,.367],[-.289,.169,.32],[-.354,.044,.28]],.118,.059,-.28,.02);
lock(fringe,[[.088,.399,.216],[-.036,.324,.356],[-.103,.233,.407],[-.203,.14,.379],[-.292,.073,.326]],.072,.046,-.19,.105);
lock(fringe,[[.097,.402,.26],[.057,.315,.369],[.009,.218,.424],[-.107,.143,.437]],.051,.035,0,.121);
lock(fringe,[[.086,.44,.165],[.178,.388,.286],[.253,.234,.351],[.343,.104,.316],[.398,.019,.215]],.101,.067,.46,.016);
lock(fringe,[[.102,.391,.244],[.132,.33,.352],[.176,.224,.406],[.246,.153,.364]],.056,.034,.35,.101);
fringe.tube([[.074,.511,.06],[-.011,.54,.076],[-.162,.532,.106],[-.245,.468,.128]],t=>.014*(1-t),cocoa,13,6);
// Two cherries, like the small pair tucked among the branches.
for(let s of [-1,1]){
 const b=[-.351+.048*s,.116+.013*s,.371+s*.037];
 fringe.tube([[-.324,.26,.314],[-.35+.024*s,.186,.353+.017*s],b],.0071,gold,8,6);
 fringe.ball(b,.052,ruby,14);
 fringe.ball(add(b,[-.022,.021,.037]),.009,eyeLight,8)
}
fringe.ball([-.36,.257,.294],[.075,.027,.033],holly,14,[-.63,0,-.23]);
fringe.ball([-.324,.26,.328],.022,honeyGold,9);

// The pivots of the skirt, scarf and coat are at the waist.
coat.surf(60,11,(u,v)=>{
 let r=.361-.211*v+.018*sin(12*T*u)*pow(1-v,1.3);
 return [r*sin(T*u),-.228+.394*v+.011*cos(12*T*u)*(1-v),r*.85*cos(T*u)]
},plum,([x,y,z],u,v)=>blend(rgb(0x8d0c24),rgb(0xcd2a3b),.46+.28*sin(u*T*12)+.16*sin(u*T*36)));
coat.ring([0,-.21,0],.378,.008,silk,60,O,.861);
coat.drum([0,-.202,0],.33,.336,.012,plum,24);
const hem=(u,t)=>{
 const r=.254+.106*(1-t)**3-.047*t**7+.009*sin(8*u);
 return [r*sin(u),-.181+.737*t+.076*exp(-23*(sin(u*.5)**2))*(1-t),.854*r*cos(u)]
}
coat.surf(48,14,(u,v)=>hem(u*T,v),winter,([x,y,z],u,v)=>blend(rgb(0xffedcd),rgb(0xc9a993),.21+.12*sin(T*8*u)+.25*v*v));
coat.tube(t=>hem(t*T,0),.033,whipped,62,8);
coat.tube(t=>hem(t*T,.073),.0049,gold,68,5);
coat.tube(t=>hem(0,t),.009,leather,20,5);
for(let s of [-1,1]){
 let f=t=>hem(s*(.686+t*.444),.244+.042*t);
 coat.tube(f,.017,whipped,8,6);
 coat.tube(t=>add(f(t),[0,-.027,0]),.005,brass,9,5)
}
for(let i=0;i<3;i++){
 let v=.298+.173*i,c=hem(0,v);
 coat.tube([add(c,[-.074,0,0]),add(c,[0,-.004,.013]),add(c,[.074,0,0])],.007,leather,6,5);
 for(let s of [-1,1])coat.ball(add(c,[.067*s,0,.003]),.012,antique,7);
 coat.ball(add(c,[.014,.002,.016]),[.041,.016,.021],brass,10,[0,0,-.12])
}
for(let i=0;i<3;i++)coat.ring([0,.531+.057*i,.021],.277-i*.021,.065,scarf,32,[0,-.076,.135-i*.09],1,10);
coat.ball([-.153,.559,.279],[.096,.081,.066],velvet,14);
coat.ball([-.154,.562,.342],.033,paleGold,12);
const tassel=guest.part('.scarf');
for(let i=0;i<2;i++){
 let f=t=>[-.104-i*.089-.312*t,.52-.254*t-.048*sin(4.1*t+i)+i*.054,-.153-.54*t+.046*sin(6*t)];
 tassel.surf(12,22,(u,v)=>add(f(v),[.083*sin(u*T),.031*cos(u*T),-.027*sin(u*T)]),scarf,(_,u,v)=>v>.773&&v<.842?rgb(0xf4c584):rgb(0xb7112e));
 for(let j=-2;j<=2;j++){let a=add(f(1),[j*.03,.008,-j*.01]);tassel.tube([a,add(a,[-.038,-.023,-.031]),add(a,[-.06,-.064,-.057])],.009,velvet,6,4)}
}
for(let s of [-1,1]){
 const thigh=guest.part('.leg'+s),boot=guest.part('.boot'+s);
 const sole=guest.part('.shoe'+s);
 legs.push({thigh,boot,sole,s});
 thigh.tube([O,[0,-.296,0]],.084,cocoa,2,12);thigh.ball([0,-.29,0],.084,cocoa,12);
 boot.tube([O,[0,-.31,0]],t=>.081+.008*sin(t*P),cocoa,6,12);
 boot.revolve(O,[[.092,-.302],[.094,-.251],[.103,-.138],[.111,-.095]],leather,14);
 boot.ring([0,-.116,0],.096,.026,whipped,16);
 boot.ring([0,-.194,0],.102,.01,plum,16);
 boot.ball([s*.096,-.19,.023],[.016,.018,.042],brass,9);
 sole.ball([0,-.324,.045],[.113,.106,.172],leather,18);
 sole.ball([0,-.395,.041],[.119,.033,.172],cocoa,16);
 sole.ring([0,-.366,.042],.111,.008,antique,18,O,1.404,5);
 const up=guest.part('.sleeve'+s),down=guest.part('.cuff'+s),mitten=guest.part('.mitten'+s);
 arms.push({up,down,mitten,s});
 up.ball([0,-.126,0],[.113,.222,.109],winter,16);
 down.tube([O,[0,-.237,0]],t=>.093+.02*t,winter,3,12);
 down.ball(O,.099,winter,12);
 down.ring([0,-.232,0],.086,.031,whipped,16);
 down.ring([0,-.19,0],.111,.0055,silk,16);
 mitten.ball(O,[.084,.114,.075],velvet,16);
 mitten.ball([-.052*s,.002,.042],[.047,.061,.048],velvet,11,[0,0,s*.62]);
 mitten.tube([[-.02,.01,.074],[0,-.018,.078],[.02,.01,.074]],.0057,silk,5,5)
}
// Pearl edging, embroidered cuffs, and a cross-woven scarf.
for(let s of [-1,1]){
 const cuff=arms[s>0?1:0].down;
 for(let k=0;k<10;k++){
  let a=T*k/10;
  cuff.tube([[-.102*sin(a-.12),-.16,.102*cos(a-.12)],[-.109*sin(a),-.183,.109*cos(a)],[-.102*sin(a+.12),-.16,.102*cos(a+.12)]],.004,rosewood,4,4)
 }
 for(let j=0;j<4;j++){
  const a=s*(.111+.163*j);
  coat.tube(t=>hem(a,.075+t*.084),.004,whipped,6,4);
  coat.ball(hem(a,.16),.0095,paleGold,6)
 }
 for(let n=0;n<4;n++){
  fringe.tube([[s*.341,.279,.201],[s*(.406-.005*n),.098,.263+.009*n],[s*(.385-.009*n),-.178,.268+.009*n],[s*(.372-.015*n),-.324,.214],[s*(.42-.009*n),-.449,.194]],v=>.0035*sin(v*P),n===0?mat(0x905f4a):chestnut,16,4)
 }
}
for(let j=0;j<42;j++){
 let u=j*T/42;
 coat.tube(v=>{
  let r=.333-.046*v-.009*cos(v*P*6),a=u+.036*sin(v*P*3);
  return [r*sin(a),.501+.164*v+.026*sin(a),.019+r*cos(a)]
 },.0051,mat(0xc91a35),8,4)
}
fringe.ball([-.284,.263,.341],[.046,.016,.016],mat(0x549675,.19,.25),10,[.08,-.12,.61]);
for(let i=0;i<5;i++)fringe.ball([-.321+.016*cos(i*T/5),.261+.016*sin(i*T/5),.348],.009,paleGold,7);

const hideGuest=hidden=>{for(let p of guest.parts)p.hide=hidden};
hideGuest(true);
let guestAnchor=null,manual=null;
function restSpot(){
 if(manual)return [manual.x,0,manual.z];
 if(guestAnchor)return guestAnchor;
 let best=null,score=1e9;
 for(let n=0;n<36;n++){
  let a=.395+(n%2?-1:1)*ceil(n/2)*T/36;
  let x=cat.x-1.065*cos(a),z=cat.z+1.065*sin(a),r=hypot(x,z);
  let q=.18*n+max(0,r-1.97)*60+max(0,1.35-r)*15+max(0,-z)*1.14;
  for(let ob of movables)if(ob!==cat)q+=max(0,.323+ob.r-hypot(x-ob.x,z-ob.z))*39;
  if(q<score){score=q;best=mul([x,0,z],min(1,1.974/(r||1)))}
 }
 return best
}
function poseGuest(age,t,pet=0,blink=1){
 if(age<0){hideGuest(true);return}
 hideGuest(false);
 const span=2.22,v=clamp(age/span),u=mix(v,smooth(0,1,v),.46),moving=smooth(0,.29,age)*smooth(span,span-.426,age),gait=4.5*T*u,step=sin(gait),up=step*step*moving;
 const end=restSpot(),route=[[-1.95,0,-.44],[-2.034,0,.366],[-1.739,0,1.153],[-1.202,0,1.746],[-.576,0,1.989],end];
 if(age>=span&&!guestAnchor)guestAnchor=end;
 const loc=spline(route,u),dir=sub(spline(route,u+.01),spline(route,u-.01)),arrive=smooth(.73,1,v),stroke=.5-.5*cos(5*t);
 const angle=atan2(cat.x-loc[0],cat.z-loc[2]),rest=angle*.249+.1;
 guest.x=loc[0];guest.z=loc[2];guest.y=.001+.061*up-.043*moving+(manual?manual.y:0);
 guest.scale=.98*(.018+.982*smooth(0,.442,age));
 guest.yaw=manual?manual.yaw:mix(atan2(dir[0],dir[2]),rest+.176*pet,arrive);
 const lean=.056+.073*moving+.128*pet+.014*sin(3*t)*arrive;
 let waist=xf([0,.73,.015],-.119*step*moving,lean,-.066*arrive-.11*pet+.051*step*moving);
 coat.local=waist;
 tassel.local=chain(waist,xf(O,.143*step*moving,-.14*moving-.031*sin(t*2),-.082*moving));
 const head=chain(waist,xf([0,1.036,-.023],-.288*moving+.041*arrive+.043*pet-.461*waveAt-.145*lookUp,-.094*moving+.071*arrive+.079*pet-.42*lookUp-.106*waveAt,.044+.136*waveAt+.024*sin(2.23*t)-.05*pet+.048*step*moving));
 portrait.local=head;fringe.local=head;bob.local=chain(head,xf(O,.056*moving*step+.038*waveAt,.04*up+.034*sin(2*t)));
 for(let i=0;i<2;i++){
  const s=i?1:-1;
  gaze[i].local=chain(head,xf([.17*s,-.053,.401],s*.414,.11));
  gaze[i].local[1]=mul(gaze[i].local[1],blink)
 }
 // Solve the knee from the lifted heel and land with the sole held level.
 for(let {s,thigh,boot,sole} of legs){
  const swing=s*cos(gait),lead=s*step,returning=smooth(-.433,.738,swing);
  const dz=.03*s+moving*(.165*lead-.053*returning-.03*s);
  const ankle=.126+moving*(returning*(.096+.136*max(0,-lead))+.047*max(0,-lead)**4+.022*lead**6);
  const dy=.723+.001+.061*up-.043*moving-ankle;
  const A=.29,B=.303,d=clamp(hypot(dy,dz),.11,A+B);
  const h=-atan2(dz,dy)-Math.acos(clamp((d*d+A*A-B*B)/(2*d*A),-1,1)),k=Math.acos(clamp((d*d-A*A-B*B)/(2*A*B),-1,1));
  const toe=moving*(returning*(.321-.216*lead)+.066*max(0,-lead)**3-.082*max(0,lead)**3);
  thigh.local=xf([s*.137,.723,0],.113*s,h,.028*s);
  boot.local=chain(thigh.local,xf([0,-A,0],0,k));
  sole.local=chain(boot.local,chain(xf([0,-B,0],0,toe-h-k),xf([0,B,0])))
 }
 for(let {s,up,down,mitten} of arms){
  const a=map(waist,[s*.235,.454,0]),p=.627*moving*step*s-.075,lift=arrive*smooth(0,.99,arrive)*(s>0?.455:.188);
  const hello=s<0?waveAt:0;const shoulder=xf(a,.117*s,p-.813*hello,s*(.188+.108*moving+lift+hello*1.817));
  const elbow=map(shoulder,[0,-.269,0]);
  let b=map(chain(shoulder,xf([0,-.269,0],0,-.256-.886*moving-lift*.25,-hello*(.62+.426*sin(t*13)))),[0,-.317,0]);
  // Solve the two sleeve segments to meet the tabby's brow at the end of the stroke.
  let reach=s===1?pet:0;
  if(reach>.0001){
   const target=map(face.m,[-.071+.061*stroke,.475-.025*stroke,.106+.143*stroke]);
   const dx=target[0]-guest.x,dz=target[2]-guest.z,theta=guest.yaw;
   const palm=mul([dx*cos(theta)-dz*sin(theta),target[1]-guest.y,dx*sin(theta)+dz*cos(theta)],1/guest.scale);
   b=blend(b,palm,reach)
  }
  const vec=sub(b,a),len=clamp(hypot(...vec),.075,.623),d=unit(vec);
  const norm=unit(sub([.33*s,-1,-.34],mul(d,dot([.33*s,-1,-.34],d))));
  const h=(len*len+.277**2-.337**2)/(2*len),k=sqrt(max(0,.277**2-h*h));
  const e=blend(elbow,add(a,add(mul(d,h),mul(norm,k))),reach);b=add(a,mul(d,len));
  function along(a,b,l){
   let y=unit(sub(a,b)),x=unit(cross(y,abs(y[2])<.92?Z:X));
   return [x,mul(y,hypot(...sub(a,b))/l),unit(cross(x,y)),a]
  }
  up.local=along(a,e,.269);down.local=along(e,b,.317);mitten.local=along(b,add(b,unit(sub(b,e))),1)
 }
 guest.pose()
}
// Perspective camera and software depth buffer. Positive z is towards the eye.
let W,H,pix,depth,layer,viewRight,viewUp,eye,focus,distance,focal,unitPx,cx,cy,redraw=true;
let yaw=0,pitch=.112,zoom=1,offsetX=0,offsetY=0;
function resize(w,h,bytes){
 W=w;H=h;pix=new Uint32Array(bytes||new ArrayBuffer(w*h*4));depth=new Float32Array(w*h);layer=new Uint32Array(w*h);redraw=true
}
function camera(){
 let a=cos(yaw+viewDrift),b=sin(yaw+viewDrift),c=cos(pitch),s=sin(pitch);
 eye=[b*c,s,a*c];viewRight=[a,0,-b];viewUp=[-b*s,c,-a*s];
 focus=[0,2.56,-.06];
 focal=max(H*2.45,W*.92);let h=7.39-.88*s*s+.28*sin(2*pitch),f=min(H/h,W/5.23);
 let dist=focal/f;
 const lim=(y,r)=>((y-2.56)*c-r*s)*dist/(dist-((y-2.56)*s+r*c));
 let top=max(lim(5.716,-.07),lim(1.7,-1.96),lim(0,-2.35)),bot=min(lim(-.17,2.4),lim(-.17,-2.32));
 f=min(f,.86*H/(top-bot));
 const trim=clamp(.5*(top-bot)*f/H,0,.43);
 const lift=clamp((trim-.26)*4.2,.04,.456)*fold;
 f=min(f,(.866-.89*fold)*H/(top-bot));
 notePlace=min(1-.513*noteBand,.5-lift+(top-bot)*f*.5/H+.64*noteBand+.015);
 unitPx=f*zoom;distance=focal/unitPx;
 cx=W*(.5+offsetX);cy=H*(.5+offsetY-lift)+f*(top+bot)*.5*zoom;
}
function project(pos){
 let rel=sub(pos,focus),z=dot(rel,eye),k=focal/(distance-z);
 return [cx+k*dot(rel,viewRight),cy-k*dot(rel,viewUp),z,k];
}
function unproject(x,y,z=0){
 const k=(distance-z)/focal;
 return add(focus,add(mul(eye,z),add(mul(viewRight,(x-cx)*k),mul(viewUp,(cy-y)*k))))
}
const key=unit([-.7,1,.48]),edge=unit([.47,.83,-.71]);
function drawPart(o,model=o.m){
 if(o.hide||o.invisible)return;
 const v=o.v,b=o.buffer,idx=o.i,[l,m,n,q]=model,
 [a,d,g]=l,[h,e,i]=m,[j,f,k]=n,[tx,ty,tz]=q,invL=1/sqrt(dot(l,l)),invM=1/sqrt(dot(m,m)),invN=1/sqrt(dot(n,n));
 const [ex,ey,ez]=eye,[rx,ry,rz]=viewRight,[ux,uy,uz]=viewUp,[ox,oy,oz]=focus;
 const [lx,ly,lz]=lanternPos, ax=ex*distance+ox,ay=ey*distance+oy,az=ez*distance+oz;
 const isDisc=o.id==='platter';
 for(let p=0,u=0;p<v.length;p+=12,u+=6){
  let x=a*v[p]+h*v[p+1]+j*v[p+2]+tx,y=d*v[p]+e*v[p+1]+f*v[p+2]+ty,z=g*v[p]+i*v[p+1]+k*v[p+2]+tz;
  let dx=x-ox,dy=y-oy,dz=z-oz,dep=ex*dx+ey*dy+ez*dz,scale=focal/(distance-dep);
  b[u]=cx+(rx*dx+ry*dy+rz*dz)*scale;b[u+1]=cy-(ux*dx+uy*dy+uz*dz)*scale;b[u+2]=dep;
  let L=v[p+3]*invL,M=v[p+4]*invM,N=v[p+5]*invN,nx=a*L+h*M+j*N,ny=d*L+e*M+f*N,nz=g*L+i*M+k*N;
  let vx=ax-x,vy=ay-y,vz=az-z,iv=1/sqrt(vx*vx+vy*vy+vz*vz);vx*=iv;vy*=iv;vz*=iv;
  let nd=clamp(nx*vx+ny*vy+nz*vz),fr=(1-nd)**3;
  let mx=nd*2*nx-vx,my=nd*2*ny-vy,mz=nd*2*nz-vz;
  let sun=clamp(nx*key[0]+ny*key[1]+nz*key[2]),rim=clamp(nx*edge[0]+ny*edge[1]+nz*edge[2]);
  let base=.54+.108*ny+.42*sun;
  let X=lx-x,A=ly-y,B=lz-z,ll=X*X+A*A+B*B+.026,dist=1/sqrt(ll);
  let direct=max(0,(X*nx+A*ny+B*nz)*dist),lan=(.26+direct*.98)*.24/(ll+.156);
  let tree=max(0,(-x*nx+(2.5-y)*ny+(-.12-z)*nz)/sqrt(x*x+(2.5-y)**2+(z+.12)**2+.01));
  let metal=v[p+9],shine=v[p+10],light=v[p+11];
  let sm=max(0,metal),soft=max(0,-metal),spec=0,env=0;
  if(shine>.15){
   let p1=max(0,-.54*mx+.69*my+.482*mz),p2=max(0,.766*mx+.432*my-.475*mz);
   spec=(p1**(8+shine*26)+.86*p2**(12+shine*35)+.29*max(0,-.085*mx+.986*my-.143*mz)**18)*shine;
   spec+=max(0,(mx*X+my*A+mz*B)*dist)**20*shine*.52/(.53+ll);
   env=(.17+.63*(.5+my*.5)+.54*smooth(.1,.15,my)*smooth(.39,.25,my)+
    .81*smooth(.13,.018,abs(.78*mx+.39*my+.22*mz))+.31*sin(7*my-.8*mx)+.17*sin(13*my+4*mx));
  }
  let ambient=mix(base,env,sm),glow=fr*(.15+soft*.56+sm*.38);
  let oc=y>.32?1:.56+.44*smooth(-.06,.27,y);
  let r=v[p+6],gr=v[p+7],bl=v[p+8],tint=o.tint;
  let R=r*(ambient+light+lan+.32*tree+.026*rim)+spec*(174+68*sm)+96*glow;
  let G=gr*(ambient*.97+light+.65*lan+.189*tree+.086*rim)+spec*164+121*glow;
  let Bc=bl*(ambient*.968+light+.31*lan+.055*tree+.23*rim)+spec*(153-53*sm)+157*glow;
  if(isDisc&&metal===-1){
   const rad=x*x+z*z,bounce=max(0,1-rad/6),spot=1/(.11+(x-lx)**2+(z-lz)**2);
   R=10+12*bounce+spot*12;G=21+28*bounce+spot*6;Bc=30+24*bounce+spot*2;
   let shadow=1;
   for(let ord of movables){let dd=((x-ord.x)**2+(z-ord.z)**2)/(ord.r*ord.r);shadow*=.18+.82*smooth(.2,2.1,dd)}
   oc=shadow;
  }
  if(o===star){R*=.36+.64*thread[0]/255;G*=.46+.54*thread[1]/195;Bc*=.24+.76*thread[2]/118}if(o.toon){
   const l=.834+.086*ny+.081*sun+.062*tree+.093*lan;
   R=R*.25+r*l*.75;G=G*.25+gr*l*.736;Bc=Bc*.25+bl*l*.736
  }
  b[u+3]=R*oc*tint;b[u+4]=G*oc*tint;b[u+5]=Bc*oc*tint
 }
 for(let l=0;l<idx.length;l+=3){
  const p=idx[l]*6,q=idx[l+1]*6,r=idx[l+2]*6;
  const x0=b[p],y0=b[p+1],x1=b[q],y1=b[q+1],x2=b[r],y2=b[r+1];
  const u=x1-x0,v=y1-y0,j=x2-x0,k=y2-y0,det=u*k-v*j;
  if(abs(det)<.0011)continue;
  let xl=max(0,ceil(min(x0,x1,x2))),xr=min(W-1,floor(max(x0,x1,x2)));
  if(xl>xr)continue;
  let lo=max(0,ceil(min(y0,y1,y2))),hi=min(H-1,floor(max(y0,y1,y2)));
  if(lo>hi)continue;
  let d=1/det,db=k*d,dc=-v*d;
  for(let y=lo;y<=hi;y++){
   const s=(y-y0)*d;
   let w=(xl-x0)*db-j*s,t=(xl-x0)*dc+u*s;
   for(let x=xl,pt=y*W+xl;x<=xr;x++,pt++,w+=db,t+=dc){
    if(w<-.00004||t<-.00004||t+w>1.00004)continue;
    let m=1-w-t,dd=b[p+2]*m+b[q+2]*w+b[r+2]*t;
    if(depth[pt]>=dd)continue;
    depth[pt]=dd;
    let R=b[p+3]*m+b[q+3]*w+b[r+3]*t,G=b[p+4]*m+b[q+4]*w+b[r+4]*t,B=b[p+5]*m+b[q+5]*w+b[r+5]*t;
    pix[pt]=0xff000000|min(255,max(0,R))|min(255,max(0,G))<<8|min(255,max(0,B))<<16
   }
  }
 }
}
// Keep the lacquer, presents, lantern, baubles and base in a reusable colour + depth pass.
const fixedParts=[...base.parts,...lamp.parts,...wool.parts,body];
const dynamicParts=[];
let staticDepth,staticLayer,stamp='';
function contact(){
 if(portrait.hide)return;
 const [x,y,z,k]=project([guest.x,.009,guest.z]);
 const h=k*.443,v=h*max(.054,abs(eye[1]+(focus[1]-.001)/distance));
 const bottom=min(H-1,floor(y+v)),right=min(W-1,floor(x+h));
 for(let j=max(0,ceil(y-v));j<=bottom;j++)for(let i=max(0,ceil(x-h));i<=right;i++){
  const r=((j-y)/v)**2+((i-x)/h)**2;if(r>1)continue;
  const a=j*W+i;
  if(depth[a]<z-.57||depth[a]>z+.57)continue;
  const c=pix[a],g=1-.78*(1-r)**2;
  pix[a]=0xff000000|((c&255)*g)|(((c>>8)&255)*g)<<8|(((c>>16)&255)*g)<<16
 }
}
function opaque(){
 const signature=[W,H,unitPx,cx,cy,distance,...eye,...movables.flatMap(o=>[o.x,o.y,o.z,o.yaw])].join('/');
 if(stamp!==signature){
  pix.fill(midnight);depth.fill(-100);
  for(let m of fixedParts)drawPart(m);
  if(!staticLayer||staticLayer.length!==pix.length){
   staticDepth=new Float32Array(pix.length);staticLayer=new Uint32Array(pix.length)
  }
  staticLayer.set(pix);staticDepth.set(depth);stamp=signature
 }else{pix.set(staticLayer);depth.set(staticDepth)}
 contact();
 for(let {p,q,pt} of pendants){
  p.tint=(entry<1?smooth(.33,.83,entry):1)*(.536+.464*smooth(-.95,.073,pt[0]*eye[0]+(pt[2]+.13)*eye[2]));
  if(q)q.tint=p.tint
 }
 for(let m of dynamicParts)drawPart(m);
 layer.set(pix);redraw=false
}
const swatch=(v,d)=>/^#[0-9a-f]{6}$/i.test(v)?parseInt(v.slice(1),16):d;
const leaf=rgb(swatch(options.evergreen,0x56c69c)),thread=rgb(swatch(options.thread,0xffc069)),spark=rgb(swatch(options.highlight,0xfff0bf)),dusk=rgb(swatch(options.sky,0x080a11));
const midnight=0xff000000|dusk[0]|dusk[1]<<8|dusk[2]<<16;
let entry=0,ageIntro=0,crownFlare=0,manualOrbit=false,viewDrift=0,lightBeat=0,dawn=0,replayAt=0;
const runTime=options.entry==='still'||options.preview?0:options.duration;
const copper=mul(thread,.87),amber=thread,honey=spark,creamLight=blend(spark,[255,255,255],.6),deep=mul(leaf,.71),sea=leaf,silver=blend(leaf,spark,.56);
const dust=[],drift=[],swirl=(v,off=0)=>{
 let a=4.04*T*v-.52+.16*sin(11*v)+.065*off;
 let r=.027+1.924*pow(v,1.065)+.058*sin(3*a+v)*v+off*.021;
 return [r*sin(a),5.077-4.595*v+.122*sin(2*a-.5)*v+.042*off,r*cos(a)-.13]
};
function grain(pt,col,size,lum,kind=0){
 dust.push(pt[0],pt[1],pt[2],col[0]*lum,col[1]*lum,col[2]*lum,size,rand()*T,kind)
}
const polar=(a,y,r)=>[sin(a)*r,y,cos(a)*r-.13];
// Staggered boughs: strands taper and sweep upwards at the outer edge.
for(let i=0;i<10;i++){
 const v=(i+1)/10,r0=.022+1.782*pow(v,1.07),y0=5.1-4.49*v;
 const n=round(10+v*17);
 for(let j=0;j<n;j++){
  const angle=(j+rand()*.5)*T/n+i*2.4,rad=r0*(.94+rand()*.113),dh=.31+v*.392,twist=.21+.31*rand(),yd=noise()*.1+.087*v*sin(angle*3+i),bright=.6+.72*rand();
  for(let row=0;row<6;row++){
   const edge=row/5,off=(edge-.5)*.38;
   for(let k=0;k<20;k++){
    let t=(k+rand())/20;
    const a=angle+twist*t+off*(1.32-t)+noise()*.043;
    const r=rad*(.276+.724*t)+noise()*.038;
    let y=y0+dh*(1-t)**1.54+.133*t**7+off*.81+yd+.041*sin(9*t+angle)+noise()*.036;
    let q=rand(),color=q<.47?deep:q<.7?sea:q<.9?silver:honey;
    grain(polar(a,y,r),color,.0046+.011*rand()**2,bright*(.17+.94*t*t)*(.39+rand()**2));
   }
  }
 }
}
// A translucent pleated ribbon of champagne and celadon on each third turn.
for(let j=0;j<9;j++){
 const n=round(580+132*j);
 for(let k=0;k<n;k++){
  let u=rand(),v=(j+u+1)/10.27;
  let s=rand(),a=T*3.68*v-.62+sin(P*s)*.044+.033*noise();
  let h=5.05-4.48*v+(.37+.13*v)*(s-.5)*sin(u*P)+.182*v*sin(a*2.14)+.019*noise();
  let w=(.027+1.837*v)*(.89+.118*sin(P*s+2.21*u))+.03*noise();
  grain(polar(a,h,w),s<.21?honey:s<.36?creamLight:s<.55?silver:sea,.004+.01*rand()**1.7,(.25+.72*rand())*(s<.11?1.65:1.08))
 }
}
for(let i=0;i<8600;i++){
 let v=rand()**.71,q=rand(),j=noise()*(rand()<.87?.81:3.2),pt=swirl(v,j);
 let d=(.018+.025*v)*(.35+rand());
 pt[0]+=noise()*d;pt[1]+=noise()*d;pt[2]+=noise()*d;
 grain(pt,v>.965?blend(thread,[255,85,60],.65):q<.4?amber:q<.7?honey:copper,.0041+.0117*rand()**2,.34+1.02*rand()**2,1)
}
for(let j=0;j<1667;j++){
 const v=(j/1666)**.65;
 grain(swirl(v),v>.967?rgb(0xff4531):honey,.009,.68,1);
 if(j%12===0)grain(swirl(v),creamLight,.014+.008*rand(),1.54,2)
}
for(let j=0;j<1250;j++){
 let v=rand()**.84,a=T*rand(),r=.046+v*1.79+.24*noise();
 let p=polar(a,5.059-v*4.49+.081*noise(),r);
 let c=rand()<.6?honey:rand()<.66?silver:copper;
 grain(p,c,.0055+.018*rand()**2,.52+rand()*.89,j%13===0?3:j%3===0?2:0)
}
for(let i=0;i<1810;i++){
 let v=rand(),a=T*rand(),r=.094+v*1.703+rand()**2*(.51+v*.29);
 grain(polar(a,5.15-4.85*v+.216*noise(),r),rand()<.58?honey:silver,.003+.009*rand()**2,.12+rand()**1.6*.67,4)
}
for(let i=0;i<880;i++){
 let a=T*rand(),r=rand()**.7*2.23;
 drift.push([sin(a)*r,.019+.035*rand()**2,cos(a)*r,rand(),rand()*T])
}
// Ten fine, continuous strands ripple like the edges of a pleated silk skirt.
for(let j=0;j<8;j++){
 for(let i=0;i<1100;i++){
  let v=pow((i+rand())/1100,.66),h=j/7;
  let a=T*3.57*v-.55-.28*h+.069*cos(17*v);
  let y=5.066-4.445*v+(.22+.28*v)*h*sin(9*v+2)-.141*cos(a*2+.44)*v;
  let r=.045+v**1.092*(1.86-.235*h)+.059*sin(a*3+.6)*v;
  grain(polar(a,y,r),j<2?honey:j<4?silver:sea,.005+.004*rand(),(.5+rand()*.54)*(1-.58*h),1)
 }
}
// Rows of suspended glass lights, with golden selvedges and falling fringes.
for(let i=0;i<14600;i++){
 const v=.034+.955*rand()**.77,k=rand(),b=2.84*T*v+.49+.62*sin(7*v),a=b+.38*(k-.44)+.028*noise();
 const r=(.025+1.945*v)*(.96+.054*cos(P*k))+.017*noise();
 let y=5.026-4.51*v+.127*v*sin(2*b)+(.217+.234*v)*(k-.5)*cos(12*v+1)+noise()*.033;
 let m=rand(),belt=k<.16||k>.88;
 grain(polar(a,y,r),belt?(k<.1?thread:spark):m>.61?leaf:m>.23?silver:thread,.0048+.008*m,.19+rand()*(belt?.87:.39),5)
}
for(let n=0;n<94;n++){
 let v=.084+.871*(n/94)**.73,p=swirl(v),L=(.056+.376*v)*(.31+rand()*.77);
 for(let j=0;j<17;j++){
  let u=j/17;
  grain([p[0]+u*u*.028,p[1]-u*L,p[2]+.016*u],j===16?creamLight:spark,j===16?.016:.005,.29+.36*rand(),j===16?2:5)
 }
}
for(let j=0;j<3900;j++){
 let v=rand()**.78,a=T*rand(),r=(.048+1.848*v)*(.66+.38*rand()),p=polar(a,5.084-v*4.48+.092*noise(),r);
 let c=j%9===0?rgb(0xff9372):j%3===0?leaf:j%2?thread:spark;
 grain(p,c,.009+.017*rand()**3,.34+.673*rand(),j%19===0?6:0)
}

const points=new Float32Array(dust);dust.length=0;
const count=points.length/9;
function round(v){return Math.round(v)}
// Small analytic splats, depth-tested against every solid in the scene.
function pixel(k,r,g,b,f){
 let c=pix[k];pix[k]=0xff000000|min(255,(c&255)+r*f)|min(255,((c>>8)&255)+g*f)<<8|min(255,((c>>16)&255)+b*f)<<16
}
function spot(x,y,z,radius,r,g,b,lum=1,flat=1){
 if(lum<=.001||!radius)return;
 let ri=1/(radius*radius),ry=ri/(flat*flat),l=max(0,ceil(x-radius)),h=min(W-1,floor(x+radius)),y0=max(0,ceil(y-radius*flat)),y1=min(H-1,floor(y+radius*flat));
 for(let v=y0;v<=y1;v++){
  let a=1-(v-y)*(v-y)*ry;
  for(let u=l,k=l+W*v;u<=h;u++,k++){
   let off=a-(u-x)*(u-x)*ri;
   if(off>0&&depth[k]<z)pixel(k,r,g,b,lum*off*off)
  }
 }
}
function core(x,y,z,radius,r,g,b,lum=1){
 if(x<1||x>=W-2||y<1||y>=H-2||lum<=.002)return;
 if(radius<1.43){
  let k=(y|0)*W+(x|0),f=(x%1),t=(y%1);
  if(depth[k]>z)return;
  let q=lum*max(.28,radius*radius*1.09);
  pixel(k,r,g,b,q*(1-f)*(1-t));pixel(k+1,r,g,b,q*f*(1-t));
  pixel(k+W,r,g,b,q*(1-f)*t);pixel(k+W+1,r,g,b,q*f*t)
 }else spot(x,y,z,radius,r,g,b,lum)
}
function glow(x,y,z,r,c,strength){
 let [R,G,B]=c;
 spot(x,y,z,r,R,G,B,strength*.126);
 spot(x,y,z,r*.49,R,G,B,strength*.245);
 spot(x,y,z,r*.195,R,G,B,strength*.47);
}
function shine(x,y,z,r,hue,f){
 if(f<.005)return;
 glow(x,y,z,r*.87,hue,f*.69);
 let R=hue[0],G=hue[1],B=hue[2];
 spot(x,y,z,r*.76,R,G,B,f*.84,max(1.15,r*.049)/(r*.76));
 spot(x,y,z,max(1.2,r*.035),R,G,B,f*1.13,r/max(1.2,r*.035));
 core(x,y,z,max(1.6,r*.139),255,242,222,1.97*f)
}
function cast(pt,r,c,f,through=0){
 let [x,y,z,k]=project(pt);glow(x,y,z+through,r*k,c,f)
}
const champagne=rgb(0xffb453),redGlow=rgb(0xff4323),iceGlow=rgb(0x44cdcd);
const snowlight=rgb(0xc2f5ff);
function drawLights(t,chill=0,rise=-5,flare=0){
 if(redraw)opaque();else pix.set(layer);
 let [ex,ey,ez]=eye,[rx,ry,rz]=viewRight,[ux,uy,uz]=viewUp,[ox,oy,oz]=focus;
 let warm=.91+.062*sin(t*5)+.041*cos(t*10.53);
 cast(lanternPos,.563,champagne,warm,.294);cast(lanternPos,.265,champagne,warm*1.33,.212);
 cast([lamp.x,.103+lamp.y,lamp.z],.48,copper,.45,.18);
 for(let i=0;i<drift.length;i++){
  let a=drift[i],[x,y,z,k]=project(a);
  core(x,y,z+.016,k*(.003+a[3]*.007),253,188,99,(.48+.3*sin(a[4]+t))*a[3])
 }
 for(let j=0;j<6;j++){
  const v=(j+.35)/6;
  cast([0,.82+4.22*v,-.15],(2.1-1.32*v),sea,entry*(.167+.092*chill))
 }
 for(let j=0,i=0;j<count;j++,i+=9){
  let x=points[i],y=points[i+1],z=points[i+2],s=points[i+6],a=points[i+7],kind=points[i+8];
  let R=points[i+3],G=points[i+4],B=points[i+5],q=1;
  if(entry<1){
   const h=clamp((y-.32)/4.85);
   const q0=options.entry==='cascade'?1-h:h;
   const u=smooth(.418*q0+.069*(.5+.5*sin(a*153.31)),.479+.396*q0+.09*sin(a*13.16),entry);
   const s0=1-u,theta=(options.entry==='cascade'?-1:1)*s0*(5.9+1.4*cos(a*6))+a*.16*s0;
   const rr=.17+4.33*sqrt((a*.7957747)%1);
   const tx=rr*sin(47*a)+x*.22,tz=rr*cos(47*a)+z*.22;
   let ax=mix(tx,x,u),az=mix(tz,z,u);
   x=ax*cos(theta)+az*sin(theta);z=az*cos(theta)-ax*sin(theta);
   y=mix(options.entry==='cascade'?6.1+.77*sin(5*a):.105+.164*cos(21*a)+.141*rr,y,u)+sin(P*u)*(.36+.64*h);
   q*=.55+.44*u+.61*sin(u*P);s*=.819+.181*u;
  }
  if(kind===5){y+=.027*cos(t*1.38+2.06*y+x);q*=.885+.44*cos(t*1.8+y*4+x*.85)}
  if(kind===6){s*=1.21;q*=1.45}
  if(lightBeat>0){q*=1+.552*lightBeat*max(0,sin(y*2.12-t*3.53))}
  if(touchT>=0&&touchT<2.54){
   let front=clamp(1-abs(y-touchT*2.738)*1.42);
   x*=1+front*.039;z*=1+front*.039;q*=1+.925*front;
  }
  let wave=sin(a+t*(.68+s*118));
  if(kind===4){y+=.101*sin(t*.6+a);x+=.065*wave;z+=.065*cos(t*.48+a)}
  if(kind===0||kind===1){y+=.015*sin(1.1*t+x*3+y*.6+z);x+=.012*sin(t*.7+y*1.5)}
  // The light moves through the original branches. Their shape never changes.
  if(chill>0||rise>-4){
   let ridge=max(0,1-abs(y-rise+.093*sin(x*3.5+z))*.975);
   let f=chill*(kind===1?.61:1);
   
   let fresh=min(1,f+.697*ridge*ridge);
   R=mix(R,.185*R+.42*G+.26*B,fresh);G=mix(G,.36*R+.617*G+.26*B,fresh);B=mix(B,.43*R+.942*G+.41*B,fresh);
   q*=1+.98*ridge**2+.26*chill+.13*flare;s*=1+.26*ridge
  }
  if(y<2.47&&entry>.65){
   if(y<1.331)q*=smooth(.139,.31,(x-parcels[0].box.x)**2+(z-parcels[0].box.z)**2)*smooth(.07,.17,(x-parcels[1].box.x)**2+(z-parcels[1].box.z)**2);
   let c=(x-cat.x)**2+(z-cat.z)**2;
   q*=smooth(.205,.42,c)+smooth(1.38,1.74,y)*(1-smooth(.205,.42,c));
   if(!portrait.hide){
    let u=(x-guest.x)**2+(z-guest.z)**2;
    q*=smooth(.216,.417,u)+smooth(2.113,2.394,y)*(1-smooth(.216,.417,u))
   }
   q*=.05+.95*max(smooth(.052,.205,(x-lamp.x)**2+(z-lamp.z)**2),smooth(.731,1.02,y))
  }
  x-=ox;y-=oy;z-=oz;
  let d=x*ex+y*ey+z*ez,k=focal/(distance-d),u=cx+(rx*x+ry*y+rz*z)*k,v=cy-(ux*x+uy*y+uz*z)*k;
  if(u<0||v<0||u>=W||v>=H)continue;
  let dep=d;
  let front=clamp(.706+.241*(d-y*ey),.31,1.08);
  let glowK=q*(.838+.339*wave)*(.64+.36*smooth(-2.38,1.1,-y))*front;
  let r=s*k*(kind===0?1.23:1.05);if(q<.0002)continue;
  if(kind===2||kind===3||kind===6){
   if(depth[(u|0)+(v|0)*W]>dep)continue;
   let f=glowK*(.78+.216*wave);
   if(kind===3&&wave>.27)shine(u,v,dep,r*10,chill>.36?snowlight:honey,f*smooth(.27,.96,wave));
   else glow(u,v,dep,(kind===6?8.1:6.8)*r,R>B?amber:chill>.3?snowlight:sea,kind===6?.702*f:.558*f);
  }
  core(u,v,dep,r,R,G,B,glowK)
 }
  let top=[0,topY+.016,-.13],[x,y,z,k]=project(top);
  let sc=1+.088*cos(t*2.7)+.43*flare;
  glow(x,y,z+.002,k*.918,thread,.46*sc*dawn);
  glow(x,y,z+.082,k*.343,honey,.38*sc*dawn);
  for(let n=0;n<10;n+=2){
   let p=add([0,topY,-.13],vertices[n]),[u,v,d,r]=project(map(star.m,vertices[n]));
   shine(u,v,d+.021,r*(.186+flare*.14+.101*crownFlare)*dawn,honey,(.27+.69*(.5+.5*sin(t*1.67+n*1.42))**4)*sc)
  }
  if(entry>=.915)for(let p of ornaments){
   const [u,v,d,r]=project(p);
   glow(u,v,d+p[3],p[3]*r*2.97,copper,.23)
  }
  // Red wool unspools into the lowermost turn of the tree.
  const path=[[wool.x,wool.y+.127,wool.z+.048],[wool.x-.023,.047,wool.z+.187],[.624,.024,1.989],[.136,.027,2.003],[-.365,.071,1.867],[-.451,.252,1.716],swirl(1)];
  for(let j=0;j<462;j++){
   let pt=spline(path,j/461),[x,y,z,s]=project(pt);
   core(x,y,z,s*.0112,187,21+48*j/461,29,.53);
   if(j%18===0)glow(x,y,z,s*.072,redGlow,.225)
  }
}
// A miniature music box. It only rings in response to a deliberate tap.
// A chamber music box. Pitch and time are independent of the animation rate.
let audio=null,master,delayLine,noiseBuffer,sound=true,nextNote=0,noteNum=0,scoreTimer=0,lastBeat=-1,boomIdx=0,stepIdx=0;
const tunes={
 candle:[.366,[
 [48,52,55,59,76,0,79,83,0,81],[45,52,55,60,79,0,76,72,0,0],
 [41,48,52,57,74,76,77,81,79,0],[43,50,53,59,74,0,71,67,0,0],
 [48,52,55,59,72,0,76,79,0,84],[47,50,55,59,83,0,81,79,0,76],
 [45,48,52,55,81,0,79,76,74,0],[40,47,50,55,71,0,0,0,67,71],
 [41,48,52,57,72,0,76,81,0,84],[43,50,53,59,83,0,86,79,0,77],
 [40,47,52,55,76,0,79,83,81,0],[45,48,52,55,79,76,72,0,0,0],
 [38,45,48,53,74,0,77,81,0,79],[43,50,53,59,77,76,74,71,0,74],
 [48,52,55,59,72,0,79,76,0,0],[48,52,55,60,72,0,0,0,0,0]]],
 silent:[.46,[
 [48,52,55,60,79,81,79,76,0,0],[48,52,55,60,79,81,79,76,0,0],
 [43,50,53,59,86,0,86,83,0,0],[48,52,55,60,84,0,84,79,0,0],
 [41,48,53,57,81,0,81,84,83,81],[48,52,55,60,79,81,79,76,0,0],
 [41,48,53,57,81,0,81,84,83,81],[48,52,55,60,79,81,79,76,0,0],
 [43,50,53,59,86,0,86,89,86,83],[48,52,55,60,84,0,0,88,0,0],
 [48,52,55,60,84,79,76,79,77,74],[48,52,55,60,72,0,0,0,0,0]]],
 waltz:[.279,[
 [50,54,57,61,78,81,85,88,0,85],[47,54,57,62,86,0,81,78,0,74],
 [43,50,54,59,76,79,83,86,0,83],[45,52,55,61,85,81,76,73,0,0],
 [42,49,54,57,74,78,81,85,0,88],[47,54,57,62,90,88,86,85,83,81],
 [43,50,54,59,83,0,79,76,0,78],[45,52,55,61,76,0,73,69,0,73],
 [50,54,57,61,74,78,81,86,0,0],[50,54,57,62,81,0,78,74,0,0]]]
};
function panVoice(node,p){
 if(audio.createStereoPanner){const a=audio.createStereoPanner();a.pan.value=p;node.connect(a);a.connect(master);a.connect(delayLine)}
 else node.connect(master)
}
function tone(hz,t,d,amp,p=0,attack=.009,target=0,type='sine'){
 const a=audio.createOscillator(),g=audio.createGain();
 a.type=type;a.frequency.setValueAtTime(hz,t);if(target)a.frequency.exponentialRampToValueAtTime(target,t+d);
 g.gain.setValueAtTime(.00001,t);g.gain.exponentialRampToValueAtTime(amp,t+attack);g.gain.exponentialRampToValueAtTime(.00001,t+d);
 a.connect(g);panVoice(g,p);a.start(t);a.stop(t+d+.012)
}
const hz=n=>440*2**((n-69)/12);
function bell(n,t,d,v,p){
 const f=hz(n);tone(f,t,d,v,p,.012);tone(f*2.004,t,d*.53,v*.173,p);
 tone(f*3.013,t,d*.25,v*.048,p)
}
function hush(t,d,f,v,p=0){
 const n=audio.createBufferSource(),b=audio.createBiquadFilter(),g=audio.createGain();
 n.buffer=noiseBuffer;b.type='lowpass';b.frequency.value=f;
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+.014);g.gain.exponentialRampToValueAtTime(.00001,t+d);
 n.connect(b);b.connect(g);panVoice(g,p);n.start(t,Math.random()*.43,d);n.stop(t+d)
}
function playScore(){
 if(!audio||!options.music||!sound||audio.state!=='running')return;
 let [beat,measures]=tunes[options.song]||tunes.candle;
 if(nextNote<audio.currentTime)nextNote=audio.currentTime+.034;
 while(nextNote<audio.currentTime+.277){
  let k=noteNum%6,bar=measures[floor(noteNum/6)%measures.length],time=nextNote;
  if(k===0)for(let i=0;i<4;i++)tone(hz(bar[i]),time,beat*8,i===0?.173:.089,(i-2)*.218,.236);
  let n=bar[k+4];
  if(n)bell(n,time,k===3?2.823:2.12,.187+.034*(k%3===0),.16);
  if(k!==5||n===0)tone(hz(bar[[0,2,1,3,2,1][k]]+12),time+.026,beat*4.7,k%3===0?.079:.059,-.247,.023,0,'triangle');
  if(options.song==='waltz'&&k%3===1)hush(time,.102,8900,.039,-.38);
  nextNote+=beat;noteNum++
 }
}
function awaken(){
 if(!sound||!options.music&&!options.fx)return false;
 const A=window.AudioContext||window.webkitAudioContext;
 if(!A)return false;
 try{
  if(!audio){
   audio=new A();master=audio.createGain();master.gain.value=clamp(options.volume)*.548;
   delayLine=audio.createDelay();delayLine.delayTime.value=.271;
   const wet=audio.createGain();wet.gain.value=.159;delayLine.connect(wet);wet.connect(master);wet.connect(delayLine);
   const limiter=audio.createDynamicsCompressor();limiter.threshold.value=-11;limiter.ratio.value=4;master.connect(limiter);limiter.connect(audio.destination);
   noiseBuffer=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate);
   let a=noiseBuffer.getChannelData(0);for(let j=0;j<a.length;j++)a[j]=Math.random()*2-1;
   scoreTimer=setInterval(playScore,118)
  }
  if(audio.state!=='running')audio.resume().then(playScore).catch(()=>{});else playScore();
  return true
 }catch(e){return false}
}
function ringBell(n){
 if(!awaken()||!options.fx)return;
 const t=audio.currentTime+.007;
 const motif=[[76,79,83],[86,91,95,98],[72,79,84],[83,86,91],[79,84,88],[84,88,91,95,100],[76],[79,83]][n-1];
 if(n===4||n===5){hush(t,.239,1411,.178,-.42);tone(326,t,.211,.287,-.44,.015,111);tone(486,t+.534,.411,.16,-.34,.008,925)}
 if(n===7){for(let j=0;j<23;j++)tone(72+7*sin(j*.64),t+j*.069,.116,.102,.36,.031,52,'triangle')}
 if(n===2)hush(t,.897,6777,.065);
 motif.forEach((m,i)=>bell(m,t+(.171*i+(n===4||n===5?.612:0)),1.87,.123,n===4?-.46:sin(i*4)*.48))
}
function foley(age,fire){
 lightBeat=0;
 if(!sound||!audio||audio.state!=='running')return;
 const t=audio.currentTime+.01;
 if(options.music){const beat=(t-nextNote)/(tunes[options.song]||tunes.candle)[0]+noteNum;lightBeat=exp(-2.67*(beat-3*floor(beat/3)))}
 if(!options.fx)return;
 if(age>=.285&&age<2.19&&age>.285+stepIdx*.209){
  hush(t,.149,960,.113,-.55+stepIdx*.064);stepIdx++
 }
 if(fire>=0&&boomIdx<peonies.length&&fire>peonies[boomIdx][0]+.648){
  const k=peonies[boomIdx++][1][0]*.277;
  tone(127,t,.695,.226,k,.012,32);hush(t,.95,1293,.383,k);
  for(let j=0;j<9;j++)hush(t+.092+j*.049,.141,4321,.083*(1-j/12),k+.21*cos(j*4))
 }
}
function mute(){
 sound=!sound;
 if(sound)awaken();
 if(master)master.gain.setTargetAtTime(sound?.548*clamp(options.volume):0,audio.currentTime,.04)
}
// Each snow crystal has six branching arms in its own plane.
const snowStars=Array.from({length:25},(_,i)=>{
 const v=.137+.753*((i+.5)/25),a=i*2.4+.15,d=(.121+1.97*v),pt=[d*sin(a),5.06-4.56*v,d*cos(a)-.13];
 return {pt,a,r:.062+v*.075+rand()*.032}
});
const trace=(a,b,color,strength,width=.86)=>{
 const [x,y,z]=project(a),[u,v,w]=project(b);
 let n=max(1,ceil(hypot(x-u,y-v)*.94));
 if(n>W+H)return;
 for(let j=0;j<=n;j++){
  const f=j/n;
  core(mix(x,u,f),mix(y,v,f),mix(z,w,f),width,color[0],color[1],color[2],strength)
 }
};
function snowCrystal(pt,sz,rot,yaw,amount,pitch=0){
 const frame=xf(pt,yaw,pitch,rot,sz),p=(x,y)=>map(frame,[x,y,0]);
 let [u,v,d,k]=project(pt),r=k*sz;
 if(r<1||amount<.01)return;
 glow(u,v,d,r*1.34,snowlight,.72*amount);
 const s=clamp(k*.006,.76,1.65);
 for(let j=0;j<6;j++){
  const a=T*j/6,h=sin(a),q=cos(a);
  let at=t=>p(h*t,q*t);
  trace(at(.08),at(1),snowlight,amount*.95,s);
  for(let side of [-1,1])trace(at(.58),p(h*.78+q*side*.22,q*.78-h*side*.22),creamLight,amount*.81,s*.865);
  if(j%2===0){
   let [X,Y,Z]=project(at(1));core(X,Y,Z,1.4*s,255,250,230,amount)
  }
 }
 core(u,v,d,2*s,255,255,234,amount)
}
function crystals(t){
 if(t<0||t>6.85)return;
 for(let i=0;i<snowStars.length;i++){
  const {pt,a,r}=snowStars[i],dt=t-(pt[1]-.606)*.44+.065*sin(i*6);
  let bloom=smooth(0,.496,dt)*smooth(4.05,2.21,dt),lift=smooth(1.26,4,dt);
  if(bloom<.02)continue;
  let place=add(pt,[sin(a)*(.093+.266*lift),.038*sin(4*dt+i)+.336*lift,cos(a)*(.092+.268*lift)]);
  snowCrystal(place,r*(.33+bloom*.76),.35*dt+sin(i),a+.65*sin(dt*1.6+a),bloom*(.91+.19*cos(t*5+i)),.23*sin(a+dt));
 }
 for(let {pt,p,type} of pendants){
  if(type==='sock')continue;
  let [x,y,z,k]=project(map(p.m,[0,-.204,.057])),h=max(0,cos(t*5+pt[0]+pt[1]))**6;
  shine(x,y,z+.044,k*.23,type==='bell'?honey:snowlight,h*smooth(0,.47,t)*smooth(4.2,1.35,t))
 }
}
// Three-dimensional shells. Every spark slows in the air, then its trail falls away.
const sprays=[];
for(let j=0;j<6;j++){
 let stars=[],N=[73,84,48,67,107,64][j];
 for(let k=0;k<N;k++){
  let a=(k+.375*noise())*T/N,l=(rand()*2-1),r=sqrt(1-l*l);
  if(k%4===0){r=.44+.16*rand();l=rand()*.7-.35}
  const h=.946+.088*noise(),dr=[h*r*sin(a),h*r*cos(a),l*h];
  stars.push({dr,life:1.47+rand()*.75,w:.64+.63*rand(),seed:T*rand(),inner:k%4===0})
 }
 sprays.push(stars)
}
const colours=[rgb(0xffc278),rgb(0xff9380),rgb(0xadeeff),rgb(0xffe3aa),rgb(0xffbb70),rgb(0xffdbcb)];
function shellBloom(t,pos,span,j,intensity){
 if(t<-.74||t>2.3||intensity<.015)return;
 const [sx,sy,sz,k]=project(pos),colour=colours[j];
 if(t<0){
  for(let i=0;i<36;i++){
   let a=t-i*.006,b=pos[1]+span*(a*1.71-a*a*1.8);
   const [x,y,z,f]=project([pos[0]+a*span*.214,b,pos[2]+.31*a]);
   core(x,y,z,max(1.04,f*.012),255,188,85,.88*intensity*smooth(-.713,-.32,a)*(1-i/36)**1.3);
   if(i===0)glow(x,y,z,f*.142,honey,1.14*intensity*smooth(-.66,-.41,a))
  }
  return
 }
 const flash=exp(-6.3*t);
 glow(sx,sy,sz,k*span*(.82+t*.44),colour,intensity*(flash*1.76+.226*smooth(2,.39,t)));
 shine(sx,sy,sz,k*.35,creamLight,flash*intensity);
 const speed=q=>1.22*(1-exp(-2.18*q));
 for(let {dr,life,w,seed,inner} of sprays[j]){
  if(t>life)continue;
  let power=intensity*w*smooth(life,.802,t)*(.62+.38*(.5+.5*sin(16*t+seed*19))**2);
  const c=inner?creamLight:colour;
  let length=min(t,.232+.198*t),steps=max(4,min(32,ceil(k*span*length*(.39+1.78*exp(-2.24*t)))));
  for(let n=0;n<=steps;n++){
   const h=n/steps,a=t-h*length,r=span*speed(a),g=span*(.161*a*a+.012*sin(a*7+seed));
   let [x,y,z,f]=project([pos[0]+dr[0]*r+.039*a*a,pos[1]+dr[1]*r-g,pos[2]+dr[2]*r]);
   let lum=power*(1-h)**1.81*smooth(0,.093,a);
   if(n===0){
    let v=clamp(span*f*.0168*w,1.08,3.45);
    glow(x,y,z,v*4.8,c,lum*.768);
    core(x,y,z,v,c[0]+36,c[1]+32,c[2]+23,lum*1.49);
    if(seed>5.4)shine(x,y,z,v*4.24,c,lum*.55)
   }else{
    let width=clamp(span*f*.0083*w,.873,1.63);
    core(x,y,z,width,c[0],c[1],c[2],lum*.991)
   }
  }
 }
}
const peonies=[
 [0,[-2.014,3.897,-1.96],.972,0],[.664,[1.928,4.334,-1.32],.894,1],[1.274,[2.411,3.416,-1.95],.48,2],
 [2.113,[-1.502,4.794,-2.59],.677,3],[3.153,[2.262,3.809,-2.12],1.065,4],[3.663,[-2.242,3.39,-1.345],.746,5],
 [5.063,[-1.716,4.196,-1.667],1.042,0],[5.622,[1.843,4.588,-1.831],.743,3]
];
function festival(t,elapsed){
 if(quiet)return;
 if(elapsed>=0&&elapsed<9){
  for(let [start,pt,rad,j] of peonies)shellBloom(elapsed-start-.65,pt,rad,j,1.086)
 }else if(elapsed<0||elapsed>11){
  const i=floor(t/10.28),dt=t-10.28*i;
  const [start,pos,r,j]=peonies[[1,0,5,4][i%4]];
  shellBloom(dt-3.321,pos,r*.756,j,.35)
 }
}
const taps=[];
function sweep(t){
 for(let i=taps.length-1;i>=0;i--){
  const {time,pt}=taps[i],dt=t-time;
  if(dt>1.11){taps.splice(i,1);continue}
  const w=smooth(1.11,.078,dt);
  for(let j=0;j<19;j++){
   const a=j*2.4,r=(.055+.19*(j%5)/5)*(.267+dt*1.45);
   let b=add(pt,add(mul(viewRight,r*cos(a)),mul(viewUp,.196*dt+r*sin(a))));
   let [x,y,z,k]=project(b);
   if(j%6===0)shine(x,y,z+.031,k*.056,honey,w);
   else core(x,y,z+.031,max(1.052,k*.01),255,217,153,w)
  }
 }
}
// Snow occupies a volume around the plinth. A few near crystals drift out of focus.
const motes=Array.from({length:2280},(_,i)=>[rand()*T,3+rand()*9,rand(),rand(),rand()**4,rand()*T]);
const pond=Array.from({length:12760},(_,i)=>{
 let theta=T*rand(),band=i%14,r=2.37+.052*band+.032*band*band+.017*noise()*(band+1);
 return [sin(theta),cos(theta),r,rand()**2,rand(),theta]
});
function snowfall(t){
 const rain=quiet?.42:options.snow;
 const ratio=clamp(W/H,.84,2.4),len=min(motes.length,round(1348*(.43+ratio*.65)*rain));
 for(let i=0;i<len;i++){
  let [a,r,h,l,b,g]=motes[i],dx=a+t*(.005+.013*l);
  let yy=((h-t*(.009+.028*l))%1+1)%1*14-4.5;
  let pt=[r*sin(dx)+.232*sin(t*.721+g),yy,r*cos(dx)+.17*cos(t*.392+a)];
  let [x,y,z,k]=project(pt);
  if(z>distance*.76||x<0||y<0||x>=W||y>=H)continue;
  const radius=clamp(k*.014,.82,4.18),edge=clamp((.9-z/distance)*1.38);
  const dim=(.551+.493*b+.19*cos(2*t+a))*(.36+.64*l)*(depth[(x|0)+W*(y|0)]>-90?.166:1)*edge;
  let c=i%5===0?leaf:i%5===1?snowlight:i%5===2?thread:creamLight;
  if(i%22===0&&k<unitPx*1.59){
   glow(x,y,z,12*radius,c,dim*.24);
   spot(x,y,z,6*radius,...c,.127*dim)
  }else{
   if(i%8===0)glow(x,y,z,5*radius,c,dim*.63);
   core(x,y,z,radius*(.445+b*1.36),...c,dim)
  }
 }
 for(let i=0;i<min(74,round(36*rain));i++){
  let [a,r,h,l,b,g]=motes[i+80],u=((h-.023*t*(.88+l))%1+1)%1;
  r=3.76+2.68*l;
  const pt=[r*sin(a)+.52*sin(.61*t+g),9*u-1.75,r*cos(a)+.193*sin(t+g)];
  const [x,y,z,k]=project(pt);
  if(x<-40||y<-40||x>W+40||y>H+40||z>distance*.7)continue;
  const alpha=(.23+.36*b)*min(1,u*9,(1-u)*9)*(.17+.83*smooth(.126,.34,abs(x-cx)/min(W,H)));
  lace(pt,(.052+.123*l)*min(1,unitPx*1.42/k),t*.315*(i%2?-1:1)+a,alpha,i)
 }
 const j=floor(t/13),age=t%13-6.8;
 if(age>0&&age<1.42){
  for(let n=0;n<84;n++){
   let u=age-.004*n;
   if(u<=0)break;
   let [x,y,z,k]=project([(-4.84+3.947*u)*(j%2?1:-1),5.866-1.736*u,-3.77]);
   let f=smooth(0,.283,u)*smooth(1.395,.7,u)*(1-n/84)**2;
   core(x,y,z,k*.013,...spark,1.58*f);if(!n)shine(x,y,z,k*.152,spark,f)
  }
 }
}
function lace(pt,r,phi,lum,i){
 const [x,y,z,k]=project(pt),sz=k*r;
 if(sz<2.7||lum<.018)return;
 const f=clamp(k*.006,.675,1.58),c=i%3===0?creamLight:snowlight;
 const cw=.733+.267*cos(phi*1.75+i);
 function line(a,b,p,q){
  const N=ceil(hypot(p-a,q-b))||1;
  for(let j=0;j<=N;j++)core(x+mix(a,p,j/N),y+mix(b,q,j/N),z,f,...c,lum)
 }
 for(let n=0;n<6;n++){
  let a=n*P/3+phi,h=cos(a)*sz*cw,v=sin(a)*sz;
  line(0,0,h,v);
  for(let s of [-1,1]){
   line(.56*h,.56*v,.785*h+.192*s*v,.785*v-.192*s*h);
   if(i%3)line(.36*h,.36*v,.489*h+.151*s*v,.489*v-.151*s*h);
   if(i%2===0)line(.215*h,.215*v,.322*h+.176*s*v,.322*v-.176*s*h);
  }
 }
 glow(x,y,z,sz*1.38,c,.23*lum)
}
function water(t){
 if(!options.ripple)return;
 const intensity=options.ripple*smooth(-.238,.121,pitch)*smooth(1.515,.74,pitch);
 if(intensity<=.002)return;
 const sun=touchT>0&&touchT<3.96?touchT:-9;
 for(let i=0;i<pond.length;i++){
  let [sa,ca,r,q,b,a]=pond[i];
  const d=(t*.357-r)*6.28;
  let wave=.5+.5*cos(d+.08*cos(a*7+t)),ring=max(0,1-abs(2.238+sun*1.77-r)*1.72);
  let w=.047*sin(6*a+t)+.034*cos(4*a+r-t*.65)+.026*wave;
  const R=r+w+ring*.079;
  const [x,y,z,k]=project([sa*R,-.193+.039*wave+.05*ring,ca*R]);
  if(x<1||y<1||x>W-1||y>H-1)continue;
  let v=clamp(1-(r-2.42)*.145);
  let c=i%5===0?leaf:i%3===0?silver:i%2===0?thread:spark;
  let f=intensity*(.23+.77*q)*v*(.29+1.29*wave**3+.94*ring)*(.721+.278*sin(a*23+2*t));
  core(x,y,z,clamp(k*(.006+.013*b),.84,2.4),...c,f);
  if(i%73===0)shine(x,y,z,k*.102,c,f*1.781)
 }
}

// Periodic wave fronts refract the broken reflection around the foot of the music box.
function afloat(t){
 const k=unitPx,h=options.ripple*smooth(-.109,.066,pitch)*smooth(1.54,1.17,pitch);
 if(h>.01){
  for(let n=0;n<6;n++){
   let u=(.153*t+n/6)%1,r=2.362+u*4.752;
   const npts=clamp(floor(r*k*2.71),260,1640);
   for(let i=0;i<npts;i++){
    const a=T*i/npts,f=.87+.13*cos(21*a+t),b=.014*sin(6*a-t)+.051*sin(2*a+n)+.009*cos(a*48-t);
    const [x,y,z,l]=project([(r+b)*sin(a),-.178+.013*cos(6*a),(r+b)*cos(a)]);
    if(x<0||y<0||x>W||y>H)continue;
    const q=h*(1-u)**1.9*(.14+.27*f**4)*(.71+.29*cos(7*a+3*u+t));
    core(x,y,z,clamp(l*.008,.91,1.74),...(n%2?thread:leaf),q)
   }
  }
  for(let j=0;j<1270;j++){
   const [sa,ca,r,b,a]=pond[j];
   const z=2.392+a*3.33,d=.28*sin(z*17+t*3)+.09*cos(z*41-t),x=(sa*.61+d)*(.43+a*1.792);
   let [u,v,w,k]=project(add(mul(viewRight,x),[sin(yaw+viewDrift)*z,-.187,cos(yaw+viewDrift)*z]));
   core(u,v,w,k*.018,...thread,h*.31*b*(1-a)**1.6)
  }
 }
 if(quiet||!options.snow)return;
 for(let i=0;i<102;i++){
  const [a,r,g,b,l,c]=motes[i*2+32],u=(g+1+t*(.024+b*.016))%1;
  const [x,y,z,k]=project([sin(a+.006*t)*r,u*10-2.5,cos(a+.006*t)*r]);
  if(x<0||y<0||x>=W||y>=H||z>distance*.69)continue;
  const power=(.37+.37*cos(c+t*.879))*(.43+.57*b)*smooth(.12,.29,abs(x-cx)/min(W,H))*min(1,options.snow);
  if(power<.021)continue;
  const tint=i%4===0?leaf:i%3===0?spark:thread;
  spot(x,y,z,k*(.071+.158*l),...tint,.124*power);glow(x,y,z,k*.341,tint,.201*power);
  if(i%4===0)core(x,y,z,k*.023,...tint,power)
 }
}
let haze,halos;
function post(){
 const ctx=context;
 ctx.save();ctx.globalCompositeOperation="lighter";
 // A low-resolution light pass, composited through two scales.
 if(!haze||haze.width!==ceil(W/6)||haze.height!==ceil(H/6)){
  haze=document.createElement('canvas');haze.width=ceil(W/6);haze.height=ceil(H/6);
  halos=document.createElement('canvas');halos.width=ceil(W/22);halos.height=ceil(H/22)
 }
 const a=haze.getContext('2d'),b=halos.getContext('2d');
 const w=haze.width,h=haze.height;
 a.drawImage(canvas,0,0,w,h);b.drawImage(haze,0,0,halos.width,halos.height);
 const bloom=options.bloom;
 ctx.globalAlpha=clamp(.115*bloom);ctx.drawImage(haze,0,0,W,H);
 ctx.globalAlpha=clamp(.176*bloom);ctx.drawImage(halos,0,0,W,H);
 ctx.globalAlpha=1;
 let [x,y,z,k]=project([0,topY,-.13]);
 const rad=k*(1+.26*crownFlare+.042*sin(2.7*now)),strength=.55*bloom*dawn;
 if(strength>0&&z<distance*.91){
  let aura=ctx.createRadialGradient(x,y,0,x,y,rad*1.21);
  const fire=(c,f)=>'rgba('+c.map(round).join(',')+','+clamp(f*strength)+')';
  aura.addColorStop(0,fire(spark,.672));aura.addColorStop(.185,fire(thread,.302));aura.addColorStop(.42,fire(thread,.083));aura.addColorStop(1,fire(thread,0));
  ctx.fillStyle=aura;ctx.fillRect(x-rad*1.21,y-rad*1.21,rad*2.42,rad*2.42);
  ctx.translate(x,y);
  for(let j=0;j<12;j++){
   let u=P*j/6+.045*sin(now*.28),r=rad*(j%3===0?.97:.56+.16*sin(2*j+now)),p=k*(j%3===0?.013:.044);
   ctx.save();ctx.rotate(u);
   let flare=ctx.createLinearGradient(0,0,r,0);flare.addColorStop(0,fire(spark,j%3===0?.762:.231));flare.addColorStop(1,fire(spark,0));ctx.fillStyle=flare;
   ctx.beginPath();ctx.moveTo(0,-p);ctx.lineTo(r,0);ctx.lineTo(0,p);ctx.fill();ctx.restore()
  }
 }
 ctx.restore()
}
function echo(t){
 if(quiet||!options.ripple)return;
 for(const {time,pt} of taps){
  const u=(t-time)/1.11;if(u<0||u>1)continue;
  const [x,y,z,k]=project(pt);
  for(let j=0;j<3;j++){
   const v=u-.118*j;if(v<.002)continue;
   const r=k*.873*(1-(1-v)**2),power=(1-u)**2*options.ripple;
   for(let n=0;n<r*T;n++){
    const a=n/r,R=r*(1+.008*sin(7*a-t*4));
    core(x+R*sin(a),y+R*cos(a)*.926,z+.063,1.22,...spark,power*(.364+.14*sin(4*a)))
   }
  }
 }
}
function stopOrbit(){
 if(manualOrbit)return;
 if(entry>=1){yaw+=viewDrift;targetYaw+=viewDrift}
 else replayAt=now-12;
 manualOrbit=true;viewDrift=0;redraw=true
}
function develop(t){
 const progress=runTime&&!quiet?clamp((t-replayAt)/runTime):1;
 let old=entry;entry=progress;
 let angle=manualOrbit||quiet?0:(1-smooth(0,1,progress))**.956*4.98+options.spin*sin(t*.314)*smooth(.89,1,progress);
 if(abs(viewDrift-angle)>.003||old!==progress){viewDrift=angle;redraw=true}
 ageIntro=t-replayAt;
 dawn=smooth(.796,.992,entry);crownFlare=sin(P*dawn)+.6*max(0,1-abs(touchT-1.891));
 for(let part of tree.parts){
  let ht=part===baubles?2.776:part.local[3][1];
  let f=smooth(.397+.058*ht,.694+.054*ht,entry);
  part.invisible=f<.01;part.tint=f
 }
 crown.scale=.001+dawn*(1+.123*sin(P*dawn));crown.y=topY-.272*(1-dawn);
 crown.yaw=(1-dawn)*2.4;crown.pose();
 star.invisible=dawn<.016;crownFlare+=.856*smooth(0,.5,t-starWish)*smooth(2.65,.93,t-starWish);
 if(old!==progress)needPose=true;
 animateToys(t)
}

// Two little wind-up automata. Only the lids hinge; the bases are independent anchors.
let petCat=-20,waveGirl=-20,starWish=-20,birdTime=-20,toyEnd=-20;
for(let i=0;i<2;i++){
 const it=parcels[i],{box,size,h}=it,toy=box.part('.toy'),pin=box.part('.spindle'),s=it.size;
 it.birth=-40;it.toy=toy;it.pin=pin;it.wings=[];
 for(let sign of [-1,1]){
  pin.ball([sign*size*.381,h-.101,-size*.404],.028,antique,10);
  for(let j=0;j<4;j++)pin.ball([sign*size*(.413-.077*j),h*.512,s*.431],.0086,paleGold,7)
 }
 pin.box([0,h*.912,0],[size*.96,.014,size*.847],mat(0x46142c),.006);
 if(!i){
  const robin=mat(0x944430,-.05,.23);
  toy.ball([0,.136,0],[.179,.139,.15],cream,18);
  toy.ball([.003,.185,-.049],[.17,.16,.145],robin,17);
  toy.ball([.018,.307,.045],.14,robin,18);
  toy.ball([.016,.241,.094],[.137,.115,.082],mat(0xe54822,-.15,.15),16);
  for(let side of [-1,1]){
   toy.ball([.017+.078*side,.322,.154],.021,ink,10);
   toy.ball([.011+.078*side,.329,.172],.007,eyeLight,7);
   toy.tube([[.079*side,.069,.036],[.077*side,.001,.025],[.095*side,.002,.083]],.011,brass,6,5);
   const wing=box.part('.wing'+side);
   wing.ball([side*.118,.006,-.039],[.149,.032,.084],robin,14,[side*.25,0,0]);
   for(let p=0;p<3;p++)wing.ball([side*(.159-.027*p),.009,-.082-p*.037],[.113,.021,.038],p===0?gold:chestnut,10,[side*.336,0,0]);
   it.wings.push({side,wing})
  }
  toy.ball([.019,.299,.193],[.027,.017,.053],gold,10);
  toy.ball([0,.24,-.214],[.068,.026,.159],chestnut,12,[0,.415,0]);
  toy.ring([.007,.433,.026],.049,.01,brass,16,[0,P/2,0])
 }else{
  toy.ball([0,.137,0],.145,snow,18);toy.ball([0,.323,0],.113,snow,18);
  toy.ring([0,.254,0],.1,.027,velvet,16);
  toy.tube([[-.078,.25,.069],[-.128,.189,.084],[-.175,.126,.065]],.024,velvet,9,6);
  for(let sign of [-1,1]){
   toy.ball([sign*.045,.338,.104],.014,ink,8);
   toy.tube([[.086*sign,.153,0],[.147*sign,.218,0],[.22*sign,.247,.03]],.008,antique,6,5)
  }
  toy.ball([0,.307,.121],[.019,.017,.043],mat(0xff7327),9);
  toy.drum([0,.412,0],.13,.132,.023,steel,18);
  toy.drum([0,.47,0],.083,.093,.115,steel,18);
  toy.ring([0,.443,0],.091,.009,brass,16);
  for(let k=0;k<2;k++)toy.ball([0,.103+k*.075,.142],.014,antique,8)
 }
}
function clearToys(){
 for(let obj of parcels)obj.birth=-40;
 petCat=waveGirl=starWish=toyEnd=-40;animateToys(now)
}
function busy(){return now<toyEnd}
function animateToys(t){
 let changed=busy()||t-toyEnd<.32;
 for(let i=0;i<2;i++){
  const obj=parcels[i],{box,cap,h,size,toy,wings}=obj;
  const age=t-obj.birth,op=smooth(.14,.85,age)*smooth(5.84,4.977,age),rise=smooth(.54,1.31,age)*smooth(5.137,4.398,age);
  const tease=(ageIntro+5.6-i*1.43)%12.4;
  let bob=quiet?0:.032*max(0,1-abs(tease-.552)*1.72)*sin(tease*12.42)**2;
  if(bob||tease<1.28&&!quiet)changed=true;
  let twist=quiet?0:sin(30*age)*smooth(0,.156,age)*smooth(.436,.167,age);
  const hinge=xf([0,h+bob,-.43*size],0,-op*1.97,.059*twist);
  cap.local=chain(hinge,xf([0,.139*op,.43*size]));
  toy.invisible=rise<.01;
  toy.local=xf([0,h-.018+rise*(.164+(!quiet?.038*sin(t*6.124):0)),.01],.52*sin(4.48*age),0,.081*sin(age*6.2),.01+rise*(i?.849:1.09));
  for(let {side,wing} of wings){
   wing.invisible=toy.invisible;
   wing.local=chain(toy.local,xf([side*.132,.192,-.014],0,.03,side*(.33+.617*sin(16.422*age))))
  }
  box.pose()
 }
 if(changed)needPose=redraw=true
}
function specials(t){
 for(let j=0;j<2;j++){
  let obj=parcels[j],age=now-obj.birth;
  if(age<0||age>5.96)continue;
  let q=smooth(.145,.84,age)*smooth(5.731,4.222,age);
  cast([obj.box.x,obj.h+.166,obj.box.z],.684,spark,.926*q,.051);
  for(let n=0;n<93;n++){
   let a=n*2.4+age*2.18,u=(age*.719+n*.6543)%1,r=.184+.239*u;
   const [x,y,z,k]=project([obj.box.x+r*sin(a),obj.h+.048+u*(1+.32*cos(n)),obj.box.z+r*cos(a)]);
   if(n%13)core(x,y,z,k*.017,...(j?snowlight:thread),q*sin(P*u));else shine(x,y,z,k*.092,spark,q*sin(P*u))
  }
 }
 const h=now-starWish;
 if(h>=0&&h<3.6&&!quiet){
  for(let i=0;i<846;i++){
   const f=(i*1.3256)%1,u=clamp((h-.69*f)*.418);
   if(u<=0||u===1)continue;
   let a=i*2.4+u*3.7,r=(.491+1.68*f)*sin(P*u*.72);
   const [x,y,z,k]=project([sin(a)*r,topY+.375*sin(P*u)-4.67*u*u,.012+r*cos(a)]);
   core(x,y,z,k*.017,...spark,sin(P*u)*1.21);if(i%53===0)shine(x,y,z,k*.134,spark,sin(P*u))
  }
 }
}
function unwrap(x,y){
 const hit=(p,r)=>{
  const [a,b,d,k]=project(p);
  return hypot(x-a,y-b)<max(k*r,16*ratioX)&&depth[(x|0)+W*(y|0)]<d+r+.18
 };
 const toy=parcels.findIndex(o=>hit([o.box.x,.632*o.h,o.box.z],o.size*.69));
 let tone=0;
 if(toy>=0){parcels[toy].birth=now;toyEnd=now+6;tone=4+toy}
 else if(hit([0,topY,-.13],.456)){starWish=now;toyEnd=max(toyEnd,now+3.7);tone=6}
 else if(!portrait.hide&&hit(portrait.m[3],.486)){waveGirl=now;toyEnd=max(toyEnd,now+2.31);tone=8}
 else if(!portrait.hide&&hit(face.m[3],.476)){petCat=now;toyEnd=max(toyEnd,now+2.6);tone=7}
 if(!tone)return false;
 needPose=redraw=true;ringBell(tone);return true
}
let touchT=-1,lastTouch=-10;
let now=0,mode=0,stage=0,quiet=false,prevReveal=false,reveal=0,lastBand=0;
let guestBirth=-1,petStart=-1,frostStart=-1,fireStart=-1,needPose=true,lastPose=-2,frozen=false,lastSway=false;
const hasNote=!!(options.message.some(s=>String(s).trim())||options.signature);
let noteBand=hasNote?.102:0,notePlace=.933,fold=0;
function removeMagic(){
 lastTouch=-10;
 replayAt=now;manualOrbit=false;clearToys();
 guestBirth=petStart=frostStart=fireStart=-1;mode=stage=0;
 reveal=fold=lastBand=0;taps.length=0;needPose=redraw=true;
 hideGuest(true);poseCat(0);sway(-1);lastSway=false;manual=null;guestAnchor=null
}
function startScene(n){
 let wait=entry<1&&n===1?max(0,runTime*.748-ageIntro):0;
 mode=stage=n;if(n===3)boomIdx=0;if(n===1)stepIdx=0;
 if(guestBirth===-1){guestBirth=now+wait-(n===1&&!quiet?0:20);petStart=now+wait+(n===1&&!quiet?1.862:0)}
 else if(n===1&&now-guestBirth>2.49)petStart=now;
 if(n===2)frostStart=max(now,guestBirth+1.62);
 if(n===3)fireStart=max(now,guestBirth+2.438,frostStart===-1?0:frostStart+1.728);
 if(n===1&&now-guestBirth>=2.49)fireStart=frostStart=-1;
 needPose=redraw=true
}
function touchMagic(x,y,n){
 lastTouch=now;
 const d=depth[(x|0)+W*(y|0)];
 if(!quiet){
  if(taps.length>5)taps.shift();
  taps.push({pt:unproject(x,y,d> -10&&isFinite(d)?d+.087:1.94),time:now})
 }
 if(entry>.95&&unwrap(x,y))return;
 n=n||(stage%3+1);
 startScene(n);ringBell(n)
}
function paintFrame(t){
 now=t;touchT=t-lastTouch;develop(t);
 const age=guestBirth===-1?-1:t-guestBirth,pat=petStart===-1?-1:t-petStart,iceTime=frostStart===-1?-1:t-frostStart,fire=fireStart===-1?-1:t-fireStart;
 foley(age,fire);let v=quiet?0:t;
 let band=fire<0?0:smooth(.64,1.86,fire)*smooth(10.52,9.175,fire);
 reveal=hasNote?smooth(.488,.985,band):0;
 fold=hasNote?noteBand*band:0;
 if(abs(fold-lastBand)>.00002||fold!==lastBand&&(fold===0||fold===noteBand)){redraw=true;lastBand=fold}
 camera();lanternPos=[lamp.x,.438+lamp.y,lamp.z];
 const active=age>=0&&age<2.41,petting=pat>=0&&pat<4.166,icy=iceTime>=0&&iceTime<4.5;
 const blink=(v,s)=>1-.953*smooth(.149,.031,abs((v+s)%5.231-3.96));
 let wink=quiet?1:blink(t,.27),smile=quiet||age<0?1:blink(t,-.973);
 let liveTick=!quiet&&t-restingTime>.083;const poseTick=liveTick||active||petting||icy||wink<.995||smile<.995||frozen;
 if(needPose||(poseTick&&t-lastPose>=.024)||(redraw&&age>=0)){
  let pet=quiet?0:smooth(.025,1.064,pat)*smooth(3.957,3.014,pat);
  let watch=age<0?0:quiet?.76:.82*smooth(.326,1.943,age)+.17*pet;
  let happy=quiet?0:smooth(1.028,1.296,pat)*smooth(2.743,2.443,pat);
  let still=quiet;
  const gesture=(d,end)=>smooth(0,.451,d)*smooth(end,end-.535,d);
  caress=gesture(t-petCat,2.33);waveAt=gesture(t-waveGirl,2.27);lookUp=max(gesture(fire,6.726),gesture(t-starWish,3.33))*(1-pet);
  restingTime=t;
  if(caress>.3)happy=max(happy,caress*.97);
  if(waveAt>0)pet=0;
  if(manual||guestAnchor&&hypot(cat.x-guest.x,cat.z-guest.z)>1.31){pet=0;happy=0;watch=0}
  poseCat(still?0:v,min(wink,1-.937*happy),watch,pet);
  poseGuest(age,still?0:v,pet,smile);
  if(icy||lastSway)sway(icy&&!quiet?iceTime:-1);
  lastSway=icy;lastPose=t;redraw=true;needPose=false;
  frozen=active||petting||icy||wink<.995||smile<.995
 }
 let chill=iceTime<0?0:smooth(0,1.996,iceTime)*smooth(6.541,4.294,iceTime);
 let ridge=iceTime<0||iceTime>3.376?-5:.397+2.124*iceTime;
 let glint=fire<0?0:smooth(8,6.646,fire)*(.56+.44*sin(4.86*fire));
 drawLights(v,.796*chill,ridge,glint);snowfall(v);water(v);afloat(v);echo(v);specials(v);
 if(iceTime>=0&&iceTime<=6.868)crystals(quiet?2.87:iceTime);
 festival(v,fire);sweep(t);
 if(fire>=0&&hasNote){
  const f=smooth(.366,1.668,fire)*smooth(8.367,2.6,fire);
  // The lantern holds the last light of the final firework.
  cast(lanternPos,.813,champagne,.61*f,.231);
  cast(lanternPos,.329,honey,.91*f,.2)
 }
 if(age>=0&&!quiet){
  if(age<2.41){
   const p=[guest.x,guest.y+.064,guest.z],a=smooth(2.41,1.948,age);
   cast(p,.297,honey,.382*a,.116);
   for(let j=0;j<13;j++){
    const f=(age*1.35+j/13)%1;
    let q=add(p,[sin(j*2.41)*(.116+.295*f)-f*.32,.235*f*(1-f)+.146*f,cos(j*2.41)*(.113+.193*f)]);
    let [x,y,z,k]=project(q);core(x,y,z,k*.016,255,192,105,(1-f)*a*.833)
   }
  }
  if(!manual&&pat>=.92&&pat<2.73){
   let p=map(face.m,[.145,.418,.23]),[x,y,z,k]=project(p);
   shine(x,y,z+.056,k*.156,honey,.893*sin(P*(pat-.92)/1.81)**2)
  }
 }
 if(iceTime>6.868)frostStart=-1;
 if(fire>11.19)fireStart=-1;
 if(!active&&!petting&&fireStart===-1&&frostStart===-1)mode=0;
}
for(let o of objects){o.pose();for(let m of o.parts){m.finish();if(!fixedParts.includes(m))dynamicParts.push(m)}}
const shell=document.getElementById('nocturne-25'),canvas=shell.querySelector('canvas'),context=canvas.getContext('2d',{alpha:false}),message=shell.querySelector('aside');
if(window.top===window.self&&shell.classList)shell.classList.add('full-window');
for(let line of options.message){
 if(typeof line!=='string'||!line.trim())continue;
 const p=document.createElement('p');p.textContent=line;message.appendChild(p)
}
if(options.signature){let sign=document.createElement('em');sign.textContent=options.signature;message.appendChild(sign)}
quiet=!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
let frameData,ratioX=1,ratioY=1,realW=0,realH=0,quality=1,inView=true;
function fit(){
 let w=max(1,canvas.clientWidth),h=max(1,canvas.clientHeight);
 const n=options.message.length+(options.signature?1:0);
 message.style.fontSize=max(11,min(w/20.2,h/max(7,5.44*n),clamp(min(w,h)*.026,14,23)))+'px';
 if(hasNote)noteBand=clamp(.045+(message.offsetHeight||n*25)/h,.099,.42);
 const scale=min(2.65,max(1.55,window.devicePixelRatio||1),sqrt(1920000/(w*h)))*quality;
 let width=max(1,round(w*scale)),height=max(1,round(h*scale));
 realW=w;realH=h;
 if(W===width&&H===height)return;
 canvas.width=width;canvas.height=height;
 ratioX=width/w;ratioY=height/h;
 frameData=context.createImageData(width,height);
 resize(width,height,frameData.data.buffer);camera()
}
const pointers=new Map();
let primary=null,dragging=false,pinch=false,held=null,picked=null,holdTimer=0,startLen=0,beginZoom=1,prevX=0,prevY=0,speed=0,vy=0,lastMove=0,targetX=0,targetY=0,targetZoom=1,targetPitch=pitch,targetYaw=0;
function coords(e){
 let r=canvas.getBoundingClientRect();
 return {x:(e.clientX-r.left)*realW/r.width,y:(e.clientY-r.top)*realH/r.height}
}
const models=()=>guestAnchor&&!portrait.hide?[...movables,guest]:movables;
function pick(px,py){
 let winner=null,closest=-1e10;
 const a=add(focus,mul(eye,distance)),d=unit(sub(unproject(px*ratioX,py*ratioY),a));
 for(let o of models()){
  for(let [y,r] of (o===guest?[[1.761,.481],[.945,.383],[.342,.29]]:o===cat?[[1.03,.445],[.435,.411]]:o===lamp?[[.3,.238],[.64,.243],[.856,.155]]:[[o.h*.44,o.r]])){
   const v=sub([o.x,o.y+y,o.z],a),b=dot(v,d),q=dot(v,v)-b*b;
   if(q>r*r)continue;
   const t=b-sqrt(max(0,r*r-q));
   if(-t>closest&&t>0){closest=-t;winner=o}
  }
 }
 return winner
}
function floorPoint(px,py){
 const a=add(focus,mul(eye,distance)),d=sub(unproject(px*ratioX,py*ratioY),a);
 if(abs(d[1])<.072||-a[1]/d[1]<.1)return null;
 return add(a,mul(d,-a[1]/d[1]))
}
let anchor,ox,oz,rotating=false;
function lift(o){
 if(!o||!primary||pinch||dragging)return;
 held=o;anchor=floorPoint(primary.x,primary.y);ox=held.x;oz=held.z;
 o.y=.087;if(o===guest)manual={x:o.x,y:.087,z:o.z,yaw:o.yaw};o.pose();redraw=true
}
function release(){clearTimeout(holdTimer);if(held){held.y=0;if(held===guest&&manual)manual.y=0;held.pose();held=null;redraw=true}}
function shiftProp(p){
 let o=held,pt=floorPoint(p.x,p.y);
 if(rotating||!pt||!anchor||pitch<-.055){
  o.yaw+=(p.x-prevX)/max(46,realW*.14)
 }else{
  let x=ox+pt[0]-anchor[0],z=oz+pt[2]-anchor[2];
  let radius=2.36-o.r;
  for(let iter=0;iter<5;iter++){
   let k=min(1,radius/(hypot(x,z)||1));x*=k;z*=k;
   for(let other of models())if(other!==o){
    let dx=x-other.x,dz=z-other.z,d=hypot(dx,dz),sep=(o.r+other.r)*.94;
    if(d<sep){x=other.x+dx*sep/(d||1);z=other.z+dz*sep/(d||1)}
   }
  }
  if(hypot(x,z)<=radius+.003){o.x=x;o.z=z}
 }
 if(o===guest&&manual)Object.assign(manual,{x:o.x,z:o.z,yaw:o.yaw});
 o.pose();redraw=true
}
function zoomAt(x,y,z){
 z=clamp(z,.77,3.75);
 let scale=z/targetZoom;
 let px=x/realW-.5,py=y/realH-.5;
 let bound=max(0,z-1)*.52;
 targetX=clamp(px+(targetX-px)*scale,-bound,bound);targetY=clamp(py+(targetY-py)*scale,-bound,bound);
 targetZoom=z;redraw=true
}
function home(all=false){
 targetYaw=yaw-(yaw-T*round(yaw/T));targetPitch=.112;targetZoom=1;targetX=targetY=speed=vy=0;
 if(all)for(const o of movables)o.reset();
 redraw=true
}
function length2(){const [a,b]=pointers.values();return hypot(a.x-b.x,a.y-b.y)||1}
function tap(x,y,id){
 if(zoom>1.12||zoom<.885||abs(offsetX)+abs(offsetY)>.038){targetZoom=1;targetX=targetY=0}
 if(pitch>.55||pitch<0)targetPitch=.164;
 if(stage===0&&abs(sin(yaw*.5))>.147)targetYaw=T*round(yaw/T);
 speed=vy=0;touchMagic(x*ratioX,y*ratioY,id)
}
canvas.addEventListener('pointerdown',e=>{
 if(e.button!==0&&e.pointerType!=='touch')return;
 awaken();canvas.classList.add("pointer");e.preventDefault();canvas.focus?.({preventScroll:true});const p=coords(e);pointers.set(e.pointerId,p);speed=vy=0;
 try{canvas.setPointerCapture(e.pointerId)}catch(_){}
 if(pointers.size>1){
  release();pinch=dragging=true;startLen=length2();beginZoom=targetZoom;return
 }
 dragging=pinch=false;primary=p;prevX=p.x;prevY=p.y;lastMove=e.timeStamp;
 picked=pick(p.x,p.y);rotating=e.altKey;
 if(picked){if(rotating||e.shiftKey)lift(picked);else holdTimer=setTimeout(()=>lift(picked),345)}
});
canvas.addEventListener('pointermove',e=>{
 if(!pointers.has(e.pointerId)||!primary)return;
 const p=coords(e);pointers.set(e.pointerId,p);
 if(pinch&&pointers.size>=2){
  const [a,b]=pointers.values();zoomAt((a.x+b.x)/2,(a.y+b.y)/2,beginZoom*length2()/startLen);return
 }
 if(pinch)return;
 if(!dragging&&hypot(p.x-primary.x,p.y-primary.y)<(e.pointerType==='touch'?6:4))return;
 clearTimeout(holdTimer);dragging=true;stopOrbit();
 if(held)shiftProp(p);
 else{
  let d=max(235,min(realW,realH)),x=(prevX-p.x)*5.2/d,y=(p.y-prevY)*3.48/d;
  let dt=max(8,e.timeStamp-lastMove)*.001;
  targetYaw+=x;targetPitch=clamp(targetPitch+y,-.135,1.565);
  speed=clamp(speed*.45+x/dt*.55,-2.5,2.5);vy=clamp(vy*.45+y/dt*.55,-1.26,1.26)
 }
 prevX=p.x;prevY=p.y;lastMove=e.timeStamp;redraw=true
});
function endTouch(e){
 if(!pointers.has(e.pointerId))return;
 let p=coords(e),ok=e.type==='pointerup'&&!held&&!pinch&&!dragging&&primary&&hypot(p.x-primary.x,p.y-primary.y)<8;
 if(e.timeStamp-lastMove>82||e.type!=='pointerup'||quiet)speed=vy=0;
 release();pointers.delete(e.pointerId);
 if(!pointers.size){primary=null;pinch=false;dragging=false;if(ok)tap(p.x,p.y)}
}
for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,endTouch);
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('wheel',e=>{
 e.preventDefault();let p=coords(e),f=e.deltaMode===1?16:e.deltaMode===2?realH:1;
 zoomAt(p.x,p.y,targetZoom*exp(-clamp(e.deltaY*f*(e.ctrlKey?.011:.00162),-.42,.42)))
},{passive:false});
canvas.addEventListener('keydown',e=>{
 canvas.classList.remove("pointer");if(e.metaKey||e.ctrlKey||e.altKey)return;
 switch(e.key){
 case 'r':case 'R':home(true);removeMagic();break;
  case 'ArrowLeft':stopOrbit();targetYaw+=.17;break;
 case 'ArrowRight':stopOrbit();targetYaw-=.17;break;
 case 'ArrowUp':targetPitch=min(1.565,targetPitch+.146);break;
 case 'ArrowDown':targetPitch=max(-.135,targetPitch-.146);break;
 case '=':case '+':zoomAt(realW/2,realH/2,targetZoom*1.14);break;
 case '-':zoomAt(realW/2,realH/2,targetZoom/1.14);break;
 case ' ':case 'Enter':if(!e.repeat)tap(realW/2,realH/2);break;
 case 'M':case 'm':mute();break;
 case 'Home':case '0':case 'Escape':
  home(true);removeMagic();break;
 default:return
 }
 e.preventDefault();redraw=true
});
let last=-1,clock=0,slow=0;
function frame(ms){
 requestAnimationFrame(frame);
 if(!inView||document.hidden){last=-1;return}
 let dt=last<0?0:min(.116,(ms-last)/1000);
 const active=entry<1||busy()||now-toyEnd<.1||primary||abs(speed)>.01||redraw||mode||abs(zoom-targetZoom)>.004||abs(targetYaw-yaw)>.001||abs(targetPitch-pitch)>.001;
 if(last>=0&&dt<(active?.0155:quiet?1:.032))return;
 last=ms;
 if(!primary&&abs(speed)+abs(vy)>.003){
  targetYaw+=speed*dt;targetPitch=clamp(targetPitch+vy*dt,-.135,1.565);
  const k=exp(-7.6*dt);speed*=k;vy*=k
 }
 const rate=quiet||primary?1:1-exp(-16*max(.016,dt));
 const approach=(v,end)=>{if(abs(v-end)<.00015)return end;redraw=true;return mix(v,end,rate)};
 yaw=approach(yaw,targetYaw);pitch=approach(pitch,targetPitch);
 zoom=approach(zoom,targetZoom);offsetX=approach(offsetX,targetX);offsetY=approach(offsetY,targetY);
 if(!quiet||mode||redraw||taps.length||prevReveal||busy()||now-toyEnd<.1){
  const start=performance.now();
  clock+=dt*options.speed;paintFrame(clock);
  context.putImageData(frameData,0,0);post();
  message.style.top=(100*notePlace).toFixed(3)+'%';
  message.style.opacity=reveal.toFixed(3);
  message.style.transform='translate(-50%,-50%) translateY('+((1-reveal)*10)+'px)';
  if((reveal>.58)!==prevReveal){prevReveal=reveal>.58;message.setAttribute('aria-hidden',String(!prevReveal))}
  if(performance.now()-start>40)slow+=1;else slow=max(0,slow-1);
  if(slow>12&&quality>.716){quality*=.84;slow=0;fit()}
 }
}
window.addEventListener('blur',()=>{release();pointers.clear();primary=null;pinch=dragging=false;speed=vy=0});
window.addEventListener('resize',fit);
if(window.ResizeObserver)new ResizeObserver(fit).observe(shell);
if(window.IntersectionObserver)new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;if(inView){last=-1;if(audio&&sound&&!document.hidden)awaken()}else if(audio)audio.suspend().catch(()=>{})}).observe(shell);
document.addEventListener('visibilitychange',()=>{last=-1;if(audio){if(document.hidden)audio.suspend().catch(()=>{});else if(sound)awaken()}});
fit();frame(performance.now());if(options.preview>=1&&options.preview<=3){stage=options.preview;startScene(stage)}
})();
