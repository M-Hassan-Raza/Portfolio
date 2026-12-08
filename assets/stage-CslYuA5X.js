import{t as We,C as x,s as K,l as Te,V as S,G as Ge,S as He,B as Ne,a as Xe,M as J,b as Ae,p as $e,c as qe,P as Ue,d as W,f as le,e as Ye,F as Re,W as Je,N as Ke,g as Qe,h as Ze,i as et,j as tt,D as ot,k as j,r as nt,m as st,R as at,T as it}from"./kit-BuMASzxU.js";import{r as rt}from"./random-BPjScmPt.js";import{g as G,s as Le}from"./garden-DdV-bjg2.js";const _=[{at:-14,name:"night",light:.5,environment:.35},{at:-4,name:"twilight",light:.12,environment:.5},{at:4,name:"golden",light:1.7,environment:.8},{at:22,name:"day",light:2.5,environment:1}],Ee=new S(-.36,.3,-1).normalize(),lt=new S(-.55,.62,.45).normalize();function ct(){const l=We(),f=_.map(s=>({sky:l(`--garden-${s.name}-sky`),horizon:l(`--garden-${s.name}-horizon`),light:l(`--garden-${s.name}-light`)})),o={sky:new x,horizon:new x,light:new x,lightIntensity:1,environment:1,lightDir:new S,sunDir:new S,moonDir:Ee.clone(),night:0,elevation:0};return s=>{const u=s.elevation;let n=0;for(;n<_.length-2&&u>_[n+1].at;)n++;const p=_[n],a=_[n+1],h=K(u,p.at,a.at),i=f[n],d=f[n+1];o.sky.copy(i.sky).lerp(d.sky,h),o.horizon.copy(i.horizon).lerp(d.horizon,h),o.light.copy(i.light).lerp(d.light,h),o.lightIntensity=Te(p.light,a.light,h),o.environment=Te(p.environment,a.environment,h),o.elevation=u,o.night=1-K(u,-10,-2);const g=s.up?(s.progress-.5)*1.75:.875+s.progress*(Math.PI*2-1.75),e=W.degToRad(u);if(o.sunDir.set(Math.sin(g)*Math.cos(e),Math.sin(e),-Math.cos(g)*Math.cos(e)).normalize(),u>-4){const c=W.degToRad(Math.max(u,9));o.lightDir.set(Math.sin(g)*.9,Math.tan(c),.5).normalize()}else o.lightDir.copy(lt);return o}}const ut=`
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
`,pt={winter:.5,spring:.54,summer:.6,autumn:.52},ht=`
attribute float aHeight;
varying float vHeight;
varying float vX;
void main() {
  vHeight = aHeight;
  vX = position.x;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`,mt=`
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
`,ft=[{z:-34,height:4.2,seed:2.2,haze:.22},{z:-54,height:8,seed:1.3,haze:.42},{z:-82,height:13.5,seed:4.1,haze:.6}];function vt(l,f){const s=[],u=[],n=[],p=150+f*70;for(let d=0;d<=1400;d++){const g=-p+2*p*d/1400,e=le(g*.022+l.seed*10,l.seed,5),c=le(g*.16,l.seed*3,3),r=Math.exp(-Math.pow((g+12+f*26)/15,2))*.55,m=l.height*(.12+1.25*Math.pow(e,1.7)+.07*c+r);if(s.push(g,-4,0,g,m,0),u.push(0,1),d<1400){const y=d*2;n.push(y,y+2,y+1,y+1,y+2,y+3)}}const a=new Ye;a.setAttribute("position",new Re(s,3)),a.setAttribute("aHeight",new Re(u,1)),a.setIndex(n);const h=new He({vertexShader:ht,fragmentShader:mt,uniforms:{uRidge:{value:new x},uHaze:{value:new x}}}),i=new J(a,h);return i.position.z=l.z,{mesh:i,material:h,haze:l.haze}}function wt(l){const f=new Ge,o={uTop:{value:new x},uHorizon:{value:new x},uGround:{value:new x},uSunColor:{value:new x},uSunDir:{value:new S(0,1,0)},uMoonDir:{value:Ee.clone()},uGlowDir:{value:new S(0,1,0)},uCloudLit:{value:new x},uCloudShade:{value:new x},uSunDisc:{value:1},uMoon:{value:0},uStars:{value:0},uCover:{value:.55},uTime:{value:0}},s=new He({side:Ne,depthWrite:!1,fog:!1,uniforms:o,defines:{OCTAVES:l.low?3:5},vertexShader:ut,fragmentShader:dt}),u=new Xe(200,64,32),n=new J(u,s);n.renderOrder=-1,n.frustumCulled=!1,f.add(n);const p=new Ae;p.add(new J(u,s));const a=ft.map(vt);for(const e of a)f.add(e.mesh);const h=$e(512,128,(e,c)=>{const r=(e-.5)*2,m=(c-.5)*2,y=1-K(Math.sqrt(r*r+m*m),.2,1);return y*y*(.35+.8*le(e*7,c*3.5,4))},"alpha"),i=new qe({map:h,transparent:!0,depthWrite:!1,fog:!1}),d=[{x:-9,y:.35,z:-8,w:18,speed:.06},{x:6,y:.6,z:-13,w:26,speed:.045},{x:-14,y:1,z:-21,w:34,speed:.035},{x:12,y:1.6,z:-30,w:44,speed:.03},{x:-4,y:2.6,z:-46,w:70,speed:.02}].map(e=>{const c=new J(new Ue(e.w,e.w*.2),i);return c.position.set(e.x,e.y,e.z),c.renderOrder=1,f.add(c),{mesh:c,speed:e.speed,span:e.w+30}}),g=new x;return{group:f,environment:p,apply(e,c){o.uTop.value.copy(e.sky),o.uHorizon.value.copy(e.horizon),o.uGround.value.copy(e.horizon).multiplyScalar(.45),o.uSunColor.value.copy(e.light).multiplyScalar(1-e.night),o.uSunDir.value.copy(e.sunDir),o.uGlowDir.value.copy(e.night>.5?e.moonDir:e.sunDir),o.uSunDisc.value=e.sunDir.y>-.02?1:0,o.uMoon.value=1-K(e.elevation,-7,-1),o.uStars.value=e.night,o.uCover.value=pt[c],o.uCloudLit.value.copy(e.horizon).lerp(e.light,.35+.25*e.night).multiplyScalar(1.04-.3*e.night),o.uCloudShade.value.copy(e.sky).lerp(e.horizon,.55).multiplyScalar(.86);for(const r of a)g.copy(e.horizon).lerp(e.sky,.6),r.material.uniforms.uRidge.value.copy(g).multiplyScalar(.66+.1*e.night).lerp(e.horizon,r.haze),r.material.uniforms.uHaze.value.copy(e.horizon);i.color.copy(e.horizon).lerp(e.light,.1),i.opacity=.7-.25*e.night},update(e,c){o.uTime.value=c;for(const r of d)r.mesh.position.x+=e*r.speed,r.mesh.position.x>r.span&&(r.mesh.position.x=-r.span)},dispose(){u.dispose(),s.dispose();for(const e of a)e.mesh.geometry.dispose(),e.material.dispose();for(const e of d)e.mesh.geometry.dispose();i.dispose(),h.dispose()}}}const gt=2.6;function bt(l,f){let o=!0,s;return yt(l,f,()=>o).then(u=>{o?s=u:u?.()}),()=>{o=!1,s?.()}}const Pe=()=>new Promise(l=>setTimeout(l,0));async function yt(l,f,o){const s=document.documentElement.dataset.perf==="low",u=window.matchMedia("(prefers-reduced-motion: reduce)");let n;try{n=new Je({antialias:!s,powerPreference:s?"low-power":"default"})}catch{return}let p=Math.min(window.devicePixelRatio,s?1:2);n.setPixelRatio(p),n.toneMapping=Ke,n.shadowMap.enabled=!s,n.shadowMap.type=Qe;const a=n.domElement;Object.assign(a.style,{display:"block",width:"100%",height:"100%",touchAction:"pan-y",opacity:"0",transition:"opacity 1.4s var(--ease-settle)"}),l.append(a);const h=l.closest("[data-sky-scope]"),i=new Ae,d=new Ze(34,1,.1,400),g=ct();let e=G.season(),c=G.hour(),r=null,m=g(Le(c,e));const y=()=>{m=g(Le(c,e))},T=wt({low:s});i.add(T.group),i.fog=new et(16777215,14,95);const Q=new tt(n);let N=null,ce=1/0;const Oe=()=>{N?.dispose(),N=Q.fromScene(T.environment,.02,.1,400),i.environment=N.texture,ce=m.elevation},z=new ot(16777215,2);z.castShadow=!0,z.shadow.mapSize.set(2048,2048),z.shadow.bias=-6e-4,z.shadow.normalBias=.025,z.shadow.radius=5,i.add(z,z.target);let M=0;const H={uTime:{value:0},uWind:{value:new j},uShake:{value:0}},X=new S(1,0,-.25).normalize();let A=0,R=0,ue=6,Z=0;const Ve=()=>.32+.14*Math.sin(M*.13)+.08*Math.sin(M*.37+1.3),k={wind:(t,w)=>{const b=(Ve()+A+Z)*(.75+.08*t),D=.25*Math.sin(M*.05);return w.set(X.x*Math.cos(D)-X.z*Math.sin(D),0,X.x*Math.sin(D)+X.z*Math.cos(D)).multiplyScalar(b)},push:{point:new S,velocity:new S,active:!1}},ee=rt(1987);if(await Pe(),!o()){T.dispose(),Q.dispose(),n.dispose(),a.remove();return}const $=new Ge;i.add($);const C=f({add:(...t)=>{$.add(...t)},low:s,rand:ee,materials:nt(),wind:H,air:k,shake(t){H.uShake.value=1,Z=t},gust:()=>A}),{view:v}=C;v.fog&&Object.assign(i.fog,v.fog),z.target.position.copy(v.shade.center),Object.assign(z.shadow.camera,{left:-v.shade.size,right:v.shade.size,top:v.shade.size,bottom:-v.shade.size,near:2,far:40});const de=()=>{n.setAnimationLoop(null),h&&delete h.dataset.sky,C.dispose(),zt($),T.dispose(),N?.dispose(),Q.dispose(),n.dispose(),a.remove()},q=(t=.75)=>{T.apply(m,e),i.fog.color.copy(m.horizon),i.environmentIntensity=m.environment,z.color.copy(m.light),z.intensity=m.lightIntensity,z.position.copy(z.target.position).addScaledVector(m.lightDir,18),C.daylight(m),Math.abs(m.elevation-ce)>t&&Oe(),h&&(h.dataset.sky=m.elevation<-3?"night":"day")},pe=()=>{C.season(e,m),T.apply(m,e)},U=new at,te=new j,he=new st,E=new S,me=new S;let O=!1;const fe=t=>{const w=a.getBoundingClientRect();te.set((t.clientX-w.left)/w.width*2-1,-((t.clientY-w.top)/w.height)*2+1),U.setFromCamera(te,d)},ve=t=>{fe(t),he.setFromNormalAndCoplanarPoint(d.getWorldDirection(E).negate(),v.focus),U.ray.intersectPlane(he,E)&&(O&&k.push.velocity.subVectors(E,me).multiplyScalar(30).clampLength(0,4),k.push.point.copy(E),me.copy(E),k.push.active=O,O=!0),a.style.cursor=C.hover?.(U.ray,M)?"pointer":""},we=()=>{k.push.active=!1,O=!1},ge=t=>{fe(t),C.tap?.(U.ray),I&&!P&&F()};let V=0,L=0,oe=v.near;const ye=new j,ne=()=>{if(V=l.clientWidth,L=l.clientHeight,!V||!L)return;n.setPixelRatio(p),n.setSize(V,L,!1),d.aspect=V/L;const t=W.degToRad(d.fov/2);oe=W.clamp(v.fit/(Math.tan(t)*d.aspect),v.near,v.far),d.updateProjectionMatrix(),ye.set(V*p,L*p),C.resize?.({height:L*p,halfFov:t,pixels:ye}),ze()},se=new j,Fe=new j,ze=()=>{const t=u.matches?0:1;se.lerp(O?te:Fe,.03),d.position.set(v.look.x+Math.sin(M*.045)*.5*t+se.x*.5,v.look.y+oe*Math.tan(W.degToRad(v.pitch))+Math.sin(M*.07)*.06*t+se.y*.2,v.look.z+oe),d.lookAt(v.look)},Ie=new S,Me=(t,w=!1)=>{M+=t,H.uTime.value=M,M>ue&&(R=.5+ee()*.7,ue=M+9+ee()*14),R>0&&A>R*.95&&(R=0),A+=((R||0)-A)*(1-Math.exp(-(R?1.1:.45)*t)),Z*=Math.exp(-1.2*t),H.uShake.value*=Math.exp(-1.8*t);const b=k.wind(3,Ie);H.uWind.value.set(b.x,b.z).multiplyScalar(.075),k.push.velocity.multiplyScalar(Math.exp((k.push.active?-6:-4)*t)),C.step(t,M,w),T.update(t,M),ze()},F=()=>n.render(i,d),xe=()=>{for(let t=0;t<1200;t++)Me(1/30,!0)};let P=!1,Y=0,ae=0,ie=0,re=0;const Be=t=>{const w=Y?(t-Y)/1e3:.016666666666666666,b=Math.min(w,1/20);if(Y=t,Me(b),re+=b,r){r.t=Math.min(1,r.t+b/gt);const D=r.t,_e=D<.5?4*D**3:1-(2-2*D)**3/2;c=(r.from+r.span*_e)%24,D===1&&(r=null),y(),q(r?10:0)}else re>20&&(re=0,c=G.hour(),y(),q());ie++,w>1/40&&ae++,ie===120&&(ae>60&&p>1&&(p=Math.max(1,p-.25),ne()),ie=ae=0),F()};let Se=!1,I=!1;const B=()=>{const t=I&&Se&&!u.matches&&document.visibilityState==="visible";t!==P&&(P=t,Y=0,n.setAnimationLoop(t?Be:null))};for(const t of[()=>{pe(),q(),ne()},xe]){if(await Pe(),!o()){de();return}t()}const be=$.getObjectByProperty("isReflector",!0);n.compileAsync(i,d).then(async()=>{be&&(n.setRenderTarget(be.getRenderTarget()),await n.compileAsync(i,d),n.setRenderTarget(null))}).then(()=>{o()&&(I=!0,F(),a.style.opacity="1",B())}),a.addEventListener("pointermove",ve),a.addEventListener("pointerleave",we),a.addEventListener("pointerup",ge);const De=new ResizeObserver(()=>{ne(),I&&!P&&F()});De.observe(l);const ke=new IntersectionObserver(([t])=>{Se=t?.isIntersecting??!1,B()});ke.observe(l);const Ce=()=>B();document.addEventListener("visibilitychange",Ce),u.addEventListener("change",B);const je=G.subscribe(()=>{const t=G.season(),w=G.hour();if(t!==e)e=t,c=w,r=null,y(),pe(),xe();else if(Math.abs(w-c)>.01){const b=((w-c)%24+24)%24;P?r={from:c,span:b,t:0}:c=w}y(),q(),I&&!P&&F()});return()=>{je(),De.disconnect(),ke.disconnect(),document.removeEventListener("visibilitychange",Ce),u.removeEventListener("change",B),a.removeEventListener("pointermove",ve),a.removeEventListener("pointerleave",we),a.removeEventListener("pointerup",ge),de()}}function zt(l){const f=new Set,o=s=>{!s||f.has(s)||(f.add(s),s.dispose())};l.traverse(s=>{const{geometry:u,material:n,customDepthMaterial:p}=s;o(u);const a=[n,p].flat();for(const h of a)if(h){for(const i of Object.values(h))i instanceof it&&o(i);o(h)}})}export{bt as mountStage};
