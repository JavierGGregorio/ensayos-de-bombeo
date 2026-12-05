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
  s.lang='en'; assert.equal(A.sci(9.9999e-5),'1.00·10⁻⁴'); s.lang='es';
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

test('sci en un resultado: el simulador muestra S = 9,9999·10⁻⁵ como 1,00·10⁻⁴',()=>{
  const s=A.st(); s.lang='es'; const k=A.method('sim'), ds=A.example(0); ds.S='9,9999e-5';
  const r=k.res(); assert.ok(r.calc.includes('S = 1,00·10⁻⁴')&&r.calcT[0].includes('S = 1,00·10⁻⁴'),r.calcT[0]);
});
