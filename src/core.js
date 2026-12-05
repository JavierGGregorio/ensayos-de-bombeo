/*
 * Ensayos de bombeo — núcleo de cálculo
 * Funciones de pozo, soluciones analíticas y ajustes.
 * Autor: Ing. Javier Gregorio · Licencia MIT
 *
 * Unidades internas: longitudes en m, tiempos en días, caudales en m³/d,
 * transmisividad en m²/d. El código no depende del navegador: se puede
 * usar en Node para las pruebas.
 */
const EULER = 0.5772156649015329;

/* ---------- Funciones especiales ---------- */

// W(u) de Theis = integral exponencial E1(u)
function W(u){
  if(!(u>0)) return Infinity;
  if(u<1){
    let sum=0, term=1;
    for(let k=1;k<200;k++){
      term*=-u/k;
      const add=term/k;
      sum+=add;
      if(Math.abs(add)<1e-17*Math.max(1,Math.abs(sum))) break;
    }
    return -EULER-Math.log(u)-sum;
  }
  if(u>700) return 0;
  const tiny=1e-300; let b=u+1, c=1/tiny, d=1/b, h=d;
  for(let i=1;i<300;i++){
    const an=-i*i; b+=2;
    d=1/(an*d+b); c=b+an/c;
    const del=c*d; h*=del;
    if(Math.abs(del-1)<1e-15) break;
  }
  return h*Math.exp(-u);
}

// Bessel modificada I0 y K0 (aproximaciones polinomiales, error relativo ~1e-7)
function I0(x){
  const ax=Math.abs(x);
  if(ax<3.75){ const t=(x/3.75)**2; return 1+t*(3.5156229+t*(3.0899424+t*(1.2067492+t*(0.2659732+t*(0.0360768+t*0.0045813))))); }
  const t=3.75/ax;
  return Math.exp(ax)/Math.sqrt(ax)*(0.39894228+t*(0.01328592+t*(0.00225319+t*(-0.00157565+t*(0.00916281+t*(-0.02057706+t*(0.02635537+t*(-0.01647633+t*0.00392377))))))));
}
function K0(x){
  if(!(x>0)) return Infinity;
  if(x<=2){ const t=(x/2)**2; return -Math.log(x/2)*I0(x)+(-0.57721566+t*(0.42278420+t*(0.23069756+t*(0.03488590+t*(0.00262698+t*(0.00010750+t*0.0000074)))))); }
  if(x>700) return 0;
  const t=2/x;
  return Math.exp(-x)/Math.sqrt(x)*(1.25331414+t*(-0.07832358+t*(0.02189568+t*(-0.01062446+t*(0.00587872+t*(-0.00251540+t*0.00053208))))));
}

// Función de pozo de Hantush-Jacob para acuífero semiconfinado
// W(u, β) = ∫_u^∞ (1/y) exp(-y - β²/(4y)) dy,  β = r/L
// Se integra en v = ln y con Simpson compuesto.
function Wh(u,beta){
  if(!(u>0)) return beta>0?2*K0(beta):Infinity;
  if(!(beta>0)) return W(u);
  if(u>60) return 0;
  const b2=beta*beta/4;
  const a=Math.log(u);
  // por debajo de y = b2/60 el integrando es despreciable
  const lo=Math.max(a,Math.log(b2/60));
  const hi=Math.log(60);
  if(lo>=hi) return 0;
  const n=Math.max(40,2*Math.ceil((hi-lo)/0.04/2));
  const h=(hi-lo)/n;
  const f=v=>{ const y=Math.exp(v); return Math.exp(-y-b2/y); };
  let s=f(lo)+f(hi);
  for(let i=1;i<n;i++) s+=(i%2?4:2)*f(lo+i*h);
  return s*h/3;
}

// Inversión numérica de Laplace (Stehfest)
const STEH=(()=>{
  const N=12, V=[], fac=n=>{let r=1;for(let i=2;i<=n;i++) r*=i;return r;};
  for(let i=1;i<=N;i++){
    let s=0;
    for(let k=Math.floor((i+1)/2);k<=Math.min(i,N/2);k++)
      s+=k**(N/2)*fac(2*k)/(fac(N/2-k)*fac(k)*fac(k-1)*fac(i-k)*fac(2*k-i));
    V.push(((i+N/2)%2?-1:1)*s);
  }
  return V;
})();
function stehfest(F,t){
  const ln2=Math.LN2/t; let s=0;
  for(let i=0;i<STEH.length;i++) s+=STEH[i]*F((i+1)*ln2);
  return s*ln2;
}

// Función de pozo de Boulton (drenaje diferido) en términos de u_A = r²S/(4Tt)
// rB = r/B, g = Sy/S. Para tiempos cortos tiende a Theis con S y
// para tiempos largos a Theis con S + Sy.
function Wb(u,rB,g){
  if(!(u>0)) return Infinity;
  if(!(g>0)||!(rB>0)) return W(u);
  const tau=1/(4*u), aD=rB*rB/g;
  const F=P=>{ const q2=P*(1+g*aD/(P+aD)); return 2*K0(Math.sqrt(q2))/P; };
  return Math.max(0,stehfest(F,tau));
}

// Curvas B de Boulton (tiempos largos, en u_B = r²Sy/(4Tt)): parten de la meseta 2·K0(r/B)
// y tienden a Theis con Sy. Las curvas A coinciden con W(u, r/B) de Hantush.
function WbB(u,rB){
  if(!(u>0)) return Infinity;
  if(!(rB>0)) return W(u);
  const b2=rB*rB;
  return Math.max(0,stehfest(P=>2*K0(Math.sqrt(P*b2/(P+b2)))/P,1/(4*u)));
}

/* ---------- Soluciones dimensionales ---------- */
const sTheis=(Q,T,S,r,t)=>Q/(4*Math.PI*T)*W(r*r*S/(4*T*t));
const sHantush=(Q,T,S,L,r,t)=>Q/(4*Math.PI*T)*Wh(r*r*S/(4*T*t),r/L);
const sDeGlee=(Q,T,L,r)=>Q/(2*Math.PI*T)*K0(r/L);

/* ---------- Álgebra y ajustes ---------- */

function solve(A,b){
  const n=b.length, M=A.map((r,i)=>[...r,b[i]]);
  for(let c=0;c<n;c++){
    let p=c; for(let r=c+1;r<n;r++) if(Math.abs(M[r][c])>Math.abs(M[p][c])) p=r;
    [M[c],M[p]]=[M[p],M[c]];
    if(Math.abs(M[c][c])<1e-300) return null;
    for(let r=0;r<n;r++){ if(r===c) continue; const f=M[r][c]/M[c][c]; for(let k=c;k<=n;k++) M[r][k]-=f*M[c][k]; }
  }
  return M.map((r,i)=>r[n]/r[i]);
}
function inverse(A){
  const n=A.length; const I=A.map((_,i)=>A.map((__,j)=>i===j?1:0));
  const cols=I.map(e=>solve(A,e)); if(cols.some(c=>!c)) return null;
  return A.map((_,i)=>A.map((__,j)=>cols[j][i]));
}

// Levenberg-Marquardt genérico. res(p) devuelve el vector de residuos.
function lm(res,p0,opt={}){
  const lo=opt.lo||p0.map(()=>-Infinity), hi=opt.hi||p0.map(()=>Infinity);
  const clamp=p=>p.map((v,i)=>Math.min(hi[i],Math.max(lo[i],v)));
  const sse=r=>r.reduce((a,x)=>a+x*x,0);
  const jac=(p,r0)=>{
    const h=1e-6, J=r0.map(()=>new Array(p.length).fill(0));
    for(let j=0;j<p.length;j++){ const q=p.slice(); q[j]+=h; const r=res(q); for(let i=0;i<r0.length;i++) J[i][j]=(r[i]-r0[i])/h; }
    return J;
  };
  let p=clamp(p0), r=res(p), e=sse(r), lam=1e-3;
  for(let it=0;it<(opt.iter||150);it++){
    const J=jac(p,r), n=p.length;
    const A=Array.from({length:n},()=>new Array(n).fill(0)), g=new Array(n).fill(0);
    for(let i=0;i<r.length;i++) for(let a=0;a<n;a++){ g[a]-=J[i][a]*r[i]; for(let b=0;b<n;b++) A[a][b]+=J[i][a]*J[i][b]; }
    let ok=false, conv=false;
    for(let k=0;k<25;k++){
      const M=A.map((row,i)=>row.map((v,j)=>i===j?v*(1+lam)+1e-15:v));
      const dp=solve(M,g); if(!dp){ lam*=10; continue; }
      const pn=clamp(p.map((v,i)=>v+dp[i])), rn=res(pn), en=sse(rn);
      if(isFinite(en)&&en<e){ conv=(e-en)<=1e-12*e; p=pn; r=rn; e=en; lam=Math.max(lam/10,1e-12); ok=true; break; }
      lam*=10;
    }
    if(!ok||conv) break;
  }
  // covarianza aproximada
  const J=jac(p,r), n=p.length, m=r.length;
  const A=Array.from({length:n},()=>new Array(n).fill(0));
  for(let i=0;i<m;i++) for(let a=0;a<n;a++) for(let b=0;b<n;b++) A[a][b]+=J[i][a]*J[i][b];
  const C=m>n?inverse(A):null, s2=m>n?e/(m-n):NaN;
  const se=C?C.map((row,i)=>Math.sqrt(Math.max(0,s2*row[i]))):p.map(()=>NaN);
  return {p,sse:e,rms:Math.sqrt(e/m),se};
}

// Regresión lineal y = a + b·x (con opción de pasar por el origen)
function linfit(xs,ys,origin){
  const n=xs.length; if(n<(origin?1:2)) return null;
  if(origin){
    let sxy=0,sxx=0; for(let i=0;i<n;i++){ sxy+=xs[i]*ys[i]; sxx+=xs[i]*xs[i]; }
    const b=sxy/sxx; const rss=xs.reduce((a,x,i)=>a+(ys[i]-b*x)**2,0);
    const syy=ys.reduce((a,y)=>a+y*y,0); // R² sin centrar, como en Excel con intersección = 0
    return {a:0,b,r2:syy>0?1-rss/syy:1,rms:Math.sqrt(rss/n),n};
  }
  let sx=0,sy=0,sxx=0,sxy=0;
  for(let i=0;i<n;i++){ sx+=xs[i]; sy+=ys[i]; sxx+=xs[i]*xs[i]; sxy+=xs[i]*ys[i]; }
  const b=(n*sxy-sx*sy)/(n*sxx-sx*sx), a=(sy-b*sx)/n;
  const my=sy/n; let rss=0,tss=0;
  for(let i=0;i<n;i++){ rss+=(ys[i]-a-b*xs[i])**2; tss+=(ys[i]-my)**2; }
  return {a,b,r2:tss>0?1-rss/tss:1,rms:Math.sqrt(rss/n),n};
}

/* ---------- Métodos de interpretación ---------- */

// Curvas tipo en el tiempo. f(u, forma) es la función de pozo adimensional.
const TYPE={
  theis:{f:u=>W(u), shape:[]},
  walton:{f:(u,sh)=>Wh(u,sh[0]), shape:[{k:'rL',lab:'r/L',min:0.001,max:3,def:0.1}]},
  boulton:{f:(u,sh)=>Wb(u,sh[0],sh[1]), shape:[{k:'rB',lab:'r/B',min:0.001,max:3,def:0.2},{k:'g',lab:'Sy/S',min:1,max:1e4,def:100}]}
};

// Ajuste por curva tipo: s = A·f(B/t, forma). Parámetros en log.
// pts: [{t (d), s (m)}]. fixShape: no ajustar la forma.
function fitType(kind,pts,A0,B0,sh0,mode,fixShape){
  const f=TYPE[kind].f, ns=fixShape?0:sh0.length;
  const unpack=p=>({A:Math.exp(p[0]),B:Math.exp(p[1]),sh:sh0.map((v,i)=>i<ns?Math.exp(p[2+i]):v)});
  const res=p=>{ const {A,B,sh}=unpack(p); return pts.map(o=>{ const m=A*f(B/o.t,sh); return mode==='log'?Math.log(o.s)-Math.log(Math.max(m,1e-300)):o.s-m; }); };
  const p0=[Math.log(A0),Math.log(B0),...sh0.slice(0,ns).map(Math.log)];
  const lo=[-50,-50,...TYPE[kind].shape.slice(0,ns).map(s=>Math.log(s.min))];
  const hi=[50,50,...TYPE[kind].shape.slice(0,ns).map(s=>Math.log(s.max))];
  const r=lm(res,p0,{lo,hi});
  const u=unpack(r.p);
  const rms=Math.sqrt(pts.reduce((a,o)=>a+(o.s-u.A*f(u.B/o.t,u.sh))**2,0)/pts.length);
  return {...u,rms,se:r.se};
}

// De Glee: s = A·K0(r/L)
function fitDeGlee(pts,A0,L0,mode){
  const res=p=>pts.map(o=>{ const m=Math.exp(p[0])*K0(o.r/Math.exp(p[1])); return mode==='log'?Math.log(o.s)-Math.log(Math.max(m,1e-300)):o.s-m; });
  const r=lm(res,[Math.log(A0),Math.log(L0)]);
  const A=Math.exp(r.p[0]), L=Math.exp(r.p[1]);
  const rms=Math.sqrt(pts.reduce((a,o)=>a+(o.s-A*K0(o.r/L))**2,0)/pts.length);
  return {A,L,rms,se:r.se};
}

// Recta semilogarítmica s = a + b·log10(x)
function semilog(pts,origin){
  return linfit(pts.map(p=>Math.log10(p.x)),pts.map(p=>p.y),origin);
}

// Corrección de Jacob para acuífero libre
const corrLibre=(s,D)=>D>0?s-s*s/(2*D):s;

// Ensayo escalonado: Hantush-Bierschenk
// data: [{t (desde el inicio del ensayo), s}], steps: [{t0, Q}], dt, tfit (tiempos en la misma unidad; dt y tfit desde el inicio de cada escalón)
function interpLog(pts,t){
  if(!pts.length) return NaN;
  if(t<=pts[0].t) return pts[0].s;
  for(let i=1;i<pts.length;i++){
    if(pts[i].t>=t){ const a=pts[i-1], b=pts[i]; const w=(Math.log(t)-Math.log(a.t))/(Math.log(b.t)-Math.log(a.t)); return a.s+w*(b.s-a.s); }
  }
  return pts[pts.length-1].s;
}
// Si un incremento no se puede calcular, ok = false y bad = {n, why} indica el escalón:
// 'line' sin 2 lecturas desde tfit para extrapolarlo, 'none' sin lecturas, 'dt' sus lecturas no abarcan dt
function stepTest(data,steps,dt,tfit){
  const out=[]; let cum=0, bad=null;
  // Cada escalón se extrapola con la curva de superposición de Jacob (Hantush 1964; H_n de Eden-Hazel):
  // s = a_n + b_n·X_n(t), X_n = Σ_{i≤n} (ΔQ_i/Q_n)·log10(t − t_i); en el primer escalón X_1 = log10 t (recta semilogarítmica)
  const X=(n,t)=>steps.slice(0,n+1).reduce((a,s,i)=>a+(s.Q-(i?steps[i-1].Q:0))*Math.log10(t-s.t0),0)/steps[n].Q;
  steps.forEach((st,n)=>{
    // tolerancia e para tiempos en h o d: 3,6 − 2,4 = 1,1999… cuenta como Δt = 1,2 y la lectura en t1 queda en su escalón
    const t0=st.t0, t1=n+1<steps.length?steps[n+1].t0:Infinity, e=1e-9*Math.abs(dt)||0;
    const own=data.filter(p=>p.t>t0+e&&p.t<=t1+e).map(p=>({t:p.t-t0,s:p.s,ta:p.t})).sort((a,b)=>a.t-b.t);
    const late=own.filter(p=>p.t>=tfit-e);
    const lf=late.length>=2?linfit(late.map(p=>X(n,p.ta)),late.map(p=>p.s)):null, line=lf&&isFinite(lf.a)&&isFinite(lf.b)?lf:null;
    if(line) line.at=t=>line.a+line.b*X(n,t);
    // dt tiene que caer dentro de las lecturas del escalón (no se extrapola)
    const sObs=own.length&&dt>=own[0].t-e&&dt<=own[own.length-1].t+e?interpLog(own,dt):NaN;
    // sin la curva del escalón anterior no hay incremento: nunca se suma el descenso total
    const sPrev=n?(out[n-1].line?out[n-1].line.at(t0+dt):NaN):0, ds=sObs-sPrev;
    if(!bad&&!isFinite(ds)) bad=n&&!out[n-1].line?{n,why:'line'}:{n:n+1,why:own.length?'dt':'none'};
    cum+=ds;
    out.push({n:n+1,Q:st.Q,t0,line,sObs,sPrev,ds,sw:cum,swQ:cum/st.Q,pts:own});
  });
  const fit=bad?null:linfit(out.map(o=>o.Q),out.map(o=>o.swQ)), ok=!!fit&&isFinite(fit.a)&&isFinite(fit.b);
  return {steps:out,ok,bad,B:ok?fit.a:NaN,C:ok?fit.b:NaN,r2:ok?fit.r2:NaN};
}
// Rorabaugh: s = B·Q + C·Q^P. P y C quedan indeterminados (ok = false, NaN) si C0 ≤ 0 (el ajuste no se mueve
// del inicio), si P o ln C terminan en un límite, si C·Qᴾ no llega al 0,1 % del mayor descenso, si con P en un
// límite (1 o 4) el ajuste es igual o mejor (el LM se detiene antes del límite en un valle plano) o si el error
// estándar de P llega a 0,5 (con 3 escalones el ajuste es exacto y no hay error estándar)
function rorabaugh(Qs,ss,B0,C0){
  const res=p=>Qs.map((Q,i)=>ss[i]-(p[0]*Q+Math.exp(p[1])*Q**p[2]));
  const r=lm(res,[B0,Math.log(Math.max(C0,1e-30)),2],{lo:[-Infinity,-200,1],hi:[Infinity,50,4]});
  // suma de cuadrados con P fijo y B, C por mínimos cuadrados lineales (Infinity si C ≤ 0)
  const sP=P=>{ const X=Qs.map(Q=>Q**P); let a=0,b=0,c=0,d=0,e=0; Qs.forEach((Q,i)=>{ a+=Q*Q; b+=Q*X[i]; c+=X[i]*X[i]; d+=Q*ss[i]; e+=X[i]*ss[i]; }); const D=a*c-b*b, B=(d*c-e*b)/D, C=(a*e-b*d)/D; return C>0?Qs.reduce((s,Q,i)=>s+(ss[i]-B*Q-C*X[i])**2,0):Infinity; };
  const C=Math.exp(r.p[1]), P=r.p[2], ok=C0>0&&P>1.001&&P<3.999&&r.p[1]>-199.9&&r.p[1]<49.9&&C*Math.max(...Qs)**P>=1e-3*Math.max(...ss)&&(Qs.length<4||r.se[2]<0.5)&&sP(1.001)>=r.sse&&sP(3.999)>=r.sse;
  return {B:r.p[0],C:ok?C:NaN,P:ok?P:NaN,rms:r.rms,ok};
}

// Superposición con pozos imagen (solución de Theis exacta)
// wells: [{x,y,Q}] (Q > 0 bombeo, Q < 0 inyección); bnd: {type:'recarga'|'barrera'|'none', x}
function imageWells(wells,bnd){
  if(!bnd||bnd.type==='none') return [];
  const sg=bnd.type==='recarga'?-1:1;
  return wells.map(w=>({x:2*bnd.x-w.x,y:w.y,Q:sg*w.Q,img:true}));
}
function superpose(T,S,t,wells,bnd,x,y,rw){
  const all=[...wells,...imageWells(wells,bnd)];
  let s=0;
  for(const w of all){ const r=Math.max(Math.hypot(x-w.x,y-w.y),rw||0.05); s+=sTheis(w.Q,T,S,r,t); }
  return s;
}

const Core={EULER,W,I0,K0,Wh,Wb,WbB,stehfest,sTheis,sHantush,sDeGlee,solve,inverse,lm,linfit,TYPE,fitType,fitDeGlee,semilog,corrLibre,interpLog,stepTest,rorabaugh,imageWells,superpose};
if(typeof module!=='undefined') module.exports=Core;
