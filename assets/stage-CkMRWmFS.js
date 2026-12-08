import{t as Ne,C as x,s as K,l as Le,V as S,G as He,S as Ee,B as Xe,a as $e,M as J,b as Oe,p as qe,c as Ue,P as Ye,d as W,f as ce,e as Je,F as Pe,W as Ke,N as Qe,g as Ze,h as et,i as tt,j as ot,D as nt,k as _,r as st,m as at,R as it,T as rt}from"./kit-BuMASzxU.js";import{r as lt}from"./random-BPjScmPt.js";import{g as A,s as ue}from"./garden-DdV-bjg2.js";const j=[{at:-14,name:"night",light:.5,environment:.35},{at:-4,name:"twilight",light:.12,environment:.5},{at:4,name:"golden",light:1.7,environment:.8},{at:22,name:"day",light:2.5,environment:1}],Ie=new S(-.36,.3,-1).normalize(),le=1.05,ct=new S(-.55,.62,.45).normalize();function ut(){const i=Ne(),d=j.map(n=>({sky:i(`--garden-${n.name}-sky`),horizon:i(`--garden-${n.name}-horizon`),light:i(`--garden-${n.name}-light`)})),t={sky:new x,horizon:new x,light:new x,lightIntensity:1,environment:1,lightDir:new S,sunDir:new S,moonDir:Ie.clone(),night:0,elevation:0};return n=>{const l=n.elevation;let s=0;for(;s<j.length-2&&l>j[s+1].at;)s++;const p=j[s],a=j[s+1],c=K(l,p.at,a.at),r=d[s],h=d[s+1];t.sky.copy(r.sky).lerp(h.sky,c),t.horizon.copy(r.horizon).lerp(h.horizon,c),t.light.copy(r.light).lerp(h.light,c),t.lightIntensity=Le(p.light,a.light,c),t.environment=Le(p.environment,a.environment,c),t.elevation=l,t.night=1-K(l,-10,-2);const g=n.up?(n.progress-.5)*le:le/2+n.progress*(Math.PI*2-le);if(Ae(t.sunDir,g,l),n.up||Ae(t.moonDir,-.46+.18*n.progress,10+7*Math.sin(Math.PI*n.progress)),l>-4){const e=W.degToRad(Math.max(l,9));t.lightDir.set(Math.sin(g)*.9,Math.tan(e),.5).normalize()}else t.lightDir.copy(ct);return t}}function Ae(i,d,t){const n=W.degToRad(t);i.set(Math.sin(d)*Math.cos(n),Math.sin(n),-Math.cos(d)*Math.cos(n))}const pt=`
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}
`,dt=`
uniform vec3 uTop, uHorizon, uGround, uSunColor, uSunDir, uMoonDir, uGlowDir;
uniform vec3 uCloudLit, uCloudShade;
uniform float uSunDisc, uMoon, uStars, uCover, uTime;
varying vec3 vDir;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < OCTAVES; i++) {
    s += a * vnoise(p);
    p = p * 2.03 + vec2(17.1, 3.7);
    a *= 0.5;
  }
  return s;
}

void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, 0.0, 1.0);
  vec3 c = mix(uHorizon, uTop, pow(smoothstep(0.0, 0.62, h), 0.85));
  // Below the horizon only the environment map ever looks: the ground's bounce.
  c = mix(c, uGround, smoothstep(0.0, -0.25, d.y));

  // The sun's warmth spreads along the horizon when it is low.
  float s = max(dot(d, uSunDir), 0.0);
  float low = 1.0 - smoothstep(0.0, 0.5, uSunDir.y);
  c += uSunColor * (pow(s, 6.0) * (0.12 + 0.35 * low) * (1.0 - smoothstep(0.0, 0.45, h) * 0.6)
                  + pow(s, 120.0) * 0.5);
  c += uSunColor * smoothstep(0.99965, 0.9998, s) * uSunDisc;

  // Stars, faint and few, fading into the haze near the horizon.
  if (uStars > 0.0) {
    vec2 sp = vec2(atan(d.z, d.x) * 140.0, d.y * 280.0);
    vec2 id = floor(sp);
    vec2 f = fract(sp) - 0.5;
    float r = hash(id);
    if (r > 0.982) {
      vec2 off = vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5;
      float star = smoothstep(0.16, 0.0, length(f - off * 0.6));
      float twinkle = 0.65 + 0.35 * sin(uTime * (1.0 + r * 3.0) + r * 40.0);
      c += vec3(star * twinkle * uStars * smoothstep(0.04, 0.3, d.y) * (r - 0.982) * 40.0);
    }
  }

  // The moon: a soft disc with faint seas, and a halo in the haze.
  float m = dot(d, uMoonDir);
  float disc = smoothstep(0.99955, 0.99965, m);
  vec2 mp = (d - uMoonDir).xy * 900.0;
  float seas = 0.86 + 0.14 * vnoise(mp * 0.5 + 3.0);
  c += uMoon * (vec3(0.95, 0.95, 0.9) * disc * seas
              + uCloudLit * (pow(max(m, 0.0), 2400.0) * 0.5 + pow(max(m, 0.0), 40.0) * 0.12));

  // Clouds: soft drifting banks, lit from the side the light comes from.
  vec2 cp = d.xz / (d.y + 0.1) * vec2(0.9, 1.6) + vec2(uTime * 0.006, uTime * 0.0015);
  float n = fbm(cp);
  float band = smoothstep(0.02, 0.14, d.y) * (1.0 - 0.5 * smoothstep(0.5, 0.95, d.y));
  float cover = smoothstep(uCover, uCover + 0.3, n) * band;
  float toward = fbm(cp + normalize(uGlowDir.xz + 1e-4) * 0.22);
  float lit = clamp(0.55 + (n - toward) * 3.2, 0.0, 1.0);
  vec3 cloud = mix(uCloudShade, uCloudLit, lit);
  float g = max(dot(d, uGlowDir), 0.0);
  cloud += uSunColor * pow(g, 10.0) * 0.6 * (1.0 - cover);
  c = mix(c, cloud, cover * 0.88);

  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`,ht={winter:.5,spring:.54,summer:.6,autumn:.52},mt=`
attribute float aHeight;
varying float vHeight;
varying float vX;
void main() {
  vHeight = aHeight;
  vX = position.x;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`,ft=`
uniform vec3 uRidge, uHaze;
varying float vHeight;
varying float vX;
void main() {
  // Ink wash: darkest along the ridge, dissolving into mist at the foot.
  float k = pow(smoothstep(0.0, 1.0, vHeight), 0.7);
  float wash = 0.94 + 0.06 * sin(vX * 0.9 + sin(vX * 0.23) * 3.0);
  gl_FragColor = vec4(mix(uHaze, uRidge * wash, k), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`,vt=[{z:-34,height:4.2,seed:2.2,haze:.22},{z:-54,height:8,seed:1.3,haze:.42},{z:-82,height:13.5,seed:4.1,haze:.6}];function wt(i,d){const n=[],l=[],s=[],p=150+d*70;for(let h=0;h<=1400;h++){const g=-p+2*p*h/1400,e=ce(g*.022+i.seed*10,i.seed,5),m=ce(g*.16,i.seed*3,3),u=Math.exp(-Math.pow((g+12+d*26)/15,2))*.55,f=i.height*(.12+1.25*Math.pow(e,1.7)+.07*m+u);if(n.push(g,-4,0,g,f,0),l.push(0,1),h<1400){const y=h*2;s.push(y,y+2,y+1,y+1,y+2,y+3)}}const a=new Je;a.setAttribute("position",new Pe(n,3)),a.setAttribute("aHeight",new Pe(l,1)),a.setIndex(s);const c=new Ee({vertexShader:mt,fragmentShader:ft,uniforms:{uRidge:{value:new x},uHaze:{value:new x}}}),r=new J(a,c);return r.position.z=i.z,{mesh:r,material:c,haze:i.haze}}function gt(i){const d=new He,t={uTop:{value:new x},uHorizon:{value:new x},uGround:{value:new x},uSunColor:{value:new x},uSunDir:{value:new S(0,1,0)},uMoonDir:{value:Ie.clone()},uGlowDir:{value:new S(0,1,0)},uCloudLit:{value:new x},uCloudShade:{value:new x},uSunDisc:{value:1},uMoon:{value:0},uStars:{value:0},uCover:{value:.55},uTime:{value:0}},n=new Ee({side:Xe,depthWrite:!1,fog:!1,uniforms:t,defines:{OCTAVES:i.low?3:5},vertexShader:pt,fragmentShader:dt}),l=new $e(200,64,32),s=new J(l,n);s.renderOrder=-1,s.frustumCulled=!1,d.add(s);const p=new Oe;p.add(new J(l,n));const a=vt.map(wt);for(const e of a)d.add(e.mesh);const c=qe(512,128,(e,m)=>{const u=(e-.5)*2,f=(m-.5)*2,y=1-K(Math.sqrt(u*u+f*f),.2,1);return y*y*(.35+.8*ce(e*7,m*3.5,4))},"alpha"),r=new Ue({map:c,transparent:!0,depthWrite:!1,fog:!1}),h=[{x:-9,y:.35,z:-8,w:18,speed:.06},{x:6,y:.6,z:-13,w:26,speed:.045},{x:-14,y:1,z:-21,w:34,speed:.035},{x:12,y:1.6,z:-30,w:44,speed:.03},{x:-4,y:2.6,z:-46,w:70,speed:.02}].map(e=>{const m=new J(new Ye(e.w,e.w*.2),r);return m.position.set(e.x,e.y,e.z),m.renderOrder=1,d.add(m),{mesh:m,speed:e.speed,span:e.w+30}}),g=new x;return{group:d,environment:p,apply(e,m){t.uTop.value.copy(e.sky),t.uHorizon.value.copy(e.horizon),t.uGround.value.copy(e.horizon).multiplyScalar(.45),t.uSunColor.value.copy(e.light).multiplyScalar(1-e.night),t.uSunDir.value.copy(e.sunDir),t.uMoonDir.value.copy(e.moonDir),t.uGlowDir.value.copy(e.night>.5?e.moonDir:e.sunDir),t.uSunDisc.value=e.sunDir.y>-.02?1:0,t.uMoon.value=1-K(e.elevation,-7,-1),t.uStars.value=e.night,t.uCover.value=ht[m],t.uCloudLit.value.copy(e.horizon).lerp(e.light,.35+.25*e.night).multiplyScalar(1.04-.3*e.night),t.uCloudShade.value.copy(e.sky).lerp(e.horizon,.55).multiplyScalar(.86);for(const u of a)g.copy(e.horizon).lerp(e.sky,.6),u.material.uniforms.uRidge.value.copy(g).multiplyScalar(.66+.1*e.night).lerp(e.horizon,u.haze),u.material.uniforms.uHaze.value.copy(e.horizon);r.color.copy(e.horizon).lerp(e.light,.1),r.opacity=.7-.25*e.night},update(e,m){t.uTime.value=m;for(const u of h)u.mesh.position.x+=e*u.speed,u.mesh.position.x>u.span&&(u.mesh.position.x=-u.span)},dispose(){l.dispose(),n.dispose();for(const e of a)e.mesh.geometry.dispose(),e.material.dispose();for(const e of h)e.mesh.geometry.dispose();r.dispose(),c.dispose()}}}const yt=4.2;function Mt(i,d,t){const l=Array.from({length:96},(p,a)=>{const{elevation:c}=ue((i+d*(a+.5)/96)%24,t);return .12+Math.exp(-((c/11)**2))}),s=l.reduce((p,a)=>p+a,0);return p=>{let a=p*s;for(let c=0;c<96;c++){const r=l[c]??0;if(a<=r)return(i+d*(c+a/r)/96)%24;a-=r}return(i+d)%24}}function kt(i,d){let t=!0,n;return zt(i,d,()=>t).then(l=>{t?n=l:l?.()}),()=>{t=!1,n?.()}}const Ge=()=>new Promise(i=>setTimeout(i,0));async function zt(i,d,t){const n=document.documentElement.dataset.perf==="low",l=window.matchMedia("(prefers-reduced-motion: reduce)");let s;try{s=new Ke({antialias:!n,powerPreference:n?"low-power":"default"})}catch{return}let p=Math.min(window.devicePixelRatio,n?1:2);s.setPixelRatio(p),s.toneMapping=Qe,s.shadowMap.enabled=!n,s.shadowMap.type=Ze;const a=s.domElement;Object.assign(a.style,{display:"block",width:"100%",height:"100%",touchAction:"pan-y",opacity:"0",transition:"opacity 1.4s var(--ease-settle)"}),i.append(a);const c=i.closest("[data-sky-scope]"),r=new Oe,h=new et(34,1,.1,400),g=ut();let e=A.season(),m=A.hour(),u=null,f=g(ue(m,e));const y=()=>{f=g(ue(m,e))},C=gt({low:n});r.add(C.group),r.fog=new tt(16777215,14,95);const Q=new ot(s);let N=null,pe=1/0;const Ve=()=>{N?.dispose(),N=Q.fromScene(C.environment,.02,.1,400),r.environment=N.texture,pe=f.elevation},M=new nt(16777215,2);M.castShadow=!0,M.shadow.mapSize.set(2048,2048),M.shadow.bias=-6e-4,M.shadow.normalBias=.025,M.shadow.radius=5,r.add(M,M.target);let z=0;const G={uTime:{value:0},uWind:{value:new _},uShake:{value:0}},X=new S(1,0,-.25).normalize();let H=0,R=0,de=6,Z=0;const Fe=()=>.32+.14*Math.sin(z*.13)+.08*Math.sin(z*.37+1.3),D={wind:(o,v)=>{const b=(Fe()+H+Z)*(.75+.08*o),T=.25*Math.sin(z*.05);return v.set(X.x*Math.cos(T)-X.z*Math.sin(T),0,X.x*Math.sin(T)+X.z*Math.cos(T)).multiplyScalar(b)},push:{point:new S,velocity:new S,active:!1}},ee=lt(1987);if(await Ge(),!t()){C.dispose(),Q.dispose(),s.dispose(),a.remove();return}const $=new He;r.add($);const k=d({add:(...o)=>{$.add(...o)},low:n,rand:ee,materials:st(),wind:G,air:D,shake(o){G.uShake.value=1,Z=o},gust:()=>H}),{view:w}=k;w.fog&&Object.assign(r.fog,w.fog),M.target.position.copy(w.shade.center),Object.assign(M.shadow.camera,{left:-w.shade.size,right:w.shade.size,top:w.shade.size,bottom:-w.shade.size,near:2,far:40});const he=()=>{s.setAnimationLoop(null),c&&delete c.dataset.sky,k.dispose(),xt($),C.dispose(),N?.dispose(),Q.dispose(),s.dispose(),a.remove()},q=(o=.75)=>{C.apply(f,e),r.fog.color.copy(f.horizon),r.environmentIntensity=f.environment,M.color.copy(f.light),M.intensity=f.lightIntensity,M.position.copy(M.target.position).addScaledVector(f.lightDir,18),k.daylight(f),Math.abs(f.elevation-pe)>o&&Ve(),c&&(c.dataset.sky=f.elevation<-3?"night":"day")},me=()=>{k.season(e,f),C.apply(f,e)},U=new it,te=new _,fe=new at,E=new S,ve=new S;let O=!1;const we=o=>{const v=a.getBoundingClientRect();te.set((o.clientX-v.left)/v.width*2-1,-((o.clientY-v.top)/v.height)*2+1),U.setFromCamera(te,h)},ge=o=>{we(o),fe.setFromNormalAndCoplanarPoint(h.getWorldDirection(E).negate(),w.focus),U.ray.intersectPlane(fe,E)&&(O&&D.push.velocity.subVectors(E,ve).multiplyScalar(30).clampLength(0,4),D.push.point.copy(E),ve.copy(E),D.push.active=O,O=!0),a.style.cursor=k.hover?.(U.ray,z)?"pointer":""},ye=()=>{D.push.active=!1,O=!1},Me=o=>{we(o),k.tap?.(U.ray),F&&!P&&V()};let I=0,L=0,oe=w.near;const ze=new _,ne=()=>{if(I=i.clientWidth,L=i.clientHeight,!I||!L)return;s.setPixelRatio(p),s.setSize(I,L,!1),h.aspect=I/L;const o=W.degToRad(h.fov/2);oe=W.clamp(w.fit/(Math.tan(o)*h.aspect),w.near,w.far),h.updateProjectionMatrix(),ze.set(I*p,L*p),k.resize?.({height:L*p,halfFov:o,pixels:ze}),xe()},se=new _,Be=new _,xe=()=>{const o=l.matches?0:1;se.lerp(O?te:Be,.03),h.position.set(w.look.x+Math.sin(z*.045)*.5*o+se.x*.5,w.look.y+oe*Math.tan(W.degToRad(w.pitch))+Math.sin(z*.07)*.06*o+se.y*.2,w.look.z+oe),h.lookAt(w.look)},_e=new S,Se=(o,v=!1)=>{z+=o,G.uTime.value=z,z>de&&(R=.5+ee()*.7,de=z+9+ee()*14),R>0&&H>R*.95&&(R=0),H+=((R||0)-H)*(1-Math.exp(-(R?1.1:.45)*o)),Z*=Math.exp(-1.2*o),G.uShake.value*=Math.exp(-1.8*o);const b=D.wind(3,_e);G.uWind.value.set(b.x,b.z).multiplyScalar(.075),D.push.velocity.multiplyScalar(Math.exp((D.push.active?-6:-4)*o)),k.step(o,z,v),C.update(o,z),xe()},V=()=>s.render(r,h),be=()=>{for(let o=0;o<1200;o++)Se(1/30,!0)};let P=!1,Y=0,ae=0,ie=0,re=0;const je=o=>{const v=Y?(o-Y)/1e3:.016666666666666666,b=Math.min(v,1/20);if(Y=o,Se(b),re+=b,u){u.t=Math.min(1,u.t+b/yt);const T=u.t;m=u.at((1-Math.cos(Math.PI*T))/2),T===1&&(u=null),y(),q(u?2.5:0)}else re>20&&(re=0,m=A.hour(),y(),q());ie++,v>1/40&&ae++,ie===120&&(ae>60&&p>1&&(p=Math.max(1,p-.25),ne()),ie=ae=0),V()};let De=!1,F=!1;const B=()=>{const o=F&&De&&!l.matches&&document.visibilityState==="visible";o!==P&&(P=o,Y=0,s.setAnimationLoop(o?je:null))};for(const o of[()=>{me(),q(),ne()},be]){if(await Ge(),!t()){he();return}o()}const ke=$.getObjectByProperty("isReflector",!0);s.compileAsync(r,h).then(async()=>{ke&&(s.setRenderTarget(ke.getRenderTarget()),await s.compileAsync(r,h),s.setRenderTarget(null))}).then(()=>{t()&&(F=!0,V(),a.style.opacity="1",B())}),a.addEventListener("pointermove",ge),a.addEventListener("pointerleave",ye),a.addEventListener("pointerup",Me);const Ce=new ResizeObserver(()=>{ne(),F&&!P&&V()});Ce.observe(i);const Te=new IntersectionObserver(([o])=>{De=o?.isIntersecting??!1,B()});Te.observe(i);const Re=()=>B();document.addEventListener("visibilitychange",Re),l.addEventListener("change",B);const We=A.subscribe(()=>{const o=A.season(),v=A.hour();if(o!==e)e=o,m=v,u=null,y(),me(),be();else{if(u&&Math.abs(u.to-v)<.01)return;if(Math.abs(v-m)>.01){const b=((v-m)%24+24)%24;P?u={at:Mt(m,b,e),t:0,to:v}:m=v}}y(),q(),F&&!P&&V()});return()=>{We(),Ce.disconnect(),Te.disconnect(),document.removeEventListener("visibilitychange",Re),l.removeEventListener("change",B),a.removeEventListener("pointermove",ge),a.removeEventListener("pointerleave",ye),a.removeEventListener("pointerup",Me),he()}}function xt(i){const d=new Set,t=n=>{!n||d.has(n)||(d.add(n),n.dispose())};i.traverse(n=>{const{geometry:l,material:s,customDepthMaterial:p}=n;t(l);const a=[s,p].flat();for(const c of a)if(c){for(const r of Object.values(c))r instanceof rt&&t(r);t(c)}})}export{kt as mountStage};
