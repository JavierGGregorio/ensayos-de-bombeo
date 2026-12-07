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
  if(!(u>0)) return u===0?Infinity:NaN;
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

// Bessel modificada I0 y K0. K0: desarrollos de Chebyshev de Cephes (k0.c, S. L. Moshier), error relativo < 1,2e-15 salvo en los
// resultados subnormales (K0 < 2,2e-308, x > 705,3, que pierden cifras), continua en x = 2.
// I0: serie (A&S 9.6.12), exacta, para |x| ≤ 2 (donde la usa K0); fuera de ese rango, que los cálculos no usan, A&S 9.8.1-9.8.2
// (error relativo < 5e-7, con un salto relativo de 2e-9 en |x| = 2).
const K0A=[1.37446543561352307156e-16,4.25981614279661018399e-14,1.03496952576338420167e-11,1.90451637722020886025e-9,2.53479107902614945675e-7,2.28621210311945178607e-5,1.26461541144692592338e-3,3.59799365153615016266e-2,3.44289899924628486886e-1,-5.35327393233902768720e-1];
const K0B=[5.30043377268626276149e-18,-1.64758043015242134646e-17,5.21039150503902756861e-17,-1.67823109680541210385e-16,5.51205597852431940784e-16,-1.84859337734377901440e-15,6.34007647740507060557e-15,-2.22751332699166985548e-14,8.03289077536357521100e-14,-2.98009692317273043925e-13,1.14034058820847496303e-12,-4.51459788337394416547e-12,1.85594911495471785253e-11,-7.95748924447710747776e-11,3.57739728140030116597e-10,-1.69753450938905987466e-9,8.57403401741422608519e-9,-4.66048989768794782956e-8,2.76681363944501510342e-7,-1.83175552271911948767e-6,1.39498137188764993662e-5,-1.28495495816278026384e-4,1.56988388573005337491e-3,-3.14481013119645005427e-2,2.44030308206595545468e0];
const I0S=[1/38775788043632640000,1/229442532802560000,1/1593350922240000,1/13168189440000,1/131681894400,1/1625702400,1/25401600,1/518400,1/14400,1/576,1/36,1/4,1,1]; // 1/(k!)², k = 13…0
const chb=(x,c)=>{ let b0=c[0],b1=0,b2=0; for(let i=1;i<c.length;i++){ b2=b1; b1=b0; b0=x*b1-b2+c[i]; } return 0.5*(b0-b2); };
function I0(x){
  const ax=Math.abs(x);
  if(ax<=2){ const t=x*x/4; let s=I0S[0]; for(let k=1;k<14;k++) s=s*t+I0S[k]; return s; }
  if(ax<3.75){ const t=(x/3.75)**2; return 1+t*(3.5156229+t*(3.0899424+t*(1.2067492+t*(0.2659732+t*(0.0360768+t*0.0045813))))); }
  if(!(ax<Infinity)) return ax;
  const t=3.75/ax, e=Math.exp(ax/2); // e·(…)·e: sin desborde hasta |x| ≈ 713
  return e*((0.39894228+t*(0.01328592+t*(0.00225319+t*(-0.00157565+t*(0.00916281+t*(-0.02057706+t*(0.02635537+t*(-0.01647633+t*0.00392377))))))))/Math.sqrt(ax))*e;
}
function K0(x){
  if(!(x>0)) return x===0?Infinity:NaN;
  if(x<=2) return chb(x*x-2,K0A)-Math.log(0.5*x)*I0(x);
  return x>745?0:Math.exp(-x)*chb(8/x-2,K0B)/Math.sqrt(x);
}

// K0 de argumento complejo z = x + iy (Re z ≥ 0), para la inversión de Talbot; deja el resultado en KR + i·KI.
// |z| ≤ 2: serie (A&S 9.6.13). Si no, K0(z) = e^{-z}·z^{-1/2}·∫_0^∞ e^{-s²/2}·(1+s²/(4z))^{-1/2} ds por trapecios, con el paso
// según la distancia d = 2·Re√z de la singularidad al eje real (error relativo ~1e-15).
let KR=0, KI=0;
function K0c(x,y){
  const m2=x*x+y*y;
  if(m2<=4){
    const tr=(x*x-y*y)/4, ti=x*y/2; let ar=1,ai=0,Ir=1,Ii=0,Sr=0,Si=0,H=0;
    for(let k=1;k<40;k++){ const k2=k*k, nr=(ar*tr-ai*ti)/k2; ai=(ar*ti+ai*tr)/k2; ar=nr; H+=1/k; Ir+=ar; Ii+=ai; Sr+=H*ar; Si+=H*ai; if(ar*ar+ai*ai<1e-36*(Ir*Ir+Ii*Ii)) break; }
    const Lr=0.5*Math.log(m2/4)+EULER, Li=Math.atan2(y,x);
    KR=Sr-(Lr*Ir-Li*Ii); KI=Si-(Lr*Ii+Li*Ir); return;
  }
  // Re z > 745: |K0(z)| < e^{-Re z} no se puede representar (da 0), y la cantidad de trapecios crece como √|z| sin tope (con formas
  // absurdas, p. ej. de un archivo editado a mano, una sola llamada tardaba segundos)
  if(x>745){ KR=0; KI=0; return; }
  const mz=Math.sqrt(m2), d=Math.sqrt(2*(mz+x)), h=Math.min(0.74,2*Math.PI*d/(36+d*d/2)), n=Math.ceil(8.6/h), q=Math.exp(-h*h/2), wr=x/(4*m2), wi=-y/(4*m2);
  let sr=0.5, si=0, g=1, c=q;
  for(let k=1;k<=n;k++){ g*=c; c*=q*q; const s2=(k*h)**2, ar=1+s2*wr, ai=s2*wi, m=Math.sqrt(ar*ar+ai*ai), t=g/(m*Math.sqrt(2*(m+ar))); sr+=(m+ar)*t; si-=ai*t; }
  const A=h*Math.exp(-x)/Math.sqrt(mz), ph=-Math.atan2(y,x)/2-y, cr=A*Math.cos(ph), ci=A*Math.sin(ph);
  KR=cr*sr-ci*si; KI=cr*si+ci*sr;
}

// Nodos y pesos de Gauss-Legendre en [-1, 1] y de Gauss-Laguerre, por Newton sobre la recurrencia de los polinomios
function gaussLeg(n){
  const X=[];
  for(let i=0;i<n;i++){
    let z=Math.cos(Math.PI*(i+0.75)/(n+0.5)), d=1;
    for(let it=0;it<100;it++){ let p1=1,p2=0; for(let j=1;j<=n;j++){ const p3=p2; p2=p1; p1=((2*j-1)*z*p2-(j-1)*p3)/j; } d=n*(z*p1-p2)/(z*z-1); const z1=z; z-=p1/d; if(Math.abs(z-z1)<1e-15) break; }
    X.push([z,2/((1-z*z)*d*d)]);
  }
  return X;
}
function gaussLag(n){
  const X=[];
  for(let i=0;i<n;i++){
    let z=i===0?3/(1+2.4*n):i===1?X[0][0]+15/(1+2.5*n):X[i-1][0]+(1+2.55*(i-1))/(1.9*(i-1))*(X[i-1][0]-X[i-2][0]), p1=1, p2=0;
    for(let it=0;it<100;it++){ p1=1; p2=0; for(let j=1;j<=n;j++){ const p3=p2; p2=p1; p1=((2*j-1-z)*p2-(j-1)*p3)/j; } const z1=z; z-=p1*z/(n*(p1-p2)); if(Math.abs(z-z1)<=1e-15*z) break; }
    p1=1; p2=0; for(let j=1;j<=n;j++){ const p3=p2; p2=p1; p1=((2*j-1-z)*p2-(j-1)*p3)/j; }
    X.push([z,z/(n*n*p2*p2)]);
  }
  return X;
}
const GLE=gaussLeg(32), GLA=gaussLag(24);

// Función de pozo de Hantush-Jacob para acuífero semiconfinado
// W(u, β) = ∫_u^∞ (1/y) exp(-y - β²/(4y)) dy,  β = r/L. Error relativo < 1e-13 para u ≤ 60 y β ≤ 20.
// β ≤ 1: serie convergente W = Σ (−x)ⁿ/n!·E_{n+1}(u), x = β²/(4u), con u ≥ β/2 (Hantush 1956; E_{n+1} por A&S 5.1.14);
// si u < β/2, simetría W(u,β) = 2·K0(β) − W(β²/(4u),β), con β²/(4u) = (β/(2√u))² si β²/4 es subnormal o 0 (β < 2e-145: β² perdía
// cifras, y con ellas W, p. ej. 2,6e-5 en W(1e-200, 1e-161)). β > 1 (la serie pierde e^β de precisión): con x = (y−β/2)/√y,
// W = (2/√β)·e^{-u-β²/(4u)}·∫_{x0}^∞ e^{-(x²−x0²)}·(2+x²/β)^{-1/2} dx, x0 = |u−β/2|/√u (la misma simetría si u < β/2),
// por Gauss-Legendre de 32 nodos hasta e^{-38}.
function Wh(u,beta){
  if(!(u>0)) return u===0?(beta>0?2*K0(beta):beta===beta?Infinity:NaN):NaN;
  if(!(beta>0)) return beta===beta?W(u):NaN;
  const b2=beta*beta/4;
  if(u>700||beta===Infinity) return 0;
  if(beta<=1){
    const S=(u,x)=>{ if(u>700) return 0; const e=Math.exp(-u); let E=W(u), t=1, s=E; for(let n=1;n<300;n++){ E=(e-u*E)/n; t*=-x/n; const d=t*E; s+=d; if(Math.abs(d)<=1e-17*Math.abs(s)) break; } return s; };
    return u>=beta/2?S(u,b2/u):2*K0(beta)-S(b2>1e-290?b2/u:(beta/(2*Math.sqrt(u)))**2,u);
  }
  const x0=Math.abs(u-beta/2)/Math.sqrt(u), L=38/(Math.sqrt(x0*x0+38)+x0); let s=0;
  for(const [g,w] of GLE){ const y=L*(g+1)/2, x=x0+y; s+=w*Math.exp(-y*(y+2*x0))/Math.sqrt(2+x*x/beta); }
  const F=s*L/Math.sqrt(beta)*Math.exp(-u-b2/u);
  return u>=beta/2?F:2*K0(beta)-F;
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

// Inversión de Talbot fijo (Abate y Valkó 2004, M = 16) de F(P) = 2·K0(√q(P))/P en t = 1/(4u):
// f(t) = (r/M)·[F(r)·e^{rt}/2 + Σ_k Re(e^{t·s_k}·F(s_k)·(1+iσ_k))], s_k = r·w_k, w_k = θ_k(cot θ_k + i), θ_k = kπ/M, r = 2M/(5t).
// TAL guarda por nodo w_k, 1/w_k y C_k = e^{2M/5·w_k}(1+iσ_k)/w_k (6 números); se omiten los nodos con |C_k| < 1e-12·e^{2M/5} (quedan 12).
// Boulton: q(P) = P·(P+c)/(P+a); curvas B (b > 0): q(P) = b·P/(P+a). Error relativo < 1e-10 (frente a mpmath).
const TAL=(()=>{
  const M=16, T=[];
  for(let k=1;k<M;k++){
    const th=k*Math.PI/M, ct=1/Math.tan(th), sg=th+(th*ct-1)*ct, e=Math.exp(0.4*M*th*ct), wr=th*ct, m=wr*wr+th*th;
    const er=e*Math.cos(0.4*M*th), ei=e*Math.sin(0.4*M*th), fr=er-ei*sg, fi=ei+er*sg, cr=(fr*wr+fi*th)/m, ci=(fi*wr-fr*th)/m;
    if(Math.hypot(cr,ci)>1e-12*Math.exp(0.4*M)) T.push(wr,th,wr/m,-th/m,cr,ci);
  }
  return Float64Array.from(T);
})();
function talbot(u,a,c,b){
  const r=25.6*u, ar=a/r, cr0=c/r; let s=0.5*Math.exp(6.4)*K0(Math.sqrt(b?b/(1+ar):r*(1+cr0)/(1+ar)));
  for(let j=0;j<TAL.length;j+=6){
    const wr=TAL[j], wi=TAL[j+1], vr=TAL[j+2], vi=TAL[j+3], dr=1+ar*vr, di=ar*vi, dm=dr*dr+di*di; let qr, qi;
    if(b){ qr=b*dr/dm; qi=-b*di/dm; }
    else { const nr=1+cr0*vr, ni=cr0*vi, tr=(nr*dr+ni*di)/dm, ti=(ni*dr-nr*di)/dm; qr=r*(wr*tr-wi*ti); qi=r*(wr*ti+wi*tr); }
    // |q|: qr² + qi² pierde cifras o se anula con |q| < 1,5e-154 (u ≲ 1e-158); con |q| < 1e-145 va hypot (más lenta; el resto queda igual)
    const m2=qr*qr+qi*qi, mq=m2>1e-290?Math.sqrt(m2):Math.hypot(qr,qi), t=Math.sqrt((mq+Math.abs(qr))/2);
    if(qr>=0) K0c(t,qi/(2*t)); else K0c(Math.abs(qi)/(2*t),qi<0?-t:t);
    s+=TAL[j+4]*KR-TAL[j+5]*KI;
  }
  return s/8;
}

// Función de pozo de Boulton (drenaje diferido) en términos de u_A = r²S/(4Tt)
// rB = r/B, g = Sy/S. Para tiempos cortos tiende a Theis con S y
// para tiempos largos a Theis con S + Sy.
// Transformada: 2·K0(√q)/P con q = P·(1 + g·aD/(P+aD)), aD = rB²/g, invertida por Talbot (u < 3). Para u ≥ 3, donde W es
// pequeña y la inversión pierde precisión relativa, forma real exacta W = ∫_u^∞ e^{-y}/y·J(rB²/(4y), aD·(1/u−1/y)/4) dy, con la
// función J de Goldstein J(x,y) = e^{-x-y}·Σ_n yⁿ/n!·Σ_{m≤n} x^m/m!, por Gauss-Laguerre de 24 nodos en y − u.
// Error relativo < 1e-10 frente a mpmath para r/B ≤ 3 y 1 ≤ Sy/S ≤ 1e4 (salto < 2e-11 en u = 3).
function Wb(u,rB,g){
  if(!(u>0)) return u===0?Infinity:NaN;
  if(!(g>0)||!(rB>0)) return g===g&&rB===rB?W(u):NaN;
  if(u>700) return 0;
  const b2=rB*rB, aD=b2/g;
  if(aD>1e90*u) return W(u*(1+g)); // u ≪ aD: Theis con S + Sy (y sin desbordes en Talbot)
  // u < 1e-300 (con u subnormal y formas absurdas Talbot da NaN o pierde cifras): ahí aD < 1e-210 y, salvo Sy/S > 1e190, también (r/B)², así que
  // con K0 de argumento pequeño la inversión es exacta: W(u·(1+g)) + W(aD/4u) − W((aD+(r/B)²)/4u) va de Theis con S a la meseta 2·K0(r/B) y a
  // Theis con S + Sy; con Sy/S = ∞, Hantush: 2·K0(r/B) − W((r/B)²/4u). x = (r/B)²/4u sin (r/B)², que se anula para r/B < 1e-162
  if(u<1e-300){ const x=(rB/(2*Math.sqrt(u)))**2; return g===Infinity?2*K0(rB)-W(x):W(u*(1+g))+W(x/g)-W(x+x/g); }
  if(u<3||aD+b2>100*u) return Math.max(0,talbot(u,aD,aD+b2,0));
  let s=0;
  for(const [x,w] of GLA){
    const y=u+x, k=b2/(4*y), X=aD*x/(4*u*y); let t=1, c=1, S=1, J=1;
    for(let n=1;n<500;n++){ t*=X/n; c*=k/n; S+=c; const d=t*S; J+=d; if(d<1e-17*J) break; }
    s+=w*Math.exp(-u-k-X)*J/y;
  }
  return s;
}

// Curvas B de Boulton (tiempos largos, en u_B = r²Sy/(4Tt)): parten de la meseta 2·K0(r/B)
// y tienden a Theis con Sy. Las curvas A coinciden con W(u, r/B) de Hantush.
function WbB(u,rB){
  if(!(u>0)) return u===0?Infinity:NaN;
  if(!(rB>0)) return rB===rB?W(u):NaN;
  const b2=rB*rB;
  // u < 1e-300 (con u subnormal Talbot da NaN o pierde cifras): con K0 de argumento pequeño la inversión es exacta, W(u) + W((r/B)²/4u), de la meseta
  // 2·K0(r/B) a Theis con Sy (con r/B no pequeño, (r/B)²/4u es enorme y queda W(u), el límite exacto); (r/B)²/4u sin (r/B)², como en Wb
  if(u<1e-300) return W(u)+W((rB/(2*Math.sqrt(u)))**2);
  return b2>1e90*u?W(u):Math.max(0,talbot(u,b2,0,b2));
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

// Levenberg-Marquardt genérico. res(p) devuelve el vector de residuos; opt: lo, hi (cotas), iter (máximo de iteraciones).
// Cotas por conjunto activo: si un parámetro está en su cota y tanto el paso como el gradiente (−Jᵀr) lo sacan, se fija y se
// resuelve el sistema reducido; con el gradiente hacia dentro no se fija (solo se recorta el paso), para no parar fuera del óptimo.
// Devuelve p, sse, rms, se, cov (covarianza de los parámetros libres; filas y columnas de los que quedan en una cota en 0),
// bnd (parámetro en una cota), it (iteraciones) y capped (se llegó al máximo de iteraciones sin converger).
function lm(res,p0,opt={}){
  const lo=opt.lo||p0.map(()=>-Infinity), hi=opt.hi||p0.map(()=>Infinity), mx=opt.iter||150, n=p0.length;
  const clamp=p=>p.map((v,i)=>Math.min(hi[i],Math.max(lo[i],v)));
  const sse=r=>r.reduce((a,x)=>a+x*x,0);
  const jac=(p,r0)=>{
    const h=1e-6, J=r0.map(()=>new Array(p.length).fill(0));
    for(let j=0;j<p.length;j++){ const q=p.slice(); q[j]+=h; const r=res(q); for(let i=0;i<r0.length;i++) J[i][j]=(r[i]-r0[i])/h; }
    return J;
  };
  let p=clamp(p0), r=res(p), e=sse(r), lam=1e-3, J=null, it=0;
  for(;it<mx;it++){
    J=jac(p,r);
    const A=Array.from({length:n},()=>new Array(n).fill(0)), g=new Array(n).fill(0);
    for(let i=0;i<r.length;i++) for(let a=0;a<n;a++){ g[a]-=J[i][a]*r[i]; for(let b=0;b<n;b++) A[a][b]+=J[i][a]*J[i][b]; }
    let ok=false, conv=false;
    for(let k=0;k<25&&lam<1e10;k++){
      const M=A.map((row,i)=>row.map((v,j)=>i===j?v*(1+lam)+1e-15:v)), fx=p.map(()=>false);
      let dp=solve(M,g);
      for(let q=0;dp&&q<n;q++){
        const nw=dp.map((d,i)=>!fx[i]&&((p[i]<=lo[i]&&d<0&&g[i]<0)||(p[i]>=hi[i]&&d>0&&g[i]>0))); if(!nw.includes(true)) break;
        nw.forEach((f,i)=>{ if(f){ fx[i]=true; for(let j=0;j<n;j++) M[i][j]=M[j][i]=+(i===j); } });
        dp=solve(M,g.map((v,i)=>fx[i]?0:v));
      }
      if(!dp){ lam*=10; continue; }
      const pn=clamp(p.map((v,i)=>v+dp[i])), rn=res(pn), en=sse(rn);
      if(isFinite(en)&&en<e){ conv=(e-en)<=1e-12*e; p=pn; r=rn; e=en; J=null; lam=Math.max(lam/10,1e-12); ok=true; break; }
      lam*=10;
    }
    if(!ok||conv) break;
  }
  const capped=it===mx; if(!capped) it++;
  // covarianza aproximada, con los parámetros libres (los que quedan en una cota no se estiman)
  if(!J) J=jac(p,r);
  const m=r.length, bnd=p.map((v,i)=>v<=lo[i]||v>=hi[i]), fr=p.map((_,i)=>i).filter(i=>!bnd[i]), nf=fr.length;
  const A=fr.map(a=>fr.map(b=>J.reduce((s,row)=>s+row[a]*row[b],0)));
  const C=m>nf?(nf?inverse(A):[]):null, s2=m>nf?e/(m-nf):NaN, cov=C?p.map(()=>p.map(()=>0)):null;
  if(C) fr.forEach((a,i)=>fr.forEach((b,j)=>{ cov[a][b]=s2*C[i][j]; }));
  const se=cov?cov.map((row,i)=>Math.sqrt(Math.max(0,row[i]))):p.map(()=>NaN);
  return {p,sse:e,rms:Math.sqrt(e/m),se,cov,bnd,it,capped};
}

// Regresión lineal y = a + b·x (con opción de pasar por el origen), con sumas centradas
function linfit(xs,ys,origin){
  const n=xs.length; if(n<(origin?1:2)) return null;
  let mx=0,my=0; for(let i=0;i<n;i++){ mx+=xs[i]; my+=ys[i]; } mx/=n; my/=n;
  // TSS = 0 si todos los y son iguales (la media redondeada, p. ej. de 0,1 tres veces, dejaba TSS ≈ 1e-34 y un R² centrado de −1e31)
  let tss=0; if(!ys.every(y=>y===ys[0])) for(let i=0;i<n;i++) tss+=(ys[i]-my)**2;
  if(origin){
    let sxy=0,sxx=0; for(let i=0;i<n;i++){ sxy+=xs[i]*ys[i]; sxx+=xs[i]*xs[i]; }
    const b=sxy/sxx; const rss=xs.reduce((a,x,i)=>a+(ys[i]-b*x)**2,0);
    const syy=ys.reduce((a,y)=>a+y*y,0); // r2: R² sin centrar, como en Excel con intersección = 0; r2c: R² centrado (1 − RSS/TSS)
    return {a:0,b,r2:syy>0?1-rss/syy:1,r2c:tss>0?1-rss/tss:(rss>0?NaN:1),rms:Math.sqrt(rss/n),n}; // con todos los y iguales y error, el R² centrado no está definido
  }
  let sxx=0,sxy=0;
  for(let i=0;i<n;i++){ sxx+=(xs[i]-mx)**2; sxy+=(xs[i]-mx)*(ys[i]-my); }
  const b=sxy/sxx, a=my-b*mx;
  let rss=0;
  for(let i=0;i<n;i++) rss+=(ys[i]-a-b*xs[i])**2;
  const r2=tss>0?1-rss/tss:1;
  return {a,b,r2,r2c:r2,rms:Math.sqrt(rss/n),n};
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
// Además de A, B, sh, rms y se (de ln A, ln B y ln forma) devuelve cov, bnd, capped e it de lm, y seS = error estándar de ln S
// (S ∝ B/A: var(ln S) = var(ln A) + var(ln B) − 2·cov(ln A, ln B)).
function fitType(kind,pts,A0,B0,sh0,mode,fixShape){
  const f=TYPE[kind].f, ns=fixShape?0:sh0.length;
  const unpack=p=>({A:Math.exp(p[0]),B:Math.exp(p[1]),sh:sh0.map((v,i)=>i<ns?Math.exp(p[2+i]):v)});
  const res=p=>{ const {A,B,sh}=unpack(p); return pts.map(o=>{ const m=A*f(B/o.t,sh); return mode==='log'?Math.log(o.s)-Math.log(Math.max(m,1e-300)):o.s-m; }); };
  const p0=[Math.log(A0),Math.log(B0),...sh0.slice(0,ns).map(Math.log)];
  const lo=[-50,-50,...TYPE[kind].shape.slice(0,ns).map(s=>Math.log(s.min))];
  const hi=[50,50,...TYPE[kind].shape.slice(0,ns).map(s=>Math.log(s.max))];
  const r=lm(res,p0,{lo,hi});
  const u=unpack(r.p), c=r.cov;
  const rms=Math.sqrt(pts.reduce((a,o)=>a+(o.s-u.A*f(u.B/o.t,u.sh))**2,0)/pts.length);
  return {...u,rms,se:r.se,cov:c,bnd:r.bnd,capped:r.capped,it:r.it,seS:c?Math.sqrt(Math.max(0,c[0][0]+c[1][1]-2*c[0][1])):NaN};
}

// De Glee: s = A·K0(r/L). Cotas: ln A en [−50, 50] y L entre r_min/100 (K0 ≤ 5e-45 en todos los puntos)
// y 1e6·r_max (K0 ≈ ln(2L/r) − γ: indistinguible de Thiem), para que L no desborde con datos que no decaen con r.
function fitDeGlee(pts,A0,L0,mode){
  const res=p=>pts.map(o=>{ const m=Math.exp(p[0])*K0(o.r/Math.exp(p[1])); return mode==='log'?Math.log(o.s)-Math.log(Math.max(m,1e-300)):o.s-m; });
  const rs=pts.map(o=>o.r), r=lm(res,[Math.log(A0),Math.log(L0)],{lo:[-50,Math.log(rs.reduce((a,v)=>Math.min(a,v),Infinity)/100)],hi:[50,Math.log(rs.reduce((a,v)=>Math.max(a,v),-Infinity)*1e6)]}); // sin Math.min(...rs), que desborda con muchos puntos
  const A=Math.exp(r.p[0]), L=Math.exp(r.p[1]);
  const rms=Math.sqrt(pts.reduce((a,o)=>a+(o.s-A*K0(o.r/L))**2,0)/pts.length);
  return {A,L,rms,se:r.se,cov:r.cov,bnd:r.bnd,capped:r.capped,it:r.it};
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
  const C=Math.exp(r.p[1]), P=r.p[2], ok=C0>0&&P>1.001&&P<3.999&&r.p[1]>-199.9&&r.p[1]<49.9&&C*Qs.reduce((a,v)=>Math.max(a,v),-Infinity)**P>=1e-3*ss.reduce((a,v)=>Math.max(a,v),-Infinity)&&(Qs.length<4||r.se[2]<0.5)&&sP(1.001)>=r.sse&&sP(3.999)>=r.sse;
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
// Inversa de W: u tal que W(u) = w (bisección en ln u; 60 pasos llegan a la precisión de la máquina). Para w > 40, u < 2,4e-18 y
// W(u) = −γ − ln u + u − …, así que u = e^{−γ−w} es exacta en doble precisión (la bisección se quedaba en e^{−50} desde w ≈ 49,4)
function Winv(w){
  if(!(w>0&&w<Infinity)) return NaN;
  if(w>40) return Math.exp(-EULER-w);
  let a=-50, b=Math.log(700);
  for(let k=0;k<60;k++){ const m=(a+b)/2; W(Math.exp(m))>w?a=m:b=m; }
  return Math.exp((a+b)/2);
}

const Core={EULER,W,I0,K0,Wh,Wb,WbB,stehfest,sTheis,sHantush,sDeGlee,solve,inverse,lm,linfit,TYPE,fitType,fitDeGlee,corrLibre,interpLog,stepTest,rorabaugh,imageWells,superpose,Winv};
if(typeof module!=='undefined') module.exports=Core;
