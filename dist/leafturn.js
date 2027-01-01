/*!
 * leafturn: a page turn that bends like paper and still behaves like a web page.
 * MIT License, (c) 2026-2027 Thomas Kramer. https://github.com/Takramer/leafturn
 *
 * Pages at rest are your own <img> elements. Only a page in motion is drawn, by WebGL2: a mesh of
 * the leaf wrapped round a cylinder lying on the fold line, so paper bends at any angle, with its
 * shading, a gloss where it rounds over, and the shadows it casts on the pages under it. While a
 * page lifts, its still-flat part stays the <img>, clipped at the fold. No WebGL2, or reduced
 * motion: pages crossfade.
 */var X=Math.PI,_e=(s,t,m)=>s+(t-s)*m,D=(s,t,m)=>Math.max(t,Math.min(m,s)),Me=()=>performance.now(),tt=(s,t,m,p,d)=>{let h=s-m,b=Math.exp(-p*d),M=t+p*h;return[m+(h+M*d)*b,(t-p*M*d)*b]},de=tt,Oe=`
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
}`,nt=`#version 300 es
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
}`,rt=`#version 300 es
precision highp float;
in vec2 vUV; in vec2 vQ; in float vS;
uniform sampler2D TA, TB; // recto (lies right of the spine), verso
uniform vec2 L;           // x: the up face is the recto; y: front-facing is the up face
uniform float K;          // flat paper nearer the fold than this is the canvas's: -2 px, or 0 to draw none
out vec4 o;
${Oe}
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
}`,ot=`#version 300 es
in vec2 a;
uniform vec4 Q; uniform vec2 C;
out vec2 vP;
void main() { vP = Q.xy + a * Q.zw; vec2 q = vP / C * 2. - 1.; gl_Position = vec4(q.x, -q.y, 0., 1.); }`,it=`#version 300 es
precision highp float;
in vec2 vP;
uniform vec4 B;
out vec4 o;
${Oe}
void main() {
  vec2 q = vec2(S.x * (vP.x - B.x), vP.y - B.y);
  if (S.y < 0.) q.y = W.y - q.y;
  float a = shadow(q, q.x >= 0. && q.y >= 0. && q.y <= W.y);
  o = vec4(0., 0., 0., a);
}`,$e=(s,t,m)=>{let p=Math.min(s[0],t),d=Math.max(0,s[1]-m);return[t-(t-p)*D(1-d/(.5*(t-p)+1),0,1),Math.min(s[1],m)]},z=128,H=192,Se=(s,t,m,p)=>{let[d,h]=$e(s,t,m),b=Math.hypot(d,h-m);b>t&&(d*=t/b,h=m+(h-m)*(t/b));let M=Math.hypot(t,m);b=Math.hypot(d,h),b>M&&(d*=M/b,h*=M/b);let N=t-d,U=m-h,y=Math.hypot(N,U);if(y<.5)return{n:[1,0],d:-1e4,R:0,P:[d,h],m:1e4,mx:1e4};let w=[N/y,U/y],l=Math.min(t*w[0],t*w[0]+m*w[1]);if(l<=0)return{n:[1,0],d:-1e4,R:0,P:[d,h],m:1e4,mx:1e4};let x=Math.max(0,2*l-y),R=1.5*Math.max(t/z,m/H)*D((d+t)/(.15*t),0,1),S=Math.max(R,Math.min(p*t,.035*t+.45*y,x/X*.95*D(x/(.2*t),0,1))),A=(y+X*S)/2;if(y<X*S){let C=0,Y=X*S;for(let q=0;q<24;q++)A=(C+Y)/2,A-S*Math.sin(A/S)<y?C=A:Y=A}return{n:w,d:Math.min(A,l),R:S,P:[d,h],m:l,mx:Math.max(t*w[0],t*w[0]+m*w[1])}},Qe=(s,t,m)=>{let p=s.d-t*s.n[1],d=s.R,h=p<=0?0:p<X*d?p-d*Math.sin(p/d):2*p-X*d;return s.n[1]*h+t/2*(2*d/(m-2*d))},je=(s,t,m,p,d,h)=>{let b=$e(s,t,m),M=Se(b,t,m,p);if(Qe(M,m,d)*1.3<=h)return M;let N=0,U=1,y=Se([b[0],m],t,m,p);for(let w=0;w<14;w++){let l=(N+U)/2,x=Se([b[0],_e(b[1],m,l)],t,m,p);Qe(x,m,d)*1.3<=h?(y=x,U=l):N=l}return y};function at(s){let t=s.getContext("webgl2",{antialias:!0,premultipliedAlpha:!0,depth:!0});if(!t)return null;let m=(l,x)=>{let g=t.createProgram();for(let[S,A]of[[t.VERTEX_SHADER,l],[t.FRAGMENT_SHADER,x]]){let C=t.createShader(S);t.shaderSource(C,A),t.compileShader(C),t.attachShader(g,C)}if(t.bindAttribLocation(g,0,"a"),t.linkProgram(g),!t.getProgramParameter(g,t.LINK_STATUS))throw new Error(t.getProgramInfoLog(g)??"leafturn: shader");let R={};for(let S of["W","N","F","S","B","C","L","Q","TA","TB","K"])R[S]=t.getUniformLocation(g,S);return{p:g,u:R}},p=m(nt,rt),d=m(ot,it),h=new Float32Array((z+1)*(H+1)*2),b=new Uint16Array(z*H*6);for(let l=0,x=0;l<=H;l++)for(let g=0;g<=z;g++)h[x++]=g/z,h[x++]=l/H;for(let l=0,x=0;l<H;l++)for(let g=0;g<z;g++){let R=l*(z+1)+g,S=R+z+1;b.set([R,S,R+1,R+1,S,S+1],x),x+=6}let M=(l,x)=>{let g=t.createVertexArray();return t.bindVertexArray(g),t.bindBuffer(t.ARRAY_BUFFER,t.createBuffer()),t.bufferData(t.ARRAY_BUFFER,l,t.STATIC_DRAW),t.enableVertexAttribArray(0),t.vertexAttribPointer(0,2,t.FLOAT,!1,0,0),x&&(t.bindBuffer(t.ELEMENT_ARRAY_BUFFER,t.createBuffer()),t.bufferData(t.ELEMENT_ARRAY_BUFFER,x,t.STATIC_DRAW)),g},N=M(h,b),U=M(new Float32Array([0,0,1,0,0,1,1,1])),y=1,w=1;return{size(l,x,g){y=l,w=x,s.width=Math.round(l*g),s.height=Math.round(x*g),t.viewport(0,0,s.width,s.height)},tex(l){let x=t.createTexture();return t.bindTexture(t.TEXTURE_2D,x),t.texImage2D(t.TEXTURE_2D,0,t.RGBA,t.RGBA,t.UNSIGNED_BYTE,l),t.generateMipmap(t.TEXTURE_2D),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.LINEAR_MIPMAP_LINEAR),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,t.CLAMP_TO_EDGE),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,t.CLAMP_TO_EDGE),x},drop:l=>t.deleteTexture(l),clear(){t.clearColor(0,0,0,0),t.clear(t.COLOR_BUFFER_BIT|t.DEPTH_BUFFER_BIT)},draw(l){t.clearColor(0,0,0,0),t.clear(t.COLOR_BUFFER_BIT|t.DEPTH_BUFFER_BIT);let x=[l.spine[0],l.spine[1],l.spine[1]+l.H/2,l.f],g=R=>{t.uniform2f(R.W,l.W,l.H),t.uniform2f(R.N,l.g.n[0],l.g.n[1]),t.uniform2f(R.F,l.g.d,l.g.R),t.uniform2f(R.S,l.sx,l.sy),t.uniform4f(R.B,x[0],x[1],x[2],x[3]),t.uniform2f(R.C,y,w)};t.disable(t.DEPTH_TEST),t.enable(t.BLEND),t.blendFunc(t.ONE,t.ONE_MINUS_SRC_ALPHA),t.useProgram(d.p),g(d.u),t.bindVertexArray(U);for(let R of l.under)t.uniform4f(d.u.Q,R[0],R[1],R[2],R[3]),t.drawArrays(t.TRIANGLE_STRIP,0,4);t.disable(t.BLEND),t.enable(t.DEPTH_TEST),t.depthFunc(t.LESS),t.useProgram(p.p),g(p.u),t.uniform1f(p.u.K,l.k),t.uniform2f(p.u.L,l.recto?1:0,l.sx>0?1:0),t.activeTexture(t.TEXTURE0),t.bindTexture(t.TEXTURE_2D,l.ta),t.uniform1i(p.u.TA,0),t.activeTexture(t.TEXTURE1),t.bindTexture(t.TEXTURE_2D,l.tb),t.uniform1i(p.u.TB,1),t.bindVertexArray(N),t.drawElements(t.TRIANGLES,b.length,t.UNSIGNED_SHORT,0)},lost:()=>t.isContextLost()}}var lt=(s,t,m,p=.13,d=8*t,h=40)=>je(s,t,m,p,d,h),st=`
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
.lt-live{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}`;function ct(s,t={}){let m=matchMedia("(prefers-reduced-motion: reduce)"),p=()=>m.matches,d=new AbortController,h={signal:d.signal};if(!document.getElementById("lt-css")){let e=document.createElement("style");e.id="lt-css",e.textContent=st,document.head.append(e)}let b=[...s.querySelectorAll(":scope > img")];if(!b.length)throw new Error("leafturn: no <img> children");let M=t.cover??!0,N=t.margin??40,U=t.label??((e,n)=>e.length>1?`Pages ${e[0]} and ${e[1]} of ${n}`:`Page ${e[0]} of ${n}`),y=document.createElement("div");y.className="lt-book";let w=b.map(e=>{let n=document.createElement("div");return n.className="lt-face",n.append(e),y.append(n),n});if(w.length%2){let e=document.createElement("div");e.className="lt-face",y.append(e),w.push(e)}let l=document.createElement("canvas");l.className="lt-gl",l.setAttribute("aria-hidden","true");let x=document.createElement("span");x.className="lt-spine";let g=document.createElement("p");g.className="lt-live",g.setAttribute("aria-live","polite"),y.append(l,x),s.append(y,g),s.classList.add("lt");let R=!s.hasAttribute("tabindex");R&&(s.tabIndex=0),s.setAttribute("role","group"),s.setAttribute("aria-roledescription","book");let S=w.length-1,A=w.length/2,C=b.length,Y=t.ratio??(b[0].naturalWidth?b[0].naturalHeight/b[0].naturalWidth:1.414),q=0,V=()=>q,B=()=>Math.round(q*Y),Q=48,f=0,k=!1,P=0,J=[],Ke=(e,n)=>Array.from({length:Math.min(3,Math.ceil(e/4))},(o,r)=>`${n*(r+1)}px 0 0 var(${r%2?"--lt-paper":"--lt-edge"})`).join(", ")||"none",oe=(e,n,o=!1)=>{let r=[e,n].map(c=>c>=0&&c<=S?c:-1),a=J.filter(c=>!r.includes(c));for(let c of a)w[c].classList.remove("lt-in"),o||w[c].removeAttribute("data-s");r.forEach((c,E)=>{if(c<0)return;let v=w[c];o&&!J.includes(c)&&(v.classList.remove("lt-in"),v.offsetWidth,v.classList.add("lt-in")),v.dataset.s=E?"r":"l",v.style.boxShadow=Ke(E?A-Math.ceil(c/2):Math.ceil(c/2),E?1:-1)}),o&&a.length&&setTimeout(()=>a.forEach(c=>{J.includes(c)||(w[c].removeAttribute("data-s"),w[c].classList.remove("lt-in"))}),260),J=r.filter(c=>c>=0)},Z=(e=!1)=>oe(2*P-1,2*P,e),L=p()?null:(()=>{try{return at(l)}catch{return null}})();l.addEventListener("webglcontextlost",()=>{L=null,I.clear(),i&&!k&&!u?.own&&te(!1)},h);let I=new Map,ie=0,ae=document.createElement("canvas"),he=e=>{let n=I.get(e);if(n)return I.delete(e),I.set(e,n),n;let o=(async()=>{let r=w[e].querySelector("img"),a=ie,c=Math.round(a*Y);r&&(r.loading="eager");let E=r?await r.decode().then(()=>createImageBitmap(r,{resizeWidth:a,resizeHeight:c,resizeQuality:"high"})).catch(()=>null):null;if(!L)throw new Error("leafturn: no WebGL");if(E){let _=L.tex(E);return E.close(),_}ae.width=a,ae.height=c;let v=ae.getContext("2d",{willReadFrequently:!0});return v.fillStyle=getComputedStyle(s).getPropertyValue("--lt-paper")||"#fff",v.fillRect(0,0,a,c),L.tex(ae)})();for(I.set(e,o),o.catch(()=>I.delete(e));I.size>8;){let[r,a]=I.entries().next().value;I.delete(r),a.then(c=>L?.drop(c),()=>{})}return o},Fe=e=>"requestIdleCallback"in window?requestIdleCallback(e,{timeout:600}):setTimeout(e,60),pe=()=>{if(!L)return;let e=[2*P,2*P+1,2*P-2,2*P-1].filter(o=>o>=0&&o<=S&&!I.has(o)),n=()=>{let o=e.shift();o!==void 0&&L&&he(o).finally(()=>Fe(n))};Fe(n)},i=null,se=0,le=()=>s.classList.toggle("lt-mv",!!i&&!i.peel),ee=()=>{if(!L||!i)return;let e=V(),n=B(),o=je(i.P,e,n,i.stiff,8*e,N);i.P=o.P;let r=[e,n],a=[],c=T=>(T[0]-r[0])*o.n[0]+(T[1]-r[1])*o.n[1]+o.d,E=[[0,0],[e,0],[e,n],[0,n]];E.forEach((T,K)=>{let W=E[(K+1)%4],me=c(T),Xe=c(W);if(me<=0&&a.push(T),me<=0!=Xe<=0){let Ye=me/(me-Xe);a.push([_e(T[0],W[0],Ye),_e(T[1],W[1],Ye)])}});let v=o.mx-o.d<2;v&&(a.length=0),v!==i.landing&&(i.landing=v,v?oe(i.dir>0?2*P+1:2*P-3,i.dir>0?2*P+2:2*P-2):oe(i.dir>0?2*P-1:2*P-3,i.dir>0?2*P+2:2*P)),i.el.style.clipPath=`polygon(${(a.length?a:[[0,0]]).map(([T,K])=>`${(i.dir>0?T:e-T).toFixed(2)}px ${(i.bot?K:n-K).toFixed(2)}px`).join(", ")})`;let _=[...new Set([...J.map(T=>w[T].dataset.s),i.el.dataset.s])].map(T=>[Q+(T==="r"?e:0),Q,e,n]);L.draw({W:e,H:n,g:o,sx:i.dir,sy:i.bot?1:-1,spine:[Q+e,Q],f:8*e,recto:i.dir>0,ta:i.ta,tb:i.tb,under:_,k:v?0:-2})},be=async(e,n,o=!1)=>{let r=e>0?P:P-1,a=++se;if(!L||r<0||r>=A)return!1;let c,E;try{[c,E]=await Promise.all([he(2*r),he(2*r+1)])}catch{return!1}if(a!==se||!L||o&&k)return!1;let v=w[e>0?2*r:2*r+1];ce&&Be();let _=M&&(r===0||r===A-1);return i={j:r,dir:e,bot:n,stiff:_?t.coverStiffness??.24:t.stiffness??.13,P:[V(),B()],peel:o,ta:c,tb:E,el:v},oe(e>0?2*P-1:2*P-3,e>0?2*P+2:2*P),v.dataset.s=e>0?"r":"l",v.classList.add("lt-lift"),ee(),le(),!0},ce=0,Be=()=>{clearTimeout(ce),ce=0,l.style.transition=l.style.opacity="",i||L?.clear()},te=e=>{if(!i)return;e&&(P+=i.dir);let n=i.el;n.classList.remove("lt-lift"),n.style.clipPath="",e&&n.removeAttribute("data-s"),i=null,F=null,se++,Z(),le(),e&&L?(l.style.transition="opacity 160ms linear",l.style.opacity="0",ce=setTimeout(Be,170)):L?.clear(),setTimeout(pe,120)},F=null,Ve=(e,n)=>{let o=Math.max(0,n-e.t0)/1e3,r=de(e.from[0],e.v[0],e.to[0],e.w,o),a=de(e.from[1],e.v[1],e.to[1],e.w,o);return{P:[r[0],a[0]],v:[r[1],a[1]]}},ve=(e,n,o)=>new Promise(r=>{if(!i)return r();let a=Me(),c=F?Ve(F,a):{P:i.P,v:[0,0]};F?.done();let E=F={from:c.P,v:o??c.v,to:e,t0:a,w:n,done:r},v=_=>{if(F!==E||!i)return r();let T=Ve(E,_);if(i.P=T.P,ee(),Math.hypot(T.P[0]-e[0],T.P[1]-e[1])<.1&&Math.hypot(...T.v)<4)return i.P=e,ee(),F=null,r();requestAnimationFrame(v)};requestAnimationFrame(v)}),Ie=0,ge=e=>M?e===0?-q/2:e===A?q/2:0:0,ue=(e,n=!1)=>{Ie=e,y.style.transform=`translateX(${n?e.toFixed(2):Math.round(e)}px)`},qe=(e,n)=>new Promise(o=>{let r=Ie;if(r===e)return o();if(p()||!L)return ue(e),y.classList.remove("lt-in"),y.offsetWidth,y.classList.add("lt-in"),o();let a=Me(),c=9/n,E=v=>{let[_]=de(r,0,e,c,Math.max(0,v-a)/1e3);if(Math.abs(_-e)<.3)return ue(e),o();ue(_,!0),requestAnimationFrame(E)};requestAnimationFrame(E)}),He=async(e,n,o)=>{if(!L||p()||L.lost())return P+=e,Z(!0);if(O(),!await be(e,n))return P+=e,Z();let r=i,a=V(),c=B(),E=Me(),v=11/o;await new Promise(_=>{let T=K=>{if(i!==r)return _();let[W]=de(0,0,1,v,Math.max(0,K-E)/1e3);if(2*a*(1-W)<.1)return _();r.P=[a-2*a*W,c-.14*c*Math.sin(X*W)],ee(),requestAnimationFrame(T)};requestAnimationFrame(T)}),i===r&&te(!0)},O=()=>{se++,i&&te(!1)},ke=f,xe=()=>{if(s.classList.toggle("lt-closed",M&&(f===0||f===A)),f===ke)return;ke=f;let e=[2*f-1,2*f].filter(n=>n>=0&&n<C).map(n=>n+1);g.textContent=U(e,C),t.onChange?.(f)},ne=e=>{O(),f=D(e,0,A),P!==f&&(P=f,Z(),pe()),ue(ge(f)),xe()},G=0,re=-1,ye=!1,we="bottom",$=async(e,n=1)=>{if(k){Math.abs(e-f)===1&&(G+=e-f);return}if(u||O(),i||e<0||e>A||e===f)return;if(Math.abs(e-f)>1)return ne(e);let o=f,r=we==="bottom";we="bottom",k=!0,f=e,xe(),await Promise.all([He(e>o?1:-1,r,n),qe(ge(e),n)]),Ne()},Ne=()=>{if(k=!1,ye)return ye=!1,G=0,re=-1,Le();if(re>=0){let e=re;if(re=-1,G=0,e!==f)return ne(e)}if(G=D(G,-f,A-f),G){let e=Math.sign(G);G-=e,$(f+e,.5)}};s.addEventListener("blur",()=>delete s.dataset.ltPointer,h),s.addEventListener("keydown",e=>{if(delete s.dataset.ltPointer,e.altKey||e.ctrlKey||e.metaKey)return;let n={ArrowLeft:f-1,ArrowRight:f+1,PageUp:f-1,PageDown:f+1,Home:0,End:A}[e.key];n!==void 0&&(e.preventDefault(),e.key==="Home"||e.key==="End"?(G=0,k?re=n:n!==f&&ne(n)):$(n))},h);let u=null,j=null,Ue=e=>!k&&!!L&&!p()&&f+e>=0&&f+e<=A,Ce=()=>(visualViewport?.scale??1)>1.01;visualViewport?.addEventListener("resize",()=>s.classList.toggle("lt-zoomed",Ce()),h);let Ee=e=>{let n=y.getBoundingClientRect(),o=e.clientX-n.left,r=e.clientY-n.top,a=Math.hypot(V(),B())/5;return{on:o>0&&r>0&&o<n.width&&r<n.height,left:o<n.width/2,bot:r>=n.height/2,corner:(o<a||o>n.width-a)&&(r<a||r>n.height-a)}},Pe=(e,n)=>{let o=y.getBoundingClientRect(),r=B(),a=e.clientX-o.left-V(),c=e.clientY-o.top;return[n.dir*a,n.bot?c:r-c]},Je=e=>{let n=Ee(e);!n.on||M&&(f===0&&n.left||f===A&&!n.left)||(we=n.bot?"bottom":"top",$(f+(n.left?-1:1)))},fe=async(e,n)=>{let o=i,r=V(),a=B();k=!0,o.peel=!1,le(),e&&(f=D(f+o.dir,0,A),xe()),await Promise.all([ve(e?[-r,a]:[r,a],13,n),qe(ge(f),1)]),i===o&&te(e),Ne()},Ze=(e,n)=>{let o=e.hist,r=o[0],a=o[o.length-1];if(!a||n-a[0]>60)return[0,0];let c=(a[0]-r[0])/1e3;return c>.008?[(a[1]-r[1])/c,(a[2]-r[2])/c]:[0,0]},Te=0,Ge=()=>{Te||(Te=requestAnimationFrame(()=>{Te=0,ee()}))};s.addEventListener("pointerdown",e=>{if(!e.isPrimary){u?.own&&i&&fe(!1,[0,0]),u=null;return}if(!(e.button!==0||u||e.pointerType==="touch"&&Ce())){if(s.dataset.ltPointer="",s.focus({preventScroll:!0}),i?.peel&&F){let n=F.to;n[0]===V()&&n[1]===B()&&O()}u={id:e.pointerId,x:e.clientX,y:e.clientY,mouse:e.pointerType==="mouse",...Ee(e),moved:!1,own:!1,d:1,P0:[0,0],hist:[]},i?.peel&&!k&&(F?.done(),F=null,u.d=i.dir,u.own=!0,u.P0=i.P,i.peel=!1,le()),s.setPointerCapture(e.pointerId)}},h),s.addEventListener("pointermove",e=>{if(!u){e.pointerType==="mouse"&&Ae(e);return}if(e.pointerId!==u.id)return;let n=e.clientX-u.x,o=e.clientY-u.y;if(!u.moved){if(Math.hypot(n,o)<(u.mouse?4:10))return;if(!u.own&&!(u.mouse&&u.corner)&&Math.abs(o)>Math.abs(n)){u=null;return}if(u.moved=!0,!u.own&&(u.d=u.mouse&&u.corner?u.left?-1:1:n<0?1:-1,Ue(u.d))){let r=u;r.own=!0,r.P0=[V(),B()],be(r.d,r.bot).then(a=>{!a&&u===r?r.own=!1:u!==r&&i?fe(!1,[0,0]):Ge()})}}if(u.own&&i){let r=Pe(e,i),a=Pe({clientX:u.x,clientY:u.y},i);for(i.P=[u.P0[0]+r[0]-a[0],u.P0[1]+r[1]-a[1]],u.hist.push([e.timeStamp,i.P[0],i.P[1]]);u.hist.length>2&&e.timeStamp-u.hist[0][0]>90;)u.hist.shift();Ge()}},h),s.addEventListener("pointerup",e=>{if(!u||e.pointerId!==u.id)return;let n=u,o=e.clientX-n.x,r=e.clientY-n.y;if(u=null,n.own){if(!i)return;let a=Ze(n,e.timeStamp),c=i.P[0],E=M&&(f===0||f===A)?.5*V():0,v=!n.moved||c+a[0]*.12<E||!n.mouse&&c-n.P0[0]<=-40&&a[0]<60;return void fe(v,a)}if(!n.moved)return Je(e);Math.abs(o)>=40&&Math.abs(o)>Math.abs(r)&&$(f+(o<0?1:-1))},h),s.addEventListener("pointercancel",e=>{if(u?.id!==e.pointerId)return;let n=u.own;u=null,n&&i&&fe(!1,[0,0])},h),s.addEventListener("dragstart",e=>e.preventDefault(),h);let et=(e,n)=>{let o=V(),r=B(),a=Pe(e,n),c=a[0]-o,E=a[1]-r,v=Math.hypot(c,E),_=v>1?[c/v,E/v]:[-Math.SQRT1_2,-Math.SQRT1_2],T=D(.06*o+.35*v,.06*o,.16*o);ve([o+_[0]*T,r+_[1]*T],24)},ze=()=>{let e=i;ve([V(),B()],30).then(()=>{i===e&&e.peel&&F===null&&(te(!1),j&&Ae(j))})},Re=!1,Ae=e=>{if(j=e,k||u||Re||p()||!L)return;let n=Ee(e),o=n.left?-1:1,r=n.on&&n.corner&&Ue(o);if(i)return i.peel?r&&i.dir===o&&i.bot===n.bot?et(e,i):F?.to[0]===V()&&F?.to[1]===B()?void 0:ze():void 0;r&&(Re=!0,be(o,n.bot,!0).then(a=>{Re=!1,a&&j&&Ae(j)}))};s.addEventListener("pointerleave",()=>{j=null,!u&&i?.peel&&ze()},h);let De=0,Le=()=>{if(k){ye=!0;return}O(),!t.ratio&&b[0].naturalWidth&&(Y=b[0].naturalHeight/b[0].naturalWidth),q=Math.max(2,Math.floor(s.clientWidth/4)*2),y.style.width=`${2*q}px`,y.style.height=`${B()}px`;let e=Math.min(3,devicePixelRatio||1),n=D(Math.ceil(q*e),256,2048);if(L?.size(2*q+2*Q,B()+2*Q,e),Math.abs(n-ie)>ie*.15){ie=n;for(let o of I.values())o.then(r=>L?.drop(r),()=>{});I.clear()}ne(f),pe()},We=new ResizeObserver(([e])=>{let n=Math.round(e.contentRect.width);n!==De&&(De=n,requestAnimationFrame(Le))});return We.observe(s),b[0].complete||b[0].addEventListener("load",()=>requestAnimationFrame(Le),{once:!0,signal:d.signal}),Z(),{next:()=>$(f+1),prev:()=>$(f-1),go:e=>ne(e),get spread(){return f},get spreads(){return A+1},destroy(){O(),d.abort(),We.disconnect(),L=null,l.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext(),y.replaceWith(...b),g.remove(),s.classList.remove("lt","lt-mv","lt-closed","lt-zoomed"),s.removeAttribute("role"),s.removeAttribute("aria-roledescription"),R&&s.removeAttribute("tabindex")}}}export{ct as createBook,lt as foldGeometry,tt as spring};
