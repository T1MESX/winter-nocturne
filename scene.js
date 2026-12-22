(()=> {
'use strict';
const options=window.NOCTURNE;
// ============================================================================
// 01_math_geom.js — Math, Materials, and Procedural 3D Mesh Builders
// ============================================================================
const {sin,cos,tan,abs,pow,min,max,floor,ceil,round,exp,sqrt,hypot,atan2,acos,log,PI:P}=Math,T=2*P;
const clamp=(x,a=0,b=1)=>min(b,max(a,x));
const mix=(a,b,t)=>a+(b-a)*t;
function smooth(a,b,x){const u=clamp((x-a)/(b-a));return u*u*(3-2*u);}

let seed=251226;
const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const noise=()=>rand()+rand()+rand()-1.5;
function gauss(mean=0,std=1){
  const u1=max(1e-7,rand()),u2=rand();
  return mean+std*sqrt(-2*log(u1))*cos(T*u2);
}

const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const l=sqrt(dot(a,a));return l>1e-9?[a[0]/l,a[1]/l,a[2]/l]:[0,1,0];};
const blend=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],O=[0,0,0];

function xf(pos=O,yaw=0,pitch=0,roll=0,scale=1){
  const y=sin(yaw),c=cos(yaw),s=sin(pitch),k=cos(pitch),v=sin(roll),g=cos(roll);
  const sx=Array.isArray(scale)?scale[0]:scale,sy=Array.isArray(scale)?scale[1]:scale,sz=Array.isArray(scale)?scale[2]:scale;
  return [
    mul([c*g+y*s*v,k*v,-y*g+c*s*v],sx),
    mul([-c*v+y*s*g,k*g,y*v+c*s*g],sy),
    mul([y*k,-s,c*k],sz),
    pos
  ];
}
const turn=(m,a)=>[
  m[0][0]*a[0]+m[1][0]*a[1]+m[2][0]*a[2],
  m[0][1]*a[0]+m[1][1]*a[1]+m[2][1]*a[2],
  m[0][2]*a[0]+m[1][2]*a[1]+m[2][2]*a[2]
];
const map=(m,a)=>add(turn(m,a),m[3]);
const chain=(a,b)=>[turn(a,b[0]),turn(a,b[1]),turn(a,b[2]),map(a,b[3])];

// Convert our [col0, col1, col2, trans] affine frame into column-major Float32Array(16)
function toMat4(m,out){
  out[0]=m[0][0];out[1]=m[0][1];out[2]=m[0][2];out[3]=0;
  out[4]=m[1][0];out[5]=m[1][1];out[6]=m[1][2];out[7]=0;
  out[8]=m[2][0];out[9]=m[2][1];out[10]=m[2][2];out[11]=0;
  out[12]=m[3][0];out[13]=m[3][1];out[14]=m[3][2];out[15]=1;
  return out;
}
function mat4Mul(a,b,out){
  for(let c=0;c<4;c++){
    const b0=b[c*4],b1=b[c*4+1],b2=b[c*4+2],b3=b[c*4+3];
    out[c*4]=a[0]*b0+a[4]*b1+a[8]*b2+a[12]*b3;
    out[c*4+1]=a[1]*b0+a[5]*b1+a[9]*b2+a[13]*b3;
    out[c*4+2]=a[2]*b0+a[6]*b1+a[10]*b2+a[14]*b3;
    out[c*4+3]=a[3]*b0+a[7]*b1+a[11]*b2+a[15]*b3;
  }
  return out;
}

// Color & Material helpers
// Material tuple: [r(0..1), g(0..1), b(0..1), metal(0..1), rough(0..1), glow(0..4), type(0..5)]
// type 0: standard PBR (metal/lacquer/ceramic/velvet/enamel)
// type 1: warm storybook skin (soft subsurface wrap)
// type 2: plush fur / knitted wool (velvety grazing fuzz sheen)
// type 3: silky anisotropic hair (warm angel-ring specular band)
// type 4: obsidian lacquer music-box platter (dynamic reflections & soft shadows)
// type 5: warm glass / luminous candle / HDR emissive jewel
const rgb255=h=>[(h>>16)&255,(h>>8)&255,h&255];
const rgb=h=>[((h>>16)&255)/255,((h>>8)&255)/255,(h&255)/255];
const mat=(h,metal=0,rough=0.65,glow=0,type=0)=>{
  const c=typeof h==='number'?rgb(h):(h[0]>1.5||h[1]>1.5||h[2]>1.5?[h[0]/255,h[1]/255,h[2]/255]:h);
  return [c[0],c[1],c[2],metal,rough,glow,type];
};
const swatch=(v,d)=>/^#[0-9a-f]{6}$/i.test(v)?parseInt(v.slice(1),16):d;

// Shared curated palette materials
const brass     = mat(0xe8b263, 0.90, 0.24, 0.03, 0);
const antique   = mat(0x9a5c32, 0.84, 0.38, 0.00, 0);
const gold      = mat(0xffd482, 0.92, 0.18, 0.14, 0);
const silk      = mat(0xffd99c, 0.50, 0.35, 0.04, 0);
const lit       = mat(0xffe8b4, 0.20, 0.25, 1.35, 5);
const porcelain = mat(0xfff2dc, 0.08, 0.26, 0.02, 0);
const steel     = mat(0x1b2b3b, 0.72, 0.36, 0.00, 0);
const velvet    = mat(0xa81530, 0.04, 0.82, 0.02, 2);
const ruby      = mat(0xc91732, 0.18, 0.16, 0.08, 0);
const honeyGold = mat(0xffd072, 0.88, 0.22, 0.42, 0);
const peachGold = mat(0xe89e44, 0.92, 0.28, 0.14, 0);
const paleGold  = mat(0xfff1c4, 0.45, 0.24, 0.55, 0);
const frost     = mat(0xc6f8ff, 0.35, 0.15, 0.48, 5);
const sapphire  = mat(0x4b99b8, 0.55, 0.18, 0.20, 0);
const holly     = mat(0x1b7c68, 0.08, 0.48, 0.00, 0);

const spline=(keys,t)=>{
  const j=clamp(t)*(keys.length-1),i=min(keys.length-2,floor(j)),k=j-i;
  const a=keys[max(0,i-1)],b=keys[i],c=keys[i+1],d=keys[min(keys.length-1,i+2)];
  return [
    b[0]+.5*k*(c[0]-a[0]+k*(2*a[0]-5*b[0]+4*c[0]-d[0]+k*(3*(b[0]-c[0])+d[0]-a[0]))),
    b[1]+.5*k*(c[1]-a[1]+k*(2*a[1]-5*b[1]+4*c[1]-d[1]+k*(3*(b[1]-c[1])+d[1]-a[1]))),
    b[2]+.5*k*(c[2]-a[2]+k*(2*a[2]-5*b[2]+4*c[2]-d[2]+k*(3*(b[2]-c[2])+d[2]-a[2])))
  ];
};

const objects=[],parts=[];
class Obj{
  constructor(id,x,z,yaw,r,h,move=true){
    Object.assign(this,{id,x,z,yaw,r,h,move,y:0,scale:1,parts:[],initial:[x,z,yaw],matrix:xf([x,0,z],yaw)});
    objects.push(this);
  }
  part(id='',local=xf()){const m=new Part(this.id+id,local);this.parts.push(m);return m;}
  pose(){
    this.matrix=xf([this.x,this.y,this.z],this.yaw,0,0,this.scale||1);
    for(let k=0;k<this.parts.length;k++){
      const m=this.parts[k];
      m.m=chain(this.matrix,m.local);
      toMat4(m.m,m.mat4);
    }
  }
  reset(){[this.x,this.z,this.yaw]=this.initial;this.y=0;this.pose();}
}

class Part{
  constructor(id,local){
    this.id=id;this.local=local;this.m=local;this.mat4=toMat4(local,new Float32Array(16));
    this.v=[];this.i=[];this.tint=1;this.alpha=1;this.emissiveBoost=0;this.hide=false;this.invisible=false;
    this.translucent=false;this.isStar=false;this.cullBack=false;
    parts.push(this);
  }
  vertex(pt,n,p){
    // 13 floats: pos(3), norm(3), col(3), mat(4: metal, rough, glow, type)
    this.v.push(pt[0],pt[1],pt[2],n[0],n[1],n[2],p[0],p[1],p[2],p[3],p[4],p[5],p[6]);
    return this.v.length/13-1;
  }
  facet(a,b,c,p,dir){
    let n=unit(cross(sub(b,a),sub(c,a)));
    if(dir&&dot(n,dir)<0)n=mul(n,-1);
    const i0=this.vertex(a,n,p),i1=this.vertex(b,n,p),i2=this.vertex(c,n,p);
    this.i.push(i0,i1,i2);
  }
  surf(N,K,f,p,paint,inside=false,loop=true,local=null){
    const b=this.v.length/13,n=N+1,grid=[];
    for(let j=0;j<=K;j++)for(let i=0;i<=N;i++)grid.push(f(i/N,j/K,i,j));
    for(let j=0;j<=K;j++)for(let i=0;i<=N;i++){
      const at=i+j*n,u=i/N,v=j/K,pt=grid[at];
      const hi=i<N?1:(loop?1-N:0),lo=i>0?-1:(loop?N-1:0);
      let row=at,du=sub(grid[row+hi],grid[row+lo]);
      if(dot(du,du)<1e-14){row+=j===0?n:-n;du=sub(grid[row+hi],grid[row+lo]);}
      const dv=sub(grid[at+(j<K?n:0)],grid[at-(j>0?n:0)]);
      let norm=unit(inside?cross(dv,du):cross(du,dv));
      const q=paint?paint(pt,u,v,norm):null;
      const matOut=q?[q[0],q[1],q[2],p[3],p[4],p[5],p[6]]:p;
      this.vertex(local?map(local,pt):pt,local?unit(turn(local,norm)):norm,matOut);
      if(i&&j){
        const t=b+at;
        if(inside)this.i.push(t-n-1,t-1,t-n,t-1,t,t-n);
        else this.i.push(t-n-1,t-n,t-1,t-1,t-n,t);
      }
    }
  }
  ball(pos,s,p,N=24,rot=null,paint=null,shape=null){
    const [a,b,c]=typeof s==='number'?[s,s,s]:s;
    this.surf(N,max(10,round(N*0.72)),(u,v)=>{
      const l=P*(v-0.5),w=cos(l),x=w*sin(T*u),y=sin(l),z=w*cos(T*u);
      return shape?shape(x,y,z):[a*x,b*y,c*z];
    },p,paint,false,true,rot?xf(pos,...rot):xf(pos));
  }
  tube(path,r,p,N=24,K=10,paint=null){
    const f=typeof path==='function'?path:v=>spline(path,v);
    const basis=[];let a;
    for(let j=0;j<=N;j++){
      const t=j/N,b=f(t),d=unit(sub(f(min(1,t+0.0005)),f(max(0,t-0.0005))));
      if(!a)a=abs(d[1])<0.88?Y:X;
      const h=unit(cross(d,a));a=unit(cross(h,d));
      basis.push([b,a,h,typeof r==='function'?r(t):r]);
    }
    this.surf(K,N,(u,v,i,j)=>{
      const [pt,x,z,rad]=basis[j];
      return add(pt,add(mul(x,rad*cos(T*u)),mul(z,rad*sin(T*u))));
    },p,paint);
  }
  ring(pos,r,w,p,n=48,rot=[0,0,0],scaleZ=1,K=10){
    this.surf(n,K,(u,v)=>{
      const a=r+w*cos(T*v);
      return [sin(T*u)*a,w*sin(T*v),cos(T*u)*a*scaleZ];
    },p,null,false,true,xf(pos,...rot));
  }
  revolve(pos,profile,p,n=48,phase=0,flat=false){
    const point=(i,j)=>{const [r,y]=profile[j],a=i*T/n+phase;return add(pos,[sin(a)*r,y,cos(a)*r]);};
    if(flat){
      for(let j=1;j<profile.length;j++)for(let i=0;i<n;i++){
        const a=point(i,j-1),b=point(i+1,j-1),c=point(i,j),d=point(i+1,j);
        this.facet(a,b,c,p);this.facet(c,b,d,p);
      }
    }else this.surf(n,profile.length-1,(u,v,i,j)=>point(i,j),p);
  }
  drum(pos,a,b,h,p,n=36,phase=0){
    const v=h*0.5;
    this.revolve(pos,[[0.0001,-v],[b,-v]],p,n,phase);
    this.revolve(pos,[[b,-v],[a,v]],p,n,phase,n<12);
    this.revolve(pos,[[a,v],[0.0001,v]],p,n,phase);
  }
  box(pos,size,p,r=0.01,rot=O){
    const m=xf(pos,...rot),h=size.map(x=>x*0.5);r=min(...h,r);
    for(let k=0;k<3;k++)for(const side of [-1,1]){
      const a=(k+1)%3,b=(k+2)%3;
      const q=i=>[0,0.293,1,1,0.293,0][i];
      const w=(i,kk)=>(i<3?-1:1)*(h[kk]-r*q(i));
      this.surf(5,5,(u,v,i,j)=>{
        const f=[0,0,0];f[k]=h[k]*side;f[a]=w(i,a);f[b]=w(j,b);
        const inner=f.map((x,kk)=>clamp(x,r-h[kk],h[kk]-r));
        return add(inner,mul(unit(sub(f,inner)),r));
      },p,null,side<0,false,m);
    }
  }
  // Conformal curved patch mapped directly onto an arbitrary head shapeFn(x,y,z) — guarantees ZERO bulging eyes!
  headPatch(shapeFn,theta0,phi0,radU,radV,lift,p,N=24,K=14,paint=null,shapeCurve=null,origin=O){
    this.surf(N,K,(u,v)=>{
      const ang=T*u,rho=v;
      let cx=cos(ang)*rho,cy=sin(ang)*rho;
      if(shapeCurve){const q=shapeCurve(cx,cy);cx=q[0];cy=q[1];}
      const th=theta0+cx*radU,ph=phi0+cy*radV;
      const cp=cos(ph),dx=sin(th)*cp,dy=sin(ph),dz=cos(th)*cp;
      const base=shapeFn(dx,dy,dz);
      const out=unit(base);
      const bump=lift*(1-0.28*rho*rho);
      return sub(add(base,mul(out,bump)),origin);
    },p,paint,true,true,null);
  }
  // Conformal curved tube/lash/brow hugging head shapeFn(x,y,z) cleanly!
  headStroke(shapeFn,curveFn,rFn,lift,p,N=20,K=7,origin=O){
    this.tube(t=>{
      const [th,ph,extraLift=0]=curveFn(t);
      const cp=cos(ph),base=shapeFn(sin(th)*cp,sin(ph),cos(th)*cp);
      return sub(add(base,mul(unit(base),lift+extraLift)),origin);
    },rFn,p,N,K);
  }
  finish(){
    this.v=new Float32Array(this.v);
    this.i=new Uint32Array(this.i);
  }
}

// ============================================================================
// 02_characters_props.js — Plush Silver Tabby Cat, Warm Storybook Girl,
//                          Lantern, Gift Automata, Yarn, Plinth, Star & Ornaments
// ============================================================================

// ----------------------------------------------------------------------------
// 1. SILVER TABBY KITTEN (Plush fur, flush curved glossy eyes, expressive ears & tail)
// ----------------------------------------------------------------------------
const cat=new Obj('cat',1.12,1.24,-0.46,0.485,1.54);
cat.scale=0.84;
const fur      = mat(0xb6bac0, 0.00, 0.88, 0.00, 2);
const cream    = mat(0xfff4e4, 0.00, 0.86, 0.00, 2);
const charcoal = mat(0x3a3640, 0.00, 0.84, 0.00, 2);
const scarf    = mat(0xbd1430, 0.00, 0.86, 0.01, 2);
const catDark  = mat(0x2d2028, 0.04, 0.45, 0.00, 0);
const catMouth = mat(0x6d363c, 0.00, 0.62, 0.00, 0);
const eyeSpark = mat(0xfffaf0, 0.00, 0.10, 1.55, 5);
const ash=rgb(0xc4c3c4), stripes=rgb(0x4c4a56), ivory=rgb(0xfff4e4), warmPink=rgb(0xffb5a8);

let caress=0, waveAt=0, lookUp=0, yarnPlay=0, cherryGlow=0, lanternFlare=0;
const raising=cat.part('.paw'), body=cat.part('.body'), face=cat.part('.head');
const catBell=cat.part('.bell'), tail=cat.part('.tail'), tailTip=cat.part('.tailTip');
const eyes=[], lidPairs=[], ears=[], catEyePivots=[];

const catShapeHead=(x,y,z)=>{
  const cheek=exp(-8.5*(y+0.20)**2);
  const muzzle=smooth(0.68,1.0,z)*exp(-10.5*(y+0.20)**2);
  return [
    x*(0.505+0.016*y+0.056*cheek),
    y*0.430,
    z*0.440*(1-0.016*y)+0.046*muzzle
  ];
};
function catHeadPaint([x,y,z]){
  const a=abs(x), q=clamp(0.50-y*1.05);
  let c=blend(rgb(0xb0b3bc),rgb(0xebe3d7),q);
  const f=smooth(0.02,0.28,z);
  // Warm cream face mask & chin
  c=blend(c,ivory,clamp(0.95*f*smooth(0.01,-0.17,y)+f*0.92*exp(-30*(a*a+(y+0.11)**2))+0.55*f*exp(-110*((a-0.20)**2+(y+0.075)**2))));
  // Soft tabby cheek markings
  let cheeks=0;
  for(let j=0;j<3;j++){
    const off=0.068-j*0.084+0.22*(a-0.31)+0.018*sin(a*18+1+j*0.8);
    cheeks=max(cheeks,smooth(0.034,0.009,abs(y-off))*smooth(0.30+j*0.02,0.44,a)*smooth(-0.16,0.16,z));
  }
  // Forehead M & crown tabby stripes
  let stripesTop=0;
  for(let j=0;j<4;j++){
    const v=0.03+j*0.104+0.034*sin(10*y+j)+0.036*(0.4-z);
    const w=max(0.005,0.029-0.011*cos(16*y+j));
    stripesTop=max(stripesTop,smooth(w+0.014,w*0.44,abs(a-v))*smooth(0.11+0.018*j-0.25*min(z-0.35,0),0.26+j*0.024-0.24*min(z-0.35,0),y));
  }
  const back=smooth(0.08,-0.34,z)*pow(max(0,cos(32*x+3*y+1.5*sin(y*8))),2);
  const letter=smooth(0.038,0.012,abs(y-(0.168+0.080*(1-abs(a-0.095)/0.095))))*smooth(0.175,0.12,a)*f;
  // Soft cozy rosy cheek blush
  c=blend(c,warmPink,0.48*f*exp(-88*((a-0.285)**2+(y+0.108)**2)));
  return blend(c,stripes,max(cheeks*0.78,stripesTop*0.76,back*0.66,letter*0.84));
}
face.ball(O,1,fur,88,null,catHeadPaint,catShapeHead);

// Plush rounded kitten muzzle cushions ("ω" cheeks), rosy heart nose, sweet smile & whiskers
for(const s of [-1,1]){
  face.ball([s*0.056,-0.122,0.438],[0.068,0.052,0.048],cream,20);
  // Plush cheek fluff tufts
  face.tube([[0.365*s,-0.02,0.24],[0.485*s,-0.055,0.13],[0.545*s,-0.045,0.07]],v=>0.044*(1-0.88*v),fur,12,8);
  // Soft rounded kitten ear with velvety rose-pink interior & cream fluff
  const ear=cat.part('.ear'+s);ears.push(ear);
  ear.surf(30,20,(u,v)=>{
    const a=T*u, k=pow(1-v,0.62)*(1-0.15*v*v), w=0.194*k, n=0.118*k;
    return [s*0.112*v+w*sin(a),0.375*v-0.014*cos(a)*(1-v),-0.055*v+n*cos(a)-0.048*pow(max(0,cos(a)),2)*sin(v*P)];
  },fur,([x,y,z],u,v)=>{
    const q=cos(T*u);
    let col=blend(ash,stripes,0.34+v*0.26);
    col=blend(col,ivory,smooth(0.02,0.58,q)*0.94);
    return blend(col,blend(rgb(0xd4787e),rgb(0xffc7bd),v),smooth(0.45,0.72,q)*smooth(0.07,0.24,v)*smooth(0.96,0.72,v));
  });
  for(const k of [-1,1]){
    ear.tube(t=>[s*0.112*t+0.145*k*pow(1-t,0.66),0.375*t,-0.055*t+0.062*pow(1-t,0.62)],t=>0.016*(1-0.68*t),cream,14,6);
  }
  for(let j=0;j<4;j++){
    ear.tube([[0.036*s,0.07+j*0.03,0.055],[0.062*s,0.105+j*0.024,0.088],[0.018*s,0.15+j*0.018,0.095]],v=>0.0085*(1-v),cream,8,5);
  }

  // FLUSH CONFORMAL KITTEN EYES — zero protrusion in any 3/4 view!
  const th0=s*0.405, ph0=-0.025;
  const pivot=catShapeHead(sin(th0)*cos(ph0),sin(ph0),cos(th0)*cos(ph0));
  catEyePivots.push(pivot);
  const E=cat.part('.eye'+s); eyes.push(E);
  const lid=cat.part('.lid'+s); lidPairs.push(lid);

  // Soft dark charcoal lash frame hugging the skull smoothly
  E.headPatch(catShapeHead,th0,ph0,0.232,0.212,0.0045,mat(0x221820,0.05,0.28,0,0),28,12,null,null,pivot);
  // Luminous emerald-jade to warm honey-gold glossy kitten iris
  E.headPatch(catShapeHead,th0,ph0,0.212,0.194,0.0082,mat(0xc8c852,0.08,0.12,0.14,0),28,14,([x,y,z])=>{
    const yn=clamp((y+0.09)/0.18);
    const topC=rgb(0x2e5e3d), midC=rgb(0xc6ba44), botC=rgb(0xffe97a);
    return yn<0.46?blend(botC,midC,yn/0.46):blend(midC,topC,(yn-0.46)/0.54);
  },null,pivot);
  // Large adorable glossy velvet kitten pupil (deep soulful kitten gaze!)
  E.headPatch(catShapeHead,th0-s*0.024,ph0+0.008,0.148,0.164,0.0124,mat(0x0c0a12,0.14,0.08,0,0),24,10,([x,y])=>{
    return blend(rgb(0x0b0910),rgb(0x222332),smooth(0.01,0.10,y));
  },null,pivot);
  // Crisp twin HDR starlight catchlights positioned cleanly upper-left + warm teal-gold lower glint
  E.headPatch(catShapeHead,th0-0.076-s*0.02,ph0+0.086,0.044,0.040,0.0172,eyeSpark,14,6,null,null,pivot);
  E.headPatch(catShapeHead,th0-0.014-s*0.02,ph0+0.128,0.018,0.018,0.0172,eyeSpark,10,5,null,null,pivot);
  E.headPatch(catShapeHead,th0+0.068-s*0.02,ph0-0.078,0.024,0.020,0.0160,mat(0xc2f8e4,0,0.14,0.95,5),10,5,null,null,pivot);
  // Delicate soft upper lash flick
  E.headStroke(catShapeHead,t=>{
    const u=t*2-1;
    return [th0+s*(u*0.215+0.03*pow(max(0,u),2)), ph0+0.188*(1-0.45*u*u)+0.025*u, 0];
  },t=>0.0028+0.0055*pow(sin(t*P),0.6),0.014,catDark,16,6,pivot);

  // Adorable curved happy purr-eyelid ("^ ^") flush on cheek
  lid.headStroke(catShapeHead,t=>{
    const u=t*2-1;
    return [th0+u*0.205, ph0+0.065-0.115*u*u+0.012*u*s, 0];
  },t=>0.0038+0.0072*sqrt(sin(t*P)),0.014,catDark,18,7,pivot);

  // Fine tapered ivory whiskers & cute soft "ω" smile
  for(let j=0;j<3;j++){
    const wy=-0.106-j*0.026;
    face.ball([s*(0.125+0.014*(j%2)),wy,0.452-j*0.01],0.0045,mat(0xb29584,0,0.7),8);
    face.tube([[s*0.145,wy,0.44],[s*0.29,wy+0.016-j*0.015,0.46],[s*0.44,wy+0.008-j*0.025,0.442],[s*(0.60-0.025*j),wy-0.006-j*0.048,0.372]],t=>0.0028*(1-0.84*t),mat(0xfff5e4,0,0.45,0.12,0),10,6);
  }
  face.tube([[0,-0.132,0.478],[s*0.028,-0.152,0.475],[s*0.066,-0.152,0.468],[s*0.092,-0.134,0.462]],t=>0.0065*(1-0.72*t),catMouth,12,6);
}
face.tube([[0,-0.102,0.484],[0,-0.134,0.477]],0.005,catMouth,6,6);
// Glossy rose-pink heart kitten nose with tiny highlight
face.ball([0,-0.088,0.480],1,mat(0xe07b79,0.06,0.22,0.04,0),22,null,null,(x,y,z)=>[x*(0.042+0.016*y),0.029*y,0.022*z]);
face.ball([-0.008,-0.078,0.500],[0.014,0.005,0.005],mat(0xffded2,0,0.2,0.35,5),10);

function catStripe([x,y,z],o=0){
  const k=sin(28*y+8*z+1.2*sin(z*12+4*y)+o);
  return blend(blend(ash,ivory,0.30*smooth(-0.04,0.22,z)),stripes,0.86*smooth(0.06,0.62,k)*smooth(0.064,0.15,abs(x)+0.095-z*0.37));
}
body.ball([0,0.455,-0.052],1,fur,46,null,([x,y,z])=>blend(catStripe([x,y,z]),ivory,smooth(0.20,0.36,z)*smooth(0.32,0.05,abs(x))),(x,y,z)=>[x*(0.376-0.08*y),y*0.514,z*(0.382-0.058*y)+0.084*y]);
for(const s of [-1,1]){
  body.ball([s*0.260,0.292,-0.118],[0.205,0.280,0.272],fur,32,[0,0,s*0.14],pt=>catStripe(pt,0.25));
  body.ball([s*0.282,0.092,0.050],[0.164,0.092,0.212],fur,20);
  const armPart=s<0?raising:body;
  armPart.ball([s*0.148,0.348,0.224],[0.136,0.336,0.144],fur,32,[0,0.12,s*0.034],([x,y,z])=>blend(ash,stripes,smooth(0.09,0.7,sin(41*y+z*12+s*x*7))*smooth(-0.254,-0.174,y)*0.52));
  armPart.ball([s*0.149,0.092,0.282],[0.142,0.097,0.173],cream,24);
  for(let j=-1;j<=1;j++)armPart.ball([s*0.147+0.062*j,0.069,0.373-abs(j)*0.013],[0.055,0.058,0.074],cream,16);
}
// Adorable rosy pink toe-beans on raising paw
const toePink=mat(0xe69492,0.02,0.52,0.02,1);
for(let j=-1;j<=1;j++)raising.ball([-0.148+0.059*j,0.021,0.346-0.011*abs(j)],[0.022,0.012,0.023],toePink,12);
raising.ball([-0.148,0.004,0.271],[0.052,0.019,0.048],toePink,14);

// Chunky knitted red scarf on cat (with softly draped tails away from the yarn ball!)
for(let i=0;i<3;i++)body.ring([0,0.762+i*0.062,0.025],0.346+i*0.008,0.080,mat([158+i*15,14,38+i*4],0,0.86,0.01,2),52,[0,-0.072+i*0.048,0.064-i*0.044],0.96,14);
for(let j=0;j<64;j++){
  const a=T*j/64;
  body.tube(t=>{const u=a+0.042*sin(2.9*P*t),r=0.422+0.018*t-0.012*cos(t*T*3);
    return [r*sin(u),0.724+0.194*t+0.016*sin(a),0.025+0.97*r*cos(u)];},0.0062,mat(0xd4223a,0,0.85,0.01,2),10,5);
}
// Draped scarf ends resting gracefully along the cat's right/back shoulder (cleanly separated from yarn!)
for(let j=0;j<2;j++){
  const ends=[[-0.22-j*0.05,0.83,-0.22],[-0.34-j*0.06,0.66,-0.27],[-0.39-j*0.04,0.44,-0.30+j*0.07],[-0.42-j*0.02,0.24+j*0.05,-0.32+j*0.10]];
  body.tube(ends,0.072,scarf,20,12);
  for(let k=0;k<6;k++){
    const a=k*T/6, b=add(ends[3],[0.042*cos(a),0.01,0.042*sin(a)]);
    body.tube([b,add(b,[-0.015,-0.055,-0.01]),add(b,[-0.025+0.014*cos(a),-0.105,-0.018+0.014*sin(a)])],0.011,scarf,8,6);
  }
}
// Articulated golden collar bell (pivoted at ring so it jingles!)
body.ring([0.02,0.742,0.436],0.036,0.010,brass,20,[0,P/2,0]);
catBell.ball([0,-0.066,0],0.062,gold,22);
catBell.ring([0,-0.068,0],0.061,0.0055,antique,26);
catBell.ball([0,-0.092,0.052],[0.014,0.014,0.006],mat(0x4a2012,0.3,0.5),10);
catBell.tube([[-0.030,-0.082,0.052],[0,-0.094,0.058],[0.030,-0.082,0.052]],0.0045,antique,8,5);

// 2-segment plush striped cat tail (base + expressive curled tip!)
const tailPtsA=[[0.10,0.158,-0.314],[0.425,0.144,-0.402],[0.585,0.118,-0.215],[0.618,0.104,0.082],[0.530,0.098,0.355]];
tail.tube(tailPtsA,t=>0.092+0.014*sin(t*P),fur,64,16,(_,u,v)=>blend(rgb(0xc0bdbb),stripes,smooth(-0.10,0.34,cos(v*24+0.4*sin(u*T)))));
const tailJoint=tailPtsA[4];
const tailPtsB=[[0,0,0],[-0.175,0.008,0.175],[-0.355,0.062,0.262]];
tailTip.tube(tailPtsB,t=>0.094-0.006*t+0.010*sin(t*P),fur,32,16,(_,u,v)=>blend(rgb(0xbcb9b8),stripes,max(smooth(-0.10,0.34,cos(v*12+0.4*sin(u*T))),smooth(0.72,0.88,v))));
tailTip.ball(tailPtsB[2],0.096,charcoal,20);

function poseCat(t,blink=1,watch=0,tilt=0,happy=0){
  const breath=sin(t*2.15)*0.012;
  body.local=xf([0,0,0],0,0,0,[1+breath*0.6,1+breath,1+breath*0.6]);
  const pawLift=max(caress*(0.78+0.20*sin(7.2*t)), yarnPlay*0.58*(0.5+0.5*sin(11*t)));
  raising.local=chain(xf([0,0.546,0.211],0,-pawLift*1.26,-0.16*pawLift),xf([0,-0.546,-0.211]));
  const yarnLook=yarnPlay*0.48;
  face.local=xf(
    [-0.026*watch+0.02*yarnLook, 1.232+0.011*sin(t*2.15)+0.020*tilt, 0.062],
    -0.03-0.38*watch+0.20*caress+yarnLook*0.55+0.055*sin(t*1.55),
    -0.16-0.29*lookUp+0.012*sin(t*1.8)-0.16*watch+0.15*yarnLook,
    0.055+0.035*watch+0.115*tilt-0.18*caress-0.14*yarnLook
  );
  const showHappy=blink<0.24||happy>0.38;
  for(let i=0;i<2;i++){
    const s=i?1:-1, E=eyes[i], piv=catEyePivots[i];
    const baseEye=chain(face.local,xf(piv));
    E.local=baseEye.slice();
    E.local[1]=mul(E.local[1],clamp(blink,0.08,1));
    lidPairs[i].local=baseEye;
    E.hide=showHappy;
    lidPairs[i].hide=!showHappy;
    const flick=0.11*pow(max(0,sin(t*2.7+s*1.3)),10);
    ears[i].local=chain(face.local,xf([s*0.275,0.192,-0.028],s*0.33+0.12*yarnLook,0,-s*(0.035+0.075*tilt+0.11*caress+flick)));
  }
  const bellSwing=(caress+tilt+yarnPlay)*0.24*sin(t*12.5)+0.03*sin(t*2.2);
  catBell.local=xf([0.02,0.742+breath*0.5,0.436],0,0.04,bellSwing);
  tail.local=xf([0.004*tilt,0,0],-0.035*tilt+0.065*sin(1.9*t),-0.03*tilt-0.05*caress,0.018*sin(3.1*t));
  tailTip.local=chain(tail.local,xf(tailJoint,0.16*sin(2.4*t-0.6)+0.22*(caress+yarnPlay)*sin(7.5*t),0.09*sin(2.1*t)+0.14*caress,0));
  cat.pose();
}
poseCat(0);

// ----------------------------------------------------------------------------
// 2. WARM STORYBOOK GIRL (Refined chibi proportions, flush gentle eyes,
//    happy smile-eyes, silky layered hair, natural draped scarf & crouch-pet IK)
// ----------------------------------------------------------------------------
const guest=new Obj('visitor',0.103,1.625,0.52,0.345,2.29,false);
const coat=guest.part('.coat'), portrait=guest.part('.portrait'), bob=guest.part('.bob'), fringe=guest.part('.fringe');
const hairpin=guest.part('.hairpin'), tassel=guest.part('.scarf');
const gaze=[], gazeSmile=[], girlEyePivots=[], legs=[], arms=[];

const cocoa    = mat(0x3a242c, 0.00, 0.42, 0.00, 3);
const gInk     = mat(0x2c1922, 0.02, 0.42, 0.00, 0);
const chestnut = mat(0x52323a, 0.00, 0.38, 0.00, 3);
const rosewood = mat(0x7c3644, 0.04, 0.62, 0.00, 0);
const plum     = mat(0x88132d, 0.02, 0.80, 0.01, 2);
const whipped  = mat(0xfff6ea, 0.00, 0.88, 0.02, 2);
const winter   = mat(0xfbf0de, 0.00, 0.78, 0.00, 2);
const leather  = mat(0x543339, 0.14, 0.38, 0.00, 0);
const biscuit  = mat(0xffd7b5, 0.00, 0.56, 0.00, 1);
const snowCol  = mat(0xfff8f2, 0.00, 0.75, 0.02, 2);
const gSkin    = mat(0xffdab8, 0.00, 0.54, 0.00, 1);

const girlShapeHead=(x,y,z)=>{
  const cheek=exp(-8.5*(y+0.15)**2)*smooth(-0.2,0.55,z);
  const chin=smooth(-0.22,-0.95,y);
  return [
    x*(0.422*(1-0.13*chin)+0.018*cheek),
    y*0.415,
    z*0.408*(1-0.035*chin)+0.016*smooth(-0.34,-0.88,y)
  ];
};
portrait.ball(O,1,gSkin,72,null,([x,y,z])=>{
  const r=smooth(-0.04,0.32,z);
  const base=blend(rgb(0xffcca2),rgb(0xffe6cc),r*0.85);
  const cheekBlush=0.58*exp(-88*((abs(x)-0.205)**2+(y+0.132)**2));
  const noseBlush=0.18*exp(-280*(x*x+(y+0.115)**2));
  return blend(base,rgb(0xff746e),r*(cheekBlush+noseBlush));
},girlShapeHead);

// Ears & tiny pearl earrings
for(const s of [-1,1]){
  portrait.ball([s*0.382,-0.072,-0.01],[0.058,0.076,0.045],gSkin,16);
  portrait.ball([s*0.412,-0.136,0.014],0.020,paleGold,12);

  // FLUSH CONFORMAL STORYBOOK EYES — zero bug-eye protrusion, warm & tender!
  const th0=s*0.372, ph0=-0.118;
  const pivot=girlShapeHead(sin(th0)*cos(ph0),sin(ph0),cos(th0)*cos(ph0));
  girlEyePivots.push(pivot);

  const E=guest.part('.gaze'+s); gaze.push(E);
  const SM=guest.part('.smile'+s); gazeSmile.push(SM);

  // Gentle almond-shaped warm creamy sclera
  const eyeCurve=(cx,cy)=>[cx, cy*(1-0.18*cx*cx)-0.08*s*cx*0.5];
  E.headPatch(girlShapeHead,th0,ph0,0.204,0.150,0.0042,mat(0xfff7ef,0,0.32,0.03,1),26,12,null,eyeCurve,pivot);
  // Rich deep espresso-chestnut to glowing honey-amber iris
  E.headPatch(girlShapeHead,th0-s*0.015,ph0-0.002,0.148,0.140,0.0078,mat(0x46221e,0.08,0.12,0.08,0),28,14,([x,y])=>{
    const r=hypot(x/0.062,y/0.058);
    const yn=clamp((y+0.058)/0.116);
    const topC=rgb(0x1f111a), midC=rgb(0x7c3b26), botC=rgb(0xf4a846);
    const col=yn<0.42?blend(botC,midC,yn/0.42):blend(midC,topC,(yn-0.42)/0.58);
    return blend(col,rgb(0x1c0f16),smooth(0.84,1.04,r)*0.78);
  },null,pivot);
  // Glossy deep velvet pupil (rich soulful focus!)
  E.headPatch(girlShapeHead,th0-s*0.015,ph0+0.004,0.088,0.092,0.0114,mat(0x120a10,0.10,0.08,0,0),18,8,null,null,pivot);
  // Sparkling warm starlight catchlights tucked gracefully upper-left & lower-right
  E.headPatch(girlShapeHead,th0-0.064-s*0.015,ph0+0.056,0.036,0.031,0.0160,eyeSpark,14,6,null,null,pivot);
  E.headPatch(girlShapeHead,th0+0.054-s*0.015,ph0-0.040,0.017,0.015,0.0160,eyeSpark,10,5,null,null,pivot);
  E.headStroke(girlShapeHead,t=>{
    const u=t*2-1;
    return [th0-s*0.016+u*0.062, ph0-0.078+0.016*u*u, 0];
  },t=>0.0038*sin(t*P),0.0145,mat(0xffcf78,0,0.18,0.55,5),10,5,pivot);
  // Graceful soft warm-espresso upper lash arc (gentle friendly outer slope — NOT harsh black outline!)
  E.headStroke(girlShapeHead,t=>{
    const u=t*2-1;
    return [th0+s*(u*0.212), ph0+0.136*(1-0.58*u*u)-0.022*u, 0];
  },t=>0.0026+0.0085*pow(sin(t*P),0.65),0.0142,gInk,20,7,pivot);
  // Whisper-soft warm taupe lower lash hint (subtle, zero mannequin harshness!)
  E.headStroke(girlShapeHead,t=>{
    const u=t*2-1;
    return [th0+s*(u*0.145), ph0-0.128*(1-0.42*u*u), 0];
  },t=>0.0024*sin(t*P),0.0115,mat(0x885c54,0,0.6,0,1),12,5,pivot);

  // HAPPY CURVED SMILE-EYES ("◠ ◠") — warm & heartwarming when petting, waving, or blinking!
  SM.headStroke(girlShapeHead,t=>{
    const u=t*2-1;
    return [th0+u*0.188, ph0+0.052-0.105*u*u, 0];
  },t=>0.0035+0.0072*pow(sin(t*P),0.55),0.0142,gInk,18,7,pivot);

  // Soft kind warm-cocoa eyebrows (gently arched, affectionate!)
  portrait.headStroke(girlShapeHead,t=>{
    const u=t;
    return [s*(0.175+u*0.335), 0.135+0.052*sin(u*P*0.88)-0.015*u, 0];
  },t=>0.0072*(1-0.55*t*t),0.0075,mat(0x4b2e33,0,0.65,0,0),14,6);

  // Soft faint coral blush ticks on cheeks
  for(let i=0;i<3;i++){
    const bh=s*(0.42+i*0.052), bv=-0.345+i*0.012;
    portrait.headStroke(girlShapeHead,t=>[bh+s*t*0.018, bv+t*0.044, 0],0.0022,0.0038,mat(0xf2998e,0,0.6,0,1),4,4);
  }
}
// Delicate cute button nose & tender warm smile
portrait.ball([0,-0.118,0.402],[0.015,0.012,0.012],gSkin,14);
portrait.headStroke(girlShapeHead,t=>{
  const u=t*2-1;
  return [u*0.138, -0.478+0.042*u*u, 0];
},t=>0.0028+0.0038*sin(t*P),0.0055,mat(0xc9625e,0,0.45,0.02,1),16,6);

// Silky layered chestnut bob (graceful proportions — no bulky helmet!)
const hairLight=rgb(0x885449), hairDark=rgb(0x2d1b25), hairMid=rgb(0x4c3037);
function hairSheen([x,y,z],u,v){
  const h=0.46+0.26*cos(8*x+0.7)+0.15*sin(38*x+3*y)+0.06*sin(68*x);
  return blend(blend(hairDark,hairMid,h),hairLight,(0.09+0.48*exp(-190*(y-0.21-0.045*sin(x*8))**2))*(0.58+0.32*cos(28*x+2*y)));
}
// Sleeker crown dome hugging the skull gracefully
bob.surf(64,24,(u,v)=>{
  const a=T*u, low=-0.42+(0.85+0.055*sin(a*5))*smooth(0.22,0.82,cos(a));
  const b=mix(low,1.5707,v);
  return [0.458*sin(a)*cos(b), 0.038+0.454*sin(b), 0.442*cos(a)*cos(b)-0.022];
},cocoa,hairSheen);
// Inner bob curtain curving softly inward around shoulders
bob.surf(56,22,(u,v)=>{
  const a=1.08+(T-2.16)*u+(0.075*sin(u*24+1.5)+0.016)*v;
  const k=1+0.055*v+0.065*sin(v*P)-0.085*v**4+0.018*sin(42*u+2*v);
  return [0.448*k*sin(a), 0.135-0.725*v+(0.032*cos(42*u)-0.042*sin(9*u))*v**4, 0.428*k*cos(a)-0.026-0.062*v*v];
},cocoa,hairSheen,true,false);

function hairLock(part,nodes,width,thick,angle=0,hue=0){
  part.surf(12,20,(u,v)=>{
    const p=spline(nodes,v), d=sub(spline(nodes,min(1,v+0.002)),spline(nodes,max(0,v-0.002)));
    const out=[sin(angle),0,cos(angle)], side=unit(cross(out,d)), up=unit(cross(d,side));
    const f=(0.38+0.62*smooth(0,0.30,v))*(1-0.96*pow(v,3.2));
    return add(p,add(mul(side,width*sin(T*u)*f),mul(up,thick*cos(T*u)*f)));
  },cocoa,(pt,u,v)=>mul(hairSheen(pt,u,v),1+hue+0.04*sin(20*u-0.5*v)),true);
}
// Layered back bob locks
for(let i=0;i<10;i++){
  const a=1.18+i*(T-2.36)/9, w=sin(i*3.6)*0.028;
  const nodes=[0,0.26,0.52,0.78,1].map(t=>{
    const b=a+(0.072+0.048*cos(i))*t, r=0.415+0.065*sin(t*2.9)+0.032*t**5;
    return [sin(b)*r, 0.15-t*(0.76+w), cos(b)*r-0.044-0.065*t*t];
  });
  hairLock(bob,nodes,0.118,0.052,a,i%2?0.04:-0.08);
}
// Soft face-framing side locks curving gently inward around cheeks
for(const s of [-1,1]){
  hairLock(fringe,[[0.14*s,0.39,0.13],[0.345*s,0.25,0.215],[0.405*s,-0.06,0.19],[0.395*s,-0.38,0.155],[0.455*s,-0.54,0.11]],0.098,0.058,s*0.90,0.04);
  hairLock(fringe,[[s*0.325,0.26,0.19],[s*0.365,0.09,0.228],[s*0.360,-0.16,0.235],[s*0.338,-0.35,0.198],[s*0.365,-0.46,0.165]],0.056,0.036,s*0.58,0.15);
  hairLock(fringe,[[s*0.31,0.26,0.17],[s*0.445,0.08,0.05],[s*0.456,-0.21,0.02],[s*0.455,-0.49,-0.02],[0.505*s,-0.58,-0.09]],0.082,0.052,s*1.26,-0.07);
}
// Airy wispy parted bangs framing her forehead & eyes cleanly
hairLock(fringe,[[0.12,0.43,0.12],[0.015,0.375,0.25],[-0.135,0.275,0.35],[-0.275,0.155,0.31],[-0.335,0.045,0.265]],0.098,0.048,-0.28,0.03);
hairLock(fringe,[[0.075,0.38,0.21],[-0.04,0.305,0.345],[-0.115,0.21,0.39],[-0.205,0.12,0.36],[-0.275,0.06,0.315]],0.060,0.038,-0.18,0.11);
hairLock(fringe,[[0.085,0.385,0.25],[0.042,0.30,0.36],[-0.005,0.205,0.408],[-0.095,0.135,0.415]],0.044,0.028,0,0.13);
hairLock(fringe,[[0.075,0.42,0.16],[0.168,0.368,0.28],[0.242,0.22,0.34],[0.325,0.10,0.305],[0.375,0.02,0.21]],0.088,0.052,0.46,0.02);
hairLock(fringe,[[0.095,0.375,0.235],[0.125,0.315,0.345],[0.168,0.21,0.395],[0.232,0.142,0.352]],0.048,0.028,0.35,0.11);
// Cute tiny ahoge strand
fringe.tube([[0.065,0.478,0.055],[-0.01,0.525,0.07],[-0.135,0.518,0.098],[-0.215,0.455,0.122]],t=>0.013*(1-0.88*t),cocoa,14,7);

// Iconic Twin Cherry Hairpin (separate part so it glows warmly on cherry resonance!)
for(const s of [-1,1]){
  const b=[-0.332+0.046*s, 0.112+0.012*s, 0.356+s*0.036];
  hairpin.tube([[-0.308,0.252,0.304],[-0.332+0.022*s,0.182,0.340+0.016*s],b],0.0068,gold,10,6);
  hairpin.ball(b,0.050,ruby,18);
  hairpin.ball(add(b,[-0.020,0.020,0.036]),0.009,eyeSpark,10);
}
hairpin.ball([-0.342,0.250,0.286],[0.072,0.026,0.030],holly,16,[-0.62,0,-0.22]);
hairpin.ball([-0.272,0.255,0.330],[0.044,0.016,0.016],mat(0x529a78,0.08,0.42),12,[0.08,-0.12,0.61]);
hairpin.ball([-0.308,0.252,0.318],0.020,honeyGold,10);
for(let i=0;i<5;i++)hairpin.ball([-0.305+0.016*cos(i*T/5),0.254+0.016*sin(i*T/5),0.336],0.009,paleGold,8);

// Cozy winter duffel coat, pleated crimson skirt, fur trim & gold toggles
coat.surf(64,12,(u,v)=>{
  const r=0.358-0.208*v+0.018*sin(12*T*u)*pow(1-v,1.3);
  return [r*sin(T*u), -0.228+0.394*v+0.011*cos(12*T*u)*(1-v), r*0.85*cos(T*u)];
},plum,([x,y,z],u,v)=>blend(rgb(0x8e0f28),rgb(0xd42c40),0.46+0.28*sin(u*T*12)+0.14*sin(u*T*36)));
coat.ring([0,-0.21,0],0.375,0.008,silk,64,O,0.86);
coat.drum([0,-0.202,0],0.33,0.336,0.012,plum,28);
const coatHem=(u,t)=>{
  const r=0.252+0.108*pow(1-t,3)-0.046*pow(t,7)+0.009*sin(8*u);
  return [r*sin(u), -0.181+0.737*t+0.076*exp(-23*sin(u*0.5)**2)*(1-t), 0.854*r*cos(u)];
};
coat.surf(56,16,(u,v)=>coatHem(u*T,v),winter,([x,y,z],u,v)=>blend(rgb(0xfff1dc),rgb(0xd8bea8),0.18+0.10*sin(T*8*u)+0.20*v*v));
coat.tube(t=>coatHem(t*T,0),0.035,whipped,68,10);
coat.tube(t=>coatHem(t*T,0.073),0.0052,gold,72,6);
coat.tube(t=>coatHem(0,t),0.009,leather,22,6);
for(const s of [-1,1]){
  const f=t=>coatHem(s*(0.686+t*0.444),0.244+0.042*t);
  coat.tube(f,0.018,whipped,10,7);
  coat.tube(t=>add(f(t),[0,-0.027,0]),0.005,brass,10,5);
  for(let j=0;j<4;j++){
    const a=s*(0.111+0.163*j);
    coat.tube(t=>coatHem(a,0.075+t*0.084),0.004,whipped,6,4);
    coat.ball(coatHem(a,0.16),0.0095,paleGold,8);
  }
}
for(let i=0;i<3;i++){
  const v=0.298+0.173*i, c=coatHem(0,v);
  coat.tube([add(c,[-0.074,0,0]),add(c,[0,-0.004,0.014]),add(c,[0.074,0,0])],0.007,leather,8,5);
  for(const s of [-1,1])coat.ball(add(c,[0.067*s,0,0.003]),0.012,antique,8);
  coat.ball(add(c,[0.014,0.002,0.017]),[0.041,0.016,0.021],brass,12,[0,0,-0.12]);
}
// Chunky knitted crimson collar scarf + pom-pom clasp
for(let i=0;i<3;i++)coat.ring([0,0.531+0.056*i,0.021],0.274-i*0.020,0.066,scarf,40,[0,-0.072,0.13-i*0.088],1,12);
for(let j=0;j<44;j++){
  const u=j*T/44;
  coat.tube(v=>{
    const r=0.330-0.044*v-0.009*cos(v*P*6), a=u+0.036*sin(v*P*3);
    return [r*sin(a), 0.500+0.164*v+0.024*sin(a), 0.019+r*cos(a)];
  },0.0052,mat(0xd41f3b,0,0.85,0.01,2),8,5);
}
coat.ball([-0.152,0.558,0.278],[0.094,0.080,0.065],velvet,16);
coat.ball([-0.153,0.561,0.340],0.033,paleGold,14);

// NATURAL DRAPED SCARF TAILS (hang softly downward at rest, stream back dynamically when running!)
// Pivot at neck back [0, 0.50, -0.18]
for(let i=0;i<2;i++){
  const f=t=>[-0.10-i*0.085-0.12*t, -0.02-0.52*t-0.025*sin(3.8*t+i)+i*0.06, -0.06-0.16*t+0.035*sin(4.5*t+i)];
  tassel.surf(14,22,(u,v)=>add(f(v),[0.078*sin(u*T),0.022*cos(u*T),0.026*cos(u*T)]),scarf,(_,u,v)=>v>0.77&&v<0.84?rgb(0xf6ca88):rgb(0xbf1432));
  for(let j=-2;j<=2;j++){
    const a=add(f(1),[j*0.028,0,-j*0.006]);
    tassel.tube([a,add(a,[-0.015,-0.042,-0.012]),add(a,[-0.026,-0.088,-0.022])],0.0088,velvet,6,5);
  }
}

// Articulated legs, boots, fur cuffs, sleeves & crimson mittens
for(const s of [-1,1]){
  const thigh=guest.part('.leg'+s), boot=guest.part('.boot'+s), sole=guest.part('.shoe'+s);
  legs.push({thigh,boot,sole,s});
  thigh.tube([O,[0,-0.296,0]],0.084,cocoa,4,14); thigh.ball([0,-0.29,0],0.084,cocoa,14);
  boot.tube([O,[0,-0.31,0]],t=>0.081+0.008*sin(t*P),cocoa,8,14);
  boot.revolve(O,[[0.092,-0.302],[0.094,-0.251],[0.103,-0.138],[0.111,-0.095]],leather,18);
  boot.ring([0,-0.116,0],0.096,0.028,whipped,20);
  boot.ring([0,-0.194,0],0.102,0.010,plum,20);
  boot.ball([s*0.096,-0.19,0.023],[0.016,0.018,0.042],brass,10);
  sole.ball([0,-0.324,0.045],[0.113,0.106,0.172],leather,22);
  sole.ball([0,-0.395,0.041],[0.119,0.033,0.172],cocoa,18);
  sole.ring([0,-0.366,0.042],0.111,0.008,antique,20,O,1.404,6);

  const up=guest.part('.sleeve'+s), down=guest.part('.cuff'+s), mitten=guest.part('.mitten'+s);
  arms.push({up,down,mitten,s});
  up.ball([0,-0.126,0],[0.113,0.222,0.109],winter,18);
  down.tube([O,[0,-0.237,0]],t=>0.093+0.020*t,winter,6,16);
  down.ball(O,0.099,winter,14);
  down.ring([0,-0.232,0],0.086,0.032,whipped,20);
  down.ring([0,-0.19,0],0.111,0.0055,silk,20);
  for(let k=0;k<10;k++){
    const a=T*k/10;
    down.tube([[-0.102*sin(a-0.12),-0.16,0.102*cos(a-0.12)],[-0.109*sin(a),-0.183,0.109*cos(a)],[-0.102*sin(a+0.12),-0.16,0.102*cos(a+0.12)]],0.004,rosewood,4,4);
  }
  mitten.ball(O,[0.084,0.114,0.075],velvet,18);
  mitten.ball([-0.052*s,0.002,0.042],[0.047,0.061,0.048],velvet,14,[0,0,s*0.62]);
  mitten.tube([[-0.02,0.01,0.074],[0,-0.018,0.078],[0.02,0.01,0.074]],0.0057,silk,6,5);
}

const hideGuest=hidden=>{for(const p of guest.parts)p.hide=hidden;};
hideGuest(true);
let guestAnchor=null, manual=null;
function restSpot(){
  if(manual)return [manual.x,0,manual.z];
  if(guestAnchor)return guestAnchor;
  let best=null, score=1e9;
  for(let n=0;n<36;n++){
    const a=0.395+(n%2?-1:1)*ceil(n/2)*T/36;
    const x=cat.x-1.055*cos(a), z=cat.z+1.055*sin(a), r=hypot(x,z);
    let q=0.18*n+max(0,r-1.97)*60+max(0,1.35-r)*15+max(0,-z)*1.14;
    for(const ob of movables)if(ob!==cat)q+=max(0,0.323+ob.r-hypot(x-ob.x,z-ob.z))*39;
    if(q<score){score=q;best=mul([x,0,z],min(1,1.974/(r||1)));}
  }
  return best;
}

function poseGuest(age,t,pet=0,blink=1,joy=0){
  if(age<0){hideGuest(true);return;}
  hideGuest(false);
  const span=2.24, v=clamp(age/span), u=mix(v,smooth(0,1,v),0.48);
  const moving=smooth(0,0.28,age)*smooth(span,span-0.44,age);
  const gait=4.5*T*u, step=sin(gait), up=step*step*moving;
  const end=restSpot(), route=[[-1.95,0,-0.44],[-2.034,0,0.366],[-1.739,0,1.153],[-1.202,0,1.746],[-0.576,0,1.989],end];
  if(age>=span&&!guestAnchor)guestAnchor=end;
  const loc=spline(route,u), dir=sub(spline(route,min(1,u+0.01)),spline(route,max(0,u-0.01)));
  const arrive=smooth(0.73,1,v), stroke=0.5-0.5*cos(4.8*t);
  const angle=atan2(cat.x-loc[0],cat.z-loc[2]), rest=angle*0.28+0.08;
  // Warm gentle crouch when petting the cat (natural bent knees instead of stiff plank!)
  const crouch=pet*0.092;
  const breath=sin(t*2.35)*0.008*arrive;
  guest.x=loc[0]; guest.z=loc[2];
  guest.y=0.001+0.062*up-0.042*moving+(manual?manual.y:0);
  guest.scale=0.98*(0.02+0.98*smooth(0,0.44,age));
  guest.yaw=manual?manual.yaw:mix(atan2(dir[0],dir[2]), rest+0.19*pet-0.16*waveAt, arrive);

  const hipY=0.73-crouch+breath;
  const lean=0.045+0.070*moving+0.135*pet+0.012*sin(2.4*t)*arrive;
  const waist=xf([0,hipY,0.015+0.025*pet], -0.11*step*moving+0.03*sin(t*1.4)*arrive, lean, -0.055*arrive-0.095*pet+0.048*step*moving);
  coat.local=waist;
  // Scarf tails hang naturally softly downward at rest and stream dynamically backward during run & breeze!
  const scarfLift=0.68*moving+0.06*sin(t*2.1)+0.04*waveAt;
  tassel.local=chain(waist,xf([0,0.50,-0.18], 0.14*step*moving, -scarfLift, -0.08*moving+0.04*sin(t*1.7)));

  const cherryLook=cherryGlow*0.42;
  const head=chain(waist,xf(
    [0, 1.028+breath*0.6, -0.020],
    -0.26*moving+0.045*arrive+0.05*pet-0.42*waveAt-0.13*lookUp+0.35*cherryLook+0.035*sin(t*1.2)*arrive,
    -0.08*moving+0.06*arrive+0.09*pet-0.40*lookUp-0.08*waveAt-0.25*cherryLook,
    0.04+0.12*waveAt+0.028*sin(2.0*t)-0.07*pet+0.045*step*moving+0.08*cherryLook
  ));
  portrait.local=head; fringe.local=head; hairpin.local=head;
  hairpin.emissiveBoost=cherryGlow*1.6;
  bob.local=chain(head,xf(O, 0.05*moving*step+0.035*waveAt, 0.038*up+0.026*sin(2.0*t)));

  // Happy smile-eyes ("◠ ◠") during petting, waving, cherry delight, or natural blinks!
  const happyEyes=blink<0.24 || pet>0.42 || waveAt>0.32 || joy>0.45;
  for(let i=0;i<2;i++){
    const piv=girlEyePivots[i];
    const baseEye=chain(head,xf(piv));
    gaze[i].local=baseEye.slice();
    gaze[i].local[1]=mul(gaze[i].local[1],clamp(blink,0.08,1));
    gazeSmile[i].local=baseEye;
    gaze[i].hide=happyEyes;
    gazeSmile[i].hide=!happyEyes;
  }

  // 2-bone leg IK: naturally flexes knees during crouch-petting & keeps soles level!
  for(const {s,thigh,boot,sole} of legs){
    const swing=s*cos(gait), lead=s*step, returning=smooth(-0.43,0.74,swing);
    const dz=0.028*s+moving*(0.165*lead-0.052*returning-0.028*s);
    const ankle=0.126+moving*(returning*(0.096+0.136*max(0,-lead))+0.046*pow(max(0,-lead),4)+0.022*pow(lead,6));
    const dy=hipY-0.006+0.001+0.062*up-0.042*moving-ankle;
    const A=0.29, B=0.303, d=clamp(hypot(dy,dz),0.14,A+B-0.002);
    const h=-atan2(dz,dy)-acos(clamp((d*d+A*A-B*B)/(2*d*A),-1,1));
    const k=acos(clamp((d*d-A*A-B*B)/(2*A*B),-1,1));
    const toe=moving*(returning*(0.32-0.21*lead)+0.065*pow(max(0,-lead),3)-0.08*pow(max(0,lead),3));
    thigh.local=xf([s*0.137,hipY-0.006,0], 0.10*s, h, 0.028*s);
    boot.local=chain(thigh.local,xf([0,-A,0],0,k));
    sole.local=chain(boot.local,chain(xf([0,-B,0],0,toe-h-k),xf([0,B,0])));
  }

  // 2-bone arm IK: warm gentle petting arc on cat's brow + cozy tucked/waving left mitten!
  for(const {s,up:upArm,down,mitten} of arms){
    const a=map(waist,[s*0.232,0.450,0]);
    const p=0.60*moving*step*s-0.08;
    const lift=arrive*(s>0?0.42:0.20);
    const hello=s<0?waveAt:0;
    // Left arm gently tucks cozily near scarf when petting!
    const cozyTuck=(s<0?pet*(1-waveAt):0);
    const shoulder=xf(a, 0.115*s, p-0.84*hello-0.36*cozyTuck, s*(0.18+0.10*moving+lift+hello*1.82-0.12*cozyTuck));
    const elbow=map(shoulder,[0,-0.269,0]);
    let b=map(chain(shoulder,xf([0,-0.269,0],0,-0.24-0.86*moving-lift*0.24-0.55*cozyTuck,-hello*(0.58+0.42*sin(t*12.5)))),[0,-0.317,0]);
    const reach=s===1?pet:0;
    if(reach>0.0001){
      const target=map(face.m,[-0.068+0.062*stroke,0.468-0.024*stroke,0.110+0.135*stroke]);
      const dx=target[0]-guest.x, dz=target[2]-guest.z, theta=guest.yaw;
      const palm=mul([dx*cos(theta)-dz*sin(theta), target[1]-guest.y, dx*sin(theta)+dz*cos(theta)], 1/guest.scale);
      b=blend(b,palm,reach);
    }
    const vec=sub(b,a), len=clamp(hypot(...vec),0.08,0.62), d=unit(vec);
    const ref=[0.33*s,-1,-0.34], norm=unit(sub(ref,mul(d,dot(ref,d))));
    const h=(len*len+0.277**2-0.337**2)/(2*len), k=sqrt(max(0,0.277**2-h*h));
    const e=blend(elbow,add(a,add(mul(d,h),mul(norm,k))),reach);
    b=add(a,mul(d,len));
    const along=(p0,p1,l)=>{
      const yy=unit(sub(p0,p1)), xx=unit(cross(yy,abs(yy[2])<0.92?Z:X));
      return [xx,mul(yy,hypot(...sub(p0,p1))/l),unit(cross(xx,yy)),p0];
    };
    upArm.local=along(a,e,0.269);
    down.local=along(e,b,0.317);
    mitten.local=along(b,add(b,unit(sub(b,e))),1);
  }
  guest.pose();
}

// ----------------------------------------------------------------------------
// 3. GIFT BOXES + AUTOMATA, WARM CANDLE LANTERN, YARN BALL, LACQUER BASE
// ----------------------------------------------------------------------------
const parcels=[];
function gift(x,z,yaw,size,h,col,ribbon){
  const box=new Obj('gift'+parcels.length,x,z,yaw,0.6*size,h+0.15);
  const wrap=box.part('.wrap'), cap=box.part('.lid',xf([0,h,0]));
  const d=size*0.86;
  wrap.box([0,h*0.45,0],[size,0.9*h,d],col,0.026);
  cap.box([0,-h*0.074,0],[size+0.036,0.156*h,d+0.036],col,0.015);
  wrap.box([0,h*0.845,0],[size+0.002,0.023*h,d+0.002],mat(mul(col,0.55),0.12,0.45),0.004);
  for(const s of [-1,1]){
    wrap.box([0,h*0.44,s*d*0.5],[size*0.152,h*0.86,0.008],ribbon,0.003);
    wrap.box([s*size*0.5,h*0.44,0],[0.009,h*0.86,size*0.152],ribbon,0.003);
    cap.box([0,-h*0.074,s*(d*0.5+0.018)],[size*0.152,h*0.156,0.007],ribbon,0.003);
    cap.box([s*(size*0.5+0.018),-h*0.074,0],[0.007,h*0.156,size*0.152],ribbon,0.003);
  }
  cap.box([0,0.005,0],[size+0.035,0.008,0.138*size],ribbon,0.003);
  cap.box([0,0.006,0],[0.136*size,0.009,d+0.036],ribbon,0.003);
  for(const s of [-1,1]){
    const path=[[0,0.06,0],[s*0.193,0.205,s*0.02],[s*0.294,0.182,s*0.074],[s*0.296,0.095,s*0.074],[s*0.181,0.049,s*0.054],[0,0.052,0]];
    const f=(u,v)=>{const [xx,yy,zz]=spline(path,v);return mul([xx+0.024*(u-0.5),yy+0.012*cos(u*P),zz+(u-0.5)*0.141],size);};
    cap.surf(8,30,f,ribbon,null,s===1,false);
    for(const u of [0.015,0.985])cap.tube(t=>f(u,t),0.004,gold,20,6);
    const f2=(u,v)=>{
      const t=v*(1-0.082*(1-abs(u*2-1)));
      return mul([s*(0.026+0.291*t)+(u-0.5)*0.12, 0.049+0.012*sin(P*2*t)-0.016*t-0.18*smooth(0.74,1,t), s*(-0.569*t+0.022*sin(t*6))],size);
    };
    cap.surf(10,20,f2,ribbon,null,s>0,false);
  }
  cap.ball([0,0.066*size,0],[size*0.092,size*0.073,size*0.082],ribbon,16);
  parcels.push({box,cap,h,size,birth:-40,wings:[]});
}
gift(-1.165,0.92,0.31,0.694,0.671,mat(0xa4132c,0.04,0.62,0.01,2),silk);
gift(-0.82,1.428,-0.24,0.432,0.391,mat(0xffe6bc,0.06,0.38,0.01,0),ruby);

// Two wind-up automata inside the gift boxes (Robin Bird + Snowman with tipping hat)
for(let i=0;i<2;i++){
  const it=parcels[i], {box,size,h}=it, toy=box.part('.toy'), pin=box.part('.spindle');
  it.toy=toy; it.pin=pin;
  for(const sign of [-1,1]){
    pin.ball([sign*size*0.381,h-0.101,-size*0.404],0.028,antique,12);
    for(let j=0;j<4;j++)pin.ball([sign*size*(0.413-0.077*j),h*0.512,size*0.431],0.009,paleGold,8);
  }
  pin.box([0,h*0.912,0],[size*0.96,0.014,size*0.847],mat(0x46142c,0.05,0.7),0.006);
  if(!i){
    const robin=mat(0x9a4834,0.02,0.68,0,2);
    toy.ball([0,0.136,0],[0.182,0.142,0.154],cream,22);
    toy.ball([0.003,0.186,-0.048],[0.172,0.162,0.148],robin,20);
    toy.ball([0.018,0.308,0.045],0.142,robin,22);
    toy.ball([0.016,0.242,0.096],[0.138,0.116,0.084],mat(0xeb4f28,0,0.78,0.03,2),20);
    for(const side of [-1,1]){
      toy.ball([0.017+0.078*side,0.322,0.154],0.022,gInk,12);
      toy.ball([0.011+0.078*side,0.329,0.172],0.0075,eyeSpark,8);
      toy.tube([[0.079*side,0.069,0.036],[0.077*side,0.001,0.025],[0.095*side,0.002,0.083]],0.011,brass,6,6);
      const wing=box.part('.wing'+side);
      wing.ball([side*0.118,0.006,-0.039],[0.150,0.032,0.086],robin,16,[side*0.25,0,0]);
      for(let p=0;p<3;p++)wing.ball([side*(0.159-0.027*p),0.009,-0.082-p*0.037],[0.114,0.021,0.038],p===0?gold:chestnut,12,[side*0.336,0,0]);
      it.wings.push({side,wing});
    }
    toy.ball([0.019,0.299,0.193],[0.027,0.017,0.054],gold,12);
    toy.ball([0,0.24,-0.214],[0.068,0.026,0.160],chestnut,14,[0,0.415,0]);
    toy.ring([0.007,0.435,0.026],0.049,0.010,brass,18,[0,P/2,0]);
  }else{
    toy.ball([0,0.137,0],0.146,snowCol,22);
    toy.ball([0,0.324,0],0.114,snowCol,22);
    toy.ring([0,0.254,0],0.102,0.028,velvet,20);
    toy.tube([[-0.078,0.25,0.069],[-0.128,0.189,0.084],[-0.175,0.126,0.065]],0.024,velvet,10,7);
    for(const sign of [-1,1]){
      toy.ball([sign*0.044,0.338,0.105],0.014,gInk,10);
      toy.ball([sign*0.041,0.343,0.116],0.0045,eyeSpark,6);
      toy.ball([sign*0.062,0.312,0.095],0.014,mat(0xff9c92,0,0.6,0,1),8);
      toy.tube([[0.086*sign,0.153,0],[0.147*sign,0.218,0],[0.22*sign,0.247,0.03]],0.0085,antique,8,6);
    }
    toy.ball([0,0.307,0.122],[0.019,0.017,0.044],mat(0xff782c,0,0.52),12);
    for(let k=0;k<2;k++)toy.ball([0,0.103+k*0.075,0.143],0.014,antique,10);
    const hat=box.part('.hat');
    hat.drum([0,0.012,0],0.134,0.136,0.024,steel,22);
    hat.drum([0,0.072,0],0.084,0.095,0.118,steel,22);
    hat.ring([0,0.044,0],0.093,0.010,brass,20);
    it.hat=hat;
  }
}

// Octagonal Brass Candle Lantern with translucent frosted amber glass & flickering HDR flame
const lamp=new Obj('lamp',-0.356,1.337,0.17,0.268,1.042);
const cage=lamp.part('.cage'), lampGlass=lamp.part('.glass'), wick=lamp.part('.wick'), wickCore=lamp.part('.core');
lampGlass.translucent=true; lampGlass.alpha=0.14;
let lanternPos=[lamp.x,0.44,lamp.z];

cage.drum([0,0.04,0],0.222,0.238,0.076,antique,8,P/8);
cage.drum([0,0.087,0],0.211,0.226,0.034,gold,8,P/8);
cage.drum([0,0.119,0],0.197,0.204,0.045,steel,8,P/8);
cage.drum([0,0.149,0],0.207,0.213,0.021,brass,8,P/8);
for(let j=0;j<8;j++){
  const a=(j+0.5)*T/8, u=sin(a), v=cos(a);
  cage.tube([[u*0.185,0.14,v*0.185],[u*0.211,0.626,v*0.211]],0.012,brass,4,8);
  cage.ball([u*0.21,0.625,v*0.21],0.020,gold,10);
  const q=(t,r,hh)=>[r*sin(a+t*P/4),hh,r*cos(a+t*P/4)];
  cage.tube(t=>q(t,0.202,0.555+0.056*sqrt(sin(t*P))),0.0062,brass,12,6);
  cage.tube(t=>q(t,0.185,0.204-0.036*sin(t*P)),0.0052,brass,12,6);
}
// Frosted amber glass octagonal panels
lampGlass.revolve(O,[[0.180,0.155],[0.204,0.625]],mat(0xffd796,0.10,0.15,0.45,5),8,P/8,true);
cage.drum([0,0.64,0],0.237,0.236,0.035,brass,8,P/8);
cage.drum([0,0.668,0],0.228,0.246,0.020,lit,8,P/8);
cage.revolve(O,[[0.23,0.678],[0.184,0.707],[0.091,0.789],[0.075,0.785]],steel,8,P/8,true);
for(let j=0;j<8;j++){
  const a=T*(j+0.5)/8;
  cage.tube([[0.232*sin(a),0.676,0.232*cos(a)],[0.184*sin(a),0.707,0.184*cos(a)],[0.082*sin(a),0.79,0.082*cos(a)]],0.0085,gold,8,7);
}
cage.drum([0,0.795,0],0.083,0.084,0.052,antique,22);
cage.ring([0,0.813,0],0.083,0.0095,gold,26);
cage.ball([0,0.835,0],[0.095,0.043,0.095],brass,20);
cage.ball([0,0.879,0],0.036,gold,16);
cage.ring([0,0.933,0],0.109,0.0125,brass,32,[0.21,P/2,0]);
// Melted cream pillar candle & warm glowing wick/flame
cage.drum([0,0.255,0],0.086,0.094,0.204,mat(0xffddb0,0,0.48,0.42,5),30);
cage.tube([[0,0.354,0],[0.003,0.398,0]],0.006,antique,4,6);
wick.ball([0,0.050,0],1,mat(0xffcf6a,0,0.15,2.3,5),20,null,null,(x,y,z)=>[x*0.044*(1-0.55*y)+0.010*y, y*0.096, z*0.044*(1-0.50*y)]);
wickCore.ball([0,0.032,0],1,mat(0xfffbe6,0,0.10,3.8,5),16,null,null,(x,y,z)=>[x*0.022*(1-0.5*y), y*0.052, z*0.022*(1-0.5*y)]);

// Plush Crimson Yarn Ball (rolls & wobbles when tapped!)
const wool=new Obj('wool',1.636,1.359,0,0.187,0.36);
const skein=wool.part('.skein');
skein.ball([0,0,0],0.172,mat(0x93102b,0,0.88,0.01,2),28);
for(let j=0;j<4;j++){
  const m=xf(O,j*1.78,j*0.67,0.44+j*0.46);
  for(let k=-4;k<=4;k++){
    const r=sqrt((0.172+j*0.0012)**2-(k*0.012)**2);
    skein.tube(t=>map(m,[r*sin(T*t),k*0.012+0.014*sin(2*T*t),r*cos(T*t)]),0.0076,k%3?velvet:mat(0xce2238,0,0.86,0.01,2),28,5);
  }
}
skein.local=xf([0,0.173,0]);

// Obsidian-Indigo Mirror Lacquer & Inlaid Brass Music-Box Base
const base=new Obj('base',0,0,0,2.38,0,false);
const disc=base.part('.platter'), ground=base.part('.inlay');
disc.surf(160,36,(u,v)=>[2.344*v*sin(T*u),0.002,2.344*v*cos(T*u)],mat(0x0b1c29,0.22,0.18,0,4),null,true);
disc.revolve(O,[[0,-0.186],[2.205,-0.186],[2.293,-0.136],[2.365,-0.077],[2.384,-0.027],[2.344,0.002]],mat(0x112232,0.62,0.32,0,0),160);
ground.ring([0,-0.031,0],2.378,0.014,brass,160);
ground.ring([0,-0.118,0],2.316,0.0085,antique,160);
ground.ring([0,0.004,0],2.273,0.0065,silk,160);
ground.ring([0,0.004,0],2.098,0.0035,brass,160);
for(let j=0;j<120;j++){
  const a=j*T/120, r=2.196, y=0.008;
  if(j%10===0)ground.ball([sin(a)*r,y,cos(a)*r],[0.020,0.010,0.020],gold,10);
  else if(j%2===0)ground.tube([[r*sin(a),y,r*cos(a)],[(r+0.026)*sin(a),y,(r+0.026)*cos(a)]],0.0036,antique,2,5);
}
const movables=objects.filter(o=>o.move);

// ----------------------------------------------------------------------------
// 4. FACETED 10-RIDGE CRYSTAL-GOLD STAR & TREE ORNAMENTS / PENDANTS
// ----------------------------------------------------------------------------
const crown=new Obj('crown',0,-0.13,0,0.42,0.76,false), star=crown.part('.star');
star.isStar=true;
const topY=5.377; crown.y=topY;
const starVertices=Array.from({length:10},(_,i)=>{
  const a=i*P/5, r=i%2?0.188:0.418;
  return [r*sin(a),r*cos(a),0];
});
for(let j=0;j<10;j++){
  const A=starVertices[j], B=starVertices[(j+1)%10], out=blend(A,B,0.5);
  const edge=(p,z,f=1)=>[p[0]*f,p[1]*f,z];
  for(const s of [1,-1]){
    const a=edge(A,0.035*s,0.929), b=edge(B,0.035*s,0.929);
    const u=edge(A,0.018*s), v=edge(B,0.018*s);
    const M=[0,0,0.196*s], d=[0,0,s];
    const fm=(j%2?[peachGold,brass,honeyGold,peachGold,gold]:[paleGold,honeyGold,lit,honeyGold,paleGold])[j>>1];
    star.facet(a,b,M,fm,d);
    star.facet(u,v,a,j%2?lit:honeyGold,d);
    star.facet(v,b,a,j%2?paleGold:lit,d);
    if(j%2===0)star.tube([a,M],0.0038,lit,2,5);
    star.tube([u,v],0.0052,lit,2,5);
  }
  star.facet(edge(A,0.018),edge(B,0.018),edge(A,-0.018),brass,out);
  star.facet(edge(A,-0.018),edge(B,0.018),edge(B,-0.018),antique,out);
}
star.drum([0,-0.264,0],0.015,0.025,0.198,brass,16);
for(let i=0;i<4;i++)star.ring([0,-0.282-i*0.026,0],0.019+i*0.006,0.005,gold,16);
star.ball([0,-0.354,0],0.034,honeyGold,14);

const tree=new Obj('fir',0,0,0,1.85,5.15,false);
const baubles=tree.part('.drops'), treeCherry=tree.part('.cherries');
const ornaments=[], treeCherryPos=[-0.728,2.38,0.82];
for(let j=0;j<46;j++){
  const v=((j+4)/50)**0.73, a=T*j*0.381966+0.63;
  const r=0.045+v*1.69; let sz=(0.034+rand()*0.044)*(0.48+0.74*v);
  let x=r*sin(a), z=r*cos(a)-0.13, y=5.03-v*4.31+noise()*0.06;
  if(z>0.34&&x>0.68&&y<1.75)continue;
  if(x>1.15&&x<1.38&&y<1.58&&z<-0.6){x-=0.27;y+=0.26;sz*=0.74;}
  const p=[x,y,z];
  const pigment=[ruby,brass,porcelain,gold,ruby,mat(0x518b8d,0.58,0.22,0.06,0)][j%6];
  baubles.ball(p,sz,pigment,16);
  baubles.drum([x,y+sz,z],sz*0.192,sz*0.26,sz*0.31,brass,10);
  baubles.tube([[x,y+sz,z],[x*0.976,y+sz+0.075+rand()*0.064,z*0.97]],0.0026,silk,2,4);
  ornaments.push([x,y+sz*0.66,z,sz]);
}
// Signature Twin Glazed Cherries on the tree (echoing the girl's cherry hairpin!)
for(const s of [-1,1]){
  treeCherry.tube([[-0.72,2.527,0.774],[-0.735+s*0.064,2.44,0.80],[-0.728+s*0.079,2.378+s*0.027,0.824]],0.0072,brass,14,6);
  treeCherry.ball([-0.728+s*0.081,2.335+s*0.027,0.823],0.078,ruby,22);
}
treeCherry.ball([-0.644,2.558,0.772],[0.108,0.030,0.018],mat(0x529b7a,0.12,0.36),16,[0.22,0.15,0.33]);

// Hanging Bells (with swaying clappers), Velvet Stockings & Glacier Crystal Drops
const pendants=[];
function charm(a,y,type,scale=1){
  const r=0.16+(5.16-y)*0.411, pt=[sin(a)*r,y,cos(a)*r-0.13];
  const p=tree.part('.'+type,xf(pt,a,0,0,scale));
  const bell=type==='bell', sock=type==='sock';
  const q=bell?tree.part('.heart'):null;
  const threadPt=[pt[0]*0.876,y+0.138,pt[2]*0.876-0.014];
  baubles.tube([threadPt,pt],0.0032,brass,2,5);
  p.ring([0,-0.017,0],0.026,0.006,brass,16,[0,P/2,0]);
  if(bell){
    p.revolve(O,[[0.01,-0.247],[0.102,-0.236],[0.112,-0.22],[0.106,-0.207],[0.09,-0.18],[0.075,-0.115],[0.057,-0.082],[0.016,-0.066]],gold,26);
    p.ring([0,-0.223,0],0.113,0.0085,honeyGold,26);
    p.ring([0,-0.196,0],0.102,0.005,antique,26);
    p.ring([0,-0.119,0],0.075,0.006,paleGold,22);
    q.tube([[0,-0.16,0],[0,-0.27,0]],0.008,antique,2,6);
    q.ball([0,-0.267,0],0.028,brass,14);
    for(const s of [-1,1]){
      p.ball([s*0.06,-0.044,0],[0.07,0.036,0.018],velvet,14,[0,0,s*0.46]);
      p.tube([[0,-0.066,0.026],[s*0.051,-0.102,0.067],[s*0.096,-0.143,0.048]],t=>0.022*(1-0.43*t),velvet,10,6);
    }
    p.ball([0,-0.056,0.031],0.032,ruby,12);
  }else if(sock){
    p.tube([[0,-0.061,0],[-0.004,-0.163,0],[0.01,-0.24,0],[0.09,-0.265,0],[0.132,-0.259,0]],t=>0.077-0.021*t,velvet,20,14);
    p.ball([0.136,-0.258,0],[0.061,0.056,0.054],cream,14);
    p.ball([-0.005,-0.24,0],0.065,cream,14);
    p.ball([0,-0.058,0],[0.105,0.05,0.089],cream,18);
    p.ring([0,-0.087,0],0.082,0.0045,brass,20,O,0.916);
    for(let i=0;i<3;i++){const u=i*P/3;p.tube([[-0.035*cos(u),-0.147-0.035*sin(u),0.07],[0.035*cos(u),-0.147+0.035*sin(u),0.07]],0.0055,paleGold,2,5);}
    for(const s of [-1,1])p.ball([-0.026+s*0.029,-0.048,0.083],[0.035,0.011,0.008],holly,12,[0,0,s*0.42]);
    p.ball([-0.026,-0.055,0.092],0.016,ruby,10);
  }else{
    for(let i=0;i<6;i++){
      const A=i*T/6, B=A+T/6, vtx=an=>[sin(an)*0.075,-0.133,cos(an)*0.075];
      const lo=[0,-0.275,0], hi=[0,-0.036,0];
      p.facet(lo,vtx(B),vtx(A),i%2?frost:sapphire,vtx(A));
      p.facet(hi,vtx(A),vtx(B),i%2?paleGold:frost,vtx(A));
      p.tube([hi,vtx(A),lo],0.0026,frost,2,4);
    }
    p.ring([0,-0.135,0],0.075,0.0042,gold,6);
    p.ball([0,-0.280,0],0.018,lit,10);
  }
  pendants.push({pt,p,q,a,scale,type});
}
for(const item of [
  [-0.91,3.76,'bell',0.92],[0.68,3.133,'sock',0.92],[-1.19,2.345,'sock',1.05],[1.17,2.32,'bell',1.17],
  [-0.46,1.604,'bell',1.12],[-1.04,1.175,'drop',1.21],[0.075,2.942,'drop'],[1.43,4.15,'drop',0.86],
  [-2.92,3.18,'bell'],[2.72,1.531,'sock',1.12],[-2.28,1.853,'drop',1.22],[2.094,2.732,'drop'],
  [-2.71,4.105,'sock',0.74],[0.25,4.28,'bell',0.82]
])charm(...item);

function sway(t,ambient=0,clockNow=0){
  const w=t<0?0:smooth(0,0.32,t)*smooth(4.5,2.0,t);
  for(const {pt,p,q,a,scale} of pendants){
    const h=w*sin(11*t+a*2.6)+ambient*0.045*sin(1.9*clockNow+a*3.1);
    p.local=xf(pt, a+0.50*w*sin(4*t+a), 0.12*w*cos(a+t*5), 0.46*h+0.05*sin(a*5), scale);
    if(q)q.local=chain(p.local,xf(O,0,0,-h*0.38));
  }
  tree.pose();
}
sway(-1,0,0);
for(const o of objects){o.pose();for(const m of o.parts)m.finish();}

// ============================================================================
// 03_webgl_shaders.js — Zero-Dependency WebGL2 4K HDR Renderer & GLSL3 Shaders
//   MSAA 4x HDR Scene + Resolved Depth Buffer + Dual-Scale Gaussian Bloom
//   + Stylized PBR/SSS/Fur/Hair/Lacquer + 115k GPU Particles + Silk Ribbons
//   + SDF 6-Branch Ice Crystals + Dynamic SDF Sprites + Meteors + Star Flare
//   (100% NaN-safe GLSL ES 3.00 — zero negative/zero base pow calls!)
// ============================================================================

const MESH_VS=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNorm;
layout(location=2) in vec3 aCol;
layout(location=3) in vec4 aMat; // metal, rough, glow, type

uniform mat4 u_viewProj;
uniform mat4 u_model;

out vec3 vWorld;
out vec3 vNorm;
out vec3 vCol;
out vec4 vMat;

void main(){
  vec4 wp = u_model * vec4(aPos, 1.0);
  vWorld = wp.xyz;
  mat3 nMat = transpose(inverse(mat3(u_model)));
  vec3 nn = nMat * aNorm;
  float nl = length(nn);
  vNorm = nl > 1e-6 ? nn / nl : vec3(0.0, 1.0, 0.0);
  vCol = aCol;
  vMat = aMat;
  gl_Position = u_viewProj * wp;
}
`;

const MESH_FS=`#version 300 es
precision highp float;
in vec3 vWorld;
in vec3 vNorm;
in vec3 vCol;
in vec4 vMat;

uniform vec3 u_camPos;
uniform vec3 u_lanternPos;
uniform float u_lanternPower;
uniform vec3 u_evergreen;
uniform vec3 u_thread;
uniform vec3 u_highlight;
uniform float u_tint;
uniform float u_alpha;
uniform float u_emissiveBoost;
uniform float u_isStar;
uniform float u_chill;
uniform float u_time;
uniform vec4 u_shadows[7]; // (x, z, radius, strength)

out vec4 fragColor;

float sq(float x){ return x * x; }
float spow(float x, float y){ return x > 1e-5 ? pow(max(x, 1e-6), y) : 0.0; }
vec3 snorm(vec3 v){ float l = length(v); return l > 1e-5 ? v / l : vec3(0.0, 1.0, 0.0); }
vec3 toLin(vec3 c){ return vec3(spow(c.r, 2.2), spow(c.g, 2.2), spow(c.b, 2.2)); }

vec3 envColor(vec3 R, float rough, vec3 thLin, vec3 hiLin){
  float y = R.y;
  vec3 skyTop = vec3(0.012, 0.022, 0.045);
  vec3 horizon = mix(vec3(0.04, 0.05, 0.07), thLin * 0.22, 0.55);
  vec3 ground = vec3(0.006, 0.014, 0.024);
  vec3 base = y >= 0.0 ? mix(horizon, skyTop, spow(y, 0.65)) : mix(horizon, ground, spow(-y, 0.60));
  float band1 = smoothstep(0.08, 0.22, y) * (1.0 - smoothstep(0.24, 0.46, y));
  float band2 = 1.0 - smoothstep(0.02, 0.16, abs(0.75 * R.x + 0.42 * R.y + 0.25 * R.z));
  vec3 studio = mix(thLin, hiLin, 0.55) * (band1 * 0.52 + band2 * 0.95) * (1.0 - rough * 0.78);
  return base + studio;
}

void main(){
  vec3 N = snorm(gl_FrontFacing ? vNorm : -vNorm);
  vec3 V = snorm(u_camPos - vWorld);
  float ndotv = clamp(dot(N, V), 0.0, 1.0);
  float fresnel = spow(1.0 - ndotv, 3.0);

  // Convert sRGB vertex colors & theme colors into TRUE linear HDR light space!
  vec3 baseCol = toLin(vCol);
  vec3 evLin = toLin(u_evergreen);
  vec3 thLin = toLin(u_thread);
  vec3 hiLin = toLin(u_highlight);

  float metal = vMat.x;
  float rough = clamp(vMat.y, 0.06, 0.98);
  float glow  = vMat.z + u_emissiveBoost;
  int mType   = int(vMat.w + 0.5);

  vec3 keyDir  = normalize(vec3(-0.56, 0.90, 0.64));
  vec3 fillDir = normalize(vec3( 0.62, 0.45, 0.58));
  vec3 rimDir  = normalize(vec3( 0.48, 0.76, -0.76));

  // Dynamic Warm Golden Candle Lantern Point Light (rich linear amber-honey!)
  vec3 lVec = u_lanternPos - vWorld;
  float lDist2 = dot(lVec, lVec) + 0.032;
  float lDist = sqrt(lDist2);
  vec3 lDir = lVec / lDist;
  float lAtt = u_lanternPower * 1.45 / (0.20 + lDist2 * 0.92);
  vec3 lCol = vec3(1.0, 0.44, 0.11);

  // Tree Core Radiance (warm champagne-gold + emerald glow!)
  vec3 tVec = vec3(0.0, 2.35, -0.13) - vWorld;
  float tDist = length(tVec) + 0.01;
  vec3 tDir = tVec / tDist;
  float tAtt = 0.52 / (0.50 + tDist * 0.36);
  vec3 tCol = mix(thLin, evLin, 0.36);

  float ao = vWorld.y > 0.34 ? 1.0 : mix(0.62, 1.0, smoothstep(-0.06, 0.30, vWorld.y));

  vec3 finalRgb = vec3(0.0);

  if(mType == 4){
    // Deep Luxurious Obsidian-Sapphire Mirror Lacquer Plinth with focused warm candlelight pool & soft shadows!
    float rad2 = vWorld.x * vWorld.x + vWorld.z * vWorld.z;
    float bounce = max(0.0, 1.0 - rad2 / 5.4);
    float lanPool = u_lanternPower / (0.12 + dot(vWorld.xz - u_lanternPos.xz, vWorld.xz - u_lanternPos.xz) * 2.35);
    vec3 R = reflect(-V, N);
    vec3 refl = envColor(R, 0.22, thLin, hiLin);
    vec3 lacq = vec3(0.0032, 0.0115, 0.0235)
              + mix(evLin, thLin, 0.36) * (0.042 * bounce)
              + vec3(1.0, 0.45, 0.10) * (0.34 * lanPool)
              + refl * (0.014 + 0.085 * fresnel);
    float rDist = sqrt(rad2);
    float ringGlint = exp(-sq((rDist - 1.55) * 4.5)) * 0.014 + exp(-sq((rDist - 2.04) * 16.0)) * 0.068;
    lacq += thLin * ringGlint;
    float sh = 1.0;
    for(int i=0; i<7; i++){
      vec4 s = u_shadows[i];
      if(s.w > 0.001){
        vec2 dd = vWorld.xz - s.xy;
        float normD = dot(dd, dd) / max(0.01, s.z * s.z);
        sh *= mix(1.0 - s.w, 1.0, smoothstep(0.14, 1.85, normD));
      }
    }
    finalRgb = lacq * sh;
  } else if(mType == 1){
    // Warm Storybook Skin (wrapped diffuse + rosy peach subsurface scatter + golden lantern glow!)
    float ndlKey = dot(N, keyDir);
    float wrapKey = spow(clamp(ndlKey * 0.5 + 0.5, 0.0, 1.0), 1.30);
    float wrapFill = clamp(dot(N, fillDir) * 0.5 + 0.5, 0.0, 1.0);
    float wrapLan = clamp(dot(N, lDir) * 0.58 + 0.42, 0.0, 1.0);
    float wrapTree = clamp(dot(N, tDir) * 0.5 + 0.5, 0.0, 1.0);
    float rim = spow(1.0 - ndotv, 2.5) * (0.45 + 0.55 * max(0.0, dot(N, rimDir)));
    float sss = smoothstep(0.0, 0.55, 1.0 - abs(ndlKey)) * 0.22;
    vec3 litSkin = baseCol * (
      vec3(0.24, 0.19, 0.20)
      + vec3(0.68, 0.62, 0.58) * wrapKey
      + vec3(0.14, 0.14, 0.18) * wrapFill
      + lCol * wrapLan * lAtt * 0.68
      + tCol * wrapTree * tAtt * 0.28
    );
    litSkin += vec3(0.95, 0.20, 0.12) * sss * baseCol;
    litSkin += mix(vec3(1.0, 0.72, 0.45), lCol, 0.55) * rim * 0.18;
    finalRgb = litSkin * ao + baseCol * glow;
  } else if(mType == 2){
    // Plush Fur & Knitted Velvet Wool (deep saturated crimson/fur + warm candlelight grazing fuzz!)
    float wrapKey = clamp(dot(N, keyDir) * 0.58 + 0.42, 0.0, 1.0);
    float wrapFill = clamp(dot(N, fillDir) * 0.5 + 0.5, 0.0, 1.0);
    float wrapLan = clamp(dot(N, lDir) * 0.58 + 0.42, 0.0, 1.0);
    float wrapTree = clamp(dot(N, tDir) * 0.5 + 0.5, 0.0, 1.0);
    float fuzz = spow(1.0 - ndotv, 2.6);
    vec3 fuzzCol = baseCol * 1.30 + lCol * (0.42 * min(1.2, lAtt)) + vec3(0.035, 0.04, 0.055);
    vec3 diff = baseCol * (
      vec3(0.18, 0.17, 0.21)
      + vec3(0.72, 0.66, 0.62) * wrapKey
      + vec3(0.15, 0.16, 0.22) * wrapFill
      + lCol * wrapLan * lAtt * 0.85
      + tCol * wrapTree * tAtt * 0.36
    );
    finalRgb = (diff + fuzzCol * fuzz * (0.28 + 0.22 * min(1.0, lAtt))) * ao + baseCol * glow;
  } else if(mType == 3){
    // Silky Anisotropic Chestnut Hair (rich deep espresso-brown + luminous warm caramel angel-ring!)
    float wrapKey = clamp(dot(N, keyDir) * 0.55 + 0.45, 0.0, 1.0);
    float wrapLan = clamp(dot(N, lDir) * 0.52 + 0.48, 0.0, 1.0);
    vec3 H = snorm(keyDir + V);
    vec3 T_hair = snorm(vec3(-N.z, 0.14, N.x));
    vec3 B_hair = snorm(cross(N, T_hair));
    float bdh = clamp(dot(B_hair, H), -1.0, 1.0);
    float aniso = spow(sqrt(max(0.0, 1.0 - bdh * bdh)), 26.0) * smoothstep(-0.08, 0.52, dot(N, keyDir));
    float rim = spow(1.0 - ndotv, 2.8);
    vec3 diff = baseCol * (
      vec3(0.22, 0.18, 0.22)
      + vec3(0.76, 0.66, 0.60) * wrapKey
      + lCol * wrapLan * lAtt * 0.72
      + tCol * tAtt * 0.36
    );
    vec3 spec = vec3(0.95, 0.46, 0.24) * aniso * 0.26 + mix(lCol, vec3(0.55, 0.48, 0.68), 0.30) * rim * 0.16;
    finalRgb = (diff + spec) * ao + baseCol * glow;
  } else if(mType == 5){
    // Warm Glass / Candle Flame / Emissive Crystal
    float rim = spow(1.0 - ndotv, 2.2);
    vec3 R = reflect(-V, N);
    vec3 spec = envColor(R, rough, thLin, hiLin) * (0.25 + 0.75 * rim);
    finalRgb = baseCol * (0.38 + glow * 1.45) + spec * 0.35 + lCol * lAtt * 0.24;
  } else {
    // True Linear PBR (24K Gold Bells, Brass Lantern, Ruby Cherries, Porcelain, Baubles, Leather)
    float ndlKey  = max(0.0, dot(N, keyDir));
    float ndlFill = max(0.0, dot(N, fillDir));
    float ndlLan  = max(0.0, dot(N, lDir));
    float ndlTree = max(0.0, dot(N, tDir));
    vec3 R = reflect(-V, N);
    float shininess = mix(128.0, 12.0, rough * rough);
    float specKey  = spow(max(0.0, dot(N, snorm(keyDir + V))), shininess);
    float specLan  = spow(max(0.0, dot(N, snorm(lDir + V))), shininess * 0.8) * lAtt;
    float specRim  = spow(max(0.0, dot(N, snorm(rimDir + V))), shininess * 0.6) * 0.55;
    vec3 F0 = mix(vec3(0.04), baseCol, metal);
    vec3 F  = F0 + (1.0 - F0) * spow(1.0 - ndotv, 4.0);
    vec3 env = envColor(R, rough, thLin, hiLin);
    vec3 kd = (1.0 - F) * (1.0 - metal * 0.85);
    vec3 diff = baseCol * kd * (
      vec3(0.14, 0.15, 0.20)
      + vec3(0.82, 0.76, 0.68) * ndlKey
      + vec3(0.18, 0.20, 0.26) * ndlFill
      + lCol * (0.20 + 0.95 * ndlLan) * lAtt
      + tCol * (0.18 + 0.68 * ndlTree) * tAtt
    );
    vec3 specCol = mix(vec3(1.0, 0.90, 0.74), baseCol, metal * 0.75);
    vec3 spec = specCol * (specKey * 1.10 + specLan * 1.05 + specRim * 0.55) * (1.20 - rough * 0.78)
              + env * F * (1.45 - rough * 0.75);
    finalRgb = (diff + spec) * ao + baseCol * glow * 1.15;
  }

  if(u_chill > 0.01 && mType != 1 && mType != 5){
    finalRgb += vec3(0.10, 0.42, 0.68) * fresnel * u_chill * 0.26;
  }
  if(u_isStar > 0.5){
    vec3 themeTint = mix(vec3(1.0), thLin * 1.45 + vec3(0.25), 0.52);
    finalRgb *= themeTint;
  }

  fragColor = vec4(max(finalRgb * u_tint, vec3(0.0)), u_alpha);
}
`;

// ----------------------------------------------------------------------------
// 115,000+ GPU PARTICLE SYSTEM
// ----------------------------------------------------------------------------
const TREE_VS=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec4 aRole; // x: role(0..6), y: lumGain, z: mixHighlight, w: size
layout(location=2) in vec4 aMeta; // x: phase, y: speed, z: kind(0..10), w: aux

uniform mat4 u_viewProj;
uniform mat4 u_view;
uniform float u_time;
uniform float u_pixelScale;
uniform float u_entry;
uniform float u_entryMode; // 0: spiral, 1: cascade, 2: still
uniform float u_snowScale;
uniform float u_rippleScale;
uniform float u_pitch;
uniform float u_chill;
uniform float u_frostRise;
uniform float u_flare;
uniform float u_lightBeat;
uniform float u_yarnPulse;
uniform vec3 u_pulseOrigin;
uniform float u_pulseAge;
uniform float u_pulseStrength;
uniform vec3 u_evergreen;
uniform vec3 u_thread;
uniform vec3 u_highlight;
uniform vec3 u_sky;
uniform vec4 u_clear[5];

out vec3 vCol;
out float vPhase;
out float vSpeed;
out float vBoost;
flat out int vKind;

float sq(float x){ return x * x; }
float spow(float x, float y){ return x > 1e-5 ? pow(x, y) : 0.0; }

vec2 rot2(vec2 v, float a){
  float c=cos(a), s=sin(a);
  return mat2(c,-s,s,c)*v;
}

float sm(float a, float b, float x){
  float u=clamp((x-a)/(b-a),0.0,1.0);
  return u*u*(3.0-2.0*u);
}

vec3 toLin(vec3 c){ return vec3(spow(c.r, 2.2), spow(c.g, 2.2), spow(c.b, 2.2)); }

vec3 resolveColor(float role, float hiMix, float yPos){
  int r = int(role + 0.5);
  vec3 ev = toLin(u_evergreen);
  vec3 th = toLin(u_thread);
  vec3 hi = toLin(u_highlight);
  vec3 deepLeaf = ev * 0.85;
  vec3 mainLeaf = ev * 1.92;
  vec3 silverLeaf = mix(ev, hi, 0.30) * 1.65;
  vec3 warmAmber = th * 1.95;
  vec3 pearl = mix(hi, vec3(1.0, 0.90, 0.62), 0.30) * 2.05;
  vec3 rubyTint = vec3(2.15, 0.14, 0.12);
  vec3 iceCol = vec3(0.32, 0.92, 1.45);
  vec3 c = mainLeaf;
  if(r == 0) c = deepLeaf;
  else if(r == 1) c = mainLeaf;
  else if(r == 2) c = silverLeaf;
  else if(r == 3) c = warmAmber;
  else if(r == 4) c = pearl;
  else if(r == 5) c = rubyTint;
  else if(r == 6) c = iceCol;
  c = mix(c, pearl, hiMix * 0.38);
  float crownGlow = sm(4.2, 5.15, yPos);
  return mix(c, warmAmber * 1.25 + vec3(0.35, 0.22, 0.04), crownGlow * 0.38);
}

void main(){
  int kind = int(aMeta.z + 0.5);
  float phase = aMeta.x;
  float spd = aMeta.y;
  float aux = aMeta.w;
  vec3 p = aPos;
  float lum = aRole.y;
  float sz = aRole.w;
  float boost = 0.0;

  bool isTree = (kind <= 5);
  bool isLake = (kind == 6 || kind == 7);
  bool isSnow = (kind == 9 || kind == 10);

  if(isSnow && u_snowScale <= 0.005){
    gl_Position = vec4(2.0,2.0,2.0,1.0); gl_PointSize = 0.0; return;
  }
  if(isLake && u_rippleScale <= 0.005){
    gl_Position = vec4(2.0,2.0,2.0,1.0); gl_PointSize = 0.0; return;
  }
  if(isSnow && aux > u_snowScale * 0.52){
    gl_Position = vec4(2.0,2.0,2.0,1.0); gl_PointSize = 0.0; return;
  }

  if(isTree){
    float hNorm = clamp((p.y - 0.45) / 4.75, 0.0, 1.0);
    float sway = (1.0 - 0.65 * hNorm);
    p.y += 0.015 * sin(u_time * 1.15 + p.x * 2.8 + p.y * 0.7 + p.z) * sway;
    p.x += 0.012 * sin(u_time * 0.82 + p.y * 1.6 + phase) * sway;
    p.z += 0.012 * cos(u_time * 0.76 + p.y * 1.5 + phase) * sway;
    if(kind == 3){
      p.y += 0.024 * cos(u_time * 1.4 + p.y * 2.1 + p.x);
    }
    if(u_entry < 0.999 && u_entryMode < 1.5){
      float q0 = u_entryMode > 0.5 ? (1.0 - hNorm) : hNorm;
      float jitter = 0.068 * (0.5 + 0.5 * sin(phase * 153.31));
      float u = sm(0.36 * q0 + jitter, 0.44 + 0.42 * q0 + jitter, u_entry);
      if(u <= 0.001){
        gl_Position = vec4(2.0,2.0,2.0,1.0); gl_PointSize = 0.0; return;
      }
      float s0 = 1.0 - u;
      float theta = (u_entryMode > 0.5 ? -1.0 : 1.0) * s0 * (5.6 + 1.3 * cos(phase * 6.0));
      float rr = 0.25 + 4.2 * sqrt(fract(phase * 0.79577));
      vec2 startXZ = vec2(rr * sin(47.0 * phase), rr * cos(47.0 * phase)) + p.xz * 0.22;
      vec2 curXZ = mix(startXZ, p.xz, u);
      p.xz = rot2(curXZ, theta);
      float startY = u_entryMode > 0.5 ? (6.2 + 0.8 * sin(5.0 * phase)) : (0.12 + 0.16 * cos(21.0 * phase) + 0.12 * rr);
      p.y = mix(startY, p.y, u) + sin(3.14159265 * u) * (0.34 + 0.58 * hNorm);
      lum *= (0.45 + 0.55 * u);
      boost += sin(u * 3.14159265) * 1.15 * (1.0 - sm(0.78, 0.96, u_entry));
      sz *= mix(0.65, 1.0, u);
    }
  } else if(kind == 6){
    float rBase = length(p.xz);
    float ang = atan(p.z, p.x) + u_time * (0.018 + 0.012 / (1.0 + rBase * 0.25));
    float dWave = (u_time * 0.38 - rBase) * 5.8;
    float wave = 0.5 + 0.5 * cos(dWave + 0.14 * cos(ang * 7.0 + u_time));
    float ringPush = 0.0;
    if(u_pulseStrength > 0.01){
      float pr = 2.25 + u_pulseAge * 2.15;
      ringPush = exp(-sq((rBase - pr) * 1.9)) * exp(-u_pulseAge * 0.85) * u_pulseStrength;
    }
    float R = rBase + 0.042 * sin(6.0 * ang + u_time) + 0.025 * wave + ringPush * 0.11;
    p = vec3(cos(ang) * R, -0.188 + 0.036 * wave + 0.055 * ringPush, sin(ang) * R);
    float vis = u_rippleScale * sm(-0.22, 0.14, u_pitch) * sm(1.52, 0.72, u_pitch);
    float fade = clamp(1.0 - (rBase - 2.38) * 0.125, 0.0, 1.0);
    lum *= vis * fade * 1.48 * (0.42 + 1.25 * spow(wave, 2.2) + 1.25 * ringPush) * sm(0.0, 0.35, u_entry);
    boost += ringPush * 1.25;
  } else if(kind == 7){
    float rBase = length(p.xz);
    float shimmer = 0.24 * sin(rBase * 14.0 + u_time * 2.8) + 0.09 * cos(rBase * 31.0 - u_time * 1.7);
    p.x += shimmer * (0.35 + aux * 0.9);
    p.y = -0.185 + 0.016 * sin(rBase * 8.0 - u_time * 2.2);
    float vis = u_rippleScale * sm(-0.14, 0.08, u_pitch) * sm(1.50, 0.95, u_pitch);
    lum *= vis * 1.45 * (0.65 + 0.35 * sin(u_time * 2.4 + phase)) * sm(0.2, 0.85, u_entry);
  } else if(kind == 8){
    lum *= sm(0.0, 0.25, u_entry);
  } else if(kind == 9 || kind == 10){
    float spanY = 14.0;
    p.y = mod(aPos.y - u_time * spd + 20.0, spanY) - 3.6;
    p.x += 0.34 * sin(u_time * 0.52 + phase);
    p.z += 0.26 * cos(u_time * 0.41 + phase * 0.83);
    float yFade = sm(-3.4, -1.8, p.y) * sm(10.3, 8.6, p.y);
    lum *= yFade * sm(0.05, 0.4, u_entry);
  }

  // Dual traveling golden comet waves climbing the spiral ribbons (100% NaN-safe sq()!)
  if((kind == 1 || kind == 2) && u_entry > 0.82){
    float hNorm = clamp((p.y - 0.45) / 4.75, 0.0, 1.0);
    float c1 = fract(u_time * 0.145);
    float c2 = fract(u_time * 0.145 + 0.5);
    float d1 = hNorm - c1; if(d1 > 0.5) d1 -= 1.0; else if(d1 < -0.5) d1 += 1.0;
    float d2 = hNorm - c2; if(d2 > 0.5) d2 -= 1.0; else if(d2 < -0.5) d2 += 1.0;
    float w1 = exp(-sq(d1 * (d1 > 0.0 ? 26.0 : 10.0)));
    float w2 = exp(-sq(d2 * (d2 > 0.0 ? 26.0 : 10.0))) * 0.68;
    float comet = (w1 + w2) * sm(0.82, 1.0, u_entry);
    boost += comet * (kind == 2 ? 1.05 : 0.62);
  }

  // Yarn sparkle wave climbing the tree spiral!
  if((kind == 1 || kind == 2) && u_yarnPulse > 0.35){
    float treeT = clamp((u_yarnPulse - 0.35) / 0.65, 0.0, 1.0);
    float hNorm = clamp((p.y - 0.45) / 4.75, 0.0, 1.0);
    boost += exp(-sq((hNorm - treeT) * 11.0)) * 1.9;
  }

  // 3D Tap Starlight Shockwave Ripple
  if(u_pulseStrength > 0.005 && isTree){
    vec3 diff = p - u_pulseOrigin;
    float dist = length(diff);
    float wRad = u_pulseAge * 6.8;
    float band = exp(-sq((dist - wRad) * 1.35));
    float env = exp(-u_pulseAge * 1.55) * u_pulseStrength;
    float w = band * env;
    vec3 pushDir = dist > 0.001 ? diff / dist : vec3(0.0, 1.0, 0.0);
    p += pushDir * w * 0.16;
    boost += w * 1.55;
  }

  if(u_lightBeat > 0.005 && isTree){
    lum *= 1.0 + 0.42 * u_lightBeat * max(0.0, sin(p.y * 2.2 - u_time * 3.6));
  }

  // Soft clearance around characters & foreground props so faces stay crystal clear!
  if(isTree && p.y < 2.55 && u_entry > 0.65){
    for(int i=0; i<5; i++){
      vec4 c = u_clear[i];
      if(c.z > 0.001){
        vec2 dd = p.xz - c.xy;
        float d2 = dot(dd, dd);
        float clearXZ = sm(c.z * 0.55, c.z * 1.35, d2);
        float clearY  = sm(c.w - 0.32, c.w + 0.12, p.y);
        lum *= max(clearXZ, clearY);
      }
    }
  }

  vec3 col = resolveColor(aRole.x, aRole.z, p.y);
  if(isTree && (u_chill > 0.005 || u_frostRise > -3.5)){
    float ridge = max(0.0, 1.0 - abs(p.y - u_frostRise + 0.11 * sin(p.x * 3.5 + p.z)) * 1.08);
    float frostAmt = clamp(u_chill * (kind == 1 ? 0.55 : 0.92) + 0.78 * ridge * ridge, 0.0, 1.0);
    vec3 auroraIce = mix(vec3(0.45, 0.88, 1.0), vec3(0.88, 0.97, 1.0), ridge);
    col = mix(col, auroraIce * (0.75 + 0.55 * length(col)), frostAmt);
    boost += ridge * ridge * 1.15 + u_chill * 0.22 + u_flare * 0.16;
    sz *= 1.0 + 0.24 * ridge;
  }

  vec4 clip = u_viewProj * vec4(p, 1.0);
  gl_Position = clip;

  if(isTree){
    vec4 axisClip = u_viewProj * vec4(0.0, p.y, -0.13, 1.0);
    float facing = clamp((axisClip.w - clip.w) / max(length(p.xz - vec2(0.0, -0.13)), 0.06), -1.0, 1.0);
    col *= 0.56 + 0.44 * sm(-0.65, 0.65, facing);
  }

  if(kind != 8){
    float depthNorm = clamp((clip.w - 4.5) / 18.0, 0.0, 1.0);
    col *= mix(1.08, 0.72, depthNorm);
  }

  if(kind == 10){
    vec2 ndc = clip.xy / max(clip.w, 0.1);
    lum *= sm(0.22, 0.65, length(ndc));
  }

  float ptSize = sz * u_pixelScale / max(clip.w, 0.15);
  if(boost > 0.01) ptSize *= 1.0 + min(0.50, boost * 0.25);
  float maxPx = (kind == 10) ? 72.0 : ((kind == 5) ? 38.0 : ((kind == 4) ? 26.0 : ((kind == 9) ? 18.0 : 14.0)));
  gl_PointSize = lum > 0.004 ? clamp(ptSize, 1.25, maxPx) : 0.0;

  vCol = max(col * lum, vec3(0.0));
  vPhase = phase;
  vSpeed = spd;
  vBoost = boost;
  vKind = kind;
}
`;

const TREE_FS=`#version 300 es
precision highp float;
in vec3 vCol;
in float vPhase;
in float vSpeed;
in float vBoost;
flat in int vKind;

uniform float u_time;
uniform vec3 u_highlight;

out vec4 fragColor;

float spow(float x, float y){ return x > 1e-5 ? pow(x, y) : 0.0; }

void main(){
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float rr = dot(p, p);
  if(rr > 1.0) discard;

  float glow = 0.0;
  float pulse = 0.84 + 0.16 * sin(u_time * (1.6 + vSpeed) + vPhase * 6.5);

  if(vKind <= 3 || vKind == 6 || vKind == 7){
    float kExp = (vKind == 2) ? 17.0 : ((vKind == 6) ? 14.0 : 12.5);
    float halo = (vKind == 1 || vKind == 3) ? 0.055 : 0.028;
    glow = 0.96 * exp(-rr * kExp) + halo * exp(-rr * 2.8);
  } else if(vKind == 4){
    glow = 0.88 * exp(-rr * 8.5) + 0.12 * exp(-rr * 2.4);
  } else if(vKind == 5){
    float crossRay = exp(-abs(p.x) * 28.0) * exp(-abs(p.y) * 2.4)
                   + exp(-abs(p.y) * 28.0) * exp(-abs(p.x) * 2.4);
    glow = 1.08 * exp(-rr * 32.0) + 0.25 * crossRay;
    pulse = 0.38 + 0.62 * spow(0.5 + 0.5 * sin(u_time * (1.7 + vSpeed) + vPhase), 4.0);
  } else if(vKind == 8){
    glow = 0.94 * exp(-rr * 14.0);
    pulse = 0.65 + 0.35 * spow(0.5 + 0.5 * sin(u_time * 2.2 + vPhase * 7.1), 3.0);
  } else if(vKind == 9){
    float a = vPhase * 1.9 + u_time * 0.4;
    vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;
    float diamond = 1.0 - smoothstep(0.30, 0.62, abs(q.x) + 0.82 * abs(q.y));
    float shape = fract(vPhase * 3.34) > 0.72 ? diamond : exp(-rr * 9.5);
    glow = 0.62 * exp(-rr * 10.5) + 0.22 * shape;
  } else {
    float r = sqrt(rr);
    glow = 0.28 * (1.0 - smoothstep(0.52, 1.0, r)) + 0.16 * exp(-rr * 3.0);
    pulse = 0.92 + 0.08 * sin(u_time * 1.1 + vPhase);
  }

  vec3 em = vCol * glow;
  if(vKind == 4) em += vec3(1.0, 0.95, 0.88) * 0.38 * exp(-rr * 36.0) * length(vCol);
  if(vBoost > 0.01){
    em += (u_highlight * 0.24 + vCol * 0.78) * glow * vBoost;
  }
  fragColor = vec4(max(em * pulse, vec3(0.0)), 1.0);
}
`;

// ----------------------------------------------------------------------------
// TWIN TRANSLUCENT SILK SPIRAL RIBBON MESH (100% NaN-safe!)
// ----------------------------------------------------------------------------
const RIBBON_VS=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec2 aData; // x: edge(-1..1), y: progress(0..1 bottom->top)

uniform mat4 u_viewProj;

out float vEdge;
out float vProg;
out float vFacing;

void main(){
  vec4 clip = u_viewProj * vec4(aPos, 1.0);
  gl_Position = clip;
  vec4 axisClip = u_viewProj * vec4(0.0, aPos.y, -0.13, 1.0);
  vFacing = clamp((axisClip.w - clip.w) / max(length(aPos.xz - vec2(0.0, -0.13)), 0.06), -1.0, 1.0);
  vEdge = aData.x;
  vProg = aData.y;
}
`;

const RIBBON_FS=`#version 300 es
precision highp float;
in float vEdge;
in float vProg;
in float vFacing;

uniform float u_time;
uniform float u_entry;
uniform float u_entryMode;
uniform float u_chill;
uniform vec3 u_ribbonCol;
uniform vec3 u_highlight;

out vec4 fragColor;

float sq(float x){ return x * x; }
float spow(float x, float y){ return x > 1e-5 ? pow(x, y) : 0.0; }

void main(){
  float front = u_entryMode > 1.5 ? 1.0 : smoothstep(0.14, 0.86, u_entry);
  float progCheck = (u_entryMode > 0.5 && u_entryMode < 1.5) ? (1.0 - vProg) : vProg;
  float reveal = 1.0 - smoothstep(front - 0.08, front + 0.02, progCheck);
  if(reveal <= 0.002) discard;

  float center = spow(1.0 - abs(vEdge), 0.85);
  float edgeThread = exp(-sq((abs(vEdge) - 0.82) * 9.0)) * 0.55;
  float shimmer = 0.82 + 0.18 * sin(vProg * 180.0 - u_time * 1.9);
  float env = smoothstep(0.0, 0.03, vProg) * (1.0 - smoothstep(0.96, 1.0, vProg));
  float depth = 0.45 + 0.55 * smoothstep(-0.65, 0.65, vFacing);

  float leadGlow = exp(-sq((progCheck - front) * 18.0)) * (1.0 - smoothstep(0.80, 0.96, u_entry));

  float c1 = fract(u_time * 0.145);
  float c2 = fract(u_time * 0.145 + 0.5);
  float d1 = vProg - c1; if(d1 > 0.5) d1 -= 1.0; else if(d1 < -0.5) d1 += 1.0;
  float d2 = vProg - c2; if(d2 > 0.5) d2 -= 1.0; else if(d2 < -0.5) d2 += 1.0;
  float comet = (exp(-sq(d1 * (d1 > 0.0 ? 32.0 : 11.0))) + 0.7 * exp(-sq(d2 * (d2 > 0.0 ? 32.0 : 11.0))))
              * smoothstep(0.82, 1.0, u_entry) * env;

  vec3 ribLin = vec3(spow(u_ribbonCol.r, 2.2), spow(u_ribbonCol.g, 2.2), spow(u_ribbonCol.b, 2.2)) * 1.55;
  vec3 hiLin  = vec3(spow(u_highlight.r, 2.2), spow(u_highlight.g, 2.2), spow(u_highlight.b, 2.2)) * 1.85;
  vec3 baseCol = mix(ribLin, vec3(0.24, 0.85, 1.25), u_chill * 0.68);
  float intensity = (0.044 * center + 0.036 * edgeThread) * shimmer * env * reveal;
  vec3 col = baseCol * depth * intensity
           + hiLin * leadGlow * center * 0.32
           + mix(baseCol, hiLin, 0.55) * comet * (center + edgeThread) * depth * 0.30;
  fragColor = vec4(max(col, vec3(0.0)), 1.0);
}
`;

// ----------------------------------------------------------------------------
// RAZOR-SHARP 4K SDF 6-BRANCH FRACTAL SNOWFLAKES
// ----------------------------------------------------------------------------
const SNOWFLAKE_VS=`#version 300 es
precision highp float;
layout(location=0) in vec4 aPosSize;
layout(location=1) in vec4 aParams;

uniform mat4 u_viewProj;
uniform mat4 u_view;
uniform float u_pixelScale;

out vec2 vLightDir;
out float vWarmth;
out float vDefocus;
out float vRot;
out float vAlpha;
out float vPhase;

void main(){
  if(aParams.y <= 0.004){
    gl_Position = vec4(2.0,2.0,2.0,1.0); gl_PointSize = 0.0; return;
  }
  vec3 p = aPosSize.xyz;
  vec4 clip = u_viewProj * vec4(p, 1.0);
  gl_Position = clip;

  float treeY = clamp(p.y, 0.5, 5.2);
  float coneR = 1.85 * (1.0 - (treeY - 0.5) / 4.7);
  float gap = length(vec2(max(length(p.xz - vec2(0.0, -0.13)) - coneR, 0.0), p.y - treeY));
  vWarmth = clamp((1.0 - smoothstep(0.3, 4.2, gap)) + aParams.w, 0.0, 1.0);
  vec3 toTree = mat3(u_view) * (vec3(0.0, treeY, -0.13) - p);
  vLightDir = toTree.xy / max(length(toTree.xy), 0.35);
  vDefocus = 1.0 - smoothstep(4.2, 7.6, clip.w);

  vRot = aParams.x;
  vAlpha = aParams.y;
  vPhase = aParams.z;
  gl_PointSize = clamp(aPosSize.w * u_pixelScale / max(clip.w, 0.2), 4.0, 148.0);
}
`;

const SNOWFLAKE_FS=`#version 300 es
precision highp float;
in vec2 vLightDir;
in float vWarmth;
in float vDefocus;
in float vRot;
in float vAlpha;
in float vPhase;

uniform float u_time;
uniform vec3 u_highlight;

out vec4 fragColor;

float sdSeg(vec2 p, vec2 a, vec2 b){
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}

float snowflakeCrystal(vec2 q){
  float r = length(q);
  float a = atan(q.y, q.x + 1e-6);
  const float SECTOR = 1.04719755;
  a = abs(mod(a + 0.5 * SECTOR, SECTOR) - 0.5 * SECTOR);
  vec2 w = r * vec2(cos(a), sin(a));

  float growth = 0.5 + 0.5 * cos(vPhase * 3.0);
  vec2 branch = vec2(0.5, 0.8660254);
  vec2 base = vec2(0.34 + 0.06 * growth, 0.0);
  vec2 fork = base + branch * (0.14 + 0.035 * growth);
  float d = sdSeg(w, vec2(0.0), vec2(0.87, 0.0)) - mix(0.044, 0.015, r);
  d = min(d, sdSeg(w, vec2(0.17, 0.0), vec2(0.1275, 0.0736)) - 0.018);
  d = min(d, sdSeg(w, base, base + branch * (0.23 + 0.07 * growth)) - 0.023);
  d = min(d, sdSeg(w, fork, fork + vec2(0.10, 0.0)) - 0.012);
  d = min(d, sdSeg(w, vec2(0.58, 0.0), vec2(0.58, 0.0) + branch * (0.23 - 0.06 * growth)) - 0.020);
  d = min(d, sdSeg(w, vec2(0.73, 0.0), vec2(0.79, 0.104)) - 0.015);
  return d;
}

void main(){
  if(vAlpha <= 0.004) discard;
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float r = length(uv);
  if(r > 1.0) discard;

  float c = cos(vRot), s = sin(vRot);
  float tilt = sin(vPhase + u_time * (0.62 + 0.16 * cos(vPhase)));
  vec2 q = mat2(c, -s, s, c) * uv;
  q.x /= 1.0 - 0.28 * tilt * tilt;

  float d = snowflakeCrystal(q);
  float aa = max(0.012, 0.65 * length(dFdx(q)) + 0.048 * vDefocus);
  float crystal = 1.0 - smoothstep(-aa, aa, d);
  float glint = 1.0 - smoothstep(0.0, 0.30, abs(dot(uv, vec2(0.8, -0.6)) - tilt));
  float halo = exp(-max(d, 0.0) * 18.0) * 0.16;
  float mask = 1.0 - smoothstep(0.90, 1.0, r);

  vec3 frostCol = vec3(0.78, 0.94, 1.0);
  float facing = dot(vec2(uv.x, -uv.y), vLightDir);
  float warm = vWarmth * smoothstep(-0.45, 0.55, facing);
  vec3 ice = mix(frostCol, mix(vec3(1.0, 0.80, 0.45), u_highlight, 0.4), warm);
  vec3 light = ice * (crystal * (0.68 + 0.34 * warm) + halo) + vec3(0.36 * crystal * glint);
  fragColor = vec4(max(light * mask * vAlpha * (1.0 - 0.22 * vDefocus), vec3(0.0)), 1.0);
}
`;

// ----------------------------------------------------------------------------
// UNIFIED DYNAMIC SDF SPRITE POOL
// ----------------------------------------------------------------------------
const DYNAMIC_VS=`#version 300 es
precision highp float;
layout(location=0) in vec4 aPosSize;
layout(location=1) in vec4 aColAlpha;
layout(location=2) in vec2 aShapeRot;

uniform mat4 u_viewProj;
uniform float u_pixelScale;

out vec3 vCol;
out float vAlpha;
out float vRot;
flat out int vShape;

void main(){
  if(aColAlpha.a <= 0.002){
    gl_Position = vec4(2.0,2.0,2.0,1.0); gl_PointSize = 0.0; return;
  }
  vec4 clip = u_viewProj * vec4(aPosSize.xyz, 1.0);
  gl_Position = clip;
  float sz = aPosSize.w * u_pixelScale / max(clip.w, 0.15);
  gl_PointSize = clamp(sz, 1.2, 160.0);
  vCol = aColAlpha.rgb;
  vAlpha = aColAlpha.a;
  vShape = int(aShapeRot.x + 0.5);
  vRot = aShapeRot.y;
}
`;

const DYNAMIC_FS=`#version 300 es
precision highp float;
in vec3 vCol;
in float vAlpha;
in float vRot;
flat in int vShape;

out vec4 fragColor;

float sdSeg(vec2 p, vec2 a, vec2 b){
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}

float sdHeart(vec2 p){
  p.x = abs(p.x);
  p.y += 0.42;
  if(p.y + p.x > 1.0) return sqrt(dot(p - vec2(0.25, 0.75), p - vec2(0.25, 0.75))) - 0.35355;
  return sqrt(min(dot(p - vec2(0.0, 1.0), p - vec2(0.0, 1.0)),
                  dot(p - 0.5 * max(p.x + p.y, 0.0), p - 0.5 * max(p.x + p.y, 0.0))))
       * sign(p.x - p.y);
}

void main(){
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  p.y = -p.y;
  float c = cos(vRot), s = sin(vRot);
  vec2 q = mat2(c, -s, s, c) * p;
  float rr = dot(p, p);

  if(vShape == 0){
    if(rr > 1.0) discard;
    float g = 1.05 * exp(-rr * 11.5) + 0.14 * exp(-rr * 2.6);
    vec3 col = vCol * g + vec3(1.0, 0.96, 0.90) * 0.35 * exp(-rr * 36.0) * min(1.5, length(vCol));
    fragColor = vec4(max(col * vAlpha, vec3(0.0)), 1.0);
  } else if(vShape == 1){
    if(rr > 1.0) discard;
    float rays = exp(-abs(q.x) * 22.0) * exp(-abs(q.y) * 2.3)
               + exp(-abs(q.y) * 22.0) * exp(-abs(q.x) * 2.3);
    float core = exp(-rr * 26.0);
    float halo = exp(-rr * 3.8) * 0.22;
    vec3 col = vCol * (core * 1.15 + rays * 0.48 + halo) + vec3(1.0, 0.98, 0.92) * core * 0.65;
    fragColor = vec4(max(col * vAlpha, vec3(0.0)), 1.0);
  } else if(vShape == 2){
    if(rr > 1.0) discard;
    float puff = exp(-rr * 3.4) * (1.0 - smoothstep(0.65, 1.0, sqrt(rr)));
    float wispy = 0.85 + 0.15 * sin(q.x * 5.0 + q.y * 4.0);
    fragColor = vec4(max(vCol * puff * wispy * vAlpha * 0.42, vec3(0.0)), 1.0);
  } else if(vShape == 3){
    float d = sdHeart(q * 1.28);
    float fill = 1.0 - smoothstep(-0.04, 0.05, d);
    float aura = exp(-max(d, 0.0) * 6.5) * 0.45;
    vec3 col = vCol * (fill * 1.15 + aura) + vec3(1.0, 0.92, 0.92) * fill * 0.35;
    fragColor = vec4(max(col * vAlpha, vec3(0.0)), 1.0);
  } else if(vShape == 4){
    vec2 hq = (q - vec2(-0.18, -0.34)) * vec2(0.88, 1.18);
    float dHead = length(hq) - 0.22;
    float dStem = sdSeg(q, vec2(0.02, -0.32), vec2(0.02, 0.48)) - 0.052;
    float dFlag = sdSeg(q, vec2(0.02, 0.48), vec2(0.36, 0.24)) - 0.052;
    float dFlag2 = sdSeg(q, vec2(0.36, 0.24), vec2(0.28, -0.02)) - 0.040;
    float d = min(min(dHead, dStem), min(dFlag, dFlag2));
    float fill = 1.0 - smoothstep(-0.03, 0.04, d);
    float aura = exp(-max(d, 0.0) * 7.5) * 0.42;
    vec3 col = vCol * (fill * 1.15 + aura) + vec3(1.0, 0.96, 0.88) * fill * 0.3;
    fragColor = vec4(max(col * vAlpha, vec3(0.0)), 1.0);
  } else {
    if(rr > 1.0) discard;
    float g = exp(-rr * 3.6) * (1.0 - smoothstep(0.68, 1.0, sqrt(rr)));
    fragColor = vec4(max(vCol * g * vAlpha, vec3(0.0)), 1.0);
  }
}
`;

// ----------------------------------------------------------------------------
// 3D SHOOTING STARS (100% NaN-safe sq()!)
// ----------------------------------------------------------------------------
const METEOR_VS=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec2 aUv;
uniform mat4 u_viewProj;
out vec2 vUv;
void main(){
  vUv = aUv;
  gl_Position = u_viewProj * vec4(aPos, 1.0);
}
`;
const METEOR_FS=`#version 300 es
precision highp float;
in vec2 vUv;
uniform vec3 u_color;
uniform float u_opacity;
out vec4 fragColor;
float sq(float x){ return x * x; }
float spow(float x, float y){ return x > 1e-5 ? pow(x, y) : 0.0; }
void main(){
  float side = (vUv.y - 0.5) * 2.0;
  float along = clamp(vUv.x, 0.0, 1.0);
  float headGlow = exp(-sq((along - 0.94) * 18.0)) * exp(-side * side * 4.5);
  float tail = spow(along, 2.2) * smoothstep(0.0, 0.12, along);
  float core = exp(-side * side * (11.0 - 5.5 * along));
  vec3 col = u_color * (tail * core * 0.78 + headGlow * 1.15)
           + vec3(1.0, 0.97, 0.91) * (headGlow * 1.55 + tail * core * 0.40 * spow(along, 3.8));
  fragColor = vec4(max(col * u_opacity, vec3(0.0)), 1.0);
}
`;

// ----------------------------------------------------------------------------
// FULLSCREEN POST-PROCESSING (Bloom Extract + 9-Tap Gaussian Blur + Composite)
// ----------------------------------------------------------------------------
const QUAD_VS=`#version 300 es
precision highp float;
out vec2 vUv;
void main(){
  vec2 pos = vec2((gl_VertexID == 1) ? 3.0 : -1.0, (gl_VertexID == 2) ? 3.0 : -1.0);
  vUv = pos * 0.5 + 0.5;
  gl_Position = vec4(pos, 0.0, 1.0);
}
`;

const EXTRACT_FS=`#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D u_scene;
uniform float u_threshold;
out vec4 fragColor;
void main(){
  vec3 c = max(texture(u_scene, vUv).rgb, vec3(0.0));
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float knee = 0.28;
  float soft = clamp((luma - u_threshold + knee) / (2.0 * knee), 0.0, 1.0);
  float contrib = max(luma - u_threshold, soft * soft * knee) / max(luma, 1e-4);
  fragColor = vec4(c * contrib, 1.0);
}
`;

const BLUR_FS=`#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D u_tex;
uniform vec2 u_step;
out vec4 fragColor;
void main(){
  vec3 c = texture(u_tex, vUv).rgb * 0.2270270;
  c += texture(u_tex, vUv + u_step * 1.3846154).rgb * 0.3162162;
  c += texture(u_tex, vUv - u_step * 1.3846154).rgb * 0.3162162;
  c += texture(u_tex, vUv + u_step * 3.2307692).rgb * 0.0702703;
  c += texture(u_tex, vUv - u_step * 3.2307692).rgb * 0.0702703;
  fragColor = vec4(max(c, vec3(0.0)), 1.0);
}
`;

const COMPOSITE_FS=`#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D u_scene;
uniform sampler2D u_bloomTight;
uniform sampler2D u_bloomWide;
uniform float u_bloomStrength;
uniform float u_aspect;
uniform float u_time;
uniform vec3 u_sky;
uniform vec3 u_evergreen;
uniform vec3 u_thread;
uniform vec3 u_highlight;
uniform vec2 u_starUv;
uniform float u_starPower;
uniform float u_starRadius;

out vec4 fragColor;

float spow(float x, float y){ return x > 1e-5 ? pow(max(x, 1e-6), y) : 0.0; }
vec3 toLin(vec3 c){ return vec3(spow(c.r, 2.2), spow(c.g, 2.2), spow(c.b, 2.2)); }

vec3 aces(vec3 x){
  const float a=2.51, b=0.03, c=2.43, d=0.59, e=0.14;
  return clamp((x*(a*x+b))/(x*(c*x+d)+e), 0.0, 1.0);
}

void main(){
  vec2 uvAspect = (vUv - 0.5) * vec2(u_aspect, 1.0);
  vec3 skyLin = toLin(u_sky);
  vec3 evLin  = toLin(u_evergreen);
  vec3 thLin  = toLin(u_thread);
  vec3 hiLin  = toLin(u_highlight);

  // Rich nocturnal midnight velvet sky + subtle emerald-gold tree aura + mirror-lake floor mist
  float zenith = clamp(vUv.y, 0.0, 1.0);
  vec3 skyTop = skyLin * 0.65;
  vec3 skyMid = skyLin * 1.15 + mix(evLin, thLin, 0.35) * 0.008;
  vec3 sky = mix(skyMid, skyTop, smoothstep(0.18, 0.92, zenith));
  vec2 treeCenter = uvAspect - vec2(0.0, 0.04);
  sky += mix(evLin, thLin, 0.45) * 0.018 * exp(-dot(treeCenter, treeCenter) * 3.4);
  vec2 floorPt = uvAspect - vec2(0.0, -0.34);
  sky += mix(thLin, evLin, 0.40) * 0.018 * exp(-(floorPt.x*floorPt.x/0.28 + floorPt.y*floorPt.y/0.048));

  vec3 sceneCol = max(texture(u_scene, vUv).rgb, vec3(0.0));
  vec3 bTight   = max(texture(u_bloomTight, vUv).rgb, vec3(0.0));
  vec3 bWide    = max(texture(u_bloomWide, vUv).rgb, vec3(0.0));
  vec3 hdr = sky + sceneCol + (bTight * 0.48 + bWide * 0.34) * u_bloomStrength;

  // Optical Multi-Ray Golden Starburst Flare at the 3D Tree-Top Star (silky zero-edge feather!)
  if(u_starPower > 0.005){
    vec2 dp = (vUv - u_starUv) * vec2(u_aspect, 1.0);
    float r = length(dp) / max(u_starRadius, 0.01);
    if(r < 4.2){
      float ang = atan(dp.y, dp.x + 1e-6);
      float edgeMask = 1.0 - smoothstep(2.0, 4.1, r);
      float aura = exp(-r * 2.35) * 0.52 + exp(-r * 6.0) * 0.85;
      float raysMain = spow(abs(cos((ang - 0.04 * sin(u_time * 0.35)) * 2.0)), 22.0) * exp(-r * 1.45);
      float raysDiag = spow(abs(cos((ang + 0.785398 + 0.03 * cos(u_time * 0.28)) * 2.0)), 28.0) * exp(-r * 1.95) * 0.52;
      float anamorphic = exp(-abs(dp.y / max(u_starRadius, 0.01)) * 24.0) * exp(-abs(dp.x / max(u_starRadius, 0.01)) * 1.05) * 0.45;
      vec3 flare = thLin * (aura * 0.82 + (raysMain + raysDiag) * 0.78)
                 + hiLin * (aura * 0.44 + (raysMain + raysDiag) * 0.74 + anamorphic * 0.72);
      hdr += flare * edgeMask * u_starPower * (0.65 + 0.35 * u_bloomStrength);
    }
  }

  // Filmic ACES Tone Map -> True sRGB Gamma 2.2!
  vec3 col = aces(max(hdr, vec3(0.0)) * 1.08);
  col = vec3(spow(col.r, 1.0/2.2), spow(col.g, 1.0/2.2), spow(col.b, 1.0/2.2));
  float vig = 1.0 - 0.20 * smoothstep(0.36, 1.36, length(uvAspect));
  col *= vig;
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy + fract(u_time * 13.7) * 64.0, vec2(0.06711056, 0.00583715))));
  col += (ign - 0.5) * (1.35 / 255.0);
  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

// ----------------------------------------------------------------------------
// WebGL2 Renderer State & Helpers
// ----------------------------------------------------------------------------
function compileShader(gl,type,src){
  const sh=gl.createShader(type);
  gl.shaderSource(sh,src);
  gl.compileShader(sh);
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)){
    const log=gl.getShaderInfoLog(sh);
    gl.deleteShader(sh);
    throw new Error('Shader compile error: '+log);
  }
  return sh;
}
function createProgram(gl,vs,fs){
  const p=gl.createProgram();
  const s1=compileShader(gl,gl.VERTEX_SHADER,vs), s2=compileShader(gl,gl.FRAGMENT_SHADER,fs);
  gl.attachShader(p,s1); gl.attachShader(p,s2); gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS)){
    const log=gl.getProgramInfoLog(p);
    gl.deleteProgram(p);
    throw new Error('Program link error: '+log);
  }
  gl.deleteShader(s1); gl.deleteShader(s2);
  const u={};
  const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);
  for(let i=0;i<n;i++){
    const info=gl.getActiveUniform(p,i);
    if(info){
      const name=info.name.replace(/\[0\]$/,'');
      u[name]=gl.getUniformLocation(p,info.name);
    }
  }
  return {p,u};
}

class GLRenderer{
  constructor(canvas){
    const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:true,stencil:false,powerPreference:'high-performance',preserveDrawingBuffer:false});
    if(!gl)throw new Error('WebGL2 unavailable');
    this.gl=gl;
    this.extFloat=gl.getExtension('EXT_color_buffer_float');
    this.extHalf=gl.getExtension('EXT_color_buffer_half_float');
    this.useHDR=Boolean(this.extFloat||this.extHalf);
    this.maxSamples=min(4,gl.getParameter(gl.MAX_SAMPLES)||0);
    this.W=1;this.H=1;

    this.meshProg=createProgram(gl,MESH_VS,MESH_FS);
    this.treeProg=createProgram(gl,TREE_VS,TREE_FS);
    this.ribbonProg=createProgram(gl,RIBBON_VS,RIBBON_FS);
    this.snowProg=createProgram(gl,SNOWFLAKE_VS,SNOWFLAKE_FS);
    this.dynProg=createProgram(gl,DYNAMIC_VS,DYNAMIC_FS);
    this.meteorProg=createProgram(gl,METEOR_VS,METEOR_FS);
    this.extractProg=createProgram(gl,QUAD_VS,EXTRACT_FS);
    this.blurProg=createProgram(gl,QUAD_VS,BLUR_FS);
    this.compProg=createProgram(gl,QUAD_VS,COMPOSITE_FS);
    this.emptyVao=gl.createVertexArray();

    this.fbo={};
    this.meshBuffers=new Map();
    this.uploadAllParts();
  }

  uploadAllParts(){
    const gl=this.gl;
    for(const part of parts){
      const vao=gl.createVertexArray(), vbo=gl.createBuffer(), ibo=gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
      gl.bufferData(gl.ARRAY_BUFFER,part.v,gl.STATIC_DRAW);
      const stride=13*4;
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,stride,0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,3,gl.FLOAT,false,stride,12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2,3,gl.FLOAT,false,stride,24);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3,4,gl.FLOAT,false,stride,36);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,part.i,gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      this.meshBuffers.set(part,{vao,vbo,ibo,count:part.i.length});
    }
  }

  _makeTex(w,h,hdr){
    const gl=this.gl, tex=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    if(hdr)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,w,h,0,gl.RGBA,gl.HALF_FLOAT,null);
    else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    return tex;
  }

  _makeBloomTarget(w,h,hdr){
    const gl=this.gl, fb=gl.createFramebuffer(), tex=this._makeTex(w,h,hdr);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
    return {fb,tex,w,h};
  }

  disposeTargets(){
    const gl=this.gl, f=this.fbo;
    if(!f.hdrFb)return;
    [f.msaaFb,f.hdrFb,f.b1a?.fb,f.b1b?.fb,f.b2a?.fb,f.b2b?.fb].forEach(x=>x&&gl.deleteFramebuffer(x));
    [f.msaaColorRb,f.msaaDepthRb,f.hdrDepthRb].forEach(x=>x&&gl.deleteRenderbuffer(x));
    [f.hdrTex,f.b1a?.tex,f.b1b?.tex,f.b2a?.tex,f.b2b?.tex].forEach(x=>x&&gl.deleteTexture(x));
    this.fbo={};
  }

  resize(w,h){
    if(this.W===w&&this.H===h&&this.fbo.hdrFb)return;
    this.W=w;this.H=h;
    this.disposeTargets();
    const gl=this.gl;
    let hdr=this.useHDR;

    const buildResolve=(useH)=>{
      const fb=gl.createFramebuffer(), tex=this._makeTex(w,h,useH), depthRb=gl.createRenderbuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
      gl.bindRenderbuffer(gl.RENDERBUFFER,depthRb);
      gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depthRb);
      const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
      return {fb,tex,depthRb,ok};
    };
    let res=buildResolve(hdr);
    if(!res.ok&&hdr){
      gl.deleteFramebuffer(res.fb);gl.deleteTexture(res.tex);gl.deleteRenderbuffer(res.depthRb);
      hdr=false;res=buildResolve(false);
    }
    this.activeHDR=hdr;

    // Render directly into full-DPR HDR FBO (avoids ANGLE/Metal RGBA16F MSAA blit black-color bug!)
    const w1=max(1,w>>2), h1=max(1,h>>2);
    const w2=max(1,round(w/12)), h2=max(1,round(h/12));
    this.fbo={
      msaaFb:null,msaaColorRb:null,msaaDepthRb:null,hasMsaa:false,
      hdrFb:res.fb,hdrTex:res.tex,hdrDepthRb:res.depthRb,
      b1a:this._makeBloomTarget(w1,h1,hdr),
      b1b:this._makeBloomTarget(w1,h1,hdr),
      b2a:this._makeBloomTarget(w2,h2,hdr),
      b2b:this._makeBloomTarget(w2,h2,hdr)
    };
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  }
}

// ============================================================================
// 04_particles_fx_audio.js — 115k GPU Particle Tree, Silk Ribbons, SDF Crystals,
//                            Fireworks, Cozy Details, Meteors & Celesta Audio
// ============================================================================

const polar=(a,y,r)=>[sin(a)*r, y, cos(a)*r-0.13];

// Primary galaxy spiral helix matching the tree cone (v: 0 at crown -> 1 at base)
function treeHelix(v, shift=0){
  const a=4.25*T*v - 0.52 + 0.14*sin(11*v) + shift;
  const r=0.032 + 1.92*pow(v, 1.055) + 0.052*sin(3*a+v)*v;
  const y=5.09 - 4.58*v + 0.11*sin(2*a-0.5)*v;
  return [r, a, y];
}
function swirlPt(v, off=0){
  const [r0, a0, y0]=treeHelix(v);
  const a=a0 + 0.065*off, r=r0 + off*0.022, y=y0 + 0.042*off;
  return [r*sin(a), y, r*cos(a)-0.13];
}

// Arc-length LUT for perfectly uniform particle density along the galaxy helix!
const HELIX_LUT=(()=>{
  const N=800, lut=new Float64Array(N+1);
  let last=swirlPt(0), acc=0;
  for(let i=1;i<=N;i++){
    const cur=swirlPt(i/N);
    acc+=hypot(cur[0]-last[0],cur[1]-last[1],cur[2]-last[2]);
    lut[i]=acc; last=cur;
  }
  return lut;
})();
function sampleHelixV(vMin=0,vMax=1){
  const N=800, lo0=floor(vMin*N), hi0=ceil(vMax*N);
  const target=mix(HELIX_LUT[lo0],HELIX_LUT[hi0],rand());
  let lo=lo0, hi=hi0;
  while(lo+1<hi){const m=(lo+hi)>>1; if(HELIX_LUT[m]<target)lo=m; else hi=m;}
  const denom=max(1e-9,HELIX_LUT[hi]-HELIX_LUT[lo]);
  return clamp((lo+(target-HELIX_LUT[lo])/denom)/N,vMin,vMax);
}

// Build 115,000+ GPU particles once and upload to WebGL2 VBO!
function buildTreeParticles(gl){
  const pos=[], role=[], meta=[];
  const push=(x,y,z,rId,lum,hiMix,sz,kind,spd=0,aux=0)=>{
    pos.push(x,y,z);
    role.push(rId,lum,hiMix,sz);
    meta.push(rand()*T,spd,kind,aux);
  };

  // 1. Staggered Sweeping Evergreen Pine Boughs (~30,000 particles)
  for(let i=0;i<11;i++){
    const v=(i+1)/11, r0=0.028+1.82*pow(v,1.065), y0=5.12-4.50*v;
    const branches=round(11+v*18);
    for(let j=0;j<branches;j++){
      const angle=(j+rand()*0.52)*T/branches+i*2.399;
      const rad=r0*(0.93+rand()*0.13), dh=0.30+v*0.40, twist=0.20+0.32*rand();
      const yd=noise()*0.09+0.085*v*sin(angle*3+i), bright=0.45+0.68*rand();
      for(let row=0;row<6;row++){
        const off=(row/5-0.5)*0.36;
        for(let k=0;k<22;k++){
          const t=(k+rand())/22;
          const a=angle+twist*t+off*(1.30-t)+noise()*0.04;
          const r=rad*(0.24+0.76*t)+noise()*0.036;
          const y=y0+dh*pow(1-t,1.52)+0.135*pow(t,6)+off*0.76+yd+0.038*sin(9*t+angle)+noise()*0.032;
          const q=rand();
          const rId=q<0.42?0:(q<0.72?1:(q<0.90?2:4));
          const pt=polar(a,y,r);
          push(pt[0],pt[1],pt[2],rId,bright*(0.16+0.88*t*t)*(0.38+rand()*0.72),q>0.84?0.55:0.15,0.012+0.024*rand()**2,0,0.4+rand()*0.8);
        }
      }
    }
  }

  // 2. Primary & Secondary Galaxy Spiral Ribbons (~32,000 particles, arc-length uniform!)
  for(let i=0;i<24000;i++){
    const v=sampleHelixV(0.005,0.995);
    const [r0,a0,y0]=treeHelix(v);
    const w=(0.14+0.26*v)*(0.85+0.20*sin(v*18.0));
    const across=rand()*2-1;
    const r=r0-across*w*0.32+gauss(0,0.022+0.026*v);
    const y=y0+across*w+gauss(0,0.020+0.024*v);
    const a=a0+gauss(0,0.028);
    const q=rand();
    const rId=v>0.97?5:(q<0.46?3:(q<0.76?4:(q<0.90?2:1)));
    const pt=polar(a,y,r);
    push(pt[0],pt[1],pt[2],rId,(0.32+0.78*rand()**1.4)*(0.48+0.52*smooth(0,0.10,1-v)),q>0.7?0.45:0.20,0.012+0.026*rand()**2,1,0.5+rand()*1.1);
  }
  // Secondary counter-phase pleated celadon-champagne veil (~8,000 particles)
  for(let i=0;i<8000;i++){
    const v=sampleHelixV(0.02,0.98);
    const [r0,a0,y0]=treeHelix(v,P);
    const across=rand()*2-1, w=(0.10+0.21*v);
    const r=r0-across*w*0.26+gauss(0,0.024*v+0.012);
    const y=y0+across*w*0.85+gauss(0,0.022*v+0.01);
    const a=a0+gauss(0,0.032);
    const q=rand();
    const pt=polar(a,y,r);
    push(pt[0],pt[1],pt[2],q<0.42?2:(q<0.72?1:4),0.26+0.62*rand()**1.5,0.3,0.011+0.022*rand()**2,1,0.4+rand()*0.9);
  }

  // 3. Razor-Sharp Pearl-Gold Filament Edges along the Spiral (~12,000 particles, kind=2)
  for(let i=0;i<12000;i++){
    const v=sampleHelixV(0.004,0.996);
    const [r0,a0,y0]=treeHelix(v);
    const w=0.14+0.26*v;
    const edge=[-0.82,-0.32,0.34,0.84][i%4]+gauss(0,0.075);
    const r=r0-edge*w*0.32+gauss(0,0.012*v+0.004);
    const y=y0+edge*w+gauss(0,0.010*v+0.004);
    const a=a0+gauss(0,0.016);
    const pt=polar(a,y,r);
    push(pt[0],pt[1],pt[2],v>0.972?5:4,0.58+0.62*rand(),0.52,0.012+0.021*rand()**1.8,2,0.7+rand()*1.2);
  }

  // 4. Cascading Champagne Dewdrop Fringes (~11,000 particles, kind=3)
  for(let i=0;i<8200;i++){
    const v=sampleHelixV(0.04,0.95);
    const [r0,a0,y0]=treeHelix(v);
    const along=pow(rand(),0.62);
    const drop=(0.14+0.34*v)*along;
    const pt=polar(a0+gauss(0,0.022),y0-drop+gauss(0,0.04*v),r0+drop*0.14+gauss(0,0.05*v));
    const q=rand();
    push(pt[0],pt[1],pt[2],q<0.5?3:(q<0.82?4:2),0.24+0.66*rand()*(1-0.45*along),0.25,0.011+0.020*rand()**1.8,3,0.4+rand()*0.8);
  }
  // Fine beaded hanging icicle tassels with luminous drops at tips
  for(let n=0;n<120;n++){
    const v=0.08+0.87*pow(n/120,0.74), p=swirlPt(v);
    const L=(0.06+0.38*v)*(0.35+rand()*0.72);
    for(let j=0;j<20;j++){
      const u=j/19, tip=j===19;
      push(p[0]+u*u*0.024,p[1]-u*L,p[2]+0.014*u,tip?4:3,tip?1.25:0.34+0.35*rand(),tip?0.75:0.25,tip?0.046:0.013,tip?5:3,0.5+rand()*1.0);
    }
  }

  // 5. Volumetric Inner Tree Radiance & Jewel Bokeh Orbs (~9,500 particles, kind=4)
  for(let i=0;i<8200;i++){
    const v=pow(rand(),1.18)*0.96;
    const rMax=0.05+1.78*v, r=rMax*sqrt(0.05+0.95*rand());
    const a=rand()*T, y=5.08-4.52*v+noise()*0.09;
    const q=rand(), pt=polar(a,y,r);
    push(pt[0],pt[1],pt[2],q<0.45?0:(q<0.75?1:(q<0.90?3:5)),0.22+0.55*rand(),0.15,0.016+0.036*rand()**2.2,4,0.3+rand()*0.9);
  }
  // Warm floating jewel bokeh orbs tucked inside branches
  for(let i=0;i<900;i++){
    const v=pow(rand(),1.3)*0.94, rMax=0.06+1.82*v;
    const r=rMax*sqrt(0.18+0.82*rand()), a=rand()*T, y=5.06-4.48*v+noise()*0.07;
    const q=rand(), pt=polar(a,y,r);
    push(pt[0],pt[1],pt[2],q<0.38?3:(q<0.68?4:(q<0.86?2:5)),0.55+0.68*rand(),0.35,0.038+0.062*rand()**2,4,0.4+rand()*1.0);
  }

  // 6. Optical 4-Point Cross-Ray Diamond Stars (~620 on tree + ~220 on lake, kind=5)
  for(let i=0;i<560;i++){
    const v=pow(rand(),1.2)*0.94, r=(0.06+1.86*v)*(0.52+0.52*rand());
    const a=rand()*T, y=5.06-4.46*v+noise()*0.08;
    const pt=polar(a,y,r);
    push(pt[0],pt[1],pt[2],i%3===0?4:(i%2?3:2),0.95+0.85*rand(),0.65,0.068+0.095*rand(),5,0.4+rand()*1.6);
  }
  for(let i=0;i<220;i++){
    const r=2.55+rand()*5.8, a=rand()*T;
    push(cos(a)*r,-0.175,sin(a)*r,i%3===0?4:(i%2?3:2),0.85*(1-smooth(3.2,8.4,r)),0.55,0.055+0.085*rand(),5,0.4+rand()*1.5);
  }

  // 7. Starlit Mirror Lake — 12 Concentric Nebula & Water Ripple Rings (~18,500, kind=6)
  const lakeRings=[2.45,2.78,3.15,3.58,4.06,4.60,5.20,5.88,6.62,7.44,8.35,9.35];
  for(let i=0;i<15500;i++){
    const ringIdx=floor(pow(rand(),0.82)*lakeRings.length);
    const baseR=lakeRings[min(lakeRings.length-1,ringIdx)];
    const a=rand()*T;
    const r=baseR+0.055*sin(3*a+baseR)+0.03*sin(7*a-baseR)+gauss(0,0.075+baseR*0.015);
    const q=rand();
    push(cos(a)*r,-0.188,sin(a)*r,q<0.42?3:(q<0.70?1:(q<0.88?2:4)),0.30+0.68*rand()**1.6,0.28,0.015+0.030*rand()**1.8,6,0.3+rand()*0.9);
  }
  // Four delicate galactic spiral arms weaving across the mirror lake
  for(let i=0;i<3200;i++){
    const arm=i%4, r=2.55+rand()*6.8;
    const a=arm*P*0.5+r*0.38+gauss(0,0.12);
    push(cos(a)*r,-0.185,sin(a)*r,arm%2?2:3,0.32+0.55*rand(),0.22,0.016+0.028*rand(),6,0.3+rand()*0.8);
  }
  // Shimmering broken tree & lantern reflections in the water (~3,600, kind=7)
  for(let i=0;i<3600;i++){
    const u=rand(), z=2.45+u*4.6;
    const spread=(rand()*2-1)*(0.45+u*1.75);
    const a=atan2(spread,z), r=hypot(spread,z);
    push(sin(a)*r,-0.186,cos(a)*r,i%5===0?1:(i%3===0?4:3),(0.24+0.48*rand())*pow(1-u,1.35),0.25,0.018+0.026*rand(),7,0.4+rand()*1.0,u);
  }

  // 8. Deep Midnight Background Starfield (~3,800, kind=8)
  for(let i=0;i<3800;i++){
    const th=rand()*T, ph=acos(rand()*1.6-0.6);
    const R=16.5+rand()*14.0;
    const x=R*sin(ph)*cos(th), y=R*cos(ph)*0.65+2.2, z=R*sin(ph)*sin(th);
    const q=rand();
    push(x,y,z,q<0.55?4:(q<0.80?3:6),0.26+0.78*rand()**2.2,0.55,0.045+0.088*rand()**2.2,8,0.5+rand()*1.8);
  }

  // 9. Multi-Depth Falling Snowflakes (~2,400, kind=9) & Foreground Bokeh (~88, kind=10)
  for(let i=0;i<2400;i++){
    const a=rand()*T, r=2.4+rand()*9.8, y=-3.2+rand()*13.8;
    const q=rand();
    push(sin(a)*r,y,cos(a)*r,q<0.45?4:(q<0.75?6:(q<0.90?3:2)),0.42+0.68*rand()**1.6,0.45,0.024+0.048*rand()**1.7,9,0.28+rand()*0.52,i/2400);
  }
  for(let i=0;i<88;i++){
    const a=rand()*T, r=2.8+rand()*5.8, y=-1.6+rand()*10.4;
    const q=rand();
    push(sin(a)*r,y,cos(a)*r,q<0.45?3:(q<0.75?4:2),0.22+0.26*rand(),0.3,0.16+0.26*rand(),10,0.18+rand()*0.30,i/88);
  }

  const count=pos.length/3;
  const vao=gl.createVertexArray();
  gl.bindVertexArray(vao);
  const makeBuf=(arr,loc,size)=>{
    const b=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,b);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc,size,gl.FLOAT,false,0,0);
    return b;
  };
  makeBuf(pos,0,3); makeBuf(role,1,4); makeBuf(meta,2,4);
  gl.bindVertexArray(null);
  return {vao,count};
}

// Build Twin Translucent Silk Spiral Ribbons (galaxy-christmas-tree inspired!)
function buildSilkRibbons(gl){
  const samples=520, pos=[], data=[], idx=[];
  for(let track=0;track<2;track++){
    const baseOff=pos.length/3, shift=track*P;
    for(let i=0;i<samples;i++){
      const prog=i/(samples-1), v=1-prog; // prog=0 bottom -> 1 crown
      const [r0,a0,y0]=treeHelix(v,shift);
      const w=(0.11+0.21*v)*(track===0?1.05:0.74)*(0.82+0.18*sin(v*16));
      const sa=sin(a0), ca=cos(a0);
      for(const side of [-1,1]){
        const r=r0-side*w*0.30, y=y0+side*w;
        pos.push(r*sa, y, r*ca-0.13);
        data.push(side, prog);
      }
    }
    for(let i=0;i<samples-1;i++){
      const b=baseOff+i*2;
      idx.push(b,b+1,b+2, b+1,b+3,b+2);
    }
  }
  const vao=gl.createVertexArray();
  gl.bindVertexArray(vao);
  const bp=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,bp);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(pos),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
  const bd=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,bd);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,2,gl.FLOAT,false,0,0);
  const bi=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,bi);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(idx),gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return {vao,count:idx.length};
}

// ----------------------------------------------------------------------------
// Large Razor-Sharp SDF 6-Branch Ice Crystals (32 drifting + 36 Stage-2 blooming)
// ----------------------------------------------------------------------------
const MAX_CRYSTALS=80;
const driftCrystals=Array.from({length:32},(_,i)=>({
  a:rand()*T, r:3.4+rand()*4.6, h:rand(), spd:0.016+rand()*0.022,
  size:0.15+rand()*0.20, spin:(i%2?-1:1)*(0.22+rand()*0.34), phase:rand()*T
}));
const bloomCrystals=Array.from({length:36},(_,i)=>{
  const v=0.10+0.80*((i+0.5)/36), a=i*2.39996+0.15, d=0.14+2.00*v;
  return {pt:[d*sin(a), 5.06-4.52*v, d*cos(a)-0.13], a, size:0.16+v*0.18+rand()*0.07, phase:rand()*T};
});
function createCrystalBuffer(gl){
  const data=new Float32Array(MAX_CRYSTALS*8);
  const vao=gl.createVertexArray(), vbo=gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
  gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,4,gl.FLOAT,false,32,0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,4,gl.FLOAT,false,32,16);
  gl.bindVertexArray(null);
  return {vao,vbo,data,count:0};
}

// ----------------------------------------------------------------------------
// Dynamic SDF Sprite Pool (18,000 live sprites: Fireworks, Constellation Heart,
// Distant City Light, Snow Footsteps, Yarn Thread, Fireflies, Breath, Hearts)
// ----------------------------------------------------------------------------
const MAX_DYN=18000;

// Precomputed 3D Constellation Starlight Heart (matches tree's champagne-gold + whisper-blush stardust!)
const starHeartPts=(()=>{
  const arr=[];
  const heartXY=t=>{
    const s=sin(t);
    const x=16*s*s*s;
    const y=13*cos(t)-5*cos(2*t)-2*cos(3*t)-cos(4*t);
    return [x/16, (y+2.2)/16];
  };
  // 1. Razor-fine champagne-gold & pearl outer silk filament (~540 pts)
  for(let i=0;i<540;i++){
    const t=(i+rand()*0.6)*T/540;
    const [hx,hy]=heartXY(t);
    const spread=gauss(0,0.022), zOff=gauss(0,0.065);
    arr.push({
      x:hx*(1+spread), y:hy*(1+spread), z:zOff,
      size:0.028+0.026*rand()**1.6, layer:0, phase:rand()*T, delay:abs(sin(t*0.5))*0.55+rand()*0.18
    });
  }
  // 2. Soft translucent warm blush-gold stardust veil hugging the inner rim (~580 pts)
  for(let i=0;i<580;i++){
    const t=rand()*T, [hx,hy]=heartXY(t);
    const inset=1-pow(rand(),1.9)*0.34;
    const zOff=gauss(0,0.11);
    arr.push({
      x:hx*inset+gauss(0,0.025), y:hy*inset+gauss(0,0.025), z:zOff,
      size:0.032+0.038*rand()**1.8, layer:1, phase:rand()*T, delay:0.15+rand()*0.48
    });
  }
  // 3. Delicate inner golden-ivory double contour echo (~180 pts)
  for(let i=0;i<180;i++){
    const t=i*T/180, [hx,hy]=heartXY(t);
    arr.push({
      x:hx*0.79, y:hy*0.79+0.02, z:gauss(0,0.04),
      size:0.024+0.018*rand(), layer:2, phase:rand()*T, delay:0.35+abs(sin(t*0.5))*0.42
    });
  }
  // 4. 32 twinkling 4-point optical diffraction constellation stars pinned along the heart curve!
  for(let i=0;i<32;i++){
    const t=i*T/32, [hx,hy]=heartXY(t);
    arr.push({
      x:hx*(0.96+rand()*0.07), y:hy*(0.96+rand()*0.07), z:gauss(0,0.03),
      size:0.095+0.065*rand(), layer:3, phase:rand()*T, delay:0.12+abs(sin(t*0.5))*0.52
    });
  }
  return arr;
})();
function createDynamicPool(gl){
  const data=new Float32Array(MAX_DYN*10);
  const vao=gl.createVertexArray(), vbo=gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
  gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
  const stride=10*4;
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,4,gl.FLOAT,false,stride,0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,4,gl.FLOAT,false,stride,16);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2,2,gl.FLOAT,false,stride,32);
  gl.bindVertexArray(null);
  return {
    vao,vbo,data,count:0,
    reset(){this.count=0;},
    add(x,y,z,size,r,g,b,alpha,shape=0,rot=0){
      if(this.count>=MAX_DYN||alpha<=0.002)return;
      const o=this.count*10, d=this.data;
      d[o]=x; d[o+1]=y; d[o+2]=z; d[o+3]=size;
      d[o+4]=r; d[o+5]=g; d[o+6]=b; d[o+7]=alpha;
      d[o+8]=shape; d[o+9]=rot;
      this.count++;
    },
    upload(glCtx){
      if(!this.count)return;
      glCtx.bindBuffer(glCtx.ARRAY_BUFFER,this.vbo);
      glCtx.bufferSubData(glCtx.ARRAY_BUFFER,0,this.data.subarray(0,this.count*10));
    }
  };
}

// ----------------------------------------------------------------------------
// 3D Shooting Stars (Periodic + On-Demand Meteor Shower!)
// ----------------------------------------------------------------------------
const MAX_METEORS=8;
function createMeteorMesh(gl){
  const vao=gl.createVertexArray(), vbo=gl.createBuffer(), uvB=gl.createBuffer(), ibo=gl.createBuffer();
  const pos=new Float32Array(12);
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,vbo); gl.bufferData(gl.ARRAY_BUFFER,pos,gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ARRAY_BUFFER,uvB); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,0,1,1,0,1,1]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,2,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array([0,1,2,2,1,3]),gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  const slots=Array.from({length:MAX_METEORS},(_,i)=>({
    active:false, cooldown:i<3?(2.2+i*4.2):1e9, age:0, dur:1.3, speed:12, len:5.2, halfW:0.085,
    start:[0,0,0], dir:[1,-0.3,0], periodic:i<3
  }));
  return {vao,vbo,pos,slots};
}

function spawnMeteor(m,camPos,viewRight,viewDir){
  const fwdXZ=unit([-camPos[0],0,-camPos[2]]);
  const rightXZ=[-fwdXZ[2],0,fwdXZ[0]];
  const distBehind=8.5+rand()*5.5;
  const sideSign=rand()<0.5?1:-1;
  const startSide=sideSign*(3.8+rand()*4.5);
  const startY=4.8+rand()*3.6;
  m.start=add(add(mul(fwdXZ,distBehind),mul(rightXZ,startSide)),[0,startY,0]);
  const travelSide=-sideSign*(8.0+rand()*5.5);
  const travelY=-(2.4+rand()*2.4);
  const travelDepth=(rand()-0.5)*3.0;
  m.dir=unit(add(add([0,travelY,0],mul(rightXZ,travelSide)),mul(fwdXZ,travelDepth)));
  m.dur=1.05+rand()*0.48;
  m.speed=9.5+rand()*4.8;
  m.len=4.2+rand()*2.8;
  m.halfW=0.068+rand()*0.036;
  m.age=0; m.active=true;
}

// ----------------------------------------------------------------------------
// 3D Fireworks Choreography (10 Lush Peony & Golden Willow Shells!)
// ----------------------------------------------------------------------------
const fwColors=[
  [1.95,1.42,0.72],[2.05,1.05,0.92],[1.15,1.78,2.10],[2.15,1.88,1.25],
  [2.05,1.35,0.68],[2.15,1.65,1.55],[1.55,1.98,1.58]
];
const fwSprays=Array.from({length:7},(_,j)=>{
  const N=[86,98,64,78,116,74,90][j], arr=[];
  for(let k=0;k<N;k++){
    const a=(k+0.35*noise())*T/N, l=rand()*2-1, r=sqrt(max(0,1-l*l));
    const inner=k%4===0;
    const rr=inner?(0.46+0.16*rand()):r, ll=inner?(rand()*0.7-0.35):l;
    const h=0.94+0.10*noise();
    arr.push({dr:[h*rr*sin(a),h*rr*cos(a),ll*h], life:1.55+rand()*0.82, w:0.65+0.62*rand(), seed:rand()*T, inner, willow:j===0||j===4||j===6});
  }
  return arr;
});
const peonies=[
  [0.00,[-2.05,3.95,-1.92],1.02,0],
  [0.64,[ 1.96,4.38,-1.36],0.94,1],
  [1.24,[ 2.42,3.45,-1.95],0.62,2],
  [2.05,[-1.52,4.82,-2.52],0.78,3],
  [2.95,[ 2.24,3.88,-2.08],1.12,4],
  [3.58,[-2.24,3.42,-1.38],0.84,5],
  [4.55,[ 0.15,5.10,-2.65],0.88,6],
  [5.12,[-1.74,4.24,-1.68],1.08,0],
  [5.72,[ 1.88,4.62,-1.84],0.86,3],
  [6.35,[-0.65,4.70,-2.20],0.95,1]
];

function emitShell(pool,t,pos,span,j,intensity){
  if(t<-0.72||t>2.55||intensity<0.015)return;
  const col=fwColors[j%fwColors.length];
  if(t<0){
    for(let i=0;i<26;i++){
      const a=t-i*0.008, b=pos[1]+span*(a*1.75-a*a*1.85);
      const fade=intensity*smooth(-0.70,-0.32,a)*pow(1-i/26,1.4);
      pool.add(pos[0]+a*span*0.21,b,pos[2]+0.30*a, i===0?0.18:0.048, 2.2,1.65,0.85, fade*(i===0?1.35:0.85), i===0?1:0);
    }
    return;
  }
  const flash=exp(-6.2*t);
  pool.add(pos[0],pos[1],pos[2], span*(0.95+t*0.55), col[0],col[1],col[2], intensity*(flash*1.45+0.20*smooth(2.1,0.35,t)), 5);
  pool.add(pos[0],pos[1],pos[2], span*0.55, 2.4,2.25,1.95, flash*intensity*1.6, 1);
  const speedFn=q=>1.24*(1-exp(-2.15*q));
  for(const {dr,life,w,seed:sd,inner,willow} of fwSprays[j%fwSprays.length]){
    if(t>life)continue;
    const power=intensity*w*smooth(life,0.75,t)*(0.64+0.36*pow(0.5+0.5*sin(17*t+sd*19),2));
    const c=inner?[2.25,2.15,1.95]:col;
    const trailLen=min(t,willow?(0.30+0.26*t):(0.22+0.18*t));
    const steps=willow?11:8;
    const grav=willow?0.23:0.16;
    for(let n=0;n<=steps;n++){
      const h=n/steps, a=t-h*trailLen, r=span*speedFn(a);
      const g=span*(grav*a*a+0.012*sin(a*7+sd));
      const x=pos[0]+dr[0]*r+0.036*a*a, y=pos[1]+dr[1]*r-g, z=pos[2]+dr[2]*r;
      const lum=power*pow(1-h,1.75)*smooth(0,0.08,a);
      if(n===0){
        const isStar=sd>5.2;
        pool.add(x,y,z,span*(isStar?0.12:0.068)*w, c[0]*1.15,c[1]*1.12,c[2]*1.08, lum*1.35, isStar?1:0, sd);
      }else{
        pool.add(x,y,z,span*0.036*w*(1-0.4*h), c[0],c[1],c[2], lum*0.72, 0);
      }
    }
  }
}

// ----------------------------------------------------------------------------
// Cozy Ambient Details: Fireflies, Winter Breath, Floating Hearts & Music Notes
// ----------------------------------------------------------------------------
const fireflies=Array.from({length:44},(_,i)=>({
  a:rand()*T, r:0.42+rand()*1.85, y:0.25+rand()*2.6, spd:0.28+rand()*0.52,
  phase:rand()*T, size:0.045+rand()*0.042, nearLamp:i<16
}));
const socialFloaters=[]; // {x,y,z,vx,vy,vz,age,life,shape,col,size,rot}
function spawnFloater(x,y,z,shape,col,size=0.14,life=2.1,vy=0.34){
  if(socialFloaters.length>140)socialFloaters.shift();
  socialFloaters.push({
    x,y,z, vx:(rand()-0.5)*0.12, vy:vy*(0.85+rand()*0.3), vz:(rand()-0.5)*0.12,
    age:0, life, shape, col, size, rot:(rand()-0.5)*0.35
  });
}

// ----------------------------------------------------------------------------
// UPGRADED WEB AUDIO CELESTA & CHAMBER MUSIC BOX + TACTILE FOLEY
// ----------------------------------------------------------------------------
let audio=null, master, delayL, delayR, noiseBuffer, sound=true;
let nextNote=0, noteNum=0, scoreTimer=0, boomIdx=0, stepIdx=0, lightBeat=0;
const tunes={
  candle:[0.366,[
    [48,52,55,59,76,0,79,83,0,81],[45,52,55,60,79,0,76,72,0,0],
    [41,48,52,57,74,76,77,81,79,0],[43,50,53,59,74,0,71,67,0,0],
    [48,52,55,59,72,0,76,79,0,84],[47,50,55,59,83,0,81,79,0,76],
    [45,48,52,55,81,0,79,76,74,0],[40,47,50,55,71,0,0,0,67,71],
    [41,48,52,57,72,0,76,81,0,84],[43,50,53,59,83,0,86,79,0,77],
    [40,47,52,55,76,0,79,83,81,0],[45,48,52,55,79,76,72,0,0,0],
    [38,45,48,53,74,0,77,81,0,79],[43,50,53,59,77,76,74,71,0,74],
    [48,52,55,59,72,0,79,76,0,0],[48,52,55,60,72,0,0,0,0,0]
  ]],
  silent:[0.46,[
    [48,52,55,60,79,81,79,76,0,0],[48,52,55,60,79,81,79,76,0,0],
    [43,50,53,59,86,0,86,83,0,0],[48,52,55,60,84,0,84,79,0,0],
    [41,48,53,57,81,0,81,84,83,81],[48,52,55,60,79,81,79,76,0,0],
    [41,48,53,57,81,0,81,84,83,81],[48,52,55,60,79,81,79,76,0,0],
    [43,50,53,59,86,0,86,89,86,83],[48,52,55,60,84,0,0,88,0,0],
    [48,52,55,60,84,79,76,79,77,74],[48,52,55,60,72,0,0,0,0,0]
  ]],
  waltz:[0.279,[
    [50,54,57,61,78,81,85,88,0,85],[47,54,57,62,86,0,81,78,0,74],
    [43,50,54,59,76,79,83,86,0,83],[45,52,55,61,85,81,76,73,0,0],
    [42,49,54,57,74,78,81,85,0,88],[47,54,57,62,90,88,86,85,83,81],
    [43,50,54,59,83,0,79,76,0,78],[45,52,55,61,76,0,73,69,0,73],
    [50,54,57,61,74,78,81,86,0,0],[50,54,57,62,81,0,78,74,0,0]
  ]]
};
const hz=n=>440*2**((n-69)/12);
function panVoice(node,p){
  if(audio.createStereoPanner){
    const pan=audio.createStereoPanner(); pan.pan.value=clamp(p,-0.9,0.9);
    node.connect(pan); pan.connect(master);
    pan.connect(p<0?delayL:delayR);
  }else node.connect(master);
}
function tone(freq,t,d,amp,p=0,attack=0.009,target=0,type='sine'){
  const o=audio.createOscillator(), g=audio.createGain();
  o.type=type; o.frequency.setValueAtTime(freq,t);
  if(target)o.frequency.exponentialRampToValueAtTime(target,t+d);
  g.gain.setValueAtTime(0.00001,t);
  g.gain.exponentialRampToValueAtTime(amp,t+attack);
  g.gain.exponentialRampToValueAtTime(0.00001,t+d);
  o.connect(g); panVoice(g,p); o.start(t); o.stop(t+d+0.015);
}
// Warm celesta + music-box tine synthesis (felt transient + bell shimmer)
function bell(n,t,d,v,p){
  const f=hz(n);
  tone(f,t,d,v,p,0.008);
  tone(f*2.002,t,d*0.56,v*0.18,p,0.005);
  tone(f*3.008,t,d*0.26,v*0.055,p,0.004);
  tone(f*4.015,t,d*0.14,v*0.022,p,0.003);
}
function hush(t,d,f,v,p=0){
  const n=audio.createBufferSource(), b=audio.createBiquadFilter(), g=audio.createGain();
  n.buffer=noiseBuffer; b.type='lowpass'; b.frequency.value=f;
  g.gain.setValueAtTime(0.0001,t); g.gain.linearRampToValueAtTime(v,t+0.014);
  g.gain.exponentialRampToValueAtTime(0.00001,t+d);
  n.connect(b); b.connect(g); panVoice(g,p); n.start(t,Math.random()*0.42,d); n.stop(t+d+0.01);
}
function playScore(){
  if(!audio||!options.music||!sound||audio.state!=='running')return;
  const [beat,measures]=tunes[options.song]||tunes.candle;
  if(nextNote<audio.currentTime)nextNote=audio.currentTime+0.035;
  while(nextNote<audio.currentTime+0.28){
    const k=noteNum%6, bar=measures[floor(noteNum/6)%measures.length], time=nextNote;
    if(k===0)for(let i=0;i<4;i++)tone(hz(bar[i]),time,beat*8.2,i===0?0.165:0.082,(i-1.5)*0.22,0.22);
    const n=bar[k+4];
    if(n)bell(n,time,k===3?2.85:2.15,0.185+0.032*(k%3===0),0.15);
    if(k!==5||n===0)tone(hz(bar[[0,2,1,3,2,1][k]]+12),time+0.024,beat*4.8,k%3===0?0.075:0.055,-0.24,0.022,0,'triangle');
    if(options.song==='waltz'&&k%3===1)hush(time,0.10,8600,0.036,-0.36);
    nextNote+=beat; noteNum++;
  }
}
function awaken(){
  if(!sound||(!options.music&&!options.fx))return false;
  const A=window.AudioContext||window.webkitAudioContext;
  if(!A)return false;
  try{
    if(!audio){
      audio=new A();
      master=audio.createGain(); master.gain.value=clamp(options.volume)*0.55;
      delayL=audio.createDelay(); delayL.delayTime.value=0.268;
      delayR=audio.createDelay(); delayR.delayTime.value=0.352;
      const wetL=audio.createGain(), wetR=audio.createGain();
      wetL.gain.value=0.14; wetR.gain.value=0.14;
      delayL.connect(wetL); wetL.connect(master); wetL.connect(delayR);
      delayR.connect(wetR); wetR.connect(master); wetR.connect(delayL);
      const lim=audio.createDynamicsCompressor(); lim.threshold.value=-11; lim.ratio.value=4;
      master.connect(lim); lim.connect(audio.destination);
      noiseBuffer=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate);
      const ch=noiseBuffer.getChannelData(0); for(let j=0;j<ch.length;j++)ch[j]=Math.random()*2-1;
      scoreTimer=setInterval(playScore,115);
    }
    if(audio.state!=='running')audio.resume().then(playScore).catch(()=>{});else playScore();
    return true;
  }catch(_){return false;}
}
// Expressive Easter egg musical cues (1..16)
function ringBell(n){
  if(!awaken()||!options.fx)return;
  const t=audio.currentTime+0.008;
  const motifs=[
    [76,79,83],                // 1: Stage 1 meet
    [86,91,95,98],             // 2: Stage 2 frost & bells
    [72,79,84],                // 3: Stage 3 fireworks
    [83,86,91],                // 4: Robin gift box
    [79,84,88],                // 5: Snowman gift box
    [84,88,91,95,100,103],     // 6: Crown star wish shower
    [88,91],                   // 7: Cat purr & collar bell
    [79,83,88],                // 8: Girl happy wave
    [76,81,84,88],             // 9: Candle lantern warm flare
    [72,76,79,84,88,91],       // 10: Red yarn sparkle climb
    [84,91,84,96],             // 11: Twin cherry resonance
    [91,95,98,103],            // 12: Meteor shower shimmer
    [72,76,79,83,86,91,96],    // 13: 5-tap Constellation Starlight Heart (lush Cmaj9 bloom!)
    [69,76,81,83,88,84],       // 14: Distant City Light crossing the lake (reassuring lullaby!)
    [74,81,86,88,93],          // 15: Back-of-Tree Twin Star Arc (hushed nocturnal constellation)
    [72,74,79,83,84,88]        // 16: Snow Footsteps arriving (warm comforting homecoming chord)
  ];
  const motif=motifs[n-1]||motifs[0];
  if(n===4){ // Gift lid + sweet Robin bird trill!
    hush(t,0.22,1400,0.16,-0.40);
    tone(320,t,0.20,0.24,-0.42,0.015,115);
    tone(1480,t+0.55,0.12,0.07,-0.32,0.012,1980);
    tone(1960,t+0.69,0.14,0.07,-0.32,0.012,1620);
    tone(1740,t+0.85,0.18,0.06,-0.32,0.012,2240);
  }
  if(n===5){ // Snowman box + icy pop
    hush(t,0.22,1600,0.16,-0.36);
    tone(340,t,0.20,0.22,-0.38,0.015,120);
    tone(520,t+0.52,0.36,0.14,-0.30,0.008,980);
  }
  if(n===7){ // Warm feline purr + delicate brass bell jingle!
    for(let j=0;j<24;j++)tone(70+7*sin(j*0.64),t+j*0.068,0.115,0.095,0.34,0.030,50,'triangle');
  }
  if(n===2||n===12)hush(t,0.92,7200,0.065);
  if(n===9)hush(t,0.52,1800,0.085,-0.12); // warm candle whoosh
  if(n===13){ // Warm harmonic bed under the 5-tap Starlight Heart
    [48,55,64].forEach((m,i)=>tone(hz(m),t+0.05,4.2,0.075,(i-1)*0.28,0.45));
  }
  if(n===14){ // Distant echo -> near warm response across the lake!
    bell(79,t+0.02,2.6,0.075,-0.65);
    bell(79,t+0.85,2.6,0.105,-0.15);
    [53,60,67].forEach((m,i)=>tone(hz(m),t+1.4,4.8,0.065,(i-1)*0.22,0.65));
  }
  if(n===15){ // Spacious hushed star-arc pad behind the tree
    [50,57,66].forEach((m,i)=>tone(hz(m),t+0.08,5.0,0.055,(i-1)*0.32,0.85));
  }
  if(n===16){ // Soft rhythmic snow footsteps approaching from far to near!
    for(let k=0;k<8;k++)hush(t+0.45+k*0.42,0.16,880+k*70,0.042+k*0.009,-0.68+k*0.08);
    [48,55,62].forEach((m,i)=>tone(hz(m),t+0.2,5.2,0.062,(i-1)*0.25,0.7));
  }
  const stepGap=(n===6||n===10)?0.095:(n===13?0.135:(n>=14?0.24:(n===11?0.12:0.155)));
  const startDelay=(n===4||n===5?0.60:(n===14?1.35:(n===16?1.2:0)));
  motif.forEach((m,i)=>bell(m,t+(stepGap*i+startDelay),n>=13?3.1:1.95,n>=13?0.105:0.118,n===4?-0.42:sin(i*3.4)*0.45));
}
function foley(age,fire){
  lightBeat=0;
  if(!sound||!audio||audio.state!=='running')return;
  const t=audio.currentTime+0.01;
  if(options.music){
    const beat=(t-nextNote)/(tunes[options.song]||tunes.candle)[0]+noteNum;
    lightBeat=exp(-2.65*(beat-3*floor(beat/3)));
  }
  if(!options.fx)return;
  if(age>=0.28&&age<2.19&&age>0.28+stepIdx*0.21){
    hush(t,0.145,980,0.105,-0.52+stepIdx*0.06); stepIdx++;
  }
  if(fire>=0&&boomIdx<peonies.length&&fire>peonies[boomIdx][0]+0.64){
    const k=peonies[boomIdx++][1][0]*0.26;
    tone(126,t,0.72,0.22,k,0.012,32);
    hush(t,0.98,1320,0.36,k);
    for(let j=0;j<9;j++)hush(t+0.09+j*0.048,0.14,4400,0.08*(1-j/12),k+0.20*cos(j*4));
  }
}
function mute(){
  sound=!sound;
  if(sound)awaken();
  if(master)master.gain.setTargetAtTime(sound?0.55*clamp(options.volume):0,audio.currentTime,0.04);
}

// ============================================================================
// 05_scene_loop_input.js — Camera, Live Render Pipeline, Easter Eggs & Input
// ============================================================================

const leafRgb  = rgb(swatch(options.evergreen, 0x56c69c));
const threadRgb= rgb(swatch(options.thread,    0xffc069));
const sparkRgb = rgb(swatch(options.highlight, 0xfff0bf));
const duskRgb  = rgb(swatch(options.sky,       0x080a11));
const entryModeIdx = options.entry==='still'||options.preview ? 2 : (options.entry==='cascade' ? 1 : 0);
const runTime = entryModeIdx===2 ? 0 : options.duration;

// Camera & exact WebGL2 projection state
let W=1, H=1, ratioX=1, ratioY=1, realW=1, realH=1;
let yaw=0, pitch=0.118, zoom=1, offsetX=0, offsetY=0;
let viewRight=X, viewUp=Y, eye=Z, focus=[0,2.56,-0.06], camPos=[0,2.56,12];
let distance=12, focal=1200, unitPx=140, cx=0.5, cy=0.5;
const viewMat=new Float32Array(16), projMat=new Float32Array(16), viewProjMat=new Float32Array(16);

const hasNote=!!(options.message.some(s=>String(s).trim())||options.signature);
let noteBand=hasNote?0.102:0, notePlace=0.933, fold=0, reveal=0, prevReveal=false;

function updateCamera(){
  const a=cos(yaw+viewDrift), b=sin(yaw+viewDrift), c=cos(pitch), s=sin(pitch);
  eye=[b*c, s, a*c];
  viewRight=[a, 0, -b];
  viewUp=[-b*s, c, -a*s];
  focus=[0, 2.56, -0.06];
  focal=max(H*2.45, W*0.92);
  const hSpan=7.39-0.88*s*s+0.28*sin(2*pitch);
  let f=min(H/hSpan, W/5.23);
  const dist0=focal/f;
  const lim=(y,r)=>((y-2.56)*c-r*s)*dist0/(dist0-((y-2.56)*s+r*c));
  const top=max(lim(5.76,-0.07),lim(1.7,-1.96),lim(0,-2.35));
  const bot=min(lim(-0.18,2.4),lim(-0.18,-2.32));
  f=min(f, 0.86*H/(top-bot));
  const trim=clamp(0.5*(top-bot)*f/H, 0, 0.43);
  const lift=clamp((trim-0.26)*4.2, 0.04, 0.456)*fold;
  f=min(f, (0.866-0.89*fold)*H/(top-bot));
  notePlace=min(1-0.513*noteBand, 0.5-lift+(top-bot)*f*0.5/H+0.64*noteBand+0.015);
  unitPx=f*zoom;
  distance=focal/unitPx;
  cx=W*(0.5+offsetX);
  cy=H*(0.5+offsetY-lift)+f*(top+bot)*0.5*zoom;
  camPos=add(focus,mul(eye,distance));

  // Build exact right-handed OpenGL View Matrix
  viewMat[0]=viewRight[0]; viewMat[4]=viewRight[1]; viewMat[8]=viewRight[2];  viewMat[12]=-dot(viewRight,camPos);
  viewMat[1]=viewUp[0];    viewMat[5]=viewUp[1];    viewMat[9]=viewUp[2];     viewMat[13]=-dot(viewUp,camPos);
  viewMat[2]=eye[0];       viewMat[6]=eye[1];       viewMat[10]=eye[2];       viewMat[14]=-dot(eye,camPos);
  viewMat[3]=0;            viewMat[7]=0;            viewMat[11]=0;            viewMat[15]=1;

  // Build exact off-center WebGL2 Perspective Projection Matrix matching project() to machine epsilon!
  const near=0.25, far=75.0;
  projMat.fill(0);
  projMat[0]=2*focal/W;
  projMat[5]=2*focal/H;
  projMat[8]=1-2*cx/W;
  projMat[9]=2*cy/H-1;
  projMat[10]=-(far+near)/(far-near);
  projMat[11]=-1;
  projMat[14]=-2*far*near/(far-near);
  mat4Mul(projMat,viewMat,viewProjMat);
}

function project(pos){
  const rel=sub(pos,focus), z=dot(rel,eye), k=focal/(distance-z);
  return [cx+k*dot(rel,viewRight), cy-k*dot(rel,viewUp), z, k];
}
function unproject(x,y,z=0){
  const k=(distance-z)/focal;
  return add(focus,add(mul(eye,z),add(mul(viewRight,(x-cx)*k),mul(viewUp,(cy-y)*k))));
}

// Story & Easter Egg State
let now=0, entry=0, ageIntro=0, crownFlare=0, dawn=0, replayAt=0;
let manualOrbit=false, viewDrift=0, mode=0, stage=0, quiet=false;
let guestBirth=-1, petStart=-1, frostStart=-1, fireStart=-1;
let petCat=-20, waveGirl=-20, starWish=-20, lanternTap=-20, yarnTap=-20, cherryTap=-20, toyEnd=-20;
let lastStarTap=-20, starTapCount=0, starHeartStart=-40, starHeartBasis=null;
let lastLanternTap=-20, lanternTapCount=0, cityLightStart=-40, cityLightOrigin=[-3.15,0.24,-2.85];
let backLinger=0, backSkyStart=-40, backSkyBasis=null;
let footstepStart=-40, footstepBaseAng=0;
let lastBreathGirl=0, lastBreathCat=0, lastHeartSpawn=0, lastStepDust=0;
let pulseOrigin=[0,2.5,0], pulseAge=10, pulseStrength=0;
const taps=[];

function clearToys(){
  for(const obj of parcels)obj.birth=-40;
  petCat=waveGirl=starWish=lanternTap=yarnTap=cherryTap=toyEnd=-40;
  starTapCount=lanternTapCount=0; backLinger=0;
  starHeartStart=cityLightStart=backSkyStart=footstepStart=-40;
  animateToys(now);
}
function animateToys(t){
  for(let i=0;i<2;i++){
    const obj=parcels[i], {box,cap,h,size,toy,wings,hat}=obj;
    const age=t-obj.birth;
    const op=smooth(0.14,0.85,age)*smooth(5.84,4.98,age);
    const rise=smooth(0.54,1.31,age)*smooth(5.14,4.40,age);
    const tease=(ageIntro+5.6-i*1.43)%12.4;
    const bob=quiet?0:0.032*max(0,1-abs(tease-0.55)*1.72)*sin(tease*12.4)**2;
    const twist=quiet?0:sin(30*age)*smooth(0,0.16,age)*smooth(0.44,0.17,age);
    const hinge=xf([0,h+bob,-0.43*size],0,-op*1.97,0.058*twist);
    cap.local=chain(hinge,xf([0,0.139*op,0.43*size]));
    toy.invisible=rise<0.01;
    toy.local=xf([0,h-0.018+rise*(0.165+(!quiet?0.038*sin(t*6.1):0)),0.01],0.52*sin(4.4*age),0,0.08*sin(age*6.2),0.01+rise*(i?0.85:1.09));
    for(const {side,wing} of wings){
      wing.invisible=toy.invisible;
      wing.local=chain(toy.local,xf([side*0.132,0.192,-0.014],0,0.03,side*(0.33+0.62*sin(16.4*age))));
    }
    if(hat){
      hat.invisible=toy.invisible;
      const tip=max(0,sin(age*3.1))*smooth(0.8,1.5,age)*smooth(4.8,4.0,age);
      hat.local=chain(toy.local,xf([0.04*tip,0.40+0.065*tip,0],0,-0.22*tip,-0.32*tip));
    }
    box.pose();
  }
  // Animate candle flame flicker + lantern flare!
  const flk=quiet?0:(0.06*sin(t*11.3)+0.04*cos(t*19.7));
  const fScale=1+flk+lanternFlare*0.35;
  wick.local=xf([0,0.402,0],0,0.08*sin(t*8.4),0.09*cos(t*9.7),[fScale*0.95,fScale*1.12,fScale*0.95]);
  wickCore.local=xf([0,0.402,0],0,0.06*sin(t*8.4),0.06*cos(t*9.7),[fScale,fScale*1.08,fScale]);
  lamp.pose();

  // Animate playful red yarn ball wobble when tapped!
  const yAge=t-yarnTap;
  const yWob=yAge>0&&yAge<2.6?smooth(0,0.2,yAge)*smooth(2.6,0.9,yAge):0;
  skein.local=xf([0,0.173+0.025*abs(sin(yAge*10))*yWob,0],yWob*1.4*sin(yAge*5.2),yWob*0.42*sin(yAge*9.5),yWob*0.36*cos(yAge*8.0));
  wool.pose();
}

function triggerMeteorShower(meteors,camPos,count=5){
  if(quiet)return;
  let launched=0;
  for(const m of meteors.slots){
    if(!m.active){
      spawnMeteor(m,camPos,viewRight,eye);
      m.age=-launched*0.24; // staggered graceful cascade across the midnight sky!
      launched++;
      if(launched>=count)break;
    }
  }
}

function removeMagic(){
  replayAt=now; manualOrbit=false; clearToys();
  guestBirth=petStart=frostStart=fireStart=-1; mode=stage=0;
  reveal=fold=0; taps.length=0; socialFloaters.length=0;
  hideGuest(true); poseCat(0); sway(-1); manual=null; guestAnchor=null;
}

function startScene(n){
  const wait=entry<1&&n===1?max(0,runTime*0.74-ageIntro):0;
  mode=stage=n;
  if(n===3)boomIdx=0;
  if(n===1)stepIdx=0;
  if(guestBirth===-1){guestBirth=now+wait-(n===1&&!quiet?0:20); petStart=now+wait+(n===1&&!quiet?1.86:0);}
  else if(n===1&&now-guestBirth>2.5)petStart=now;
  if(n===2)frostStart=max(now,guestBirth+1.62);
  if(n===3)fireStart=max(now,guestBirth+2.44,frostStart===-1?0:frostStart+1.72);
  if(n===1&&now-guestBirth>=2.5)fireStart=frostStart=-1;
}

// ----------------------------------------------------------------------------
// Initialize WebGL2 Renderer & GPU Buffers
// ----------------------------------------------------------------------------
const shell=document.getElementById('nocturne-25');
const canvas=shell.querySelector('canvas');
const message=shell.querySelector('aside');
if(window.top===window.self&&shell.classList)shell.classList.add('full-window');
for(const line of options.message){
  if(typeof line!=='string'||!line.trim())continue;
  const p=document.createElement('p'); p.textContent=line; message.appendChild(p);
}
if(options.signature){const sign=document.createElement('em');sign.textContent=options.signature;message.appendChild(sign);}
quiet=!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);

let renderer=null, treeGPU=null, ribbonGPU=null, crystalGPU=null, dynPool=null, meteors=null;
try{
  renderer=new GLRenderer(canvas);
  treeGPU=buildTreeParticles(renderer.gl);
  ribbonGPU=buildSilkRibbons(renderer.gl);
  crystalGPU=createCrystalBuffer(renderer.gl);
  dynPool=createDynamicPool(renderer.gl);
  meteors=createMeteorMesh(renderer.gl);
}catch(err){
  message.textContent='请使用支持 WebGL2 的现代浏览器欣赏冬夜微光。';
  message.style.opacity='1';
  throw err;
}

// ----------------------------------------------------------------------------
// Easter Egg Hit Testing (All 8 interactive treasures!)
// ----------------------------------------------------------------------------
function unwrap(x,y){
  const hit=(p,r)=>{
    const [a,b,,k]=project(p);
    return hypot(x-a,y-b)<max(k*r,20*ratioX);
  };
  let cue=0;
  // 1. Gift Boxes (Robin & Snowman wind-up automata)
  const toy=parcels.findIndex(o=>hit([o.box.x,0.62*o.h,o.box.z],o.size*0.68));
  if(toy>=0){
    parcels[toy].birth=now; toyEnd=max(toyEnd,now+6); cue=4+toy;
  }
  // 2. Crown Star (Wish Star-Shower! Tap 5 times for the 3D Constellation Starlight Heart!)
  else if(hit([0,topY,-0.13],0.48)){
    if(now-lastStarTap>10.0)starTapCount=0;
    starTapCount++;
    lastStarTap=now;
    if(starTapCount>=5){
      starTapCount=0;
      starHeartStart=now;
      starHeartBasis={right:viewRight.slice(), up:viewUp.slice(), fwd:eye.slice()};
      pulseOrigin=[0,topY,-0.13]; pulseAge=0; pulseStrength=1.0;
      toyEnd=max(toyEnd,now+10.2);
      cue=13;
    }else{
      starWish=now; toyEnd=max(toyEnd,now+3.8); cue=6;
      if(starTapCount>=2&&!quiet)triggerMeteorShower(meteors,camPos,1);
      for(let k=0;k<4+starTapCount*3;k++){
        const a=k*T/(4+starTapCount*3)+rand()*0.3;
        spawnFloater(sin(a)*0.34, topY+0.12*cos(a), -0.13+cos(a)*0.34, 1, [2.55,1.98,1.08], 0.11, 1.35, 0.24);
      }
    }
  }
  // 3. Tree Twin Cherries (Resonates with the girl's cherry hairpin!)
  else if(hit(treeCherryPos,0.24)){
    cherryTap=now; toyEnd=max(toyEnd,now+3.2); cue=11;
    for(let k=0;k<4;k++)spawnFloater(treeCherryPos[0],treeCherryPos[1]+0.08,treeCherryPos[2],4,[2.4,0.85,0.95],0.16,2.0,0.34);
    if(!portrait.hide){
      const hp=map(hairpin.m,[-0.31,0.20,0.34]);
      for(let k=0;k<3;k++)spawnFloater(hp[0],hp[1]+0.08,hp[2],3,[2.4,0.75,0.85],0.15,2.0,0.34);
    }
  }
  // 4. Girl (Happy wave + smile-eyes! Secret: tap right after Tree Twin Cherries for Snow Footsteps arriving!)
  else if(!portrait.hide&&hit(portrait.m[3],0.48)){
    if(now-cherryTap<8.5&&now-footstepStart>13.5){
      footstepStart=now;
      footstepBaseAng=atan2(guest.x,guest.z);
      toyEnd=max(toyEnd,now+13.2);
      cue=16;
    }else{
      waveGirl=now; toyEnd=max(toyEnd,now+2.5); cue=8;
      const hp=add(portrait.m[3],[0,0.32,0]);
      for(let k=0;k<4;k++)spawnFloater(hp[0]+(rand()-0.5)*0.22,hp[1],hp[2]+(rand()-0.5)*0.2,4,[2.4,1.95,1.10],0.16,2.1,0.36);
    }
  }
  // 5. Silver Tabby Cat (Happy purr + paw wave showing pink toe-beans + floating rose-gold hearts!)
  else if(hit(face.m[3],0.48)){
    petCat=now; toyEnd=max(toyEnd,now+2.8); cue=7;
    const cp=add(face.m[3],[0,0.32,0]);
    for(let k=0;k<5;k++)spawnFloater(cp[0]+(rand()-0.5)*0.25,cp[1]+k*0.04,cp[2]+(rand()-0.5)*0.2,3,[2.4,1.05,1.15],0.16,2.2,0.34);
  }
  // 6. Candle Lantern (Warm golden swell! Secret: tap 3 times to awaken the Distant City Light across the lake!)
  else if(hit([lamp.x,0.48,lamp.z],0.34)){
    if(now-lastLanternTap>8.0)lanternTapCount=0;
    lanternTapCount++;
    lastLanternTap=now;
    if(lanternTapCount>=3&&now-cityLightStart>13.0){
      lanternTapCount=0;
      cityLightStart=now;
      const backXZ=[-sin(yaw+viewDrift), 0, -cos(yaw+viewDrift)];
      const farPt=add(mul(viewRight,-3.75), mul(backXZ,3.25));
      cityLightOrigin=[farPt[0], 0.34, farPt[2]];
      toyEnd=max(toyEnd,now+13.0);
      cue=14;
    }else{
      lanternTap=now; toyEnd=max(toyEnd,now+3.4); cue=9;
      for(let k=0;k<6;k++)spawnFloater(lamp.x+(rand()-0.5)*0.2,0.68,lamp.z+(rand()-0.5)*0.2,1,[2.5,1.9,0.95],0.13,2.2,0.42);
    }
  }
  // 7. Red Yarn Ball (Playful roll + blazing crimson-gold sparkle racing up the yarn & tree + cat bats playfully!)
  else if(hit([wool.x,0.18,wool.z],0.26)){
    yarnTap=now; toyEnd=max(toyEnd,now+3.4); cue=10;
    spawnFloater(cat.x,1.45,cat.z,4,[2.4,0.95,1.05],0.15,1.8,0.32);
  }
  if(!cue)return false;
  ringBell(cue);
  return true;
}

function touchMagic(x,y,n){
  // Trigger 3D starlight shockwave pulse in the tree particles!
  const hitPt=unproject(x,y,0.4);
  pulseOrigin=[clamp(hitPt[0],-2.5,2.5), clamp(hitPt[1],0.2,5.6), clamp(hitPt[2],-2.5,2.5)];
  pulseAge=0; pulseStrength=1.0;
  if(!quiet){
    if(taps.length>6)taps.shift();
    taps.push({pt:unproject(x,y,1.4), time:now});
  }
  if(entry>0.92&&unwrap(x,y))return;
  n=n||(stage%3+1);
  startScene(n); ringBell(n);
}

// ----------------------------------------------------------------------------
// Main Update + WebGL2 Multi-Pass 4K Render Frame
// ----------------------------------------------------------------------------
const clearUniform=new Float32Array(20);
const shadowUniform=new Float32Array(28);
const starTopWorld=[0,topY,-0.13];

function renderScene(t,dt){
  now=t;
  const progress=runTime&&!quiet?clamp((t-replayAt)/runTime):1;
  entry=progress;
  const driftAng=manualOrbit||quiet?0:(pow(1-smooth(0,1,progress),0.95)*4.95+options.spin*sin(t*0.314)*smooth(0.89,1,progress));
  viewDrift=driftAng;
  ageIntro=t-replayAt;

  // Star & ornaments fade-in
  dawn=smooth(0.78,0.99,entry);
  const starTapPulse=smooth(0,0.45,t-starWish)*smooth(2.8,0.9,t-starWish);
  const hAge=t-starHeartStart;
  const heartEnv=hAge>=0&&hAge<10.2?smooth(0,0.75,hAge)*smooth(10.2,7.2,hAge):0;
  crownFlare=sin(P*dawn)+0.85*starTapPulse+0.68*heartEnv;
  for(const part of tree.parts){
    const ht=(part===baubles||part===treeCherry)?2.75:part.local[3][1];
    const f=smooth(0.38+0.058*ht, 0.68+0.054*ht, entry);
    part.invisible=f<0.01; part.tint=f;
  }
  crown.scale=0.001+dawn*(1+0.125*sin(P*dawn));
  crown.y=topY-0.27*(1-dawn);
  crown.yaw=(1-dawn)*2.4+0.12*sin(t*0.7);
  crown.pose();
  star.invisible=dawn<0.015;
  star.emissiveBoost=0.22+0.55*crownFlare;

  // Story timers & expressive gestures
  const age=guestBirth===-1?-1:t-guestBirth;
  const pat=petStart===-1?-1:t-petStart;
  const iceTime=frostStart===-1?-1:t-frostStart;
  const fire=fireStart===-1?-1:t-fireStart;
  foley(age,fire);
  const v=quiet?0:t;

  const band=fire<0?0:smooth(0.64,1.86,fire)*smooth(10.8,9.2,fire);
  reveal=hasNote?smooth(0.48,0.98,band):0;
  fold=hasNote?noteBand*band:0;

  updateCamera();
  lanternPos=[lamp.x, 0.44+lamp.y, lamp.z];

  // Hidden Egg 2 trigger: Orbit quietly behind the tree & linger ~2.1s -> Twin Star Constellation Arc
  if(!quiet&&entry>=0.99&&!dragging){
    const backFacing=-cos(yaw+viewDrift);
    if(backFacing>0.72){
      backLinger+=dt;
      if(backLinger>=2.1&&t-backSkyStart>14.0){
        backSkyStart=t;
        backSkyBasis={right:viewRight.slice(), up:viewUp.slice(), fwd:eye.slice()};
        ringBell(15);
      }
    }else if(backFacing<0.35){
      backLinger=0;
    }
  }

  // Envelopes for the deep romantic Easter eggs
  const cAge=t-cityLightStart;
  const cityArriveEnv=cAge>=6.8&&cAge<12.6?smooth(6.8,8.4,cAge)*smooth(12.6,10.2,cAge):0;
  const fAge=t-footstepStart;
  const footArriveEnv=fAge>=6.5&&fAge<13.0?smooth(6.5,8.0,fAge)*smooth(13.0,10.5,fAge):0;
  const footCherryEnv=fAge>=0&&fAge<3.4?smooth(0,0.45,fAge)*smooth(3.4,1.8,fAge):0;

  // Expressive animations for Cat & Girl
  const gesture=(d,end)=>smooth(0,0.42,d)*smooth(end,end-0.55,d);
  let pet=quiet?0:smooth(0.02,1.05,pat)*smooth(4.1,3.05,pat);
  let watch=age<0?0:(quiet?0.76:0.84*smooth(0.30,1.90,age)+0.16*pet);
  let happy=quiet?0:smooth(0.95,1.28,pat)*smooth(3.15,2.55,pat);
  caress=gesture(t-petCat,2.55);
  waveAt=gesture(t-waveGirl,2.35);
  yarnPlay=gesture(t-yarnTap,2.95);
  cherryGlow=max(gesture(t-cherryTap,2.9), footCherryEnv);
  lanternFlare=max(gesture(t-lanternTap,3.1), cityArriveEnv*0.92, footArriveEnv*0.45);
  lookUp=max(gesture(fire,7.2),gesture(t-starWish,3.45),heartEnv*0.92)*(1-pet);
  if(caress>0.25)happy=max(happy,caress*0.98);
  if(heartEnv>0.2)happy=max(happy,heartEnv*0.86);
  if(cityArriveEnv>0.2)happy=max(happy,cityArriveEnv*0.92);
  if(footArriveEnv>0.2)happy=max(happy,footArriveEnv*0.95);
  if(waveAt>0)pet=0;
  if(manual||(guestAnchor&&hypot(cat.x-guest.x,cat.z-guest.z)>1.34)){pet=0;happy=0;watch=0;}

  const blinkFn=(tm,s)=>1-0.96*smooth(0.15,0.03,abs(((tm+s)%5.23)-3.96));
  const wink=quiet?1:blinkFn(t,0.27);
  const girlBlink=quiet||age<0?1:blinkFn(t,-0.97);
  poseCat(v, min(wink,1-0.95*happy), watch, pet, happy);
  poseGuest(age, v, pet, girlBlink, max(happy,cherryGlow));
  treeCherry.emissiveBoost=cherryGlow*1.8;

  const icy=iceTime>=0&&iceTime<4.8;
  sway(icy&&!quiet?iceTime:-1, quiet?0:1, v);
  animateToys(t);

  // Stage 2 Aurora Frost & Stage 3 Glint
  const chill=iceTime<0?0:smooth(0,1.95,iceTime)*smooth(6.8,4.35,iceTime);
  const frostRise=iceTime<0||iceTime>3.45?-5:0.35+2.15*iceTime;
  const glint=fire<0?0:smooth(8.2,6.6,fire)*(0.55+0.45*sin(4.8*fire));
  if(iceTime>6.9)frostStart=-1;
  if(fire>11.5)fireStart=-1;
  if(pulseStrength>0.002){pulseAge+=dt; if(pulseAge>3.0)pulseStrength=0;}

  // Continuous cozy details: winter breath puffs, petting hearts & footstep sparks!
  if(!quiet&&entry>0.85){
    // Cat gentle warm breath puff every ~4.6s
    if(t-lastBreathCat>4.6){
      lastBreathCat=t;
      const bp=map(face.m,[0,-0.13,0.52]);
      spawnFloater(bp[0],bp[1],bp[2],2,[1.25,1.18,1.12],0.17,2.1,0.19);
    }
    // Girl gentle warm winter breath puff every ~3.9s once she arrives!
    if(!portrait.hide&&age>2.3&&t-lastBreathGirl>3.9){
      lastBreathGirl=t;
      const bp=map(portrait.m,[0,-0.20,0.46]);
      spawnFloater(bp[0],bp[1],bp[2],2,[1.35,1.24,1.15],0.21,2.3,0.22);
    }
    // Floating warm rose-gold hearts while girl gently pets the cat!
    if(pet>0.36&&t-lastHeartSpawn>0.55){
      lastHeartSpawn=t;
      const cp=add(face.m[3],[0,0.34,0]);
      spawnFloater(cp[0]+(rand()-0.5)*0.28,cp[1],cp[2]+(rand()-0.5)*0.2,3,[2.85,0.48,0.68],0.16,2.6,0.31);
    }
    // Twinkling golden snow-sparks behind girl's boots while running in!
    if(age>0.05&&age<2.25&&t-lastStepDust>0.09){
      lastStepDust=t;
      for(let k=0;k<3;k++){
        spawnFloater(guest.x+(rand()-0.5)*0.18,0.06,guest.z+(rand()-0.5)*0.18,1,[2.6,1.45,0.42],0.09,0.95,0.24);
      }
    }
  }

  // Update dynamic sprite pool!
  dynPool.reset();

  // 1. Dynamic Unspooling Red Yarn Thread (connected live from wool ball to tree base spiral!)
  const yAge=t-yarnTap;
  const yarnWave=(yAge>=0&&yAge<2.6)?(yAge/2.6):-1;
  if(entry>0.2){
    const yPath=[[wool.x,wool.y+0.128,wool.z+0.048],[wool.x-0.025,0.048,wool.z+0.19],[0.62,0.025,1.98],[0.14,0.028,2.00],[-0.36,0.072,1.86],[-0.45,0.252,1.72],swirlPt(1)];
    const yVis=smooth(0.2,0.75,entry);
    for(let j=0;j<240;j++){
      const u=j/239, pt=spline(yPath,u);
      const waveBoost=yarnWave>=0?exp(-pow((u-yarnWave*2.2)*9.0,2)):0;
      const r=mix(1.25,3.2,waveBoost), g=mix(0.05+0.12*u,1.75,waveBoost), b=mix(0.08,0.42,waveBoost);
      dynPool.add(pt[0],pt[1],pt[2],0.032+0.045*waveBoost, r,g,b, (0.72+1.3*waveBoost)*yVis, waveBoost>0.4?1:0);
    }
  }

  // 2. Warm Candle Lantern Aura & Floating Golden Fireflies!
  const warmFlicker=0.92+0.06*sin(t*5.4)+0.04*cos(t*11.2)+lanternFlare*0.65+(fire>=0&&hasNote?0.48*smooth(0.4,1.6,fire)*smooth(8.8,2.8,fire):0);
  dynPool.add(lanternPos[0],lanternPos[1]+0.03,lanternPos[2], 0.98*(1+0.25*lanternFlare), 1.95,0.78,0.16, 0.56*warmFlicker, 5);
  dynPool.add(lanternPos[0],lanternPos[1]+0.03,lanternPos[2], 0.44*(1+0.20*lanternFlare), 2.85,1.65,0.48, 0.72*warmFlicker, 0);
  if(!quiet&&entry>0.35){
    for(let i=0;i<fireflies.length;i++){
      const ff=fireflies[i];
      const ang=ff.a+t*ff.spd*(ff.nearLamp?0.8:0.45)+lanternFlare*1.4;
      const rad=ff.nearLamp?(0.30+0.34*sin(t*0.7+ff.phase)+lanternFlare*0.55):(ff.r+0.18*sin(t*0.5+ff.phase));
      const bx=ff.nearLamp?lamp.x:0, bz=ff.nearLamp?lamp.z:-0.13;
      const fy=ff.nearLamp?(0.48+0.42*(0.5+0.5*sin(t*0.9+ff.phase))+lanternFlare*0.95):(ff.y+0.22*sin(t*0.65+ff.phase));
      const pulse=(0.35+0.65*pow(0.5+0.5*sin(t*2.1+ff.phase),2))*smooth(0.35,0.85,entry);
      const boost=ff.nearLamp?(1+lanternFlare*1.2):1;
      dynPool.add(bx+sin(ang)*rad, fy, bz+cos(ang)*rad, ff.size*boost, 2.75,1.42,0.32, pulse*0.88*boost, i%3===0?1:0);
    }
  }

  // 3. Social Floaters (Winter Breath, Hearts, Music Notes, Footstep Sparks)
  for(let i=socialFloaters.length-1;i>=0;i--){
    const f=socialFloaters[i];
    f.age+=dt;
    if(f.age>=f.life){socialFloaters.splice(i,1);continue;}
    const u=f.age/f.life;
    f.x+=f.vx*dt+sin(t*2.2+i)*0.03*dt;
    f.y+=f.vy*dt;
    f.z+=f.vz*dt;
    const fade=smooth(0,0.18,u)*smooth(1,0.58,u);
    const sc=f.shape===2?(0.65+1.35*u):(0.5+0.75*smooth(0,0.28,u));
    dynPool.add(f.x,f.y,f.z, f.size*sc, f.col[0],f.col[1],f.col[2], fade, f.shape, f.rot+sin(t*2+i)*0.12);
  }

  // 4. Cherry Resonance Shimmer (links tree cherries & girl's hairpin!)
  if(cherryGlow>0.02){
    dynPool.add(treeCherryPos[0],treeCherryPos[1],treeCherryPos[2], 0.45*cherryGlow, 2.4,0.65,0.78, cherryGlow*0.95, 1, t*1.5);
    if(!portrait.hide){
      const hp=map(hairpin.m,[-0.31,0.16,0.34]);
      dynPool.add(hp[0],hp[1],hp[2], 0.36*cherryGlow, 2.4,0.75,0.82, cherryGlow*0.95, 1, -t*1.5);
    }
  }

  // 5. Gift Box Sparkles & Crown Star Wish Shower
  for(let j=0;j<2;j++){
    const obj=parcels[j], gAge=t-obj.birth;
    if(gAge<0||gAge>6.0)continue;
    const q=smooth(0.14,0.84,gAge)*smooth(5.75,4.2,gAge);
    dynPool.add(obj.box.x,obj.h+0.18,obj.box.z, 0.72, 2.2,1.8,1.1, 0.65*q, 5);
    for(let n=0;n<72;n++){
      const a=n*2.4+gAge*2.15, u=(gAge*0.72+n*0.6543)%1, r=0.18+0.25*u;
      const col=j?[1.15,1.95,2.35]:[2.35,1.72,0.88];
      dynPool.add(obj.box.x+r*sin(a), obj.h+0.05+u*(1.05+0.32*cos(n)), obj.box.z+r*cos(a), n%9===0?0.12:0.042, col[0],col[1],col[2], q*sin(P*u)*1.2, n%9===0?1:0);
    }
  }
  const wishAge=t-starWish;
  if(wishAge>=0&&wishAge<3.7&&!quiet){
    for(let i=0;i<780;i++){
      const f=(i*1.3256)%1, u=clamp((wishAge-0.68*f)*0.415);
      if(u<=0||u>=1)continue;
      const a=i*2.4+u*3.8, r=(0.48+1.72*f)*sin(P*u*0.72);
      const isStar=i%19===0;
      dynPool.add(sin(a)*r, topY+0.38*sin(P*u)-4.65*u*u, -0.10+r*cos(a), isStar?0.16:0.048, 2.35,1.95,1.15, sin(P*u)*(isStar?1.45:1.05), isStar?1:0, a);
    }
  }

  // 5b. 5-Tap Crown Star -> 3D Constellation Starlight Heart (cohesive champagne-gold & whisper-blush stardust!)
  if(heartEnv>0.004&&starHeartBasis){
    const hc=[0, topY-0.22, -0.13];
    const bR=starHeartBasis.right, bU=starHeartBasis.up, bF=starHeartBasis.fwd;
    const beat=1.0+0.030*sin(hAge*3.15)*smooth(0.8,2.1,hAge);
    const dissolve=smooth(7.2,10.2,hAge);
    // Warm soft ambient halo cradling the star inside the heart
    dynPool.add(hc[0],hc[1]+0.08,hc[2], 1.42*beat, 2.35,1.38,0.68, 0.24*heartEnv, 5);
    for(let i=0;i<starHeartPts.length;i++){
      const p=starHeartPts[i];
      const pa=hAge-p.delay;
      if(pa<=0)continue;
      const rev=smooth(0,0.62,pa);
      const lift=dissolve*(0.35+0.48*(0.5+0.5*sin(p.phase*3.1)));
      const sc=0.80*beat*(0.24+0.76*rev);
      const lx=p.x*sc+dissolve*0.18*sin(p.phase*2.3);
      const ly=p.y*sc+lift;
      const lz=p.z*sc+0.032*sin(t*1.35+p.phase);
      const wx=hc[0]+bR[0]*lx+bU[0]*ly+bF[0]*lz;
      const wy=hc[1]+bR[1]*lx+bU[1]*ly+bF[1]*lz;
      const wz=hc[2]+bR[2]*lx+bU[2]*ly+bF[2]*lz;
      const tw=0.68+0.32*pow(0.5+0.5*sin(t*(2.4+p.layer*0.9)+p.phase),2);
      const alpha=rev*heartEnv*tw;
      if(p.layer===0){
        const rose=0.22+0.26*(0.5+0.5*sin(p.phase*1.7));
        dynPool.add(wx,wy,wz, p.size*(0.75+0.35*rev), mix(2.50,2.35,rose), mix(1.62,1.02,rose), mix(0.54,0.88,rose), alpha*1.05, 0);
      }else if(p.layer===1){
        dynPool.add(wx,wy,wz, p.size, 2.35,0.96,0.86, alpha*0.44, 0);
      }else if(p.layer===2){
        dynPool.add(wx,wy,wz, p.size, 2.55,1.98,1.16, alpha*0.76, 0);
      }else{
        dynPool.add(wx,wy,wz, p.size*(0.65+0.45*tw), 2.75,2.24,1.52, alpha*1.25, 1, p.phase+t*0.35);
      }
    }
  }

  // 5c. Hidden Egg 1: Distant City Light Across the Winter Lake (3-Tap Lantern)
  if(cAge>=0&&cAge<12.8&&!quiet){
    const far=cityLightOrigin;
    const farEnv=smooth(0,1.4,cAge)*smooth(12.6,10.0,cAge);
    const farBreath=0.82+0.18*sin(t*2.6);
    // Crisp jewel-like solitary warm window-lamp glowing far across the dark winter lake
    dynPool.add(far[0],far[1],far[2], 0.44, 2.25,1.02,0.26, 0.36*farEnv*farBreath, 5);
    dynPool.add(far[0],far[1],far[2], 0.30, 2.95,1.88,0.72, 1.45*farEnv*farBreath, 1, t*0.16);
    dynPool.add(far[0],far[1],far[2], 0.088, 3.15,2.55,1.65, 1.55*farEnv, 0);
    // Shimmering vertical water reflection column rippling softly beneath the distant lamp
    for(let k=0;k<16;k++){
      const rf=k/15;
      const rx=far[0]+0.08*sin(t*3.1+k*1.65)*(0.2+rf);
      const rz=far[2]*(1-rf*0.26);
      dynPool.add(rx, -0.155, rz, 0.032+0.024*(1-rf*0.5), 2.55,1.45,0.42, 0.54*farEnv*(1-rf*0.62)*(0.62+0.38*sin(t*4.4+k*2.1)), 0);
    }
    // Phase 2: Golden stardust firefly lifts off in a graceful luminous arc across the dark lake to her lantern
    if(cAge>=1.7&&cAge<9.6){
      const mid1=[far[0]*0.66, 0.96, far[2]*0.22];
      const mid2=[mix(far[0]*0.32, lamp.x, 0.56), 0.78, max(1.98, lamp.z+0.55)];
      const dest=[lamp.x, 0.56, lamp.z];
      const path=[far, mid1, mid2, dest];
      const u=clamp((cAge-1.7)/5.4);
      const head=u<1?spline(path,smooth(0,1,u)):dest;
      let cur=head;
      if(cAge>=7.1){
        // Gently orbits the girl / lantern before settling into the flame
        const oAge=(cAge-7.1)/2.4;
        const oa=oAge*T*1.15;
        const centerPt=!portrait.hide?[mix(guest.x,lamp.x,smooth(0.45,1,oAge)), mix(1.05,0.52,smooth(0.35,1,oAge)), mix(guest.z,lamp.z,smooth(0.45,1,oAge))]:[lamp.x,0.56,lamp.z];
        const orad=mix(0.56,0.03,smooth(0.25,1,oAge));
        cur=[centerPt[0]+sin(oa)*orad, centerPt[1]+0.12*sin(oa*1.5)*(1-oAge), centerPt[2]+cos(oa)*orad];
      }
      const flyEnv=smooth(1.7,2.2,cAge)*smooth(9.6,8.7,cAge);
      dynPool.add(cur[0],cur[1],cur[2], 0.34, 2.55,1.52,0.42, 0.42*flyEnv, 5);
      dynPool.add(cur[0],cur[1],cur[2], 0.24, 3.05,2.30,1.18, 1.55*flyEnv, 1, t*2.4);
      // Fine honey-gold stardust comet wake
      for(let k=1;k<=44;k++){
        const prevAge=cAge-k*0.038;
        if(prevAge<1.7)break;
        let pt;
        if(prevAge<7.1){
          pt=spline(path,smooth(0,1,clamp((prevAge-1.7)/5.4)));
        }else{
          const oa=((prevAge-7.1)/2.4)*T*1.15;
          const oAge=clamp((prevAge-7.1)/2.4);
          const centerPt=!portrait.hide?[mix(guest.x,lamp.x,smooth(0.45,1,oAge)), mix(1.05,0.52,smooth(0.35,1,oAge)), mix(guest.z,lamp.z,smooth(0.45,1,oAge))]:[lamp.x,0.56,lamp.z];
          const orad=mix(0.56,0.03,smooth(0.25,1,oAge));
          pt=[centerPt[0]+sin(oa)*orad, centerPt[1]+0.12*sin(oa*1.5)*(1-oAge), centerPt[2]+cos(oa)*orad];
        }
        const f=1-k/45;
        dynPool.add(pt[0]+0.025*sin(k*2.7+t*3), pt[1]+(1-f)*0.09, pt[2]+0.025*cos(k*2.3+t*3), 0.020+0.034*f, 2.80,1.72,0.58, f*f*1.05*flyEnv, k%8===0?1:0);
      }
      // Delicate expanding starlight water ripples on the dark lake beneath the gliding light
      for(let rIdx=0;rIdx<5;rIdx++){
        const rt=2.2+rIdx*0.88;
        const rAge=cAge-rt;
        if(rAge<=0||rAge>2.5)continue;
        const ru=smooth(0,1,clamp((rt-1.7)/5.4));
        const rp=spline(path,ru);
        const rad=0.14+rAge*0.38;
        const ra=smooth(0,0.22,rAge)*smooth(2.5,0.8,rAge)*0.65;
        for(let j=0;j<16;j++){
          const a=j*T/16+rAge*0.35;
          dynPool.add(rp[0]+sin(a)*rad, -0.155, rp[2]+cos(a)*rad, 0.026, 2.55,1.75,0.78, ra, 0);
        }
      }
    }
  }

  // 5d. Hidden Egg 2: Back-of-Tree Twin Star Constellation Arc (Orbit behind tree & linger)
  const bAge=t-backSkyStart;
  if(bAge>=0&&bAge<12.2&&backSkyBasis&&!quiet){
    const bR=backSkyBasis.right, bU=backSkyBasis.up, bF=backSkyBasis.fwd;
    const skyC=add([0,4.38,0], mul(bF,-3.2));
    const starA=add(skyC, add(mul(bR,-2.65), mul(bU,-0.25)));
    const starB=add(skyC, add(mul(bR, 2.50), mul(bU, 0.42)));
    const starMid=add(skyC, add(mul(bR,-0.08), mul(bU, 2.08)));
    const arcPt=u=>{
      const inv=1-u;
      return [
        inv*inv*starA[0]+2*inv*u*starMid[0]+u*u*starB[0],
        inv*inv*starA[1]+2*inv*u*starMid[1]+u*u*starB[1],
        inv*inv*starA[2]+2*inv*u*starMid[2]+u*u*starB[2]
      ];
    };
    const bEnv=smooth(0,1.5,bAge)*smooth(12.2,9.4,bAge);
    const reach=smooth(7.0,7.8,bAge);
    // Two crisp luminous celestial twin stars flanking the dark midnight sky behind the spire
    const pA=0.84+0.16*sin(t*2.4), pB=0.84+0.16*sin(t*2.4+1.6);
    dynPool.add(starA[0],starA[1],starA[2], 0.44, 2.45,1.45,0.48, 0.28*bEnv*pA, 5);
    dynPool.add(starA[0],starA[1],starA[2], 0.44, 2.95,2.08,1.02, 1.55*bEnv*pA, 1, t*0.16);
    dynPool.add(starA[0],starA[1],starA[2], 0.09, 3.15,2.65,1.85, 1.45*bEnv*pA, 0);
    dynPool.add(starB[0],starB[1],starB[2], 0.46*(1+0.35*reach), 2.45,1.25,0.92, 0.30*bEnv*pB*(1+0.45*reach), 5);
    dynPool.add(starB[0],starB[1],starB[2], 0.46*(1+0.35*reach), 2.95,2.18,1.48, 1.60*bEnv*pB*(1+0.40*reach), 1, -t*0.16);
    dynPool.add(starB[0],starB[1],starB[2], 0.095, 3.15,2.65,2.05, 1.50*bEnv*pB, 0);
    // Hand-engraved dotted golden astronomical arc vaulting cleanly OVER the crown from Star A to Star B
    const prog=clamp((bAge-1.3)/5.9);
    const NARC=60;
    for(let k=0;k<NARC;k++){
      const u=(k+0.5)/NARC;
      if(u>prog)break;
      const pt=arcPt(u);
      const dotIn=smooth(u-0.06,u+0.02,prog);
      const isNode=k%10===4;
      dynPool.add(pt[0],pt[1],pt[2], isNode?0.14:0.044, 2.75,1.95,1.02, bEnv*dotIn*(isNode?1.25:0.86)*(0.76+0.24*sin(t*3.2+k)), isNode?1:0, k*0.4);
    }
    if(prog>0.01&&prog<0.995){
      const head=arcPt(prog);
      dynPool.add(head[0],head[1],head[2], 0.26, 3.05,2.35,1.35, 1.55*bEnv, 1, t*2.2);
    }
    // Gentle constellation bloom ring when the two stars meet!
    if(bAge>7.1){
      const mAge=bAge-7.1;
      const mEnv=smooth(0,0.45,mAge)*smooth(4.8,2.0,mAge);
      const mRad=0.22+0.54*smooth(0,1.8,mAge);
      for(let k=0;k<18;k++){
        const a=k*T/18+mAge*0.35;
        const px=starB[0]+bR[0]*cos(a)*mRad+bU[0]*sin(a)*mRad;
        const py=starB[1]+bR[1]*cos(a)*mRad+bU[1]*sin(a)*mRad;
        const pz=starB[2]+bR[2]*cos(a)*mRad+bU[2]*sin(a)*mRad;
        dynPool.add(px,py,pz, k%3===0?0.12:0.04, 2.75,2.05,1.28, mEnv*(k%3===0?1.20:0.75), k%3===0?1:0, a);
      }
    }
  }

  // 5e. Hidden Egg 3: Snow Footsteps Walking Steadily Across the Winter Lake to Her Side (Cherries -> Girl)
  if(fAge>=0&&fAge<13.2&&!quiet){
    // 0..2.9s: Delicate ruby-gold stardust thread connecting the tree's twin cherries to her hairpin
    if(fAge<3.0&&!portrait.hide){
      const hp=map(hairpin.m,[-0.31,0.16,0.34]);
      const mid=[mix(treeCherryPos[0],hp[0],0.5)-0.18, mix(treeCherryPos[1],hp[1],0.5)+0.32, mix(treeCherryPos[2],hp[2],0.5)+0.22];
      const thProg=clamp(fAge/1.45);
      const thFade=smooth(3.0,1.9,fAge);
      for(let k=0;k<34;k++){
        const u=k/33;
        if(u>thProg)break;
        const inv=1-u;
        const x=inv*inv*treeCherryPos[0]+2*inv*u*mid[0]+u*u*hp[0];
        const y=inv*inv*treeCherryPos[1]+2*inv*u*mid[1]+u*u*hp[1];
        const z=inv*inv*treeCherryPos[2]+2*inv*u*mid[2]+u*u*hp[2];
        dynPool.add(x,y,z, k%6===0?0.095:0.036, 2.55,1.02,0.88, thFade*(k%6===0?1.15:0.78), k%6===0?1:0, k);
      }
    }
    // 0.8..11.8s: 12 crisp alternating left/right golden snow footprints stepping steadily across the lake to her rim!
    const NSTEP=12;
    const stepPos=u=>{
      const a=mix(footstepBaseAng-1.42, footstepBaseAng-0.12, u);
      const r=mix(3.62, 2.48, u);
      return [sin(a)*r, -0.145, cos(a)*r];
    };
    for(let k=0;k<NSTEP;k++){
      const sAge=fAge-(0.85+k*0.46);
      if(sAge<=0||sAge>5.6)continue;
      const u=k/(NSTEP-1);
      const p0=stepPos(u);
      const pNext=stepPos(min(1,u+0.03));
      const pPrev=stepPos(max(0,u-0.03));
      const dir=unit([pNext[0]-pPrev[0], 0, pNext[2]-pPrev[2]]);
      const perp=[-dir[2], 0, dir[0]];
      const side=(k%2?1:-1)*0.125;
      const cxP=p0[0]+perp[0]*side, czP=p0[2]+perp[2]*side;
      const sEnv=smooth(0,0.22,sAge)*smooth(5.6,2.1,sAge);
      const fresh=smooth(0.95,0.0,sAge);
      // Restrained soft golden snow-glow so the sole & heel silhouette stays razor-crisp!
      dynPool.add(cxP,-0.15,czP, 0.16, 2.35,1.42,0.52, 0.16*sEnv, 5);
      // Distinct forefoot oval + separated heel print formed by fine champagne-gold snow crystals
      for(let j=0;j<7;j++){
        const a=j*T/7;
        const fx=cxP+dir[0]*(0.068+0.052*cos(a))+perp[0]*(0.034*sin(a));
        const fz=czP+dir[2]*(0.068+0.052*cos(a))+perp[2]*(0.034*sin(a));
        dynPool.add(fx,-0.142,fz, 0.025+0.010*fresh, 2.75,1.92,0.88, sEnv*(0.98+0.35*fresh), 0);
      }
      for(let j=0;j<5;j++){
        const a=j*T/5+0.3;
        const hx=cxP-dir[0]*(0.074+0.026*cos(a))+perp[0]*(0.026*sin(a));
        const hz=czP-dir[2]*(0.074+0.026*cos(a))+perp[2]*(0.026*sin(a));
        dynPool.add(hx,-0.142,hz, 0.023+0.009*fresh, 2.60,1.72,0.75, sEnv*(0.92+0.32*fresh), 0);
      }
      // Subtle crunchy-snow golden sparks lifting when each step first lands
      if(sAge<1.1){
        for(let j=0;j<4;j++){
          const a=k*2.1+j*1.6;
          const spR=0.05+0.12*sAge;
          dynPool.add(cxP+sin(a)*spR, -0.11+0.26*sAge-0.12*sAge*sAge, czP+cos(a)*spR, 0.024, 2.85,2.15,1.15, (1-sAge/1.1)*0.95, j===0?1:0);
        }
      }
    }
    // 6.1..13.2s: At the final footstep beside her rim, a delicate 6-petal starlight snow-blossom rises beside her shoulder!
    if(fAge>=6.1&&!portrait.hide){
      const wAge=fAge-6.1;
      const lastStep=stepPos(1);
      const shoulder=[guest.x-0.52*cos(guest.yaw), 1.44+0.04*sin(t*2.4), guest.z+0.52*sin(guest.yaw)+0.14];
      const rise=smooth(0,2.1,wAge);
      const wx=mix(lastStep[0],shoulder[0],rise)+0.08*sin(rise*P);
      const wy=mix(-0.08,shoulder[1],rise)+0.16*sin(rise*P);
      const wz=mix(lastStep[2],shoulder[2],rise);
      const wEnv=smooth(0,0.5,wAge)*smooth(7.1,4.6,wAge);
      const blossom=smooth(1.5,2.8,wAge);
      dynPool.add(wx,wy,wz, 0.36*(0.6+0.4*blossom), 2.35,1.25,0.78, 0.26*wEnv, 5);
      dynPool.add(wx,wy,wz, 0.19*(0.8+0.3*blossom), 2.95,2.22,1.42, 1.35*wEnv, 1, t*0.6);
      if(blossom>0.02){
        for(let k=0;k<6;k++){
          const a=k*T/6+t*0.32;
          const rad=0.135*blossom;
          const px=wx+viewRight[0]*cos(a)*rad+viewUp[0]*sin(a)*rad;
          const py=wy+viewRight[1]*cos(a)*rad+viewUp[1]*sin(a)*rad;
          const pz=wz+viewRight[2]*cos(a)*rad+viewUp[2]*sin(a)*rad;
          dynPool.add(px,py,pz, 0.046*blossom, 2.60,1.22,1.02, wEnv*blossom*1.25, 0);
        }
      }
    }
  }

  // 6. Tap Sparkle Bursts
  for(let i=taps.length-1;i>=0;i--){
    const {time:tt,pt}=taps[i], el=t-tt;
    if(el>1.15){taps.splice(i,1);continue;}
    const w=smooth(1.15,0.08,el);
    for(let j=0;j<20;j++){
      const a=j*2.399, r=(0.06+0.20*(j%5)/5)*(0.25+el*1.5);
      const b=add(pt,add(mul(viewRight,r*cos(a)),mul(viewUp,0.20*el+r*sin(a))));
      dynPool.add(b[0],b[1],b[2], j%5===0?0.13:0.045, 2.35,1.92,1.15, w*(j%5===0?1.35:0.95), j%5===0?1:0, a);
    }
  }

  // 7. 3D Luxury Fireworks (Stage 3 + quiet ambient celebratory peony)
  if(!quiet){
    if(fire>=0&&fire<9.6){
      for(const [start,pt,rad,j] of peonies)emitShell(dynPool,fire-start-0.64,pt,rad,j,1.12);
    }else if(entry>=0.98&&(fire<0||fire>11.2)){
      const i=floor(t/12.5), el=t-12.5*i;
      const [,pos,r,j]=peonies[[1,0,5,4][i%4]];
      emitShell(dynPool,el-3.8,pos,r*0.76,j,0.40);
    }
  }

  // 8. Large Razor-Sharp SDF 6-Branch Ice Crystals (drifting + Stage 2 blooming!)
  let cCount=0;
  const cd=crystalGPU.data;
  const pushCrystal=(x,y,z,sz,rot,alpha,phase,warmth)=>{
    if(cCount>=MAX_CRYSTALS||alpha<=0.005)return;
    const o=cCount*8;
    cd[o]=x;cd[o+1]=y;cd[o+2]=z;cd[o+3]=sz;
    cd[o+4]=rot;cd[o+5]=alpha;cd[o+6]=phase;cd[o+7]=warmth;
    cCount++;
  };
  const snowAmt=quiet?0.35:options.snow;
  if(snowAmt>0.01&&entry>0.25){
    const nDrift=min(driftCrystals.length,round(22*snowAmt));
    for(let i=0;i<nDrift;i++){
      const c=driftCrystals[i];
      const u=((c.h-t*c.spd)%1+1)%1;
      const x=c.r*sin(c.a)+0.46*sin(0.55*t+c.phase);
      const y=9.2*u-1.8;
      const z=c.r*cos(c.a)+0.22*cos(0.48*t+c.phase);
      const fade=min(1,u*7,(1-u)*7)*smooth(0.25,0.75,entry);
      pushCrystal(x,y,z,c.size,c.phase+t*c.spin,fade*0.62,c.phase,0.0);
    }
  }
  if(iceTime>=0&&iceTime<=6.9){
    const it=quiet?2.85:iceTime;
    for(let i=0;i<bloomCrystals.length;i++){
      const bc=bloomCrystals[i], el=it-(bc.pt[1]-0.55)*0.42+0.06*sin(i*6);
      const bloom=smooth(0,0.48,el)*smooth(4.15,2.2,el), lift=smooth(1.2,4.0,el);
      if(bloom<0.02)continue;
      const px=bc.pt[0]+sin(bc.a)*(0.09+0.26*lift);
      const py=bc.pt[1]+0.04*sin(4*el+i)+0.34*lift;
      const pz=bc.pt[2]+cos(bc.a)*(0.09+0.26*lift);
      pushCrystal(px,py,pz,bc.size*(0.35+0.78*bloom),0.36*el+bc.phase,bloom*(0.95+0.18*cos(t*5+i)),bc.phase,0.35);
    }
  }
  crystalGPU.count=cCount;

  // --------------------------------------------------------------------------
  // EXECUTE WEBGL2 4K MULTI-PASS HDR PIPELINE
  // --------------------------------------------------------------------------
  const gl=renderer.gl, fbo=renderer.fbo;
  // Populate clearance zones & platter contact shadows
  clearUniform.set([
    cat.x, cat.z, 0.30, 1.55,
    portrait.hide?99:guest.x, portrait.hide?99:guest.z, 0.30, 2.25,
    parcels[0].box.x, parcels[0].box.z, 0.24, 1.15,
    parcels[1].box.x, parcels[1].box.z, 0.14, 0.90,
    lamp.x, lamp.z, 0.15, 0.96
  ]);
  shadowUniform.set([
    cat.x, cat.z, cat.r*1.12, 0.62,
    portrait.hide?99:guest.x, portrait.hide?99:guest.z, 0.42, portrait.hide?0:0.65,
    parcels[0].box.x, parcels[0].box.z, parcels[0].box.r*1.25, 0.58,
    parcels[1].box.x, parcels[1].box.z, parcels[1].box.r*1.25, 0.55,
    lamp.x, lamp.z, lamp.r*1.25, 0.42,
    wool.x, wool.z, wool.r*1.35, 0.50,
    0, -0.13, 1.65, 0.22
  ]);

  // PASS 1: Opaque 3D Meshes into full-DPR HDR FBO
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo.hasMsaa ? fbo.msaaFb : fbo.hdrFb);
  gl.viewport(0,0,W,H);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LESS);
  gl.depthMask(true);
  gl.disable(gl.BLEND);
  gl.disable(gl.CULL_FACE);
  gl.clearColor(0,0,0,0);
  gl.clearDepth(1.0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

  const mp=renderer.meshProg, mu=mp.u;
  gl.useProgram(mp.p);
  gl.uniformMatrix4fv(mu.u_viewProj,false,viewProjMat);
  gl.uniform3fv(mu.u_camPos,camPos);
  gl.uniform3fv(mu.u_lanternPos,lanternPos);
  gl.uniform1f(mu.u_lanternPower, 0.88*warmFlicker);
  gl.uniform3fv(mu.u_evergreen,leafRgb);
  gl.uniform3fv(mu.u_thread,threadRgb);
  gl.uniform3fv(mu.u_highlight,sparkRgb);
  gl.uniform1f(mu.u_chill,chill);
  gl.uniform1f(mu.u_time,v);
  gl.uniform4fv(mu.u_shadows,shadowUniform);

  for(const part of parts){
    if(part.hide||part.invisible||part.translucent)continue;
    const buf=renderer.meshBuffers.get(part);
    if(!buf||!buf.count)continue;
    gl.uniformMatrix4fv(mu.u_model,false,part.mat4);
    gl.uniform1f(mu.u_tint,part.tint);
    gl.uniform1f(mu.u_alpha,part.alpha);
    gl.uniform1f(mu.u_emissiveBoost,part.emissiveBoost);
    gl.uniform1f(mu.u_isStar,part.isStar?1:0);
    gl.bindVertexArray(buf.vao);
    gl.drawElements(gl.TRIANGLES,buf.count,gl.UNSIGNED_INT,0);
  }

  // PASS 2: Resolve 4x MSAA Color + Depth into HDR Framebuffer
  if(fbo.hasMsaa){
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fbo.msaaFb);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fbo.hdrFb);
    gl.blitFramebuffer(0,0,W,H,0,0,W,H,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST);
  }

  // PASS 3: Translucent Lantern Glass + 115k GPU Particles + Ribbons + Crystals + Meteors + Dynamic Pool!
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo.hdrFb);
  gl.viewport(0,0,W,H);
  gl.enable(gl.DEPTH_TEST);
  gl.depthMask(false);

  // 3a. Translucent frosted amber lantern glass
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  for(const part of parts){
    if(part.hide||part.invisible||!part.translucent)continue;
    const buf=renderer.meshBuffers.get(part);
    if(!buf||!buf.count)continue;
    gl.uniformMatrix4fv(mu.u_model,false,part.mat4);
    gl.uniform1f(mu.u_tint,part.tint);
    gl.uniform1f(mu.u_alpha,part.alpha);
    gl.uniform1f(mu.u_emissiveBoost,0.22*warmFlicker);
    gl.uniform1f(mu.u_isStar,0);
    gl.bindVertexArray(buf.vao);
    gl.drawElements(gl.TRIANGLES,buf.count,gl.UNSIGNED_INT,0);
  }

  // Switch to HDR Additive Blending for all luminous particles, silk ribbons, crystals, fireworks & meteors!
  gl.blendFunc(gl.ONE, gl.ONE);

  // 3b. Twin Translucent Luminous Silk Spiral Ribbons
  const rp=renderer.ribbonProg, ru=rp.u;
  gl.useProgram(rp.p);
  gl.uniformMatrix4fv(ru.u_viewProj,false,viewProjMat);
  gl.uniform1f(ru.u_time,v);
  gl.uniform1f(ru.u_entry,entry);
  gl.uniform1f(ru.u_entryMode,entryModeIdx);
  gl.uniform1f(ru.u_chill,chill);
  gl.uniform3fv(ru.u_ribbonCol,blend(threadRgb,sparkRgb,0.35));
  gl.uniform3fv(ru.u_highlight,sparkRgb);
  gl.bindVertexArray(ribbonGPU.vao);
  gl.drawElements(gl.TRIANGLES,ribbonGPU.count,gl.UNSIGNED_INT,0);

  // 3c. 115,000+ GPU Particle Cloud (Tree, Spiral Garlands, Fringes, Mirror Lake, Starfield, Snow!)
  const tp=renderer.treeProg, tu=tp.u;
  gl.useProgram(tp.p);
  gl.uniformMatrix4fv(tu.u_viewProj,false,viewProjMat);
  gl.uniformMatrix4fv(tu.u_view,false,viewMat);
  gl.uniform1f(tu.u_time,v);
  gl.uniform1f(tu.u_pixelScale,focal);
  gl.uniform1f(tu.u_entry,entry);
  gl.uniform1f(tu.u_entryMode,entryModeIdx);
  gl.uniform1f(tu.u_snowScale,snowAmt);
  gl.uniform1f(tu.u_rippleScale,options.ripple);
  gl.uniform1f(tu.u_pitch,pitch);
  gl.uniform1f(tu.u_chill,0.82*chill);
  gl.uniform1f(tu.u_frostRise,frostRise);
  gl.uniform1f(tu.u_flare,glint);
  gl.uniform1f(tu.u_lightBeat,lightBeat);
  gl.uniform1f(tu.u_yarnPulse,yarnWave);
  gl.uniform3fv(tu.u_pulseOrigin,pulseOrigin);
  gl.uniform1f(tu.u_pulseAge,pulseAge);
  gl.uniform1f(tu.u_pulseStrength,pulseStrength);
  gl.uniform3fv(tu.u_evergreen,leafRgb);
  gl.uniform3fv(tu.u_thread,threadRgb);
  gl.uniform3fv(tu.u_highlight,sparkRgb);
  gl.uniform3fv(tu.u_sky,duskRgb);
  gl.uniform4fv(tu.u_clear,clearUniform);
  gl.bindVertexArray(treeGPU.vao);
  gl.drawArrays(gl.POINTS,0,treeGPU.count);

  // 3d. Large Razor-Sharp SDF 6-Branch Ice Crystals
  if(crystalGPU.count>0){
    const sp=renderer.snowProg, su=sp.u;
    gl.useProgram(sp.p);
    gl.uniformMatrix4fv(su.u_viewProj,false,viewProjMat);
    gl.uniformMatrix4fv(su.u_view,false,viewMat);
    gl.uniform1f(su.u_pixelScale,focal);
    gl.uniform1f(su.u_time,v);
    gl.uniform3fv(su.u_highlight,sparkRgb);
    gl.bindVertexArray(crystalGPU.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,crystalGPU.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,crystalGPU.data.subarray(0,crystalGPU.count*8));
    gl.drawArrays(gl.POINTS,0,crystalGPU.count);
  }

  // 3e. 3D Shooting Stars (Periodic + Meteor Shower!)
  if(!quiet&&entry>0.95){
    const mtP=renderer.meteorProg, mtu=mtP.u;
    gl.useProgram(mtP.p);
    gl.uniformMatrix4fv(mtu.u_viewProj,false,viewProjMat);
    gl.uniform3fv(mtu.u_color,blend(threadRgb,sparkRgb,0.5));
    gl.bindVertexArray(meteors.vao);
    for(const m of meteors.slots){
      if(!m.active){
        if(m.periodic){
          m.cooldown-=dt;
          if(m.cooldown<=0)spawnMeteor(m,camPos,viewRight,eye);
        }
        continue;
      }
      m.age+=dt;
      if(m.age<0)continue;
      const p=m.age/m.dur;
      if(p>=1){
        m.active=false;
        if(m.periodic)m.cooldown=6.5+rand()*6.5;
        continue;
      }
      const env=pow(min(1,p/0.16),2)*pow(1-clamp((p-0.62)/0.38),2);
      const travel=m.speed*m.age;
      const head=add(m.start,mul(m.dir,travel));
      const tail=add(head,mul(m.dir,-min(m.len,travel*0.85+0.4)));
      const viewD=unit(sub(camPos,head));
      const side=mul(unit(cross(m.dir,viewD)),m.halfW);
      const arr=meteors.pos;
      arr[0]=tail[0]-side[0]; arr[1]=tail[1]-side[1]; arr[2]=tail[2]-side[2];
      arr[3]=tail[0]+side[0]; arr[4]=tail[1]+side[1]; arr[5]=tail[2]+side[2];
      arr[6]=head[0]-side[0]; arr[7]=head[1]-side[1]; arr[8]=head[2]-side[2];
      arr[9]=head[0]+side[0]; arr[10]=head[1]+side[1]; arr[11]=head[2]+side[2];
      gl.bindBuffer(gl.ARRAY_BUFFER,meteors.vbo);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,arr);
      gl.uniform1f(mtu.u_opacity,env*0.95);
      gl.drawElements(gl.TRIANGLES,6,gl.UNSIGNED_SHORT,0);
    }
  }

  // 3f. Dynamic SDF Sprite Pool (Fireworks, Yarn Thread, Fireflies, Breath, Hearts, Music Notes, Wish Shower!)
  if(dynPool.count>0){
    const dp=renderer.dynProg, du=dp.u;
    gl.useProgram(dp.p);
    gl.uniformMatrix4fv(du.u_viewProj,false,viewProjMat);
    gl.uniform1f(du.u_pixelScale,focal);
    dynPool.upload(gl);
    gl.bindVertexArray(dynPool.vao);
    gl.drawArrays(gl.POINTS,0,dynPool.count);
  }

  // PASS 4: Dual-Scale Separable 9-Tap Gaussian HDR Bloom
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.BLEND);
  gl.bindVertexArray(renderer.emptyVao);

  const runBloomBlur=(src,tmp,dst)=>{
    gl.useProgram(renderer.blurProg.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,src.tex);
    gl.uniform1i(renderer.blurProg.u.u_tex,0);
    gl.uniform2f(renderer.blurProg.u.u_step, 1.0/src.w, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER,tmp.fb);
    gl.viewport(0,0,tmp.w,tmp.h);
    gl.drawArrays(gl.TRIANGLES,0,3);

    gl.bindTexture(gl.TEXTURE_2D,tmp.tex);
    gl.uniform2f(renderer.blurProg.u.u_step, 0, 1.0/tmp.h);
    gl.bindFramebuffer(gl.FRAMEBUFFER,dst.fb);
    gl.viewport(0,0,dst.w,dst.h);
    gl.drawArrays(gl.TRIANGLES,0,3);
  };

  // Bright-pass extract -> b1a (1/4 res)
  gl.useProgram(renderer.extractProg.p);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D,fbo.hdrTex);
  gl.uniform1i(renderer.extractProg.u.u_scene,0);
  gl.uniform1f(renderer.extractProg.u.u_threshold,0.68);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo.b1a.fb);
  gl.viewport(0,0,fbo.b1a.w,fbo.b1a.h);
  gl.drawArrays(gl.TRIANGLES,0,3);

  // Tight bloom pass (1/4 res)
  runBloomBlur(fbo.b1a, fbo.b1b, fbo.b1a);
  // Downsample & Wide bloom pass (1/12 res)
  runBloomBlur(fbo.b1a, fbo.b2b, fbo.b2a);

  // PASS 5: Final 4K Composite (Sky Dome + HDR Scene + Dual Bloom + Crown Star Flare + ACES + IGN Dither)
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  gl.viewport(0,0,W,H);
  const cp=renderer.compProg, cu=cp.u;
  gl.useProgram(cp.p);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,fbo.hdrTex); gl.uniform1i(cu.u_scene,0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,fbo.b1a.tex); gl.uniform1i(cu.u_bloomTight,1);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D,fbo.b2a.tex); gl.uniform1i(cu.u_bloomWide,2);

  // Compute screen UV of 3D Crown Star for crisp optical starburst flare
  const [sx,sy,sz,sk]=project(starTopWorld);
  const starVis=dawn*(1+0.24*crownFlare+0.05*sin(2.6*t))*(sz<distance*0.92?1:0);
  gl.uniform1f(cu.u_bloomStrength, clamp(options.bloom,0,2.2));
  gl.uniform1f(cu.u_aspect, W/H);
  gl.uniform1f(cu.u_time, v);
  gl.uniform3fv(cu.u_sky, duskRgb);
  gl.uniform3fv(cu.u_evergreen, leafRgb);
  gl.uniform3fv(cu.u_thread, threadRgb);
  gl.uniform3fv(cu.u_highlight, sparkRgb);
  gl.uniform2f(cu.u_starUv, sx/W, 1.0-sy/H);
  gl.uniform1f(cu.u_starPower, starVis*0.62);
  gl.uniform1f(cu.u_starRadius, (sk*0.56)/H);

  gl.drawArrays(gl.TRIANGLES,0,3);
  gl.bindVertexArray(null);
}

// ----------------------------------------------------------------------------
// Native Full-4K DPR Sizing + Smooth Pointer / Touch / Keyboard Controls
// ----------------------------------------------------------------------------
let inView=true;
function fit(){
  const w=max(1,canvas.clientWidth), h=max(1,canvas.clientHeight);
  const n=options.message.length+(options.signature?1:0);
  message.style.fontSize=max(11,min(w/20.2,h/max(7,5.44*n),clamp(min(w,h)*0.026,14,23)))+'px';
  if(hasNote)noteBand=clamp(0.045+(message.offsetHeight||n*25)/h,0.099,0.42);
  // NATIVE FULL-RES 4K / RETINA DPR (ZERO 1.92M pixel cap!)
  const dpr=min(3.0, max(1.0, window.devicePixelRatio||1));
  const width=max(1,round(w*dpr)), height=max(1,round(h*dpr));
  realW=w; realH=h;
  if(W===width&&H===height)return;
  W=width; H=height;
  canvas.width=width; canvas.height=height;
  ratioX=width/w; ratioY=height/h;
  renderer.resize(width,height);
  updateCamera();
}

const pointers=new Map();
let primary=null, dragging=false, pinch=false, held=null, picked=null, holdTimer=0;
let startLen=0, beginZoom=1, prevX=0, prevY=0, speed=0, vy=0, lastMove=0;
let targetX=0, targetY=0, targetZoom=1, targetPitch=pitch, targetYaw=0;

function stopOrbit(){
  if(manualOrbit)return;
  if(entry>=1){yaw+=viewDrift; targetYaw+=viewDrift;}
  else replayAt=now-12;
  manualOrbit=true; viewDrift=0;
}
function coords(e){
  const r=canvas.getBoundingClientRect();
  return {x:(e.clientX-r.left)*realW/r.width, y:(e.clientY-r.top)*realH/r.height};
}
const models=()=>guestAnchor&&!portrait.hide?[...movables,guest]:movables;
function pick(px,py){
  let winner=null, closest=-1e10;
  const a=camPos, d=unit(sub(unproject(px*ratioX,py*ratioY),a));
  for(const o of models()){
    const spheres=o===guest?[[1.74,0.48],[0.94,0.38],[0.34,0.29]]:
                  o===cat?[[1.03,0.45],[0.44,0.41]]:
                  o===lamp?[[0.30,0.24],[0.64,0.24],[0.86,0.16]]:[[o.h*0.44,o.r]];
    for(const [y,r] of spheres){
      const v=sub([o.x,o.y+y,o.z],a), b=dot(v,d), q=dot(v,v)-b*b;
      if(q>r*r)continue;
      const tt=b-sqrt(max(0,r*r-q));
      if(-tt>closest&&tt>0){closest=-tt; winner=o;}
    }
  }
  return winner;
}
function floorPoint(px,py){
  const a=camPos, d=sub(unproject(px*ratioX,py*ratioY),a);
  if(abs(d[1])<0.072||-a[1]/d[1]<0.1)return null;
  return add(a,mul(d,-a[1]/d[1]));
}
let anchor, ox, oz, rotating=false;
function lift(o){
  if(!o||!primary||pinch||dragging)return;
  held=o; anchor=floorPoint(primary.x,primary.y); ox=held.x; oz=held.z;
  o.y=0.087; if(o===guest)manual={x:o.x,y:0.087,z:o.z,yaw:o.yaw}; o.pose();
}
function release(){clearTimeout(holdTimer); if(held){held.y=0; if(held===guest&&manual)manual.y=0; held.pose(); held=null;}}
function shiftProp(p){
  const o=held, pt=floorPoint(p.x,p.y);
  if(rotating||!pt||!anchor||pitch<-0.055){
    o.yaw+=(p.x-prevX)/max(46,realW*0.14);
  }else{
    let x=ox+pt[0]-anchor[0], z=oz+pt[2]-anchor[2];
    const radius=2.36-o.r;
    for(let iter=0;iter<5;iter++){
      const k=min(1,radius/(hypot(x,z)||1)); x*=k; z*=k;
      for(const other of models())if(other!==o){
        const dx=x-other.x, dz=z-other.z, d=hypot(dx,dz), sep=(o.r+other.r)*0.94;
        if(d<sep){x=other.x+dx*sep/(d||1); z=other.z+dz*sep/(d||1);}
      }
    }
    if(hypot(x,z)<=radius+0.003){o.x=x; o.z=z;}
  }
  if(o===guest&&manual)Object.assign(manual,{x:o.x,z:o.z,yaw:o.yaw});
  o.pose();
}
function zoomAt(x,y,z){
  z=clamp(z,0.72,4.0);
  const scale=z/targetZoom, px=x/realW-0.5, py=y/realH-0.5, bound=max(0,z-1)*0.52;
  targetX=clamp(px+(targetX-px)*scale,-bound,bound);
  targetY=clamp(py+(targetY-py)*scale,-bound,bound);
  targetZoom=z;
}
function home(all=false){
  targetYaw=yaw-(yaw-T*round(yaw/T)); targetPitch=0.118; targetZoom=1; targetX=targetY=speed=vy=0;
  if(all)for(const o of movables)o.reset();
}
function length2(){const [a,b]=pointers.values(); return hypot(a.x-b.x,a.y-b.y)||1;}
function tap(x,y,id){
  if(zoom>1.12||zoom<0.885||abs(offsetX)+abs(offsetY)>0.038){targetZoom=1; targetX=targetY=0;}
  if(pitch>0.55||pitch<0)targetPitch=0.164;
  if(stage===0&&abs(sin(yaw*0.5))>0.147)targetYaw=T*round(yaw/T);
  speed=vy=0;
  touchMagic(x*ratioX,y*ratioY,id);
}

canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0&&e.pointerType!=='touch')return;
  awaken(); canvas.classList.add('pointer'); e.preventDefault(); canvas.focus?.({preventScroll:true});
  const p=coords(e); pointers.set(e.pointerId,p); speed=vy=0;
  try{canvas.setPointerCapture(e.pointerId);}catch(_){}
  if(pointers.size>1){release(); pinch=dragging=true; startLen=length2(); beginZoom=targetZoom; return;}
  dragging=pinch=false; primary=p; prevX=p.x; prevY=p.y; lastMove=e.timeStamp;
  picked=pick(p.x,p.y); rotating=e.altKey;
  if(picked){if(rotating||e.shiftKey)lift(picked); else holdTimer=setTimeout(()=>lift(picked),345);}
});
canvas.addEventListener('pointermove',e=>{
  if(!pointers.has(e.pointerId)||!primary)return;
  const p=coords(e); pointers.set(e.pointerId,p);
  if(pinch&&pointers.size>=2){const [a,b]=pointers.values(); zoomAt((a.x+b.x)/2,(a.y+b.y)/2,beginZoom*length2()/startLen); return;}
  if(pinch)return;
  if(!dragging&&hypot(p.x-primary.x,p.y-primary.y)<(e.pointerType==='touch'?6:4))return;
  clearTimeout(holdTimer); dragging=true; stopOrbit();
  if(held)shiftProp(p);
  else{
    const d=max(235,min(realW,realH)), x=(prevX-p.x)*5.2/d, y=(p.y-prevY)*3.48/d;
    const dt=max(8,e.timeStamp-lastMove)*0.001;
    targetYaw+=x; targetPitch=clamp(targetPitch+y,-0.135,1.565);
    speed=clamp(speed*0.45+x/dt*0.55,-2.5,2.5); vy=clamp(vy*0.45+y/dt*0.55,-1.26,1.26);
  }
  prevX=p.x; prevY=p.y; lastMove=e.timeStamp;
});
function endTouch(e){
  if(!pointers.has(e.pointerId))return;
  const p=coords(e), ok=e.type==='pointerup'&&!held&&!pinch&&!dragging&&primary&&hypot(p.x-primary.x,p.y-primary.y)<8;
  if(e.timeStamp-lastMove>82||e.type!=='pointerup'||quiet)speed=vy=0;
  release(); pointers.delete(e.pointerId);
  if(!pointers.size){primary=null; pinch=false; dragging=false; if(ok)tap(p.x,p.y);}
}
for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,endTouch);
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('wheel',e=>{
  e.preventDefault();
  const p=coords(e), f=e.deltaMode===1?16:e.deltaMode===2?realH:1;
  zoomAt(p.x,p.y,targetZoom*exp(-clamp(e.deltaY*f*(e.ctrlKey?0.011:0.00162),-0.42,0.42)));
},{passive:false});
canvas.addEventListener('keydown',e=>{
  canvas.classList.remove('pointer'); if(e.metaKey||e.ctrlKey||e.altKey)return;
  switch(e.key){
    case 'r':case 'R':case 'Home':case '0':case 'Escape': home(true); removeMagic(); break;
    case 'ArrowLeft':  stopOrbit(); targetYaw+=0.17; break;
    case 'ArrowRight': stopOrbit(); targetYaw-=0.17; break;
    case 'ArrowUp':    targetPitch=min(1.565,targetPitch+0.146); break;
    case 'ArrowDown':  targetPitch=max(-0.135,targetPitch-0.146); break;
    case '=':case '+': zoomAt(realW/2,realH/2,targetZoom*1.14); break;
    case '-':          zoomAt(realW/2,realH/2,targetZoom/1.14); break;
    case ' ':case 'Enter': if(!e.repeat)tap(realW/2,realH/2); break;
    case 'm':case 'M': mute(); break;
    case 's':case 'S': triggerMeteorShower(meteors,camPos); ringBell(12); break;
    default: return;
  }
  e.preventDefault();
});

// Animation Loop
let lastMs=-1, clock=0;
function frame(ms){
  requestAnimationFrame(frame);
  if(!inView||document.hidden){lastMs=-1;return;}
  const dt=lastMs<0?0.016:min(0.08,(ms-lastMs)/1000);
  lastMs=ms;
  if(!primary&&abs(speed)+abs(vy)>0.003){
    targetYaw+=speed*dt; targetPitch=clamp(targetPitch+vy*dt,-0.135,1.565);
    const k=exp(-7.6*dt); speed*=k; vy*=k;
  }
  const rate=quiet||primary?1:1-exp(-16*max(0.016,dt));
  const approach=(v0,end)=>abs(v0-end)<0.00015?end:mix(v0,end,rate);
  yaw=approach(yaw,targetYaw); pitch=approach(pitch,targetPitch);
  zoom=approach(zoom,targetZoom); offsetX=approach(offsetX,targetX); offsetY=approach(offsetY,targetY);

  clock+=dt*options.speed;
  renderScene(clock,dt*options.speed);
  message.style.top=(100*notePlace).toFixed(3)+'%';
  message.style.opacity=reveal.toFixed(3);
  message.style.transform='translate(-50%,-50%) translateY('+((1-reveal)*10)+'px)';
  if((reveal>0.58)!==prevReveal){prevReveal=reveal>0.58; message.setAttribute('aria-hidden',String(!prevReveal));}
}

window.addEventListener('blur',()=>{release();pointers.clear();primary=null;pinch=dragging=false;speed=vy=0;});
window.addEventListener('resize',fit);
if(window.ResizeObserver)new ResizeObserver(fit).observe(shell);
if(window.IntersectionObserver)new IntersectionObserver(entries=>{
  inView=entries[0].isIntersecting;
  if(inView){lastMs=-1;if(audio&&sound&&!document.hidden)awaken();}
  else if(audio)audio.suspend().catch(()=>{});
}).observe(shell);
document.addEventListener('visibilitychange',()=>{
  lastMs=-1;
  if(audio){if(document.hidden)audio.suspend().catch(()=>{});else if(sound)awaken();}
});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();});

fit();
if(options.preview>=1&&options.preview<=3){stage=options.preview; startScene(stage);}
requestAnimationFrame(frame);

})();
