const K=require('../src/kernel/kernel.js');
const up=[0,1,0], fwd=[0,0,1];
let ok=0,bad=0; const t=(name,c,extra='')=>{ if(c){ok++;console.log('PASS',name)}else{bad++;console.log('FAIL',name,extra)} };
function planarAll(m){return m.f.every(f=>K.isPlanar(m,f))}
function findFace(m,pred){return m.f.findIndex(f=>pred(f.o.map(i=>m.v[i]),f))}
// 1 linhas fecham face
let m=K.create();
K.addLines(m,[[0,0,0],[2,0,0],[2,0,-2],[0,0,-2]],false,{hint:up});
t('linhas abertas sem face', m.f.length===0, m.f.length);
K.addLines(m,[[0,0,-2],[0,0,0]],false,{hint:up});
t('fechar o contorno cria 1 face', m.f.length===1, m.f.length);
t('face virada para cima', K.faceNormal(m,m.f[0])[1]>0.99);
// linha a cortar a face
K.addLines(m,[[1,0,0],[1,0,-2]],false,{hint:up});
t('linha a atravessar divide em 2', m.f.length===2, m.f.length);
// 2 casa: chão 6x4 + push 2.7
m=K.create();
K.addLines(m,[[0,0,0],[6,0,0],[6,0,-4],[0,0,-4]],true,{hint:up});
let fi=findFace(m,()=>true); K.pushPull(m,fi,2.7);
t('caixa tem 6 faces', m.f.length===6, m.f.length);
t('altura 2,7', Math.abs(Math.max(...m.v.map(v=>v[1]))-2.7)<1e-9);
let front=findFace(m,P=>P.every(p=>Math.abs(p[2])<1e-9));
t('parede da frente virada para +z', K.faceNormal(m,m.f[front])[2]>0.99);
// porta encostada ao chão
K.addLines(m,[[1,0,0],[1,2.1,0],[1.9,2.1,0],[1.9,0,0]],false,{hint:fwd});
let fronts=m.f.filter(f=>f.o.every(i=>Math.abs(m.v[i][2])<1e-9));
t('porta divide a parede em 2 faces', fronts.length===2, fronts.length);
t('todas as faces da frente viradas para fora', fronts.every(f=>K.faceNormal(m,f)[2]>0.99));
// janela dentro
K.addLines(m,[[3,0.9,0],[4.2,0.9,0],[4.2,2.0,0],[3,2.0,0]],true,{hint:fwd});
fronts=m.f.filter(f=>f.o.every(i=>Math.abs(m.v[i][2])<1e-9));
t('janela cria face + buraco', fronts.length===3 && fronts.some(f=>f.h.length===1), fronts.length+' '+fronts.map(f=>f.h.length));
t('todas planas', planarAll(m));
// chão continua a ter 1 face (y=0)
t('chão intacto', m.f.filter(f=>f.o.every(i=>Math.abs(m.v[i][1])<1e-9)).length===1);
// 3 parede grossa e porta a atravessar
m=K.create();
K.addLines(m,[[0,0,0],[6,0,0],[6,0,-0.2],[0,0,-0.2]],true,{hint:up});
K.pushPull(m,0,2.7);
K.addLines(m,[[1,0,0],[1,2.1,0],[1.9,2.1,0],[1.9,0,0]],false,{hint:fwd});
let door=findFace(m,P=>P.every(p=>Math.abs(p[2])<1e-9)&&P.some(p=>Math.abs(p[1]-2.1)<1e-9)&&P.length===4&&P.every(p=>p[0]>0.99&&p[0]<1.91));
t('porta encontrada', door>=0);
let tt=K.throughTargets(m,door);
t('detecta parede de trás a 0,2', tt.length && Math.abs(tt[0].d+0.2)<1e-9, JSON.stringify(tt));
let r=K.pushPull(m,door,-0.2);
t('push-through abriu a porta', r.through, JSON.stringify(r));
let back=m.f.filter(f=>f.o.every(i=>Math.abs(m.v[i][2]+0.2)<1e-9));
t('parede de trás em U (sem face na porta)', back.length===1 && back[0].o.length>=8, back.length+' '+(back[0]&&back[0].o.length));
let frontF=m.f.filter(f=>f.o.every(i=>Math.abs(m.v[i][2])<1e-9));
t('frente sem face na porta', frontF.length===1, frontF.length);
t('todas planas 2', planarAll(m));
// janela a atravessar parede grossa
K.addLines(m,[[3,0.9,0],[4.2,0.9,0],[4.2,2.0,0],[3,2.0,0]],true,{hint:fwd});
let win=findFace(m,P=>P.length===4&&P.every(p=>Math.abs(p[2])<1e-9&&p[1]>0.89&&p[1]<2.01&&p[0]>2.99));
r=K.pushPull(m,win,-0.2);
back=m.f.filter(f=>f.o.every(i=>Math.abs(m.v[i][2]+0.2)<1e-9));
t('janela atravessou: parede de trás com buraco', r.through && back.length===1 && back[0].h.length===1, JSON.stringify(r)+' '+back.length+' '+(back[0]&&back[0].h.length));
// 4 esticar topo
m=K.create(); K.addLines(m,[[0,0,0],[2,0,0],[2,0,-2],[0,0,-2]],true,{hint:up}); K.pushPull(m,0,1);
let top=findFace(m,P=>P.every(p=>Math.abs(p[1]-1)<1e-9)); r=K.pushPull(m,top,0.5);
t('esticar topo', r.stretch && Math.abs(Math.max(...m.v.map(v=>v[1]))-1.5)<1e-9 && m.f.length===6);
// 5 apagar aresta do meio junta faces
m=K.create(); K.addLines(m,[[0,0,0],[2,0,0],[2,0,-2],[0,0,-2]],true,{hint:up}); K.addLines(m,[[1,0,0],[1,0,-2]],false,{hint:up});
let mid=m.e.findIndex(([a,b])=>Math.abs(m.v[a][0]-1)<1e-9&&Math.abs(m.v[b][0]-1)<1e-9);
K.eraseEdge(m,mid);
t('apagar aresta do meio junta faces', m.f.length===1, m.f.length);
// 6 telhado: mover aresta do topo
m=K.create(); K.addLines(m,[[0,0,0],[4,0,0],[4,0,-4],[0,0,-4]],true,{hint:up}); K.pushPull(m,0,2.5);
top=findFace(m,P=>P.every(p=>Math.abs(p[1]-2.5)<1e-9));
K.addLines(m,[[2,2.5,0],[2,2.5,-4]],false,{hint:up});
let ridge=[...new Set(m.e.filter(([a,b])=>Math.abs(m.v[a][0]-2)<1e-9&&Math.abs(m.v[b][0]-2)<1e-9&&m.v[a][1]>2.4).flat())];
K.moveVerts(m,ridge,[0,1.5,0]);
t('telhado: todas as faces planas', planarAll(m));
t('cumeeira a 4 m', Math.abs(Math.max(...m.v.map(v=>v[1]))-4)<1e-9);
console.log(`\n${ok} passaram, ${bad} falharam`);
