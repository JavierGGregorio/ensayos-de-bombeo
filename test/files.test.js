// Pruebas de los generadores de archivos y de los textos. Ejecutar con: node --test test/
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs'), path=require('path');
global.PDF=require('../src/pdf.js');
global.XLSX=require('../src/xlsx.js');
const FS=require('../src/sheets.js');
const I18N=require('../src/i18n.js');

const LANGS=['es','en','pt'];
const makeTr=li=>Object.assign((k,...a)=>(I18N[k]?I18N[k][li]:k).replace(/\{(\d+)\}/g,(m,i)=>a[+i]),{num:v=>String(v)});

test('todas las claves de texto tienen los tres idiomas',()=>{
  for(const [k,v] of Object.entries(I18N)){
    assert.equal(v.length,3,k);
    v.forEach((s,i)=>assert.ok(typeof s==='string'&&s.length>0,`${k} [${LANGS[i]}]`));
  }
});

test('la interfaz solo usa claves existentes',()=>{
  const src=['app.js','sheets.js'].map(f=>fs.readFileSync(path.join(__dirname,'..','src',f),'utf8')).join('\n');
  const used=new Set([...src.matchAll(/\btr\('([\w.]+)'/g)].map(m=>m[1]));
  const html=fs.readFileSync(path.join(__dirname,'..','src','index.html'),'utf8');
  for(const m of html.matchAll(/data-i18n(?:-aria)?="([\w.]+)"/g)) used.add(m[1]);
  for(const k of used) if(!k.endsWith('.')) assert.ok(I18N[k],'falta la clave '+k);
  // claves que se arman en tiempo de ejecución
  const dyn={'g.':['conf','leaky','libre','rec','step','sup'],'m.':['theis','jacob','thiem','jdist','walton','hj','deglee','theisL','jacobL','boulton','dupuit','recline','reccurve','hb','sim','imgdist'],
    'ab.':['theis','walton','boulton','deglee'],'k.t.':['thiem','jdist','hj'],'reg.':['t','p'],'fs.t.':['const','rec','step','dist'],'bnd.':['barrera','recarga','none'],'v.':['abaco','data']};
  for(const [p,ks] of Object.entries(dyn)) for(const k of ks) assert.ok(I18N[p+k],'falta la clave '+p+k);
  // explicación e hipótesis de cada método, y descripciones de las ecuaciones
  for(const k of dyn['m.']) assert.ok(I18N['x.'+k],'falta la explicación x.'+k);
  for(const k of ['conf','confp','leaky','leakyp','libre','boulton','dupuit','rec','reccurve','step','sup']) assert.ok(I18N['y.'+k],'faltan las hipótesis y.'+k);
  const eqKeys=[...src.matchAll(/\['(e\.\w+)'/g)].map(m=>m[1]);
  assert.ok(eqKeys.length>20,'no se encontraron las ecuaciones');
  for(const k of eqKeys) assert.ok(I18N[k],'falta la clave '+k);
});

test('cada método tiene ecuaciones con llaves balanceadas',()=>{
  const src=fs.readFileSync(path.join(__dirname,'..','src','app.js'),'utf8');
  const eqs=[...src.matchAll(/\['e\.\w+',(?:'((?:[^'\\]|\\.)*)'|`((?:[^`\\]|\\.)*)`)\]/g)].map(m=>m[1]??m[2]);
  assert.ok(eqs.length>40);
  for(const e of eqs){ let d=0; for(const c of e.replace(/\\\\./g,'')){ if(c==='{') d++; if(c==='}') d--; assert.ok(d>=0,e); } assert.equal(d,0,e); }
  for(const k of ['theis','jacob','thiem','jdist','walton','hj','deglee','theisL','jacobL','boulton','dupuit','recline','reccurve','hb','sim','imgdist']){
    assert.ok(src.includes(`case '${k}'`),'sin ecuaciones: '+k);
  }
});

test('PDF mínimo válido',()=>{
  const d=PDF.create(); d.page(); d.font(true,12).text(10,20,'Ensayo · m²/d · 1,79·10⁻³ · ação');
  const b=Buffer.from(d.save('prueba')).toString('latin1');
  assert.ok(b.startsWith('%PDF-1.4')); assert.ok(b.trimEnd().endsWith('%%EOF'));
});

test('planillas de campo en Excel y PDF para cada tipo e idioma',()=>{
  const info={proj:'Proyecto',site:'Sitio',wellP:'PB-1',date:'',author:'Autor'};
  LANGS.forEach((l,li)=>{
    for(const type of ['const','rec','step','dist']){
      const tr=makeTr(li);
      const doc=FS.build(type,{np:2,durh:6,ns:3,sdur:60,npts:4},info,tr);
      const x=FS.toXlsx(doc,'pie'); assert.equal(x[0],0x50); assert.equal(x[1],0x4b);
      const p=Buffer.from(FS.toPdf(doc,tr,'pie')).toString('latin1'); assert.ok(p.startsWith('%PDF'));
    }
  });
});

test('el nombre del autor no aparece en nada que se exporte',()=>{
  // Solo el crédito del pie de la página lleva el nombre; ningún texto de láminas, planillas ni resultados
  for(const [k,v] of Object.entries(I18N)) if(k!=='ft.credit') v.forEach(s=>assert.ok(!/Javier|Gregorio/.test(s),'el nombre aparece en '+k));
  const info={proj:'',site:'',wellP:'',date:'',author:''};
  LANGS.forEach((l,li)=>{
    const tr=makeTr(li);
    for(const type of ['const','rec','step','dist']){
      const doc=FS.build(type,{np:2,durh:6,ns:3,sdur:60,npts:4},info,tr);
      const x=Buffer.from(FS.toXlsx(doc,tr('fs.footer'))).toString('latin1'), p=Buffer.from(FS.toPdf(doc,tr,tr('fs.footer'))).toString('latin1');
      assert.ok(!/Javier|Gregorio/.test(x),'Excel '+type+' '+l); assert.ok(!/Javier|Gregorio/.test(p),'PDF '+type+' '+l);
    }
  });
});

test('cronograma de lecturas',()=>{
  const s=FS.schedule(1440);
  assert.equal(s[0],0.5); assert.equal(s[s.length-1],1440);
  assert.ok(s.every((v,i)=>i===0||v>s[i-1]));
});
