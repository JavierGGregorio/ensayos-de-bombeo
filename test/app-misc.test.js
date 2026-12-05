// Pruebas de la interfaz (app.js cargado sin navegador): formato científico, pozo imagen, ensayo escalonado y simulador.
// Ejecutar con: node --test test/
const test=require('node:test');
const assert=require('node:assert/strict');
const {loadApp}=require('./helpers/load-app.js');

const A=loadApp();
const near=(a,b,rel,msg)=>assert.ok(Math.abs(a-b)<=rel*Math.abs(b),`${msg}: ${a} vs ${b}`);

test('sci: la mantisa redondeada nunca llega a 10 (9,9999·10⁻⁵ se muestra 1,00·10⁻⁴, no 10,00·10⁻⁵)',()=>{
  const s=A.st(); s.lang='es';
  // antes: 10,00·10⁻⁵, 10,00·10⁻⁸, 10,00·10⁻⁴, -10,00·10⁻⁵, 10,00·10⁴, 10,00·10⁻³ y 10,0·10⁻⁵
  for(const [x,n,v] of [[9.9999e-5,3,'1,00·10⁻⁴'],[9.996e-8,3,'1,00·10⁻⁷'],[9.9951e-4,3,'1,00·10⁻³'],[-9.9999e-5,3,'-1,00·10⁻⁴'],[99999,3,'1,00·10⁵'],
    [0.0099999,3,'0,0100'],[9.96e-5,2,'1,0·10⁻⁴'],[9.99951e-6,4,'1,000·10⁻⁵'],[9.9999,3,'10,0'],
    // sin cambios
    [1.866e-4,3,'1,87·10⁻⁴'],[-1.709e-8,3,'-1,71·10⁻⁸'],[3.0367e-3,3,'3,04·10⁻³'],[1.5e-7,3,'1,50·10⁻⁷'],[9.94e-5,2,'9,9·10⁻⁵'],[1e-5,3,'1,00·10⁻⁵'],[0.0123,3,'0,0123']])
    assert.equal(A.sci(x,n),v,`sci(${x}, ${n})`);
  // empates decimales: fmt redondea el decimal más corto (9,995 → 10,00) aunque el binario quede debajo (toFixed da 9,99); antes: 10,00·10⁻⁷,
  // 10,0·10⁻⁶, 10,000·10⁻⁵, 10,00·10⁴, 10,00, 0,1000, 1,000 y -10,00·10⁻⁷
  for(const [x,n,v] of [[9.995e-7,3,'1,00·10⁻⁶'],[9.95e-6,2,'1,0·10⁻⁵'],[9.9995e-5,4,'1,000·10⁻⁴'],[99950,3,'1,00·10⁵'],[9.995,3,'10,0'],[0.09995,3,'0,100'],
    [0.9995,3,'1,00'],[-9.995e-7,3,'-1,00·10⁻⁶'],[999.5,3,'1000']])
    assert.equal(A.sci(x,n),v,`sci(${x}, ${n})`);
  // entre 1000 y 10000 el número va entero, como en sig y en la base, salvo que el redondeo llegue a 10000 (la versión anterior pasaba a 1,0·10⁴ desde 9950 con n = 2)
  for(const [x,n,v] of [[9956.36,2,'9956'],[-9995.65,3,'-9996'],[9999.4,4,'9999'],[9940,2,'9940'],[9999.6,3,'1,00·10⁴'],[-9999.5,2,'-1,0·10⁴'],[1234.5,3,'1235']])
    assert.equal(A.sci(x,n),v,`sci(${x}, ${n})`);
  for(const lang of ['es','en','pt']){ s.lang=lang;
    for(let e=-12;e<=8;e++) for(const n of [2,3,4]) for(const sg of [1,-1]){
      const x=sg*+('9.'+'9'.repeat(n-1)+'5e'+e), t=A.sci(x,n), m=t.match(/^-?(\d+)(?:[,.](\d+))?(?:·10([⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+))?$/), dig=t.replace(/·10.*/,'').replace(/\D/g,'').replace(/^0+/,'');
      assert.ok(m&&(m[3]?m[1]==='1'&&dig.length===n:dig.length===Math.max(n,m[1].replace(/^0+/,'').length)),`${lang}: sci(${x}, ${n}) = ${t}`);
    }
  }
  s.lang='en'; assert.equal(A.sci(9.9999e-5),'1.00·10⁻⁴'); assert.equal(A.sci(9.995e-7),'1.00·10⁻⁶'); s.lang='es';
  // barrido cerca de las potencias de 10: mantisa en [1, 10), n cifras y valor mostrado a media unidad de la última cifra
  let r=7; const R=()=>{ r=(r*16807)%2147483647; return r/2147483647; };
  for(let i=0;i<20000;i++){
    const e=Math.floor(R()*30)-15, n=2+Math.floor(R()*3), x=(R()<0.5?-1:1)*10**e*(1-R()*10**(-n-R()*3)), t=A.sci(x,n);
    const m=t.match(/^-?(\d+)(?:,(\d+))?(?:·10([⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+))?$/); assert.ok(m,`sci(${x}, ${n}) = ${t}`);
    const ex=m[3]?+[...m[3]].map(c=>'-0123456789'['⁻⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)]).join(''):0, dec=(m[2]||'').length;
    if(m[3]){ assert.ok(+m[1]>=1&&+m[1]<10,`mantisa de sci(${x}, ${n}) = ${t}`); assert.equal(1+dec,n,`cifras de sci(${x}, ${n}) = ${t}`); }
    assert.ok(Math.abs(A.num(t)-x)<=0.5000001*10**(ex-dec),`sci(${x}, ${n}) = ${t} no redondea x`);
  }
});

test('sci en un resultado: el simulador muestra S = 9,9999·10⁻⁵ como 1,00·10⁻⁴ y S = 9,995·10⁻⁷ como 1,00·10⁻⁶',()=>{
  const s=A.st(); s.lang='es'; const k=A.method('sim'), ds=A.example(0); ds.S='9,9999e-5';
  let r=k.res(); assert.ok(r.calc.includes('S = 1,00·10⁻⁴')&&r.calcT[0].includes('S = 1,00·10⁻⁴'),r.calcT[0]);
  ds.S='9,995e-7'; r=k.res(); assert.ok(r.calc.includes('S = 1,00·10⁻⁶')&&r.calcT[0].includes('S = 1,00·10⁻⁶'),r.calcT[0]); // antes: 10,00·10⁻⁷
});

/* ---------- Pozo imagen ---------- */

// Ejemplo 15 con el tramo por defecto [0,1204; 0,9575] d, u < 0,01 y derivada; referencias independientes con mpmath: recta de Jacob por
// mínimos cuadrados en log t, s(t*) por interpolación logarítmica, u′ = E1⁻¹(4πT·|sᵢ|/Q) por findroot y Bourdet con L = 0,2 en ln t
const img=()=>{ const s=A.st(); s.lang='es'; s.opt.ulim='0.01'; s.opt.deriv=true; const k=A.method('imgdist'), ds=A.example(0), o=A.obsOf(ds), g=k.draw(900,600); return {k,ds,o,m:o.m.imgdist,g,P:A.tpts(ds,o,false)}; };

test('pozo imagen: r′ en el ejemplo 15 con t* = 40 d y con la lectura de 40 d excluida (t* pasa a 30 d)',()=>{
  const {k,ds,o,m,P}=img(); let c=k.calc(ds,o,m);
  near(c.T,527.243817796576,1e-10,'T'); near(c.S,0.116398657294736,1e-10,'S'); assert.equal(c.ts,40);
  near(c.si,0.606238457117,1e-9,'sᵢ en 40 d'); near(c.up,0.0357528381138,1e-9,'u′'); near(c.ri,160.970767711223,1e-9,'r′ con t* = 40 d');
  assert.equal(k.res().cells[2][1],'161 <small>m</small>');
  o.off=[P.find(p=>p.t===40).i]; k.draw(900,600); c=k.calc(ds,o,m);
  assert.equal(c.ts,30,'t* efectivo: la última lectura incluida'); assert.equal(m.ts,40,'m.ts no cambia');
  near(c.si,0.540763490268,1e-9,'sᵢ en 30 d'); near(c.ri,163.11740180708,1e-9,'r′ con la lectura de 40 d excluida'); // con s congelada en 40 d: 212,5 m
});

test('pozo imagen: la derivada de Bourdet usa solo las lecturas incluidas',()=>{
  const {k,o,g,P}=img(), dv=svg=>[...svg.matchAll(/<circle class="dv" cx="([^"]+)" cy="([^"]+)" r="3.2"/g)].map(m=>[+m[1],+m[2]]); // (la leyenda usa r = 3,4)
  assert.equal(dv(g.svg).length,26,'26 lecturas interiores');
  o.off=[P.find(p=>p.t===5).i]; const g2=k.draw(900,600), d=dv(g2.svg), F=g2.geo.F;
  assert.equal(d.length,25,'con una lectura excluida, un marcador menos'); assert.ok(!d.some(([x])=>Math.abs(x-F.X(5))<1e-6),'sin marcador en la lectura excluida');
  // sus vecinas toman como punto siguiente la lectura de 6 d (con la de 5 d: 0,353314 y 0,354896)
  for(const [t,v] of [[2.5,0.353026040527584],[3,0.349613398369909]]){ const q=d.find(([x])=>Math.abs(x-F.X(t))<1e-6); assert.ok(q,`marcador en ${t} d`); near(q[1],F.Y(v),1e-9,`derivada en ${t} d`); }
});

test('pozo imagen: la barra derecha del tramo no lo invierte aunque la última lectura incluida quede antes de su inicio',()=>{
  const {k,o,m,P}=img(); o.off=P.filter(p=>p.t>0.1).map(p=>p.i);
  k.draw(900,600).geo.handles[1].set(50);
  assert.ok(m.rg[1]>m.rg[0],`rg = ${m.rg}`); near(m.rg[1],m.rg[0]*1.02,1e-12,'rg[1] = rg[0]·1,02'); // antes: [0,1204; 0,0784]
  o.off=[]; k.draw(900,600).geo.handles[1].set(50); near(m.rg[1],40/1.02,1e-12,'con todas las lecturas se detiene antes de t*');
});

test('pozo imagen: sin lecturas incluidas después del tramo no se informa «sin borde» sino que falta una lectura posterior',()=>{
  const {k,ds,o,m,P}=img(); o.off=P.filter(p=>p.t>0.7).map(p=>p.i);
  const g=k.draw(900,600), c=k.calc(ds,o,m), r=k.res();
  assert.equal(c.ts,0.7); assert.equal(c.after,false); assert.equal(c.none,true);
  assert.deepEqual(r.cells.slice(2).map(x=>x[1]),['—','—'],'r′ y borde sin valor (antes: «Sin borde»)');
  assert.ok(r.calcT.includes('Ninguna lectura incluida queda después del tramo de Jacob, que termina en 0,957 d: sin ellas no se puede medir el efecto del borde. Incluya lecturas posteriores o corra el tramo hacia tiempos menores.'),r.calcT.join(' | '));
  assert.ok(!r.calcT.some(t=>/casi nula|sᵢ =/.test(t)),'ni sᵢ ni «no se detecta efecto de borde»'); assert.ok(!g.svg.includes('>sᵢ<'),'sin la marca de sᵢ');
  o.off=P.filter(p=>p.t>1).map(p=>p.i); k.draw(900,600); const c2=k.calc(ds,o,m);
  assert.equal(c2.after,true); assert.equal(c2.ts,1); assert.equal(k.res().cells[3][1],'Barrera impermeable');
});

test('pozo imagen: un t* que quedó dentro del tramo («incluir todos», o fijado con las lecturas tardías excluidas) vuelve a la última lectura',()=>{
  const {k,ds,o,m,P}=img(), fresh=k.res(), inc=()=>A.fire('side','click',{target:{closest:()=>({dataset:{act:'inc'}})}});
  // tramo temprano [0,012; 0,04] d con t* = 0,3 d y una lectura excluida; «incluir todos» vuelve al tramo [0,1204; 0,9575] d, que deja ese t* adentro
  let g=k.draw(900,600); g.geo.handles[0].set(0.012); g=k.draw(900,600); g.geo.handles[1].set(0.04); g=k.draw(900,600); g.geo.handles[2].set(0.3);
  assert.equal(m.ts,0.3); g=k.draw(900,600); g.geo.picks[P.findIndex(p=>p.t===0.2)].toggle(); inc(); g=k.draw(900,600);
  // antes: t* = 0,3 d, «—» en r′ y en el borde, y la nota de que ninguna lectura incluida queda después del tramo (había 13)
  assert.deepEqual(o.off,[]); assert.equal(k.calc(ds,o,m).ts,40); assert.deepEqual(k.res(),fresh,'lo mismo que con el ejemplo recién cargado');
  assert.equal(g.geo.handles[2].px,g.geo.F.X(40),'la barra de t* en la última lectura');
  // con las lecturas posteriores a 0,7 d excluidas la barra de t* se detiene en 0,7 d, dentro del tramo: ahí la nota es cierta
  o.off=P.filter(p=>p.t>0.7).map(p=>p.i); k.draw(900,600).geo.handles[2].set(30); assert.equal(m.ts,0.7);
  g=k.draw(900,600); let c=k.calc(ds,o,m), r=k.res(); assert.deepEqual([c.ts,c.after],[0.7,false]); assert.match(r.calcT[1],/^Ninguna lectura incluida queda después del tramo/);
  // al volver a incluirlas una por una, t* pasa a la última (antes quedaba en 0,7 d con la misma nota, falsa)
  for(const p of P.filter(p=>p.t>0.7)) k.draw(900,600).geo.picks[P.indexOf(p)].toggle();
  g=k.draw(900,600); c=k.calc(ds,o,m); r=k.res(); assert.deepEqual(o.off,[]);
  assert.deepEqual([c.ts,c.after],[40,true]); near(c.ri,160.970767711223,1e-9,'r′ con t* = 40 d'); assert.deepEqual(r.cells.slice(2).map(x=>x[1]),['161 <small>m</small>','Barrera impermeable']);
  assert.ok(!r.calcT.some(t=>t.startsWith('Ninguna lectura')),r.calcT[1]);
});

test('pozo imagen: el aviso de que ningún tramo sirve sugiere un límite de u mayor solo si las opciones lo tienen',()=>{
  let {k}=img(); assert.match(k.res().calcT[0],/ningún tramo .* Puede aceptar un límite de u mayor \(Opciones: validez de Jacob\)/,'ejemplo 15 con u < 0,01');
  // datos exactos de Theis con un borde de recarga a r′ = 40 m (r = 10 m, T = 500 m²/d, S = 1e-3) y el tramo 3,16e-4 a 1e-3 d:
  // el aviso sale también con u < 0,1, el mayor de los límites de las opciones
  const {ds,o}=img(), C=A.Core, Q=A.Qd(ds), ts=[]; for(let l=-6;l<=0.0001;l+=0.25) ts.push(+(10**l).toPrecision(4));
  o.r='10'; o.txt=ts.map(t=>[t,(C.sTheis(Q,500,1e-3,10,t)-C.sTheis(Q,500,1e-3,40,t)).toFixed(6)].join('\t')).join('\n');
  k.draw(900,600); Object.assign(o.m.imgdist,{rg:[3.162e-4,1e-3],ts:1});
  const s=A.st(); s.opt.ulim='0.05'; assert.match(k.res().calcT[0],/ningún tramo .* Puede aceptar un límite de u mayor/);
  s.opt.ulim='0.1'; const t=k.res().calcT[0];
  assert.match(t,/ningún tramo .* El límite de u ya es el mayor de las opciones: tome T, S y r′ como aproximados\.$/); assert.ok(!t.includes('límite de u mayor'),t);
  assert.match(k.opts(),/<option value="0\.1" selected>/,'la lista de opciones es la misma'); s.opt.ulim='0.01';
});

/* ---------- Ensayo escalonado ---------- */

test('escalonado: con B ≤ 0 un aviso explica por qué no hay eficiencia; las lecturas excluidas no entran',()=>{
  // superposición exacta de Jacob, s = Σ ΔQᵢ·(a + b·log10(t − tᵢ)) + C·Q² con a = −2e-3, b = 3e-4 y C = 1e-6 (t en min, Q en m³/d):
  // Hantush-Bierschenk da sw/Q = (a + b·log10 Δt) + C·Q, o sea B = a + 2b = −1,4e-3 d/m² con Δt = 100 min
  const s=A.st(); s.lang='es'; const k=A.method('hb'), ds=A.example(0), Qs=[1000,2000,3000,4000], rows=[];
  Qs.forEach((Q,n)=>{ for(let r=1;r<=120;r++){ const t=n*120+r; let v=1e-6*Q*Q; for(let i=0;i<=n;i++) v+=(Qs[i]-(i?Qs[i-1]:0))*(-2e-3+3e-4*Math.log10(t-i*120)); rows.push(t+'\t'+v.toFixed(7)); } });
  Object.assign(ds,{Qu:'1',Tu:'1440',Qs:Qs.join('\n'),dur:'120',dt:'100',tfit:'30',txt:rows.join('\n'),Qdes:'3000',off:[]});
  const c=A.stepCalc(ds); near(c.B,-1.4e-3,1e-6,'B'); near(c.C,1e-6,1e-6,'C');
  const r=k.res(), msg='B ≤ 0: la pérdida lineal (del acuífero y del pozo) no puede ser nula ni negativa; revise los caudales y los descensos de los primeros escalones. No se calcula la eficiencia.';
  assert.equal(r.cells.find(x=>x[0].startsWith('Eficiencia'))[1],'—');
  assert.ok(r.calcT.includes(msg)&&r.calc.includes(msg),'aviso de B ≤ 0 (antes la eficiencia salía «—» sin explicación)'); assert.ok(!r.calcT.some(t=>t.startsWith('C ≤ 0')),'sin el aviso de C ≤ 0');
  s.lang='en'; assert.ok(k.res().calcT.some(t=>t.startsWith('B ≤ 0: the linear loss')),'en inglés'); s.lang='es';
  // lecturas excluidas: sin las del escalón 2 desde t = 30 min (salvo una) no se puede extrapolar ese escalón
  ds.off=A.parse(ds.txt).filter(p=>p.a>=150&&p.a<240).map(p=>p.i); const c2=A.stepCalc(ds);
  assert.equal(c2.P.filter(p=>!p.on).length,90); assert.equal(c2.ok,false); assert.match(c2.err,/escalón 2 necesita al menos 2 lecturas/);
  // ejemplo 12 (B > 0): sin el aviso
  A.example(0); assert.ok(!k.res().calcT.some(t=>t.startsWith('B ≤ 0')));
});

/* ---------- Simulador ---------- */

test('simulador: los puntos de control de los CSV de los ejemplos 13 y 14 se pegan (antes no se leía ninguno), también con espacios en el nombre',()=>{
  const fs=require('fs'), path=require('path'), ex=f=>fs.readFileSync(path.join(__dirname,'..','examples',f),'utf8');
  // descensos de referencia con E1 de mpmath (superposición de Theis, con el pozo imagen de recarga en el ejemplo 14)
  for(const [e,n,ref] of [[0,'13',{a:1.0648212231,b1:1.0428891875,b2:1.0428891875,b3:1.0428891875,b4:1.0428891875}],[1,'14',{rw:0.659601505768,P10:0.254423529427}]]){
    const k=A.method('sim'), ds=A.example(e), tab=k.res();
    ds.pts=ex(`${n}_superposicion_${e+1}_puntos.csv`); ds.wells=ex(`${n}_superposicion_${e+1}_pozos.csv`);
    const d=A.simData(ds); assert.deepEqual(d.pts.map(p=>p.name),Object.keys(ref),`ejemplo ${n}: puntos leídos`);
    for(const p of d.pts) near(d.sAt(p.x,p.y),ref[p.name],1e-9,`ejemplo ${n}, ${p.name}`);
    assert.deepEqual(k.res(),tab,`ejemplo ${n}: los mismos resultados que con tabuladores`);
  }
  // separadores: CSV con o sin espacios (sin la coma en el nombre) y con una coma final, punto y coma, tabuladores y nombre con espacio
  const ds=A.example(0);
  for(const [l,p] of [['a, 40, 40',{name:'a',x:40,y:40}],['a,40,40,',{name:'a',x:40,y:40}],['b1;40;0',{name:'b1',x:40,y:0}],['Pozo 1\t40,5\t30',{name:'Pozo 1',x:40.5,y:30}],
    // CSV con espacios en el nombre: antes no daban punto, o el nombre quedaba con la coma ('Pozo 1,')
    ['Pozo 1,40,30',{name:'Pozo 1',x:40,y:30}],['Pozo 1,40.5,30',{name:'Pozo 1',x:40.5,y:30}],['Pozo 1, 40.5, 30',{name:'Pozo 1',x:40.5,y:30}],['"Pozo 1",40,30',{name:'Pozo 1',x:40,y:30}],
    ['Pozo 1, 40, 30',{name:'Pozo 1',x:40,y:30}],['Pozo 1 , 40 , 30,',{name:'Pozo 1',x:40,y:30}],
    // sin cambios: espacios con coma decimal y nombre con coma
    ['b1 40,5 30,2',{name:'b1',x:40.5,y:30.2}],['Pozo 1, norte 40 30',{name:'Pozo 1, norte',x:40,y:30}]]){
    ds.pts=l; assert.deepEqual(A.simData(ds).pts,[p],l);
  }
  ds.pts='nombre,x,y\nPozo 1,40,30\nP 10,60,0'; assert.deepEqual(A.simData(ds).pts.map(p=>[p.name,p.x,p.y]),[['Pozo 1',40,30],['P 10',60,0]],'CSV con encabezado');
  // comas como separador y como decimal en la misma línea: ambiguo, no se lee (como antes)
  ds.pts='Pozo 1,40,5,30,2'; assert.deepEqual(A.simData(ds).pts,[]);
});

/* ---------- Datos pegados ---------- */

test('datos: sin aviso mientras se escribe la última fila; aviso si el texto mezcla coma y punto decimales y se aplicó la regla de miles',()=>{
  const s=A.st(); s.lang='es';
  const leer=t=>{ if(A.els.msg) A.els.msg.textContent=''; const p=A.parse(t); return {p,m:A.els.msg?A.els.msg.textContent:''}; };
  // la fila que se está escribiendo al final del texto, sin fin de línea (antes avisaba msg.skip)
  for(const t of ['0,5\t0,12\n1\t.','0,5\t0,12\n,5','0,5\t0,12\n,5\t,','0,5\t0,12\n1\t1.20e-','0,5\t0,12\n100\t1.05e+','0,5\t0,12\n1\t1,5·','0,5\t0,12\n1\t1,5·10','0,5\t0,12\n1\t1,5·10⁻']){
    const {p,m}=leer(t); assert.deepEqual([p.length,p.skip,m],[1,[],''],JSON.stringify(t));
  }
  // una fila rota sigue avisando: en medio del texto, con fin de línea, con el primer valor inválido o con un valor imposible
  for(const t of ['0,5\t0,12\n1\t.\n2\t0,3','0,5\t0,12\n1\t1.20e-\n','0,5\t0,12\n1x\t5','0,5\t0,12\n1\t1.2.3']){
    const {p,m}=leer(t); assert.deepEqual(p.skip,[2],JSON.stringify(t)); assert.match(m,/^No se pudieron leer 1 línea\(s\) de datos/);
  }
  // regla de miles con el decimal opuesto en la fila: el valor no cambia, pero se avisa si en otra fila ese separador se lee como decimal
  let {p,m}=leer('1\t0,5\n0,5\t1.250\n2\t1.31'); assert.deepEqual(p.map(q=>q.b),[0.5,1250,1.31]); assert.deepEqual(p.mil,[2]);
  assert.equal(m,'En 1 línea(s) un número con un solo separador y tres cifras (como 1.250 o 1,250) se leyó como miles porque otro número de la línea usa el otro separador como decimal, pero en otras líneas del texto ese separador se lee como decimal: revise esos valores (la primera es la línea 2: «0,5 1.250»).');
  ({p,m}=leer('0.5\t1,440\n1\t0,5')); assert.deepEqual([p[0].b,p.mil],[1440,[1]]); assert.match(m,/línea 1: «0\.5 1,440»/);
  // la otra lectura también puede ser un número así sin la pista en su fila (1,375 junto a 1250 y 1420; 2,88 junto a 1440)
  ({p,m}=leer('0,5\t1.250\n1\t1.375\n1,5\t1.420')); assert.deepEqual([p.map(q=>q.b),p.mil],[[1250,1.375,1420],[1,3]]); assert.match(m,/^En 2 línea\(s\)/);
  ({p,m}=leer('1.440\t0,5\n2.880\t1\n')); assert.deepEqual([p.map(q=>q.a),p.mil],[[1440,2.88],[1]]);
  // datos coherentes, una sola fila sin otra pista, o esa pista solo en la última línea sin fin de línea (a medio escribir): sin aviso
  for(const t of ['1.440\t0,5\n2.880\t0,75','1,440\t0.5\n2,880\t0.75','0,5\t1.250','1440\t1,250\n2880\t0,5','0.5\t1.250\n1\t0.75','1.440\t0,5\n2.880\t1']){ ({p,m}=leer(t)); assert.deepEqual([p.mil,m],[[],''],t); }
});
