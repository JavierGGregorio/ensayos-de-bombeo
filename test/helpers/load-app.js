// Carga src/app.js en Node con un DOM mínimo, para probar la interfaz sin navegador.
// Devuelve las funciones internas (K, parse, tpts, ...) y el estado; los eventos se disparan con fire().
// No es una prueba: node --test lo ejecuta como archivo sin pruebas.
const fs=require('fs'), path=require('path');
const SRC=path.join(__dirname,'..','..','src');

function mkEl(id){
  return {id,dataset:{},style:{},hidden:false,innerHTML:'',textContent:'',value:'',clientWidth:0,clientHeight:0,options:[],className:'',listeners:{},
    classList:{toggle(){},add(){},remove(){},contains(){ return false; }},
    addEventListener(type,fn){ (this.listeners[type]=this.listeners[type]||[]).push(fn); },
    setAttribute(){},removeAttribute(){},getAttribute(){ return null; },querySelector(){ return null; },querySelectorAll(){ return []; },
    focus(){},click(){},appendChild(){},remove(){},closest(){ return null; },setPointerCapture(){},
    getBoundingClientRect(){ return {left:0,top:0,width:this.clientWidth,height:this.clientHeight}; }};
}
const req=f=>{ const p=path.join(SRC,f); delete require.cache[require.resolve(p)]; return require(p); };

function loadApp(){
  const els={};
  const document={getElementById:id=>els[id]||(els[id]=mkEl(id)),querySelectorAll:()=>[],querySelector:()=>null,createElement:()=>mkEl('_'),
    createElementNS:()=>mkEl('_'),addEventListener(){},activeElement:null,documentElement:mkEl('html'),body:mkEl('body')};
  const localStorage={getItem:()=>null,setItem(){}};
  class ResizeObserver{ observe(){} }
  const Core=req('core.js'), I18N=req('i18n.js'), EXAMPLES=req('examples.js');
  let src=fs.readFileSync(path.join(SRC,'app.js'),'utf8');
  const cut=src.indexOf('/* ---------- Inicio ---------- */');
  if(cut<0) throw new Error('no se encontró el inicio de app.js');
  src=src.slice(0,cut)+`load();
return {K,METHODS,DSTYPE,GROUPS,fromExample,fresh,parse,tpts,bourdet,fcurve,curve,jacobFit,jacobDefault,fitTypeNow,ensureType,initType,
  distPts,distFit,recPts,recFit,stepCalc,simData,contours,eqRows,eqH,methodHTML,obsOf,DS,M,Qd,tf,num,fmt,sig,sci,nice,linR,logR,frame,
  dataRows,legend,st:()=>st,setSt:s=>{ st=s; },draw,info,onField};
}`;
  const f=new Function('document','localStorage','window','navigator','ResizeObserver','Core','I18N','EXAMPLES','setTimeout','clearTimeout',src);
  const A=f(document,localStorage,{addEventListener(){}},{language:'es'},ResizeObserver,Core,I18N,EXAMPLES,()=>0,()=>{});
  Object.assign(A,{Core,I18N,EXAMPLES,els});
  // Elige método (y su grupo) como lo hace la barra de métodos
  A.method=mk=>{ const s=A.st(); s.method=mk; s.group=A.GROUPS.find(g=>g.m.includes(mk)).k; return A.K[A.METHODS[mk].kind]; };
  // Carga el ejemplo i del conjunto de datos del método activo
  A.example=i=>{ const s=A.st(), key=A.METHODS[s.method].ds; s.ds[key]=A.fromExample(key,A.EXAMPLES[key][i]); return s.ds[key]; };
  // Dispara un evento registrado sobre un elemento por id (p. ej. fire('side','change',{target:{dataset:{k:'Tu'},value:'60'}}))
  A.fire=(id,type,ev)=>{ for(const fn of (els[id]&&els[id].listeners[type])||[]) fn(ev); };
  return A;
}
module.exports={loadApp};
