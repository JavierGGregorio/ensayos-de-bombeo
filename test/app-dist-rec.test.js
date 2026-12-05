// Pruebas de la interfaz de los métodos de distancia, De Glee y recuperación, con app.js cargado por test/helpers/load-app.js y los
// eventos reales (toques sobre el gráfico, botones y campos de la barra lateral). Las referencias son independientes: ajustes con
// scipy (k0, exp1 y la función de Hantush por cuadratura), sumas exactas o datos exactos. Ejecutar con: node --test test/
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('path'), {spawnSync}=require('child_process');
const {loadApp}=require('./helpers/load-app.js');
const PDF=require('../src/pdf.js');

const A=loadApp(); A.els.plot.clientWidth=800; A.els.plot.clientHeight=500;
const near=(a,b,rel,msg)=>assert.ok(Math.abs(a-b)<=rel*Math.abs(b),`${msg}: ${a} vs ${b}`);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const txt=h=>h.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
const tsv=rows=>rows.map(r=>r.map(v=>String(v).replace('.',',')).join('\t')).join('\n');
// toque sin arrastre sobre un punto del gráfico, botón de la barra lateral y cambio de un campo, por los manejadores de app.js
const tap=p=>{ A.fire('plot','pointerdown',{clientX:p.px,clientY:p.py,pointerId:1}); A.fire('plot','pointerup',{}); };
const click=act=>A.fire('side','click',{target:{closest:()=>({dataset:{act}})}});
const field=(k,value)=>A.fire('side','change',{target:{dataset:{k},value,tagName:'SELECT'}});
const setup=(mk,ex,opt={})=>{ const s=A.st(); s.lang='es'; Object.assign(s.opt,{res:'s',leaky:true,origin:true,view:'abaco'},opt); A.method(mk); const ds=A.example(ex); A.draw(); return ds; };
const cell=(r,lab)=>{ const c=r.cells.find(c=>c[0]===lab); return c&&txt(c[1]); };
const cnum=(r,lab)=>A.num(cell(r,lab).split(' ')[0]);

// Recuperación exacta de Theis (scipy exp1): Q = 1000 m³/d, T = 500 m²/d, S = S′ = 10⁻⁴, tp = 1440 min; t′ (min), s′ (m) a r = 30 m y 0,1 m
const THEIS30=[[1,1.147407252],[1.5,1.086277285],[2,1.042233249],[3,0.9795076792],[4,0.934683273],[5,0.8997909699],[7,0.8470459386],[10,0.7910492324],[15,0.727408146],[20,0.6823396473],[30,0.6190658647],[40,0.5744446766],[60,0.5121350332],[80,0.4684999137],[100,0.4350916865],[150,0.3756793229],[200,0.3348380781],[300,0.2797433283],[400,0.2428592271],[600,0.1947577764],[800,0.1638607326],[1000,0.1419598108]];
const WELL01=[[1,1.157548524],[1.5,1.093072],[2,1.04734119],[3,0.9829197658],[4,0.9372440078],[5,0.9018397942],[7,0.8485087125],[10,0.7920717642],[15,0.7280878579],[20,0.6828478225],[30,0.6194024343],[40,0.5746954321],[60,0.5122999969],[80,0.4686220168],[100,0.4351881043],[150,0.3757415835],[200,0.3348833511],[300,0.2797717765],[400,0.2428794039],[600,0.194769909],[800,0.1638690197],[1000,0.1419658971]];

test('Thiem-Dupuit: los descensos s ≥ H₀ no se ajustan ni se dibujan, y se avisan',()=>{
  // ejemplo 7 (H₀ = 22 m, Q = 432 m³/d) con una lectura imposible s = 23 m a 5 m, que antes entraba en la recta
  const ds=setup('dupuit',0), d=A.EXAMPLES['libre.dist'][0].d; ds.txt=tsv([[5,23],...d.data]); A.draw();
  // K con los tres puntos válidos: mínimos cuadrados exactos de H₀² − h² contra ln r
  const X=d.data.map(p=>Math.log(p[0])), Y=d.data.map(p=>22*22-(22-p[1])**2), mx=X.reduce((a,v)=>a+v,0)/3, my=Y.reduce((a,v)=>a+v,0)/3;
  const K=-432/(Math.PI*X.reduce((a,v,i)=>a+(v-mx)*(Y[i]-my),0)/X.reduce((a,v)=>a+(v-mx)**2,0));
  const r=A.K.dist.res(); near(cnum(r,'Permeabilidad K'),K,4e-3,'K'); assert.equal(cell(r,'Puntos usados'),'3');
  assert.match(r.calc,/<p class="bad">El descenso máximo \(23,0 m\) alcanza o supera H₀ = 22,0 m/); assert.ok(r.calcT.some(l=>/alcanza o supera H₀/.test(l)));
  assert.equal((A.K.dist.draw(800,500).svg.match(/<circle class="p[tx]"/g)||[]).length,3,'la lectura imposible no se dibuja');
  // con H₀ = 0,4 m queda un solo punto válido: no hay ajuste y el gráfico dice por qué
  ds.D='0,4'; assert.equal(A.K.dist.res(),null); assert.match(A.K.dist.draw(800,500).svg,/alcanza o supera H₀ = 0,400 m/);
});

test('Hantush-Jacob: el nivel del aviso coincide con el r/L que se muestra, y k.hjbad no da el sesgo por seguro',()=>{
  // descensos exactos de De Glee (scipy k0): Q = 761 m³/d, T = 2000 m²/d, L = 1000 m, seis r log-espaciados; antes 0,050 salía
  // con el aviso de r/L > 0,05 y 0,16 con el de r/L < 0,16
  const CASES=[
    ['0,050','ok','k.hjgood',[[5,0.3278809796],[7.94025,0.2998755181],[12.6095,0.271874336],[20.0246,0.243882924],[31.8,0.2159135745],[50.5,0.1879933722]]],
    ['0,15','bad','k.hjwarn',[[100,0.1469795524],[109.856,0.1413770427],[120.684,0.135789635],[132.578,0.1302197317],[145.645,0.124670086],[160,0.1191438447]]],
    ['0,16','bad','k.hjbad',[[5,0.3278809796],[9.98747,0.2859872063],[19.9499,0.2441088894],[39.8498,0.2022829086],[79.5997,0.1606285727],[159,0.1195116333]]],
    ['0,39','bad','k.hjbad',[[100,0.1469795524],[135.096,0.1291073096],[182.509,0.1114518171],[246.563,0.09413719048],[333.096,0.07734684745],[450,0.06134054531]]]];
  const ds=setup('hj',0);
  for(const [shown,cls,key,data] of CASES){
    Object.assign(ds,{Q:'761',Qu:'1',Dp:'',txt:tsv(data),off:[]});
    const m=A.K.dist.res().calc.match(/<p class="(ok|bad)">r\/L máximo de los puntos usados = ([\d,]+): (.*?)<\/p>/);
    assert.ok(m,shown); assert.equal(m[2],shown); assert.equal(m[1],cls,shown); assert.equal(m[3],esc(A.I18N[key][0]),shown);
  }
  A.I18N['k.hjbad'].forEach((t,i)=>assert.match(t,[/pueden quedar muy sobrestimados/,/may be strongly overestimated/,/podem ficar muito superestimados/][i]));
});
