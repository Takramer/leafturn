/*!
 * leafturn: a page turn that bends like paper and still behaves like a web page.
 * MIT License, (c) 2026 Thomas Kramer. https://github.com/Takramer/leafturn
 *
 * Pages at rest are your own <img> elements. Only a page in motion is drawn, by WebGL2: a mesh of
 * the leaf wrapped round a cylinder lying on the fold line, so paper bends at any angle, with its
 * shading, a gloss where it rounds over, and the shadows it casts on the pages under it. While a
 * page lifts, its still-flat part stays the <img>, clipped at the fold. No WebGL2, or reduced
 * motion: pages crossfade.
 */var X=Math.PI,Se=(l,t,m)=>l+(t-l)*m,D=(l,t,m)=>Math.max(t,Math.min(m,l)),Le=()=>performance.now(),Ze=(l,t,m,p,d)=>{let h=l-m,v=Math.exp(-p*d),M=t+p*h;return[m+(h+M*d)*v,(t-p*M*d)*v]},me=Ze,Ye=`
const float PI = 3.14159265;
uniform vec2 W; uniform vec2 N; uniform vec2 F; uniform vec2 S;
float box(vec2 p, vec2 b) { vec2 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
// What the lifted paper casts on the paper under it at q (curl space, z = 0): the roll's shadow on
// the page it uncovers, and the flap's, a soft copy of its outline thrown away from the light.
float shadow(vec2 q, bool page) {
  float d = F.x, R = F.y, a = 0.;
  float s = dot(q - W, N) + d;
  if (page && s > 0.) {
    float ext = d >= PI * R * .5 ? R : R * sin(d / max(R, 1e-3));
    a = .34 * smoothstep(0., 24., d) * min(1., R / (.02 * W.x)) * exp(-max(s - ext, 0.) / (.05 * W.x + .7 * R));
  }
  float h = 2. * R;
  vec2 p = q - vec2(.22 * S.x, .32 * S.y) * h;
  float sp = dot(p - W, N) + d;
  if (sp <= 0.) {
    float e = box(p + N * (PI * R - 2. * sp) - W * .5, W * .5), b = 1.5 + .3 * h;
    a = 1. - (1. - a) * (1. - .26 * smoothstep(0., 4., h) * (1. - smoothstep(-b, b, e)));
  }
  return a;
}`,et=`#version 300 es
precision highp float;
in vec2 a;
uniform vec2 W; uniform vec2 N; uniform vec2 F; uniform vec2 S;
uniform vec4 B; // spine top (canvas px), perspective centre y, focal length
uniform vec2 C; // canvas size
uniform float K; // 0 while the leaf lands
out vec2 vUV; out vec2 vQ; out float vS;
const float PI = 3.14159265;
void main() {
  vec2 X = a * W, Y = vec2(X.x, S.y > 0. ? X.y : W.y - X.y);
  float d = F.x, R = F.y, s = dot(Y - W, N) + d;
  vec3 P = vec3(Y, 0.);
  if (s > 0.) {
    if (s < PI * R) { float th = s / R; P = vec3(Y + N * (R * sin(th) - s), R * (1. - cos(th))); }
    else P = vec3(Y + N * (PI * R - 2. * s), 2. * R);
    P.z += .6 * min(s, 1.) * step(K, -1.); // the flap over the flat leaf, never level with it; none while landing
  }
  if (S.y < 0.) P.y = W.y - P.y;
  vec3 Q = vec3(B.x + S.x * P.x, B.y + P.y, P.z);
  float w = 1. - Q.z / B.w;
  vec2 o = vec2(B.x, B.z), q = (o * w + Q.xy - o) / C * 2. - w;
  gl_Position = vec4(q.x, -q.y, -Q.z / B.w * w, w);
  vUV = a; vQ = Y; vS = s;
}`,tt=`#version 300 es
precision highp float;
in vec2 vUV; in vec2 vQ; in float vS;
uniform sampler2D TA, TB; // recto (lies right of the spine), verso
uniform vec2 L;           // x: the up face is the recto; y: front-facing is the up face
uniform float K;          // flat paper nearer the fold than this is the canvas's: -2 px, or 0 to draw none
out vec4 o;
${Ye}
void main() {
  if (vS < K) discard; // the flat part is the page's own <img>, clipped; 2 px of overlap hides the join
  bool up = gl_FrontFacing == (L.y > .5), ra = up == (L.x > .5);
  vec3 c = ra ? texture(TA, vUV).rgb : texture(TB, vec2(1. - vUV.x, vUV.y)).rgb;
  // The normal from the exact distance past the fold, per pixel: interpolated from the vertices it
  // smeared through edge-on in the cell that holds the fold, a grey band at the spine on landing.
  float th = clamp(vS / max(F.y, 1e-4), 0., PI);
  vec3 n = vec3(-N * sin(th), cos(th));
  n.x *= S.x; n.y *= S.y; n *= up ? 1. : -1.;
  // Flat paper keeps its own colour exactly, so the drawn leaf meets the <img> it replaces. Where it
  // bends: half from facing the reader, half from a light at the upper left, over a room's worth of
  // ambient, so paper turned away from the light dims to 62%, never to a flat grey; a soft gloss
  // along the roll. A roll thinner than a pixel and a half is not shaded at all: its one pixel
  // would read as a grey line at the spine.
  vec3 l = normalize(vec3(-.4, -.55, 1.)), h = normalize(l + vec3(0., 0., 1.));
  float bend = smoothstep(0., .03, 1. - n.z) * clamp(F.y / 1.5, 0., 1.);
  float lit = .62 + .38 * (.5 * max(n.z, 0.) + .5 * max(dot(n, l), 0.)) / (.5 + .5 * l.z);
  c = c * mix(1., lit, bend) + .22 * bend * pow(max(dot(n, h), 0.), 48.);
  if (up && vS <= 0.) c *= 1. - shadow(vQ, false);
  o = vec4(c, 1.);
}`,nt=`#version 300 es
in vec2 a;
uniform vec4 Q; uniform vec2 C;
out vec2 vP;
void main() { vP = Q.xy + a * Q.zw; vec2 q = vP / C * 2. - 1.; gl_Position = vec4(q.x, -q.y, 0., 1.); }`,rt=`#version 300 es
precision highp float;
in vec2 vP;
uniform vec4 B;
out vec4 o;
${Ye}
void main() {
  vec2 q = vec2(S.x * (vP.x - B.x), vP.y - B.y);
  if (S.y < 0.) q.y = W.y - q.y;
  float a = shadow(q, q.x >= 0. && q.y >= 0. && q.y <= W.y);
  o = vec4(0., 0., 0., a);
}`,Qe=(l,t,m)=>{let p=Math.min(l[0],t),d=Math.max(0,l[1]-m);return[t-(t-p)*D(1-d/(.5*(t-p)+1),0,1),Math.min(l[1],m)]},z=128,K=192,Me=(l,t,m,p)=>{let[d,h]=Qe(l,t,m),v=Math.hypot(d,h-m);v>t&&(d*=t/v,h=m+(h-m)*(t/v));let M=Math.hypot(t,m);v=Math.hypot(d,h),v>M&&(d*=M/v,h*=M/v);let U=t-d,C=m-h,w=Math.hypot(U,C);if(w<.5)return{n:[1,0],d:-1e4,R:0,P:[d,h],m:1e4,mx:1e4};let E=[U/w,C/w],s=Math.min(t*E[0],t*E[0]+m*E[1]);if(s<=0)return{n:[1,0],d:-1e4,R:0,P:[d,h],m:1e4,mx:1e4};let g=Math.max(0,2*s-w),A=1.5*Math.max(t/z,m/K)*D((d+t)/(.15*t),0,1),y=Math.max(A,Math.min(p*t,.035*t+.45*w,g/X*.95*D(g/(.2*t),0,1))),I=(w+X*y)/2;if(w<X*y){let N=0,q=X*y;for(let _=0;_<24;_++)I=(N+q)/2,I-y*Math.sin(I/y)<w?N=I:q=I}return{n:E,d:Math.min(I,s),R:y,P:[d,h],m:s,mx:Math.max(t*E[0],t*E[0]+m*E[1])}},Xe=(l,t,m)=>{let p=l.d-t*l.n[1],d=l.R,h=p<=0?0:p<X*d?p-d*Math.sin(p/d):2*p-X*d;return l.n[1]*h+t/2*(2*d/(m-2*d))},Oe=(l,t,m,p,d,h)=>{let v=Qe(l,t,m),M=Me(v,t,m,p);if(Xe(M,m,d)*1.3<=h)return M;let U=0,C=1,w=Me([v[0],m],t,m,p);for(let E=0;E<14;E++){let s=(U+C)/2,g=Me([v[0],Se(v[1],m,s)],t,m,p);Xe(g,m,d)*1.3<=h?(w=g,C=s):U=s}return w};function ot(l){let t=l.getContext("webgl2",{antialias:!0,premultipliedAlpha:!0,depth:!0});if(!t)return null;let m=(s,g)=>{let x=t.createProgram();for(let[y,I]of[[t.VERTEX_SHADER,s],[t.FRAGMENT_SHADER,g]]){let N=t.createShader(y);t.shaderSource(N,I),t.compileShader(N),t.attachShader(x,N)}if(t.bindAttribLocation(x,0,"a"),t.linkProgram(x),!t.getProgramParameter(x,t.LINK_STATUS))throw new Error(t.getProgramInfoLog(x)??"leafturn: shader");let A={};for(let y of["W","N","F","S","B","C","L","Q","TA","TB","K"])A[y]=t.getUniformLocation(x,y);return{p:x,u:A}},p=m(et,tt),d=m(nt,rt),h=new Float32Array((z+1)*(K+1)*2),v=new Uint16Array(z*K*6);for(let s=0,g=0;s<=K;s++)for(let x=0;x<=z;x++)h[g++]=x/z,h[g++]=s/K;for(let s=0,g=0;s<K;s++)for(let x=0;x<z;x++){let A=s*(z+1)+x,y=A+z+1;v.set([A,y,A+1,A+1,y,y+1],g),g+=6}let M=(s,g)=>{let x=t.createVertexArray();return t.bindVertexArray(x),t.bindBuffer(t.ARRAY_BUFFER,t.createBuffer()),t.bufferData(t.ARRAY_BUFFER,s,t.STATIC_DRAW),t.enableVertexAttribArray(0),t.vertexAttribPointer(0,2,t.FLOAT,!1,0,0),g&&(t.bindBuffer(t.ELEMENT_ARRAY_BUFFER,t.createBuffer()),t.bufferData(t.ELEMENT_ARRAY_BUFFER,g,t.STATIC_DRAW)),x},U=M(h,v),C=M(new Float32Array([0,0,1,0,0,1,1,1])),w=1,E=1;return{size(s,g,x){w=s,E=g,l.width=Math.round(s*x),l.height=Math.round(g*x),t.viewport(0,0,l.width,l.height)},tex(s){let g=t.createTexture();return t.bindTexture(t.TEXTURE_2D,g),t.texImage2D(t.TEXTURE_2D,0,t.RGBA,t.RGBA,t.UNSIGNED_BYTE,s),t.generateMipmap(t.TEXTURE_2D),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.LINEAR_MIPMAP_LINEAR),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,t.CLAMP_TO_EDGE),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,t.CLAMP_TO_EDGE),g},drop:s=>t.deleteTexture(s),clear(){t.clearColor(0,0,0,0),t.clear(t.COLOR_BUFFER_BIT|t.DEPTH_BUFFER_BIT)},draw(s){t.clearColor(0,0,0,0),t.clear(t.COLOR_BUFFER_BIT|t.DEPTH_BUFFER_BIT);let g=[s.spine[0],s.spine[1],s.spine[1]+s.H/2,s.f],x=A=>{t.uniform2f(A.W,s.W,s.H),t.uniform2f(A.N,s.g.n[0],s.g.n[1]),t.uniform2f(A.F,s.g.d,s.g.R),t.uniform2f(A.S,s.sx,s.sy),t.uniform4f(A.B,g[0],g[1],g[2],g[3]),t.uniform2f(A.C,w,E)};t.disable(t.DEPTH_TEST),t.enable(t.BLEND),t.blendFunc(t.ONE,t.ONE_MINUS_SRC_ALPHA),t.useProgram(d.p),x(d.u),t.bindVertexArray(C);for(let A of s.under)t.uniform4f(d.u.Q,A[0],A[1],A[2],A[3]),t.drawArrays(t.TRIANGLE_STRIP,0,4);t.disable(t.BLEND),t.enable(t.DEPTH_TEST),t.depthFunc(t.LESS),t.useProgram(p.p),x(p.u),t.uniform1f(p.u.K,s.k),t.uniform2f(p.u.L,s.recto?1:0,s.sx>0?1:0),t.activeTexture(t.TEXTURE0),t.bindTexture(t.TEXTURE_2D,s.ta),t.uniform1i(p.u.TA,0),t.activeTexture(t.TEXTURE1),t.bindTexture(t.TEXTURE_2D,s.tb),t.uniform1i(p.u.TB,1),t.bindVertexArray(U),t.drawElements(t.TRIANGLES,v.length,t.UNSIGNED_SHORT,0)},lost:()=>t.isContextLost()}}var it=(l,t,m,p=.13,d=8*t,h=40)=>Oe(l,t,m,p,d,h),at=`
.lt{position:relative;overflow:clip;overflow-clip-margin:48px;touch-action:pan-y pinch-zoom;user-select:none;-webkit-user-select:none;cursor:pointer;--lt-edge:#cfcfcc;--lt-paper:#fff;--lt-spine:rgb(0 0 0 / .14)}
.lt.lt-zoomed{touch-action:auto}
.lt:focus-visible{outline:2px solid currentColor;outline-offset:var(--lt-ring-offset,12px)}.lt[data-lt-pointer]:focus-visible{outline:none}
.lt-book{position:relative;margin:0 auto;will-change:transform}
.lt-face{position:absolute;top:0;left:50%;width:50%;height:100%;overflow:hidden;background:var(--lt-paper);display:none}
.lt-face[data-s]{display:block}.lt-face[data-s="l"]{left:0}.lt-face.lt-lift{z-index:1}
.lt-face>img{display:block;width:100%;height:100%;object-fit:cover;pointer-events:none;-webkit-user-drag:none}
.lt-face.lt-in,.lt-book.lt-in{z-index:1;animation:lt-in .24s cubic-bezier(.22,1,.36,1) both}
@keyframes lt-in{from{opacity:0}}
.lt-gl{position:absolute;top:-48px;left:-48px;width:calc(100% + 96px);height:calc(100% + 96px);z-index:1;pointer-events:none}
.lt-spine{position:absolute;left:50%;top:0;width:1px;height:100%;background:var(--lt-spine);z-index:2;pointer-events:none;transition:opacity .16s linear}
.lt-mv .lt-spine,.lt-closed .lt-spine{opacity:0}
.lt-live{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}`;function st(l,t={}){let m=matchMedia("(prefers-reduced-motion: reduce)"),p=()=>m.matches,d=new AbortController,h={signal:d.signal};if(!document.getElementById("lt-css")){let e=document.createElement("style");e.id="lt-css",e.textContent=at,document.head.append(e)}let v=[...l.querySelectorAll(":scope > img")];if(!v.length)throw new Error("leafturn: no <img> children");let M=t.cover??!0,U=t.margin??40,C=t.label??((e,n)=>e.length>1?`Pages ${e[0]} and ${e[1]} of ${n}`:`Page ${e[0]} of ${n}`),w=document.createElement("div");w.className="lt-book";let E=v.map(e=>{let n=document.createElement("div");return n.className="lt-face",n.append(e),w.append(n),n});if(E.length%2){let e=document.createElement("div");e.className="lt-face",w.append(e),E.push(e)}let s=document.createElement("canvas");s.className="lt-gl",s.setAttribute("aria-hidden","true");let g=document.createElement("span");g.className="lt-spine";let x=document.createElement("p");x.className="lt-live",x.setAttribute("aria-live","polite"),w.append(s,g),l.append(w,x),l.classList.add("lt"),l.hasAttribute("tabindex")||(l.tabIndex=0),l.setAttribute("role","group"),l.setAttribute("aria-roledescription","book");let A=E.length-1,y=E.length/2,I=v.length,N=t.ratio??(v[0].naturalWidth?v[0].naturalHeight/v[0].naturalWidth:1.414),q=0,_=()=>q,B=()=>Math.round(q*N),Y=48,f=0,k=!1,T=0,H=[],$e=(e,n)=>Array.from({length:Math.min(3,Math.ceil(e/4))},(o,r)=>`${n*(r+1)}px 0 0 var(${r%2?"--lt-paper":"--lt-edge"})`).join(", ")||"none",re=(e,n,o=!1)=>{let r=[e,n].map(c=>c>=0&&c<=A?c:-1),i=H.filter(c=>!r.includes(c));for(let c of i)E[c].classList.remove("lt-in"),o||E[c].removeAttribute("data-s");r.forEach((c,P)=>{if(c<0)return;let b=E[c];o&&!H.includes(c)&&(b.classList.remove("lt-in"),b.offsetWidth,b.classList.add("lt-in")),b.dataset.s=P?"r":"l",b.style.boxShadow=$e(P?y-Math.ceil(c/2):Math.ceil(c/2),P?1:-1)}),o&&i.length&&setTimeout(()=>i.forEach(c=>{H.includes(c)||(E[c].removeAttribute("data-s"),E[c].classList.remove("lt-in"))}),260),H=r.filter(c=>c>=0)},J=(e=!1)=>re(2*T-1,2*T,e),L=p()?null:(()=>{try{return ot(s)}catch{return null}})();s.addEventListener("webglcontextlost",()=>{L=null,V.clear(),a&&!k&&!u?.own&&ee(!1)},h);let V=new Map,oe=0,ae=document.createElement("canvas"),de=e=>{let n=V.get(e);if(n)return V.delete(e),V.set(e,n),n;let o=(async()=>{let r=E[e].querySelector("img"),i=oe,c=Math.round(i*N);r&&(r.loading="eager");let P=r?await r.decode().then(()=>createImageBitmap(r,{resizeWidth:i,resizeHeight:c,resizeQuality:"high"})).catch(()=>null):null;if(!L)throw new Error("leafturn: no WebGL");if(P){let S=L.tex(P);return P.close(),S}ae.width=i,ae.height=c;let b=ae.getContext("2d",{willReadFrequently:!0});return b.fillStyle=getComputedStyle(l).getPropertyValue("--lt-paper")||"#fff",b.fillRect(0,0,i,c),L.tex(ae)})();for(V.set(e,o),o.catch(()=>V.delete(e));V.size>8;){let[r,i]=V.entries().next().value;V.delete(r),i.then(c=>L?.drop(c),()=>{})}return o},_e=e=>"requestIdleCallback"in window?requestIdleCallback(e,{timeout:600}):setTimeout(e,60),he=()=>{if(!L)return;let e=[2*T,2*T+1,2*T-2,2*T-1].filter(o=>o>=0&&o<=A&&!V.has(o)),n=()=>{let o=e.shift();o!==void 0&&L&&de(o).finally(()=>_e(n))};_e(n)},a=null,ie=0,se=()=>l.classList.toggle("lt-mv",!!a&&!a.peel),Z=()=>{if(!L||!a)return;let e=_(),n=B(),o=Oe(a.P,e,n,a.stiff,8*e,U);a.P=o.P;let r=[e,n],i=[],c=R=>(R[0]-r[0])*o.n[0]+(R[1]-r[1])*o.n[1]+o.d,P=[[0,0],[e,0],[e,n],[0,n]];P.forEach((R,j)=>{let W=P[(j+1)%4],fe=c(R),De=c(W);if(fe<=0&&i.push(R),fe<=0!=De<=0){let We=fe/(fe-De);i.push([Se(R[0],W[0],We),Se(R[1],W[1],We)])}});let b=o.mx-o.d<2;b&&(i.length=0),b!==a.landing&&(a.landing=b,b?re(a.dir>0?2*T+1:2*T-3,a.dir>0?2*T+2:2*T-2):re(a.dir>0?2*T-1:2*T-3,a.dir>0?2*T+2:2*T)),a.el.style.clipPath=`polygon(${(i.length?i:[[0,0]]).map(([R,j])=>`${(a.dir>0?R:e-R).toFixed(2)}px ${(a.bot?j:n-j).toFixed(2)}px`).join(", ")})`;let S=[...new Set([...H.map(R=>E[R].dataset.s),a.el.dataset.s])].map(R=>[Y+(R==="r"?e:0),Y,e,n]);L.draw({W:e,H:n,g:o,sx:a.dir,sy:a.bot?1:-1,spine:[Y+e,Y],f:8*e,recto:a.dir>0,ta:a.ta,tb:a.tb,under:S,k:b?0:-2})},pe=async(e,n,o=!1)=>{let r=e>0?T:T-1,i=++ie;if(!L||r<0||r>=y)return!1;let c,P;try{[c,P]=await Promise.all([de(2*r),de(2*r+1)])}catch{return!1}if(i!==ie||!L||o&&k)return!1;let b=E[e>0?2*r:2*r+1];le&&Fe();let S=M&&(r===0||r===y-1);return a={j:r,dir:e,bot:n,stiff:S?t.coverStiffness??.24:t.stiffness??.13,P:[_(),B()],peel:o,ta:c,tb:P,el:b},re(e>0?2*T-1:2*T-3,e>0?2*T+2:2*T),b.dataset.s=e>0?"r":"l",b.classList.add("lt-lift"),Z(),se(),!0},le=0,Fe=()=>{clearTimeout(le),le=0,s.style.transition=s.style.opacity="",a||L?.clear()},ee=e=>{if(!a)return;e&&(T+=a.dir);let n=a.el;n.classList.remove("lt-lift"),n.style.clipPath="",e&&n.removeAttribute("data-s"),a=null,F=null,ie++,J(),se(),e&&L?(s.style.transition="opacity 160ms linear",s.style.opacity="0",le=setTimeout(Fe,170)):L?.clear(),setTimeout(he,120)},F=null,Be=(e,n)=>{let o=Math.max(0,n-e.t0)/1e3,r=me(e.from[0],e.v[0],e.to[0],e.w,o),i=me(e.from[1],e.v[1],e.to[1],e.w,o);return{P:[r[0],i[0]],v:[r[1],i[1]]}},be=(e,n,o)=>new Promise(r=>{if(!a)return r();let i=Le(),c=F?Be(F,i):{P:a.P,v:[0,0]};F?.done();let P=F={from:c.P,v:o??c.v,to:e,t0:i,w:n,done:r},b=S=>{if(F!==P||!a)return r();let R=Be(P,S);if(a.P=R.P,Z(),Math.hypot(R.P[0]-e[0],R.P[1]-e[1])<.1&&Math.hypot(...R.v)<4)return a.P=e,Z(),F=null,r();requestAnimationFrame(b)};requestAnimationFrame(b)}),Ve=0,ve=e=>M?e===0?-q/2:e===y?q/2:0:0,ce=(e,n=!1)=>{Ve=e,w.style.transform=`translateX(${n?e.toFixed(2):Math.round(e)}px)`},Ie=(e,n)=>new Promise(o=>{let r=Ve;if(r===e)return o();if(p()||!L)return ce(e),w.classList.remove("lt-in"),w.offsetWidth,w.classList.add("lt-in"),o();let i=Le(),c=9/n,P=b=>{let[S]=me(r,0,e,c,Math.max(0,b-i)/1e3);if(Math.abs(S-e)<.3)return ce(e),o();ce(S,!0),requestAnimationFrame(P)};requestAnimationFrame(P)}),je=async(e,n,o)=>{if(!L||p()||L.lost())return T+=e,J(!0);if(Q(),!await pe(e,n))return T+=e,J();let r=a,i=_(),c=B(),P=Le(),b=11/o;await new Promise(S=>{let R=j=>{if(a!==r)return S();let[W]=me(0,0,1,b,Math.max(0,j-P)/1e3);if(2*i*(1-W)<.1)return S();r.P=[i-2*i*W,c-.14*c*Math.sin(X*W)],Z(),requestAnimationFrame(R)};requestAnimationFrame(R)}),a===r&&ee(!0)},Q=()=>{ie++,a&&ee(!1)},ge=()=>{let e=[2*f-1,2*f].filter(n=>n>=0&&n<I).map(n=>n+1);x.textContent=C(e,I),l.classList.toggle("lt-closed",M&&(f===0||f===y)),t.onChange?.(f)},te=e=>{Q(),f=D(e,0,y),T!==f&&(T=f,J(),he()),ce(ve(f)),ge()},G=0,ne=-1,xe=!1,ye="bottom",O=async(e,n=1)=>{if(k){Math.abs(e-f)===1&&(G+=e-f);return}if(u||Q(),a||e<0||e>y||e===f)return;if(Math.abs(e-f)>1)return te(e);let o=f,r=ye==="bottom";ye="bottom",k=!0,f=e,ge(),await Promise.all([je(e>o?1:-1,r,n),Ie(ve(e),n)]),qe()},qe=()=>{if(k=!1,xe)return xe=!1,G=0,ne=-1,Ae();if(ne>=0){let e=ne;if(ne=-1,G=0,e!==f)return te(e)}if(G=D(G,-f,y-f),G){let e=Math.sign(G);G-=e,O(f+e,.5)}};l.addEventListener("blur",()=>delete l.dataset.ltPointer,h),l.addEventListener("keydown",e=>{if(delete l.dataset.ltPointer,e.altKey||e.ctrlKey||e.metaKey)return;let n={ArrowLeft:f-1,ArrowRight:f+1,PageUp:f-1,PageDown:f+1,Home:0,End:y}[e.key];n!==void 0&&(e.preventDefault(),e.key==="Home"||e.key==="End"?(G=0,k?ne=n:n!==f&&te(n)):O(n))},h);let u=null,$=null,ke=e=>!k&&!!L&&!p()&&f+e>=0&&f+e<=y,Ne=()=>(visualViewport?.scale??1)>1.01;visualViewport?.addEventListener("resize",()=>l.classList.toggle("lt-zoomed",Ne()),h);let we=e=>{let n=w.getBoundingClientRect(),o=e.clientX-n.left,r=e.clientY-n.top,i=Math.hypot(_(),B())/5;return{on:o>0&&r>0&&o<n.width&&r<n.height,left:o<n.width/2,bot:r>=n.height/2,corner:(o<i||o>n.width-i)&&(r<i||r>n.height-i)}},Ee=(e,n)=>{let o=w.getBoundingClientRect(),r=B(),i=e.clientX-o.left-_(),c=e.clientY-o.top;return[n.dir*i,n.bot?c:r-c]},Ke=e=>{let n=we(e);!n.on||M&&(f===0&&n.left||f===y&&!n.left)||(ye=n.bot?"bottom":"top",O(f+(n.left?-1:1)))},ue=async(e,n)=>{let o=a,r=_(),i=B();k=!0,o.peel=!1,se(),e&&(f=D(f+o.dir,0,y),ge()),await Promise.all([be(e?[-r,i]:[r,i],13,n),Ie(ve(f),1)]),a===o&&ee(e),qe()},He=(e,n)=>{let o=e.hist,r=o[0],i=o[o.length-1];if(!i||n-i[0]>60)return[0,0];let c=(i[0]-r[0])/1e3;return c>.008?[(i[1]-r[1])/c,(i[2]-r[2])/c]:[0,0]},Pe=0,Ue=()=>{Pe||(Pe=requestAnimationFrame(()=>{Pe=0,Z()}))};l.addEventListener("pointerdown",e=>{if(!e.isPrimary){u?.own&&a&&ue(!1,[0,0]),u=null;return}if(!(e.button!==0||u||e.pointerType==="touch"&&Ne())){if(l.dataset.ltPointer="",l.focus({preventScroll:!0}),a?.peel&&F){let n=F.to;n[0]===_()&&n[1]===B()&&Q()}u={id:e.pointerId,x:e.clientX,y:e.clientY,mouse:e.pointerType==="mouse",...we(e),moved:!1,own:!1,d:1,P0:[0,0],hist:[]},a?.peel&&!k&&(F?.done(),F=null,u.d=a.dir,u.own=!0,u.P0=a.P,a.peel=!1,se()),l.setPointerCapture(e.pointerId)}},h),l.addEventListener("pointermove",e=>{if(!u){e.pointerType==="mouse"&&Re(e);return}if(e.pointerId!==u.id)return;let n=e.clientX-u.x,o=e.clientY-u.y;if(!u.moved){if(Math.hypot(n,o)<(u.mouse?4:10))return;if(!u.own&&!(u.mouse&&u.corner)&&Math.abs(o)>Math.abs(n)){u=null;return}if(u.moved=!0,!u.own&&(u.d=u.mouse&&u.corner?u.left?-1:1:n<0?1:-1,ke(u.d))){let r=u;r.own=!0,r.P0=[_(),B()],pe(r.d,r.bot).then(i=>{!i&&u===r?r.own=!1:u!==r&&a?ue(!1,[0,0]):Ue()})}}if(u.own&&a){let r=Ee(e,a),i=Ee({clientX:u.x,clientY:u.y},a);for(a.P=[u.P0[0]+r[0]-i[0],u.P0[1]+r[1]-i[1]],u.hist.push([e.timeStamp,a.P[0],a.P[1]]);u.hist.length>2&&e.timeStamp-u.hist[0][0]>90;)u.hist.shift();Ue()}},h),l.addEventListener("pointerup",e=>{if(!u||e.pointerId!==u.id)return;let n=u,o=e.clientX-n.x,r=e.clientY-n.y;if(u=null,n.own){if(!a)return;let i=He(n,e.timeStamp),c=a.P[0],P=M&&(f===0||f===y)?.5*_():0,b=!n.moved||c+i[0]*.12<P||!n.mouse&&c-n.P0[0]<=-40&&i[0]<60;return void ue(b,i)}if(!n.moved)return Ke(e);Math.abs(o)>=40&&Math.abs(o)>Math.abs(r)&&O(f+(o<0?1:-1))},h),l.addEventListener("pointercancel",e=>{if(u?.id!==e.pointerId)return;let n=u.own;u=null,n&&a&&ue(!1,[0,0])},h),l.addEventListener("dragstart",e=>e.preventDefault(),h);let Je=(e,n)=>{let o=_(),r=B(),i=Ee(e,n),c=i[0]-o,P=i[1]-r,b=Math.hypot(c,P),S=b>1?[c/b,P/b]:[-Math.SQRT1_2,-Math.SQRT1_2],R=D(.06*o+.35*b,.06*o,.16*o);be([o+S[0]*R,r+S[1]*R],24)},Ce=()=>{let e=a;be([_(),B()],30).then(()=>{a===e&&e.peel&&F===null&&(ee(!1),$&&Re($))})},Te=!1,Re=e=>{if($=e,k||u||Te||p()||!L)return;let n=we(e),o=n.left?-1:1,r=n.on&&n.corner&&ke(o);if(a)return a.peel?r&&a.dir===o&&a.bot===n.bot?Je(e,a):F?.to[0]===_()&&F?.to[1]===B()?void 0:Ce():void 0;r&&(Te=!0,pe(o,n.bot,!0).then(i=>{Te=!1,i&&$&&Re($)}))};l.addEventListener("pointerleave",()=>{$=null,!u&&a?.peel&&Ce()},h);let Ge=0,Ae=()=>{if(k){xe=!0;return}Q(),!t.ratio&&v[0].naturalWidth&&(N=v[0].naturalHeight/v[0].naturalWidth),q=Math.max(2,Math.floor(l.clientWidth/4)*2),w.style.width=`${2*q}px`,w.style.height=`${B()}px`;let e=Math.min(3,devicePixelRatio||1),n=D(Math.ceil(q*e),256,2048);if(L?.size(2*q+2*Y,B()+2*Y,e),Math.abs(n-oe)>oe*.15){oe=n;for(let o of V.values())o.then(r=>L?.drop(r),()=>{});V.clear()}te(f),he()},ze=new ResizeObserver(([e])=>{let n=Math.round(e.contentRect.width);n!==Ge&&(Ge=n,requestAnimationFrame(Ae))});return ze.observe(l),v[0].complete||v[0].addEventListener("load",()=>requestAnimationFrame(Ae),{once:!0,signal:d.signal}),J(),{next:()=>O(f+1),prev:()=>O(f-1),go:e=>te(e),get spread(){return f},get spreads(){return y+1},destroy(){Q(),d.abort(),ze.disconnect(),L=null,s.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext(),s.remove(),g.remove(),x.remove(),l.classList.remove("lt","lt-mv","lt-closed","lt-zoomed")}}}export{st as createBook,it as foldGeometry,Ze as spring};
