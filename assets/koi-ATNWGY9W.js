import{r as Le}from"./random-BPjScmPt.js";import{O as Qe,C as me,M as Ae,Z as Ve,a as te,b as U,c as ge,V as y,o as Ye,D as fe,e as ve,v as Je,a5 as Be,a6 as et,d as tt,s as ot,_ as L,f as Ce,B as nt,F as oe,Q as st,U as se,P as it,h as at,a2 as rt,r as Oe}from"./stage-DW_QFa4u.js";import{S as ct,L as lt,l as Re}from"./weather-DlaEnMsq.js";import{c as ut}from"./water-CFoNyyQY.js";import"./index-CoaRsLdW.js";import"./sound-CQWd9hIK.js";const we=11,Me=6.2;function _e(u,c){const i=u/we,a=c/Me,x=Math.atan2(a,i),P=1+.09*Math.sin(2*x+.8)+.06*Math.sin(3*x+2.1)+.04*Math.sin(5*x+.3);return(Math.hypot(i,a)/P-1)*6}function O(u,c){const i=_e(u,c);return i<0?.06-.36*L(-i,0,.7)-.6*L(-i,.6,2.6)-.08*Ce(u*.8,c*.8,3):.07+.22*L(i,0,2.5)+.12*L(i,0,1)*(Ce(u*.6+3,c*.6,3)-.5)}const xe={height:O,top:.45},ht=[{a:3.75,count:5,size:.75},{a:5.45,count:4,size:.6}];function ne(u,c){let i=1;for(let a=0;a<40;a++){const x=Math.cos(u)*we*i,P=Math.sin(u)*Me*i;i+=(c-_e(x,P))*.05}return new y(Math.cos(u)*we*i,0,Math.sin(u)*Me*i)}function pt(){const u=[],c=[],i=[],a=[],x=[],w=r=>(.52-r)/1.1600000000000001,S=(r,s,h,f,g)=>(u.push(r,s,h),c.push(f.x,f.y,f.z),i.push(w(h)),a.push(g),u.length/3-1),_=new y,I=22,v=14,R=u.length/3;for(let r=0;r<=I;r++){const s=r/I,h=Oe(.52,-.36,s),f=.018+.108*Math.sin(Math.PI*Math.pow(s,.55))*(1-.2*s);for(let g=0;g<v;g++){const m=g/v*Math.PI*2,K=Math.sin(m)>0,F=Math.cos(m)*f,A=Math.sin(m)*f*(K?.85:.62);_.set(Math.cos(m),Math.sin(m)*(K?1.1:1.5),0).normalize(),S(F,A,h,_,0)}}for(let r=0;r<I;r++)for(let s=0;s<v;s++){const h=R+r*v+s,f=R+r*v+(s+1)%v,g=h+v,m=f+v;x.push(h,g,f,f,g,m)}const ie=S(0,0,.52+.02,_.set(0,0,1),0),ae=S(0,0,-.36-.005,_.set(0,0,-1),0);for(let r=0;r<v;r++){const s=(r+1)%v;x.push(ie,R+s,R+r);const h=R+I*v;x.push(ae,h+r,h+s)}const $=(r,s,h)=>{const f=S(r.x,r.y,r.z,se,1);let g=-1;for(let m=0;m<=h;m++){const[K,F]=s(m/h),A=S(K,r.y,F,se,1);g>=0&&x.push(f,g,A),g=A}};$(new y(0,.005,-.36+.04),r=>{const s=Oe(-1.05,1.05,r),h=.27*(.7+.3*Math.pow(Math.abs(Math.sin(2*s)),.7));return[Math.sin(s)*h,-.36+.04-Math.cos(s)*h]},24);for(const r of[-1,1]){const s=new y(r*.12,-.02,.2),h=r*.55;$(s,f=>{const g=f*Math.PI*2,m=Math.cos(g)*.075,K=Math.sin(g)*.05;return[s.x+m*Math.cos(h)-K*Math.sin(h),s.z+m*Math.sin(h)+K*Math.cos(h)]},16)}const b=new nt;return b.setAttribute("position",new oe(u,3)),b.setAttribute("normal",new oe(c,3)),b.setAttribute("aAlong",new oe(i,1)),b.setAttribute("aFin",new oe(a,1)),b.setIndex(x),b}const dt=`
attribute float aAlong;
attribute float aFin;
attribute vec4 aSwim;
attribute vec2 aKind;
`,mt=`
uniform vec3 uKoiWhite;
uniform vec3 uKoiRed;
uniform vec3 uKoiGold;
uniform vec3 uKoiInk;
uniform vec3 uKoiWater;
uniform float uKoiGlow;
varying vec3 vKoi;
varying vec2 vKind;
varying float vFin;
varying float vKoiDepth;
float koiHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float koiNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(koiHash(i), koiHash(i + vec2(1.0, 0.0)), f.x),
    mix(koiHash(i + vec2(0.0, 1.0)), koiHash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
float koiPatches(vec2 p, float seed) {
  return koiNoise(p * 6.0 + seed * 13.1) * 0.65 + koiNoise(p * 13.0 + seed * 7.7) * 0.35;
}
`;function We(u,c,i){return u.onBeforeCompile=a=>{a.vertexShader=a.vertexShader.replace("#include <common>",`#include <common>
${dt}${c?`varying vec3 vKoi;
varying vec2 vKind;
varying float vFin;
varying float vKoiDepth;`:""}`).replace("#include <begin_vertex>",`#include <begin_vertex>
float koiS = aAlong;
transformed.x += sin(aSwim.x - koiS * 5.5) * aSwim.y * (0.12 + koiS * koiS)
  + aSwim.z * koiS * koiS;
transformed.y += aFin * step(koiS, 0.5) * sin(aSwim.x * 0.5 + sign(position.x) * 1.4)
  * 0.15 * abs(position.x);
${c?`vKoi = position;
vKind = aKind;
vFin = aFin;
vKoiDepth = -(modelMatrix * instanceMatrix * vec4(transformed, 1.0)).y;`:""}`),c&&(Object.assign(a.uniforms,{uKoiWhite:{value:c.white},uKoiRed:{value:c.red},uKoiGold:{value:c.gold},uKoiInk:{value:c.ink},uKoiWater:{value:c.water},uKoiGlow:i??{value:0}}),a.fragmentShader=a.fragmentShader.replace("#include <common>",`#include <common>
${mt}`).replace("#include <color_fragment>",`#include <color_fragment>
vec2 kp = vKoi.xz;
float top = smoothstep(-0.03, 0.03, vKoi.y + vFin);
float kind = vKind.x;
float seed = vKind.y;
float n = koiPatches(kp, seed);
vec3 koi;
if (kind < 0.5) {
  koi = mix(uKoiWhite, uKoiRed, smoothstep(0.5, 0.56, n) * top);
} else if (kind < 1.5) {
  koi = mix(uKoiWhite, uKoiRed, smoothstep(0.52, 0.58, n) * top);
  koi = mix(koi, uKoiInk, smoothstep(0.7, 0.74, koiNoise(kp * 24.0 + seed * 3.0)) * top);
} else if (kind < 2.5) {
  koi = uKoiGold * (0.88 + 0.24 * koiNoise(kp * 40.0));
} else if (kind < 3.5) {
  float spot = length((kp - vec2(0.0, 0.36)) * vec2(1.0, 1.25));
  koi = mix(uKoiRed, uKoiWhite, max(smoothstep(0.06, 0.07, spot), 1.0 - top));
} else {
  koi = mix(uKoiInk, uKoiRed, smoothstep(0.55, 0.6, n) * top);
  koi = mix(koi, uKoiWhite, max(smoothstep(0.62, 0.68, koiPatches(kp, seed + 4.0)) * top, (1.0 - top) * 0.6));
}
// Fins are pale and thin enough to see the water through; deeper fish
// fade into it.
koi = mix(koi, mix(uKoiWhite, uKoiWater, 0.45), vFin * 0.6);
float sunk = smoothstep(0.05, 0.8, vKoiDepth);
diffuseColor.rgb = mix(koi, uKoiWater, sunk * 0.4) * mix(1.0, 0.7, sunk);
// By night the pale fish still show, the way they do under a moon.
totalEmissiveRadiance += diffuseColor.rgb * uKoiGlow;`).replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
if (kind > 1.5 && kind < 2.5) roughnessFactor = 0.28;`).replace("#include <metalnessmap_fragment>",`#include <metalnessmap_fragment>
if (kind > 1.5 && kind < 2.5) metalnessFactor = 0.55;`))},u.customProgramCacheKey=()=>`koi-${c?"color":"depth"}`,u}function*kt(u,c){const{add:i,materials:a,wind:x,air:P,low:W}=u,l=Le(7);let w="winter";const S=new Qe(40,28,W?140:220,W?98:154);S.rotateX(-Math.PI/2);{const t=S.getAttribute("position");for(let n=0;n<t.count;n++)t.setY(n,O(t.getX(n),t.getZ(n)));S.computeVertexNormals()}const _={value:new me},I={uBank:{value:new me},uWet:{value:new me},uPebble:{value:a.stone.clone().lerp(a.silt,.35)},uSilt:{value:a.silt},uSnowy:{value:0}},v=new Ae({roughness:1,sheenRoughness:.7});v.onBeforeCompile=t=>{Object.assign(t.uniforms,I),t.uniforms.uCaustics=_,t.uniforms.uTime=x.uTime,t.vertexShader=t.vertexShader.replace("#include <common>",`#include <common>
varying vec3 vBed;`).replace("#include <worldpos_vertex>",`#include <worldpos_vertex>
vBed = (modelMatrix * vec4(transformed, 1.0)).xyz;`),t.fragmentShader=t.fragmentShader.replace("#include <common>",`#include <common>
uniform vec3 uCaustics;
uniform float uTime;
uniform vec3 uBank;
uniform vec3 uWet;
uniform vec3 uPebble;
uniform vec3 uSilt;
uniform float uSnowy;
varying vec3 vBed;
${Ve}
float caustic(vec2 uv, float t) {
  // After joltz0r's tileable water caustic.
  vec2 p = mod(uv * 6.2831853, 6.2831853) - 250.0;
  vec2 i = p;
  float c = 1.0;
  for (int n = 0; n < 4; n++) {
    float tn = t * (1.0 - 3.5 / float(n + 1));
    i = p + vec2(cos(tn - i.x) + sin(tn + i.y), sin(tn - i.y) + cos(tn + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + tn) / 0.005), p.y / (cos(i.y + tn) / 0.005)));
  }
  c = 1.17 - pow(c / 4.0, 1.4);
  return pow(abs(c), 8.0);
}`).replace("#include <color_fragment>",`#include <color_fragment>
float depthHere = -vBed.y;
vec3 bankColor = uBank * mix(0.84 + 0.24 * gardenFbm(vBed.xz * 1.4), 0.96 + 0.04 * gardenFbm(vBed.xz * 2.5), uSnowy);
bankColor = mix(bankColor, uWet, smoothstep(-0.12, 0.02, depthHere) * 0.5);
float deep = smoothstep(0.05, 0.6, depthHere);
vec3 bedColor = mix(uPebble, uSilt, deep) * (0.85 + 0.3 * gardenFbm(vBed.xz * 6.0) * (1.0 - deep));
diffuseColor.rgb = mix(bankColor, bedColor, smoothstep(-0.02, 0.06, depthHere));`).replace("#include <opaque_fragment>",`float under = smoothstep(-0.02, -0.12, vBed.y) * (1.0 - smoothstep(0.1, 0.9, -vBed.y) * 0.6);
outgoingLight += uCaustics * caustic(vBed.xz * 0.28, uTime * 0.25) * under * diffuseColor.rgb;
#include <opaque_fragment>`)},v.customProgramCacheKey=()=>"koi-bed";const R=new te(S,v);R.receiveShadow=!0,i(R),yield;const ie=new U({color:a.stone,roughness:.85}),ae=new Ae({color:a.snow,roughness:.78,sheen:.6,sheenRoughness:.55}),$=[];let b=80;for(const t of ht)for(let n=0;n<t.count;n++){const o=t.size*(n===0?1:.35+l()*.4),e=ne(t.a+(n===0?0:(l()-.5)*.35),n===0?.15:-.3+l()*.9),p=new te(ge(b++,4,.5,2.4),ie);p.position.set(e.x,O(e.x,e.z)+o*.1,e.z),p.scale.set(o*1.3,o*.62,o),p.rotation.y=l()*Math.PI,p.castShadow=p.receiveShadow=!0,i(p);const M=new te(ge(b++,3,.2),ae);M.position.copy(p.position).add(new y(0,o*.45,0)),M.scale.set(o*.95,o*.18,o*.72),M.rotation.y=p.rotation.y,i(M),$.push(M)}const r=new U({color:a.stone.clone().lerp(a.silt,.55).multiplyScalar(.7),roughness:.9});for(let t=0;t<6;t++){const n=ne(l()*Math.PI*2,-1-l()*2.5),o=.3+l()*.35,e=new te(ge(b++,3,.5,2),r);e.position.set(n.x,O(n.x,n.z)+o*.1,n.z),e.scale.set(o*1.3,o*.5,o),e.receiveShadow=!0,i(e)}yield;const s=ut({reflect:!W,time:x.uTime,wind:x.uWind,ground:xe,clarity:.8});i(s.mesh),yield;const h=Ye(t=>1-.95*Math.exp(-((t-Math.PI)**2)/.012),48,.32),f=new U({roughness:.55,side:fe}),g=Array.from({length:W?8:14},(t,n)=>{const o=[3.75,5.45,2.35,.75][n%4],e=ne(o+(l()-.5)*.5,-.9-l()*1.4);return{x:e.x,z:e.z,spin:l()*Math.PI*2,size:1+l()*.8}}),m=new ve(h,f,g.length);m.receiveShadow=!0,i(m),yield;const K=30,F=Array.from({length:K},()=>({x:0,z:0,age:-1})),A=new ve(new Je(.022,6,4),new U({color:a.bark.clone().multiplyScalar(1.8),roughness:.8}),K);A.frustumCulled=!1,i(A),yield;const ye={value:0},ke=Math.max(1,...c.fish.map(t=>t.merged)),B=c.fish.map(({merged:t},n)=>{const o=ne(l()*Math.PI*2,-1.5-l()*3);return{x:o.x,z:o.z,y:-.3,heading:l()*Math.PI*2,turn:0,speed:.3,phase:l()*10,length:.8+.7*Math.sqrt(t/ke),seed:n*1.37+.4,depth:.22+l()*.3}}),re=pt(),Q=new Be(new Float32Array(B.length*4),4);Q.setUsage(et),re.setAttribute("aSwim",Q);const ze=[0,3,1,4,0,1],De=c.fish.findIndex(t=>t.merged===ke);re.setAttribute("aKind",new Be(new Float32Array(B.flatMap((t,n)=>[n===De?2:ze[n%ze.length],t.seed])),2));const Ge=We(new U({roughness:.4,side:fe}),{...a.koi,water:a.silt.clone().multiplyScalar(1.5)},ye),N=new ve(re,Ge,B.length);N.castShadow=!0,N.frustumCulled=!1,N.customDepthMaterial=We(new tt),i(N),yield;const j=new ct(W?500:1800,0,s.ripple,xe);i(j.points);const Te=new U({side:fe,roughness:.75}),D=new lt(W?50:120,Te,s.ripple,xe);i(D.mesh);const Ee=Array.from({length:24},()=>new y(-13+l()*16,4+l()*1.5,-6+l()*8));yield;const Ne=new it(se,0),k=new y,G={x:0,z:0,until:-1};let Se=0,ce=0;const be=t=>t.intersectPlane(Ne,k)!==null&&O(k.x,k.z)<-.05;yield;const T=new ot,V=new st,Ke=new rt(0,0,0,"YXZ"),q=new y,Y=new y,He=(t,n)=>Math.atan2(Math.sin(n-t),Math.cos(n-t)),Ue=()=>w==="winter"?.45:1,$e=(t,n)=>{const o=Q.array;B.forEach((e,p)=>{const M=Math.sin(e.heading),J=Math.cos(e.heading);let H=.45*Math.sin(n*.27+e.seed*3.1)+.3*Math.sin(n*.11+e.seed*7.3),le=(.3+.12*Math.sin(n*.2+e.seed))*e.length*Ue(),Pe=e.depth*(w==="winter"?1.8:1);const Ie=.5+e.length,ue=d=>O(e.x+Math.sin(e.heading+d)*Ie,e.z+Math.cos(e.heading+d)*Ie),Fe=ue(0);if(Fe>-.4){const d=ue(.6),z=ue(-.6);H+=(d<z?1:-1)*2.4*L(Fe,-.4,-.1)}for(let d=0;d<B.length;d++){if(d===p)continue;const z=B[d],C=z.x-e.x,ee=z.z-e.z,X=(e.length+z.length)*.55,de=C*C+ee*ee;if(de>X*X||de<1e-6)continue;const Z=Math.sqrt(de),Ze=M*ee-J*C;H-=Math.sign(Ze)*2*(1-Z/X),e.x-=C/Z*(X-Z)*.8*t,e.z-=ee/Z*(X-Z)*.8*t}let E=null,he=36;for(const d of F){if(d.age<0)continue;const z=(d.x-e.x)**2+(d.z-e.z)**2;z<he&&(he=z,E=d)}const pe=E!==null;if(!E&&n<G.until){const d=(G.x-e.x)**2+(G.z-e.z)**2;d<16&&d>.3&&(E=G)}if(E){const d=Math.atan2(E.x-e.x,E.z-e.z);H+=at.clamp(He(e.heading,d)*2.5,-2.6,2.6),le=(pe?.8:Math.max(le,.45))*e.length,pe&&he<2.5&&(Pe=.05)}e.turn+=(H-e.turn)*(1-Math.exp(-2.5*t)),e.heading+=e.turn*t,e.speed+=(le-e.speed)*(1-Math.exp(-1.5*t)),e.x+=Math.sin(e.heading)*e.speed*t,e.z+=Math.cos(e.heading)*e.speed*t,O(e.x,e.z)>-.25&&(e.x-=e.x*.4*t,e.z-=e.z*.4*t);const Xe=-O(e.x,e.z)-.08;if(e.y+=(-Math.min(Pe,Xe)-e.y)*(1-Math.exp(-1.2*t)),e.phase+=t*(3+e.speed*10),pe){const d=e.x+Math.sin(e.heading)*e.length*.5,z=e.z+Math.cos(e.heading)*e.length*.5;for(const C of F)C.age<0||(C.x-d)**2+(C.z-z)**2<.03&&e.y>-.15&&(C.age=-1,s.ripple(d,z,.35))}o[p*4]=e.phase,o[p*4+1]=.035+e.speed*.07,o[p*4+2]=-e.turn*.08,Ke.set(0,e.heading,-e.turn*.06),V.setFromEuler(Ke),q.set(e.x,e.y,e.z),Y.setScalar(e.length),T.compose(q,V,Y),N.setMatrixAt(p,T)}),Q.needsUpdate=!0,N.instanceMatrix.needsUpdate=!0},je=t=>{const n=P.wind(.2,q);F.forEach((o,e)=>{o.age>=0&&(o.age+=t,o.x+=n.x*.05*t,o.z+=n.z*.05*t,(o.age>30||O(o.x,o.z)>-.02)&&(o.age=-1));const p=.004*Math.sin(ce*2+e);T.makeScale(o.age>=0?1:0,o.age>=0?1:0,o.age>=0?1:0),T.setPosition(o.x,.005+p,o.z),A.setMatrixAt(e,T)}),A.instanceMatrix.needsUpdate=!0};g.forEach((t,n)=>{V.setFromAxisAngle(se,t.spin+.05*Math.sin(ce*.2+n)),q.set(t.x,.008,t.z),Y.setScalar(t.size),T.compose(q,V,Y),m.setMatrixAt(n,T)}),m.instanceMatrix.needsUpdate=!0;const qe=(t,n)=>{s.ripple(t,n,.6),u.hear("drop",.9);for(let o=0;o<7;o++){const e=F.findIndex(H=>H.age<0),p=F[e>=0?e:o],M=l()*Math.PI*2,J=Math.sqrt(l())*.35;p.x=t+Math.cos(M)*J,p.z=n+Math.sin(M)*J,p.age=0}};return{view:{look:new y(0,-.4,.4),pitch:56,fit:5,near:6.5,far:8,focus:new y(0,0,.4),shade:{center:new y(0,-.4,.4),size:12}},bed:{pond:1,leaves:.4},season(t,n){w=t;const o=w==="winter";for(const e of $)e.visible=o;j.points.visible=o,D.mesh.visible=!o,D.clear(),D.mesh.geometry.dispose(),D.mesh.geometry=w==="spring"?Re.petal():Re.maple(),D.recolor(a.canopy[w]),m.visible=w==="spring"||w==="summer",f.color.copy(a.canopy.summer[1]).multiplyScalar(w==="spring"?.85:.7),I.uBank.value.copy(o?a.snow:a.moss),I.uWet.value.copy(n.horizon).lerp(n.sky,.5).multiplyScalar(.4),I.uSnowy.value=o?1:0,v.sheen=o?.6:0},daylight(t){s.daylight(t),j.daylight(t,a.snow),ye.value=.22*t.night,_.value.copy(t.light).multiplyScalar(t.sunDir.y>0?t.lightIntensity*.3:.05)},step(t,n,o){if(ce=n,$e(t,n),je(t),w==="winter")o||j.update(t,n,P);else{const e=(w==="summer"?.06:.35)+u.gust()*(w==="summer"?.3:2);D.update(t,P,e,Ee)}if(!o&&l()<t*.15){const e=B[Math.floor(l()*B.length)];e&&e.y>-.25&&s.ripple(e.x+Math.sin(e.heading)*e.length*.5,e.z+Math.cos(e.heading)*e.length*.5,.25)}},resize({height:t,halfFov:n,pixels:o}){s.resize(o.x,o.y),j.resize(t,n)},hover(t,n){if(!be(t))return!1;G.x=k.x,G.z=k.z,G.until=n+2.5,n-Se>.16&&P.push.velocity.lengthSq()>.5&&(s.ripple(k.x,k.z,.22),Se=n);const o=B.findIndex(M=>Math.hypot(M.x-k.x,M.z-k.z)<M.length*.42);if(o<0)return!0;const{name:e,merged:p}=c.fish[o];return`${e}, ${p} merged`},tap(t){be(t)&&qe(k.x,k.z)},dispose(){s.dispose()}}}export{kt as create};
