// Verificación final de revision-metodos: casos que fallaban en la revisión antes de publicar (núcleo, datos grandes, estados
// inválidos, errores estándar, rehechos de Boulton, textos y presentación). Ejecutar con: node --test test/
const test=require('node:test');
const assert=require('node:assert/strict');
const {loadApp}=require('./helpers/load-app.js');

const A=loadApp(), C=A.Core;
const rel=(x,ref,tol,msg)=>assert.ok(Math.abs(x/ref-1)<=tol,`${msg||''} ${x} vs ${ref} (tolerancia relativa ${tol})`);
const ms=f=>{ const t=process.hrtime.bigint(); const v=f(); return [v,Number(process.hrtime.bigint()-t)/1e6]; };

test('núcleo: K0 complejo con formas absurdas sin cuelgues, W(u, r/L) con r/L diminuto y R² centrado con y constantes',()=>{
  // formas muy fuera del ábaco (solo desde un archivo editado a mano): la cantidad de trapecios de K0(z) crecía sin tope (2 s por
  // llamada, y más de 20 s con r/B = 10³²); la función es e^{-Re z}, que no se puede representar: 0
  for(const [f,a] of [['Wb',[1,1e14,1e28]],['WbB',[1e28,1e-170]],['WbB',[1e32,1e-170]]]){
    const [v,t]=ms(()=>C[f](...a)); assert.ok(v>=0&&v<1e-300,`${f}(${a}) = ${v}`); assert.ok(t<300,`${f}(${a}): ${t.toFixed(0)} ms`);
  }
  // r/L con (r/L)²/4 subnormal: referencias de mpmath por la simetría exacta 2·K0(β) − W(β²/(4u), β), con la W interior por cuadratura
  // de la integral que la define (50 cifras); antes, error relativo de 2,6e-5 y 2,9e-8
  for(const [u,b,v] of [[1e-200,1e-161,459.9398029339076],[1e-170,1e-160,390.86225014408623],[1e-320,1e-162,736.2500002259503]]) rel(C.Wh(u,b),v,1e-14,`Wh(${u}, ${b})`);
  // y = 0,1 repetido: la media redondeada dejaba TSS ≈ 1e-34 y R² centrado ≈ −1e31 (n = 3, 6, 7, 10) en vez de indefinido
  for(const n of [3,4,6,7,10]){
    const x=Array.from({length:n},(_,i)=>0.2+0.3*i), y=Array(n).fill(0.1);
    assert.ok(Number.isNaN(C.linfit(x,y,true).r2c),`recta por el origen, n = ${n}: ${C.linfit(x,y,true).r2c}`);
    const l=C.linfit(x,y); assert.equal(l.r2,1); assert.ok(Math.abs(l.a-0.1)<1e-15&&Math.abs(l.b)<1e-15);
  }
});

test('registradores de más de 120 000 filas: el dibujo, los resultados y la carga no desbordan la pila',()=>{
  // 130 000 lecturas de Theis (T = 500 m²/d, S = 2·10⁻⁴, r = 30 m, Q = 1000 m³/d, cada 1 s durante 36 h): Math.min(...arreglo) con
  // tantos valores lanzaba RangeError en ensureType, jacobDefault y los ejes, y con las filas guardadas la página no volvía a abrir
  const rows=Array.from({length:130000},(_,i)=>{ const t=(i+1)/60; return [t.toFixed(4),C.sTheis(1000,500,2e-4,30,t/1440).toFixed(3)]; }), txt=rows.map(r=>r.join('\t')).join('\n');
  const s=A.st(); s.lang='es'; Object.assign(s.opt,{res:'s',fix:false,view:'data',deriv:true});
  const k=A.method('jacob'), ds=A.example(0); Object.assign(ds,{Q:'1000',Qu:'1',Tu:'1440',act:0}); ds.obs=[{name:'L',r:'30',txt,off:[],m:{}}];
  const o=k.draw(800,500), r=k.res(); assert.ok(o.svg.length>0&&r); rel(+r.lines[0][1].replace(/ .*/,'').replace(',','.'),500,0.01,'Jacob, T');
  // la página abre con esas filas guardadas (Theis en el ábaco), sin volver a los ejemplos
  const b=boot(stateWith(s=>{ Object.assign(s,{method:'theis',group:'conf'}); Object.assign(s.ds['conf.time'],{Q:'1000',Qu:'1',Tu:'1440',act:0,obs:[{name:'L',r:'30',txt,off:[],m:{}}]}); }));
  assert.equal(b.store.ds['conf.time'].obs[0].txt,txt); rel(+b.els.readout.innerHTML.match(/>([\d,.]+) <small>m²\/d</)[1].replace(',','.'),500,0.01,'Theis, T');
  assert.match(b.els.readout.innerHTML,new RegExp(`>${rows.filter(r=>+r[1]>0).length}</b>`));
});

// app.js completo, también su inicio (load, applyStatic, renderAll), con un estado guardado; devuelve los elementos y lo guardado
function boot(stored,core){
  const fs=require('fs'), path=require('path'), src=fs.readFileSync(path.join(__dirname,'..','src','app.js'),'utf8'), els={};
  const mk=id=>({id,dataset:{},style:{},hidden:false,innerHTML:'',textContent:'',value:'',clientWidth:id==='plot'?800:0,clientHeight:id==='plot'?500:0,options:[],className:'',listeners:{},
    classList:{toggle(){},add(){},remove(){},contains(){ return false; }},addEventListener(t,f){ (this.listeners[t]=this.listeners[t]||[]).push(f); },setAttribute(){},removeAttribute(){},getAttribute(){ return null; },
    querySelector(){ return null; },querySelectorAll(){ return []; },focus(){},click(){},appendChild(){},remove(){},closest(){ return null; },setPointerCapture(){},
    getBoundingClientRect(){ return {left:0,top:0,width:this.clientWidth,height:this.clientHeight}; }});
  const document={getElementById:id=>els[id]||(els[id]=mk(id)),querySelectorAll:()=>[],querySelector:()=>null,createElement:()=>mk('_'),createElementNS:()=>mk('_'),addEventListener(){},activeElement:null,documentElement:mk('html'),body:mk('body')};
  const store={'ebombeo-v3':stored}, localStorage={getItem:k=>store[k]??null,setItem(k,v){ store[k]=v; }};
  new Function('document','localStorage','window','navigator','ResizeObserver','Core','I18N','EXAMPLES','setTimeout','clearTimeout','console',src)(document,localStorage,{addEventListener(){}},{language:'es'},class{ observe(){} },core||C,A.I18N,A.EXAMPLES,()=>0,()=>{},{error(){},log(){}});
  return {els,store:JSON.parse(store['ebombeo-v3'])};
}
const BAD=/NaN|undefined|Infinity|\[object /;
// estado guardado (como lo deja la aplicación) con cambios
function stateWith(f){ const B=loadApp(); const s=JSON.parse(JSON.stringify(B.st())); f(s); return JSON.stringify(s); }

test('estado guardado o archivo de proyecto inválido: se valida al cargarlo, un archivo que falla deja el proyecto y la página siempre abre',async()=>{
  // conf.time sin pozos: cada carga de la página lanzaba «reading 'r'» hasta borrar los datos del sitio; ahora ese conjunto vuelve al
  // ejemplo y los demás quedan como estaban
  const b=boot(stateWith(s=>{ s.ds['conf.time'].obs=[]; s.ds['leaky.time'].obs[0].name='Mío'; }));
  assert.ok(b.store.ds['conf.time'].obs.length>0&&b.store.ds['leaky.time'].obs[0].name==='Mío');
  assert.match(b.els.readout.innerHTML,/m²\/d/); assert.ok(!BAD.test(b.els.readout.innerHTML+b.els.calc.innerHTML+b.els.plot.innerHTML));
  // un estado que igual no se puede dibujar (aquí, una falla inyectada en la curva de Theis) empieza con los ejemplos en vez de romper la carga
  let n=0; const core={...C,TYPE:{...C.TYPE,theis:{...C.TYPE.theis,f:(u,sh)=>{ if(!n++) throw new Error('falla'); return C.TYPE.theis.f(u,sh); }}}};
  const b2=boot(stateWith(s=>{ s.ds['conf.time'].obs[0].name='Otro'; }),core);
  assert.ok(n>1&&b2.store.ds['conf.time'].obs[0].name!=='Otro'); assert.match(b2.els.readout.innerHTML,/m²\/d/);
  // archivo de proyecto con entradas inválidas: pozo activo −3 en Walton, tramo [null, 3] en Jacob, t* de texto en el pozo imagen, un pozo
  // sin datos ni r, puntos excluidos que no son una lista: se abre y todo se dibuja
  const f=JSON.parse(stateWith(s=>{ s.ds['leaky.time'].act=-3; s.ds['conf.time'].obs[0].m={jacob:{rg:[null,3]}}; s.ds['bar.time'].obs[0].m={imgdist:{rg:[1,10],ts:'x'}};
    s.ds['conf.time'].obs.push({name:'P9'}); s.ds['leaky.dist'].off=7; s.method='walton'; s.group='leaky'; }));
  const open=async j=>{ A.els.iFile.files=[{text:async()=>j}]; await A.els.iFile.listeners.change[0](); };
  // un archivo con un conjunto sin datos (pozos vacíos, recuperación o escalonado vacíos) no se abre y deja el proyecto que estaba (antes
  // quedaba en memoria y se guardaba con la siguiente acción)
  for(const g of [s=>{ s.ds['conf.time'].obs=[]; },s=>{ s.ds.rec={}; },s=>{ s.ds.step=null; }]){
    const prev=A.st(); await open(stateWith(g)); assert.equal(A.els.msg.textContent,'El archivo no es un proyecto válido.'); assert.equal(A.st(),prev); }
  await open(JSON.stringify(f)); assert.equal(A.els.msg.textContent,'Proyecto abierto.');
  const s=A.st(); assert.equal(s.ds['leaky.time'].act,0); assert.deepEqual(s.ds['leaky.dist'].off,[]); const p9=s.ds['conf.time'].obs.at(-1); assert.ok(p9.name==='P9'&&p9.txt===''&&p9.r===''&&Array.isArray(p9.off));
  for(const mk of Object.keys(A.METHODS)) for(const view of ['abaco','data']){ s.opt.view=view; const k=A.method(mk); const o=k.draw(800,500), r=k.res();
    assert.ok(!BAD.test(o.svg+(r?JSON.stringify([r.cells,r.calc,r.calcT]):'')),`${mk} ${view}`); }
  // un archivo que no se puede leer deja el proyecto que estaba
  const before=A.st(); await open('{"v":3,"ds":'); assert.equal(A.els.msg.textContent,'El archivo no es un proyecto válido.'); assert.equal(A.st(),before);
});

test('curva de recuperación: un registrador se ajusta con una submuestra en log t′ (rápido) y el RMS es el de toda la selección',()=>{
  // 10 000 lecturas cada 26 s durante 3 días tras 1 día de bombeo (Theis, T = 500 m²/d, S = 2·10⁻⁴, r = 30 m, Q = 1000 m³/d, al mm), con
  // goteo: el ajuste con todas las lecturas tardaba unos 12 s en cada toque (2 s con 2000)
  const s=A.st(); s.lang='es'; s.opt.leaky=true; const k=A.method('reccurve'), ds=A.example(0), tp=1440, rows=[];
  for(let i=1;i<=10000;i++){ const t=0.432*i, v=C.sTheis(1000,500,2e-4,30,(tp+t)/1440)-C.sTheis(1000,500,2e-4,30,t/1440); if(v>0.0005) rows.push([t,+v.toFixed(3)]); }
  Object.assign(ds,{Q:'1000',Qu:'1',Tu:'1440',tp:String(tp),r:'30',off:[],m:{},txt:rows.map(r=>r.join('\t')).join('\n')});
  const [m,t]=ms(()=>{ const m=k.ensure(ds); k.res(); return m; }); assert.ok(t<4000,`${t.toFixed(0)} ms`);
  assert.ok(m.nfit<=300&&m.n===rows.length,`${m.nfit} de ${m.n}`); rel(m.T,500,0.005,'T');
  const L=30/m.b, sm=td=>C.sHantush(1000,m.T,m.S,L,30,td), rms=Math.sqrt(rows.reduce((a,[t,v])=>a+(v-(sm((tp+t)/1440)-sm(t/1440)))**2,0)/rows.length);
  rel(m.rms,rms,1e-9,'RMS de toda la selección');
  const r=k.res(); assert.ok(r.calcT.some(x=>x.startsWith(`Serie larga: el ajuste automático usa ${m.nfit} de los ${m.n} puntos`)));
  assert.equal(r.cells.at(-1)[1],String(rows.length));
});

test('formato de números: un formateador por idioma y decimales, y sig/sci formatean una sola vez salvo que el redondeo suba el exponente',()=>{
  // antes: unos 75 µs por fmt (opciones nuevas en cada llamada) y el doble en sig y sci (la tabla de pares de Thiem, O(n²), tardaba 1 s
  // con 60 lecturas); el resultado es el mismo
  const s=A.st(), xs=Array.from({length:10000},(_,i)=>Math.exp((i%997)/50-10)*(i%3?1:-1));
  for(const [lang,f,g,h,q] of [['es','1234,5','10,0','1,00·10⁻⁴','0,0100'],['en','1234.5','10.0','1.00·10⁻⁴','0.0100'],['pt','1234,5','10,0','1,00·10⁻⁴','0,0100']]){
    s.lang=lang; assert.deepEqual([A.fmt(1234.5,1),A.sig(9.9999,3),A.sci(9.9999e-5,3),A.sci(0.0099999,3),A.sig(-0.00123456,2),A.fmt(NaN,2),A.sig(0)],[f,g,h,q,lang==='en'?'-0.0012':'-0,0012','—','0']);
  }
  s.lang='es'; const [,t]=ms(()=>{ let n=0; for(const x of xs) n+=A.fmt(x,3).length+A.sig(x,3).length+A.sci(x,3).length; return n; });
  assert.ok(t<1500,`30 000 llamadas: ${t.toFixed(0)} ms`);
});

// pozo único con datos (t en min, s en m) en el método mk; m: estado inicial del ajuste del método (p. ej. el tramo)
function well(mk,txt,{Q='1000',Qu='1',r='30',m}={}){
  const k=A.method(mk), ds=A.example(0); Object.assign(ds,{Q,Qu,Tu:'1440',D:'',Dp:'',act:0}); ds.obs=[{name:'P',r,txt,off:[],m:m?{[mk]:m}:{}}];
  k.draw(800,500); return {k,ds,ob:ds.obs[0]};
}
const bads=r=>[...r.calc.matchAll(/<p class="bad">([^<]*)/g)].map(x=>x[1]), autoNote=r=>r.calcT.find(l=>/^(Ajuste automático|Automatic fit)/.test(l));

test('errores estándar: sin ± cuando la matriz de covarianza es singular (también tras recargar), con aviso; residuos en s′ en los métodos corregidos',()=>{
  const s=A.st(); s.lang='es'; Object.assign(s.opt,{res:'s',fix:false,view:'abaco'});
  // Walton sobre el tramo estacionario (30 a 3200 min) de un ensayo de Hantush (T = 500 m²/d, S = 10⁻⁴, r = 30 m, L = 60 m, Q = 1000 m³/d,
  // al mm): la columna de B del jacobiano es 0 y lm da se = NaN, que al guardar queda null; tras recargar se leía '± 0' en T y en S
  const rows=Array.from({length:40},(_,i)=>{ const t=0.1*10**(i/39*4.5); return t.toPrecision(5)+'\t'+C.sHantush(1000,500,1e-4,60,30,t/1440).toFixed(3); });
  const w=well('walton',rows.join('\n'),{m:{rg:[30,3200]}}); assert.ok(w.ob.m.walton.auto&&!w.ob.m.walton.cov);
  const SE0='Los puntos seleccionados no determinan todos los parámetros';
  for(const when of ['al ajustar','tras recargar']){
    if(when==='tras recargar') w.ob.m.walton=JSON.parse(JSON.stringify(w.ob.m.walton));
    const r=w.k.res(); assert.ok(!r.lines.slice(0,2).some(l=>l[1].includes('±')),`${when}: ${r.lines[0][1]} ; ${r.lines[1][1]}`);
    assert.equal(autoNote(r),'Ajuste automático (residuos en descenso s).',when); assert.ok(bads(r).some(b=>b.startsWith(SE0)),when);
  }
  // datos degenerados: cuatro lecturas a t = 5 min en Theis (antes '±— m²/d en T y ±— en S'), Walton con solo dos tiempos (antes
  // '420 ± 0 m²/d' y '0,0276 ± 0', varianzas negativas recortadas a 0) y un mismo descenso en todas las lecturas (B en su cota: S
  // de 10⁻²¹ con un error de 10⁻²³)
  for(const [mk,txt,uS] of [['theis','5\t0,5\n5\t0,6\n5\t0,7\n5\t0,8',false],['walton','1\t0,2\n1\t0,25\n10\t0,5\n10\t0,55',false],['theis','1\t0,5\n2\t0,5\n5\t0,5\n10\t0,5\n20\t0,5',true]]){
    const r=well(mk,txt).k.res(), n=autoNote(r); assert.ok(!/±(—|0 )/.test(n)&&!r.lines.slice(0,2).some(l=>/± (0|—)( |$)/.test(l[1])),`${mk}: ${n} | ${r.lines[0][1]} ; ${r.lines[1][1]}`);
    if(uS){ assert.equal(r.lines[1][1],'—'); assert.ok(bads(r).some(b=>b.startsWith('S queda en su cota'))); assert.ok(n.endsWith('S no queda determinado.')); }
    else assert.ok(bads(r).some(b=>b.startsWith(SE0))&&n==='Ajuste automático (residuos en descenso s).',`${mk}: ${n}`);
  }
  // Theis corregido (ejemplo, D > 0): se ajustan los descensos corregidos s′, también en la nota (antes 'residuos en descenso s')
  for(const [lang,res,txt] of [['es','s','residuos en descenso s′'],['en','s','residuals in drawdown s′'],['pt','s','resíduos no rebaixamento s′'],['es','log','residuos en log s′']]){
    Object.assign(s,{lang}); s.opt.res=res; const k=A.method('theisL'), ds=A.example(0); ds.obs.forEach(o=>o.m={}); k.draw(800,500);
    assert.ok(autoNote(k.res()).includes(`(${txt})`),autoNote(k.res()));
  }
  s.lang='es'; s.opt.res='s'; const k=A.method('theis'); A.example(0).obs.forEach(o=>o.m={}); k.draw(800,500); assert.ok(autoNote(k.res()).startsWith('Ajuste automático (residuos en descenso s):'));
});

test('Boulton sobre datos sin drenaje diferido con ruido: S no se da cuando no queda determinado (r/B en la cota superior o error de más de un factor 10)',()=>{
  // series de Theis (T = 480 m²/d, S = 1,13·10⁻⁴, Q = 9,12 L/s, r = 30 m) con ±3 mm de ruido uniforme, de la verificación e2e (6 y 12):
  // Boulton daba S = 5,63·10⁻⁵ ± 3,8·10⁻⁷ (r/B en 3: solo se fija S + Sy) y 1,16·10⁻⁸ (error de ln S de 7,8·10⁴); Theis da 1,13·10⁻⁴
  const s=A.st(); s.lang='es'; Object.assign(s.opt,{res:'s',fix:false,view:'abaco'});
  const t=[0.5,1,1.5,2,3,4,5,7,10,15,20,30,45,60,90,120,180,240,360,480,720];
  const d6=[0.189,0.273,0.322,0.355,0.410,0.445,0.472,0.517,0.560,0.618,0.654,0.706,0.758,0.797,0.847,0.884,0.942,0.978,1.030,1.070,1.120];
  const d12=[0.191,0.272,0.321,0.357,0.409,0.443,0.473,0.514,0.561,0.618,0.652,0.703,0.761,0.795,0.848,0.885,0.942,0.977,1.028,1.070,1.122];
  for(const [d,why] of [[d6,'r/B'],[d12,'se']]){
    const txt=t.map((x,i)=>x+'\t'+d[i]).join('\n'), th=well('theis',txt,{Q:'9.12',Qu:'86.4'}).k.res(); rel(+th.lines[1][1].split(' ')[0].replace(',','.').replace('·10⁻⁴','e-4'),1.13e-4,0.01,'Theis S');
    const b=well('boulton',txt,{Q:'9.12',Qu:'86.4'}), r=b.k.res(), m=b.ob.m.boulton, T=9.12*86.4/(4*Math.PI*m.A), S=4*T*m.B/900;
    assert.equal(r.cells[1][1],'—',why); assert.equal(r.lines[1][1],'—',why); assert.ok(autoNote(r).endsWith('en T; S no queda determinado.'),autoNote(r));
    if(why==='r/B'){ assert.ok(m.sh[0]>2.99); rel(S*(1+m.sh[1]),1.13e-4,0.01,'S + Sy');
      assert.ok(bads(r).includes(`Con r/B en el límite superior del ábaco los datos solo fijan S + Sy = ${A.sci(S*(1+m.sh[1]),3)}: S (${A.sci(S,3)}) no queda determinado; compare con Theis.`),bads(r).join(' | ')); }
    else { assert.ok(m.seS>Math.LN10); assert.ok(bads(r).includes(`S queda muy incierto (${A.sci(S,3)}, con un error estándar de más de un factor 10): estos datos no lo determinan.`)); }
  }
});

test('toque sobre un punto en el ábaco: el gráfico con el ajuste rehecho es el de un dibujo normal, no el marco congelado al presionar',()=>{
  // Theis (ejemplo, línea 27 con el descenso ×5) y De Glee (línea 2 ×4): al excluir el punto anómalo se rehace el ajuste y los datos se
  // mueven, pero el dibujo del toque usaba los rangos de 1/u y W congelados en pointerdown (puntos fuera del gráfico hasta otro dibujo)
  const U=loadApp(); U.els.plot.clientWidth=800; U.els.plot.clientHeight=500;
  const ptr=(type,x,y)=>U.fire('plot',type,{clientX:x,clientY:y,pointerId:1}), nz=x=>x.replace(/cp\d+/g,'cp'); // el id del recorte cambia en cada dibujo
  const s=U.st(); s.lang='es'; Object.assign(s.opt,{res:'s',fix:false,view:'abaco',deriv:false});
  for(const [mk,line,f] of [['theis',26,5],['deglee',1,4]]){
    U.method(mk); const ds=U.example(0), o=ds.obs?U.obsOf(ds):ds; (ds.obs||[ds]).forEach(x=>x.m={});
    const L=o.txt.split('\n'), c=L[line].split('\t'); c[1]=String(U.num(c[1])*f).replace('.',','); L[line]=c.join('\t'); o.txt=L.join('\n'); o.off=[];
    U.draw(); const before=nz(U.els.plot.innerHTML), p=U.K[U.METHODS[mk].kind].draw(800,500).geo.picks[line];
    ptr('pointerdown',p.px,p.py); ptr('pointerup',p.px,p.py); assert.deepEqual(o.off,[line],mk);
    const tapped=nz(U.els.plot.innerHTML); U.draw(); assert.notEqual(tapped,before,mk); assert.equal(tapped,nz(U.els.plot.innerHTML),mk);
  }
});

test('textos: T con la constante que se usa (ln 10 = 2,3026), r/L con 4 cifras y descensos del pozo imagen con 3 decimales, y sin Stehfest',()=>{
  // la aritmética mostrada debe salir de los números mostrados, con el redondeo de los datos mostrados (aritmética de intervalos); con
  // 2,303 no salía: '2,303 · 4060,8 / (4π · 0,7528) = 988' (da 988,5 a 988,7) y 'Δs/2,303 = 0,0999' con Δs = 0,2299 (da 0,0998)
  const U=loadApp(), s=U.st(); s.lang='es'; Object.assign(s.opt,{view:'abaco',fix:false,deriv:true,lg:'10'});
  const n=x=>+x.replace(',','.'), h=x=>0.5*10**-((x.split(',')[1]||'').length), hit=(lo,hi,x)=>hi>=n(x)-h(x)&&lo<=n(x)+h(x);
  const Teq=(id,l)=>{ const m=l.match(/^T = ([\d,]+)·Q\/\((\d)·pi·d\S*\) = \1·([\d,]+)\/\(\d·pi·([\d,]+)\) = ([\d,]+) m²\/d/); if(!m) return 0;
    const c=n(m[1]), k=+m[2]*Math.PI; assert.equal(m[1],'2,3026',id); assert.ok(hit(c*(n(m[3])-h(m[3]))/(k*(n(m[4])+h(m[4]))),c*(n(m[3])+h(m[3]))/(k*(n(m[4])-h(m[4]))),m[5]),`${id}: ${l}`); return 1; };
  let nT=0, nD=0;
  for(const ulim of ['0.01','0.05']) for(const mk of ['jacob','jacobL']){ s.opt.ulim=ulim;
    U.EXAMPLES[U.METHODS[mk].ds].forEach((e,i)=>{ const k=U.method(mk), ds=U.example(i); ds.obs.forEach((ob,j)=>{ ds.act=j; ob.m={}; k.draw(800,500); const r=k.res(); if(!r) return;
      nT+=Teq(`${mk} ${i} ${ob.name} ${ulim}`,r.calcT[0]); const d=r.calc.match(/Pendiente Δs′? = ([\d,]+) m/), v=r.calc.match(/Δs′?\/([\d,]+) = ([\d,]+) m/);
      if(d&&v){ nD++; assert.equal(v[1],'2,3026'); assert.ok(hit((n(d[1])-h(d[1]))/n(v[1]),(n(d[1])+h(d[1]))/n(v[1]),v[2]),`${mk} ${i} ${ob.name}: ${d[0]}, ${v[0]}`); } }); }); }
  for(const origin of [true,false]){ s.opt.origin=origin; U.EXAMPLES[U.METHODS.recline.ds].forEach((e,i)=>{ const k=U.method('recline'), ds=U.example(i); ds.off=[]; ds.m={}; k.draw(800,500); const r=k.res(); if(r) r.calcT.forEach(l=>{ nT+=Teq(`recline ${i} ${origin}`,l); }); }); }
  for(const mk of ['thiem','hj']) U.EXAMPLES[U.METHODS[mk].ds].forEach((e,i)=>{ const k=U.method(mk), ds=U.example(i); ds.off=[]; ds.m={}; k.draw(800,500); const r=k.res(); if(r) r.calcT.forEach(l=>{ nT+=Teq(`${mk} ${i}`,l); }); });
  assert.ok(nT>=15&&nD>=4,`${nT} T, ${nD} derivadas`);
  // L = r/(r/L) y sᵢ = s_obs − s_recta con los números mostrados (antes '90/0,111 = 807 m', que da 811, y '2,41 − 1,81 = 0,606')
  for(const res of ['s','log']){ s.opt.res=res; U.EXAMPLES[U.METHODS.walton.ds].forEach((e,i)=>{ const k=U.method('walton'), ds=U.example(i); ds.obs.forEach((ob,j)=>{ ds.act=j; ob.m={}; k.draw(800,500); const r=k.res();
    const m=r&&r.calc.match(/Curva r\/L = ([\d,]+): L = r\/\(r\/L\) = ([\d,]+) m/); if(m) assert.ok(Math.abs(n(ob.r)/n(m[1])-n(m[2]))<=10**(Math.floor(Math.log10(n(m[2])))-2),m[0]); }); }); }
  const k=U.method('imgdist'), ds=U.example(0); ds.obs.forEach(ob=>ob.m={}); k.draw(800,500);
  const m=k.res().calc.match(/descenso observado ([\d,]+) m, recta de Jacob ([\d,]+) m; efecto del pozo imagen sᵢ = ([\d,]+) m/);
  assert.ok(m&&m[1].split(',')[1].length===3&&Math.abs(n(m[1])-n(m[2])-n(m[3]))<=1e-3*1.0001,m&&m[0]);
  // la función de Boulton se invierte con Talbot (y la J de Goldstein para u ≥ 3), no con Stehfest: pie de página, ecuaciones y explicación
  assert.ok(!Object.values(U.I18N).flat().some(t=>/Stehfest/.test(t)));
  assert.deepEqual(U.I18N['e.laplace'],['Solución en el espacio de Laplace (se invierte con Talbot; para u ≥ 3 se usa la forma real con la función J de Goldstein)','Laplace-space solution (inverted with Talbot; for u ≥ 3 the real form with Goldstein’s J function is used)','Solução no espaço de Laplace (invertida com Talbot; para u ≥ 3 usa-se a forma real com a função J de Goldstein)']);
  assert.ok(U.I18N['ft.note'][0].endsWith('W(u, r/L) por serie (r/L ≤ 1) o por cuadratura de Gauss-Legendre (r/L > 1) y la función de Boulton por inversión de Laplace (Talbot) o, para u ≥ 3, con la función J de Goldstein.'));
  assert.ok(U.I18N['x.boulton'][1].endsWith('In the classic method early data are matched to an A curve and late data to the B curve with the same r/B; here the full solution is fitted, giving T, S, Sy and the drainage factor B.'));
});

test('presentación: valores con ≥/≤ largos en letra chica y título corto del eje de s′ en gráficos angostos',()=>{
  // Walton y Boulton sobre series de Theis con ruido (e2e): '≥ 1874208 d' y '≤ 0,0000563' tienen 11 caracteres y quedaban con la
  // letra grande sin cortes, más anchos que la tarjeta (160 y 171 px en 142 px a 1280 px de ancho)
  const s=A.st(); s.lang='es'; Object.assign(s.opt,{res:'s',fix:false,view:'abaco'});
  const t=[0.5,1,1.5,2,3,4,5,7,10,15,20,30,45,60,90,120,180,240,360,480,720];
  const w3=[0.188,0.273,0.323,0.354,0.410,0.446,0.474,0.518,0.560,0.615,0.655,0.707,0.757,0.795,0.846,0.884,0.939,0.979,1.032,1.070,1.119];
  const b6=[0.189,0.273,0.322,0.355,0.410,0.445,0.472,0.517,0.560,0.618,0.654,0.706,0.758,0.797,0.847,0.884,0.942,0.978,1.030,1.070,1.120];
  let n=0;
  for(const [mk,d] of [['walton',w3],['boulton',b6]]){
    well(mk,t.map((x,i)=>x+'\t'+d[i]).join('\n'),{Q:'9.12',Qu:'86.4'}); A.info();
    for(const [,cls,v] of A.els.readout.innerHTML.matchAll(/<b class="([^"]*)">(.*?)<\/b><\/div>/g)){ const x=v.replace(/<[^>]+>/g,'');
      if(/^[≥≤]/.test(x)&&x.length>9){ n++; assert.equal(cls,'big long',`${mk}: ${x}`); } else if(x.length<=9) assert.equal(cls,'big',`${mk}: ${x}`); }
  }
  assert.ok(n>=2,`${n} valores con ≥/≤ de más de 9 caracteres`);
  // Theis y Jacob corregidos en la vista de datos a 360 px: 'Descenso corregido s′ (m)' tapaba la marca 0,01; en los angostos va 's′ (m)'
  for(const mk of ['theisL','jacobL']){ s.opt.view='data'; const k=A.method(mk), ds=A.example(0); ds.obs.forEach(o=>o.m={});
    const yt=W=>k.draw(W,W<520?560:500).svg.match(/rotate\(-90\)" text-anchor="middle">([^<]*)</)[1];
    assert.equal(yt(360),'s′ (m)',mk); assert.equal(yt(800),'Descenso corregido s′ (m)',mk); }
  const k=A.method('theis'), ds=A.example(0); ds.obs.forEach(o=>o.m={}); assert.match(k.draw(360,560).svg,/rotate\(-90\)" text-anchor="middle">Descenso s \(m\)</);
  s.opt.view='abaco';
});

test('Boulton: el ajuste rehecho tras mover el tramo y volver no queda en un mínimo equivocado (es el de un ajuste nuevo)',()=>{
  // serie mb5 del estudio de W2 (T = 2036 m²/d, S = 2,13·10⁻⁴, r/B = 0,402, Sy/S = 139,5; t en d, residuos en log s): dos toques, la barra
  // izquierda a 0,00479 d, la derecha a 0,422 d y la izquierda de vuelta a 0,000798 d. Antes el ajuste seguía el mínimo de la selección
  // corta (Sy/S grande) y terminaba en Sy/S = 9807 y S = 2,99·10⁻⁶, con un objetivo 10 veces el de un ajuste nuevo de la misma selección
  // (T = 2021 m²/d, S = 2,11·10⁻⁴, Sy/S = 143,8)
  const t=[0.0007988357961737128,0.0012500797231883775,0.00195622094279174,0.0030612450598403425,0.004790471828311556,0.007496498937279961,0.01173109838252549,0.018357725441154507,
    0.02872758137250063,0.044955129880281296,0.07034924647320014,0.11008791416077866,0.1722740391951163,0.2695876727871917,0.42187153478476197,0.6601770400760933];
  const d=[0.009182096725363163,0.009329980006935044,0.009426772219726856,0.009512943283837451,0.009630410570419554,0.009788764360284035,0.010078851841950844,0.010427654832389291,
    0.011010481459960789,0.011859600449101624,0.01295649337281164,0.014380055392582077,0.016038862320335443,0.017767604805882603,0.0197210028385402,0.021481155272443403];
  const s=A.st(); s.lang='es'; Object.assign(s.opt,{res:'log',fix:false,view:'data'}); A.method('boulton'); const ds=A.example(0), Q=107.48469304945868, r=24.519603146528834;
  Object.assign(ds,{Q:String(Q),Qu:'1',Tu:'1',D:'',Dp:'',act:0}); ds.obs=[{name:'P',r:String(r),txt:t.map((x,i)=>x+'\t'+d[i]).join('\n'),off:[],m:{}}]; const ob=ds.obs[0];
  let m=A.ensureType(ds,ob);
  for(const f of [()=>{ ob.off=[6]; },()=>{ ob.off=[6,15]; },()=>{ m.rg[0]=0.004785681356483244; },()=>{ m.rg[1]=0.4222934063195467; },()=>{ m.rg[0]=0.0007980369603775391; }]){ f(); m=A.ensureType(ds,ob); }
  const T=Q/(4*Math.PI*m.A), S=4*T*m.B/r**2; rel(T,2021,0.002,'T'); rel(S,2.11e-4,0.01,'S'); rel(m.sh[1],143.8,0.01,'Sy/S');
  const m2={rg:m.rg.slice(),sh:[0.2,100]}; A.fitTypeNow(ds,ob,m2,true); rel(m.B,m2.B,1e-4,'B como un ajuste nuevo'); rel(m.sh[1],m2.sh[1],1e-3,'Sy/S como un ajuste nuevo');
});
