// Prueba de humo de la interfaz: cada método, con cada ejemplo, vista e idioma, se dibuja y da resultados sin
// errores ni valores no numéricos. Ejecutar con: node --test test/
const test=require('node:test');
const assert=require('node:assert/strict');
const {loadApp}=require('./helpers/load-app.js');

const A=loadApp();
const BAD=/NaN|undefined|Infinity|\[object /;

test('todos los métodos se dibujan con cada ejemplo, vista e idioma',()=>{
  let n=0;
  for(const lang of ['es','en','pt']) for(const mk of Object.keys(A.METHODS)){
    const key=A.METHODS[mk].ds;
    for(let e=0;e<A.EXAMPLES[key].length;e++) for(const view of ['abaco','data']){
      const s=A.st(); s.lang=lang; s.opt.view=view; const k=A.method(mk); A.example(e);
      const id=`${lang} ${mk} ejemplo ${e+1} ${view}`, t0=process.hrtime.bigint();
      const o=k.draw(800,500), o2=k.draw2?k.draw2(800,300):null, r=k.res(), h=A.methodHTML(mk);
      const ms=Number(process.hrtime.bigint()-t0)/1e6;
      assert.ok(o&&typeof o.svg==='string'&&o.svg.length>0,id);
      for(const [what,txt] of [['svg',o.svg],['svg2',o2?o2.svg:''],['resultados',r?JSON.stringify([r.cells,r.calc,r.lines,r.calcT]):''],['ecuaciones',h]])
        assert.ok(!BAD.test(txt),`${id}: ${what} contiene ${(txt.match(BAD)||[])[0]}`);
      assert.ok(ms<3000,`${id}: tardó ${ms.toFixed(0)} ms`);
      n++;
    }
  }
  assert.ok(n>100,'se probaron pocos casos: '+n);
});

test('pantalla angosta: los gráficos se dibujan sin errores',()=>{
  const s=A.st(); s.lang='es';
  for(const mk of Object.keys(A.METHODS)) for(const view of ['abaco','data']){
    s.opt.view=view; const k=A.method(mk); A.example(0);
    const o=k.draw(360,300);
    assert.ok(!BAD.test(o.svg),`${mk} ${view}`);
  }
});
