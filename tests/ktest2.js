const K=require('../src/kernel/kernel.js');const up=[0,1,0],fwd=[0,0,1];
let ok=0,bad=0;const t=(n,c,x='')=>{if(c){ok++;console.log('PASS',n)}else{bad++;console.log('FAIL',n,x)}};
function manifold(m){const c=new Map();m.f.forEach(f=>[f.o,...f.h].forEach(L=>L.forEach((a,i)=>{const k=K.ek(a,L[(i+1)%L.length]);c.set(k,(c.get(k)||0)+1)})));const bad=[...c.values()].filter(v=>v!==2).length;return bad}
function orient(m){ // each edge used once in each direction
 const c=new Map();m.f.forEach(f=>[f.o,...f.h].forEach(L=>L.forEach((a,i)=>{const k=a+'>'+L[(i+1)%L.length];c.set(k,(c.get(k)||0)+1)})));return [...c.keys()].filter(k=>c.get(k)>1).length}
const planar=m=>m.f.every(f=>K.isPlanar(m,f));
function inset(m,fi,d){const f=m.f[fi];const P=f.o.map(i=>m.v[i]);// axis-aligned rect/L only: use bbox-based shrink per vertex sign
 const n=K.faceNormal(m,f);const N=P.length,out=[];
 for(let i=0;i<N;i++){const a0=P[(i-1+N)%N],a1=P[i],b1=P[(i+1)%N];
  const d1=K.v3.norm(K.v3.sub(a1,a0)),d2=K.v3.norm(K.v3.sub(b1,a1));const n1=K.v3.cross(n,d1),n2=K.v3.cross(n,d2);
  out.push(K.v3.add(a1,K.v3.mul(K.v3.add(n1,n2),d)))} return out}
// H2 paredes ocas
let m=K.create();K.addLines(m,[[0,0,0],[6,0,0],[6,0,-4],[0,0,-4]],true,{hint:up});
K.addLines(m,inset(m,0,0.2),true,{hint:up});
t('offset dá 2 faces',m.f.length===2,m.f.length);
let ring=m.f.findIndex(f=>f.h.length===1);K.pushPull(m,ring,2.7);
{const fl=m.f.findIndex(f=>f.o.length===4&&f.o.every(i=>m.v[i][1]===0)&&f.o.every(i=>m.v[i][0]>0.1&&m.v[i][0]<5.9));const q=JSON.parse(JSON.stringify(m));q.f.splice(fl,1);t('paredes ocas (sem o chão interior): fechadas',manifold(q)===0,manifold(q));t('paredes ocas: orientação coerente',orient(q)===0,orient(q));}

t('chão interior mantém-se',m.f.some(f=>f.o.length===4&&f.o.every(i=>m.v[i][1]===0)&&f.o.every(i=>m.v[i][0]>0.1&&m.v[i][0]<5.9)));
// H3 porta na parede oca
K.addLines(m,[[2,0,0],[2,2.1,0],[2.9,2.1,0],[2.9,0,0]],false,{hint:fwd});
let door=m.f.findIndex(f=>f.o.length===4&&f.o.every(i=>Math.abs(m.v[i][2])<1e-9&&m.v[i][0]>1.99&&m.v[i][0]<2.91));
t('porta na parede',door>=0);
let r=K.pushPull(m,door,-0.2);
t('porta atravessa',r.through,JSON.stringify(r));
{const fl=m.f.findIndex(f=>f.o.every(i=>m.v[i][1]===0)&&K.faceNormal(m,f)[1]>0.5);const q=JSON.parse(JSON.stringify(m));q.f.splice(fl,1);t('porta: manifold (sem chão interior)',manifold(q)===0,manifold(q));t('porta: orientação',orient(q)===0,orient(q));}

t('porta: planas',planar(m));
let sill=m.f.filter(f=>f.o.every(i=>Math.abs(m.v[i][1])<1e-9)&&f.o.some(i=>m.v[i][0]>2.01&&m.v[i][0]<2.89&&m.v[i][2]<=0&&m.v[i][2]>=-0.2));
t('sem face na soleira da porta', !m.f.some(f=>{const P=f.o.map(i=>m.v[i]);return P.every(p=>Math.abs(p[1])<1e-9)&&P.every(p=>p[0]>1.99&&p[0]<2.91&&p[2]<=1e-9&&p[2]>=-0.2-1e-9)}));
// seed7: claraboia no telhado e empurrar o resto
m=K.create();K.addLines(m,[[0,0,0],[6,0,0],[6,0,-5],[0,0,-5]],true,{hint:up});K.pushPull(m,0,3);
K.addLines(m,[[2,3,-2],[2.8,3,-2],[2.8,3,-3],[2,3,-3]],true,{hint:up});
let roof=m.f.findIndex(f=>f.h.length===1);r=K.pushPull(m,roof,-0.2);
t('telhado com buraco desce: manifold',manifold(m)===0,manifold(m));
t('telhado: paredes encurtam (altura 2,8 fora)',m.v.filter(v=>Math.abs(v[0])<1e-9).every(v=>v[1]<=2.8+1e-9));
t('telhado: planas',planar(m));t('telhado: orientação',orient(m)===0,orient(m));
r=K.pushPull(m,m.f.findIndex(f=>f.h.length===1),0.5);
t('telhado sobe: manifold',manifold(m)===0,manifold(m));
// janela puxada para fora numa caixa
m=K.create();K.addLines(m,[[0,0,0],[4,0,0],[4,0,-4],[0,0,-4]],true,{hint:up});K.pushPull(m,0,3);
K.addLines(m,[[1,1,0],[2,1,0],[2,2,0],[1,2,0]],true,{hint:fwd});
let w=m.f.findIndex(f=>f.o.length===4&&f.o.every(i=>Math.abs(m.v[i][2])<1e-9&&m.v[i][1]>=1&&m.v[i][1]<=2));
K.pushPull(m,w,0.5);t('janela para fora: manifold',manifold(m)===0,manifold(m));
// caixa sozinha
m=K.create();K.addLines(m,[[0,0,0],[1,0,0],[1,0,-1],[0,0,-1]],true,{hint:up});K.pushPull(m,0,-1);
t('push para baixo de face solta: manifold e orientação',manifold(m)===0&&orient(m)===0);
console.log(`\n${ok} passaram, ${bad} falharam`);
