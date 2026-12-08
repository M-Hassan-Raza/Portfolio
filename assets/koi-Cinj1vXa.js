import{r as Ye}from"./random-BPjScmPt.js";import{P as Ze,C as me,q as Ie,aa as Ve,M as te,u as U,v as ge,V as M,E as Qe,x as fe,y as ve,a as Je,ab as Ce,ac as et,w as tt,s as Y,f as Be,e as ot,F as oe,X as nt,U as se,Y as st,m as it,d as at,ad as rt,l as Oe}from"./kit-BuMASzxU.js";import{S as ct,L as lt,l as Re}from"./weather-Df1n_jF8.js";import{c as ut}from"./water-n8BIHwVu.js";const we=11,Me=6.2;function _e(h,c){const i=h/we,a=c/Me,x=Math.atan2(a,i),K=1+.09*Math.sin(2*x+.8)+.06*Math.sin(3*x+2.1)+.04*Math.sin(5*x+.3);return(Math.hypot(i,a)/K-1)*6}function B(h,c){const i=_e(h,c);return i<0?.06-.36*Y(-i,0,.7)-.6*Y(-i,.6,2.6)-.08*Be(h*.8,c*.8,3):.07+.22*Y(i,0,2.5)+.12*Y(i,0,1)*(Be(h*.6+3,c*.6,3)-.5)}const xe={height:B,top:.45},ht=[{a:3.75,count:5,size:.75},{a:5.45,count:4,size:.6}];function ne(h,c){let i=1;for(let a=0;a<40;a++){const x=Math.cos(h)*we*i,K=Math.sin(h)*Me*i;i+=(c-_e(x,K))*.05}return new M(Math.cos(h)*we*i,0,Math.sin(h)*Me*i)}function pt(){const h=[],c=[],i=[],a=[],x=[],w=r=>(.52-r)/1.1600000000000001,k=(r,s,u,f,g)=>(h.push(r,s,u),c.push(f.x,f.y,f.z),i.push(w(u)),a.push(g),h.length/3-1),_=new M,P=22,v=14,O=h.length/3;for(let r=0;r<=P;r++){const s=r/P,u=Oe(.52,-.36,s),f=.018+.108*Math.sin(Math.PI*Math.pow(s,.55))*(1-.2*s);for(let g=0;g<v;g++){const d=g/v*Math.PI*2,S=Math.sin(d)>0,F=Math.cos(d)*f,A=Math.sin(d)*f*(S?.85:.62);_.set(Math.cos(d),Math.sin(d)*(S?1.1:1.5),0).normalize(),k(F,A,u,_,0)}}for(let r=0;r<P;r++)for(let s=0;s<v;s++){const u=O+r*v+s,f=O+r*v+(s+1)%v,g=u+v,d=f+v;x.push(u,g,f,f,g,d)}const ie=k(0,0,.52+.02,_.set(0,0,1),0),ae=k(0,0,-.36-.005,_.set(0,0,-1),0);for(let r=0;r<v;r++){const s=(r+1)%v;x.push(ie,O+s,O+r);const u=O+P*v;x.push(ae,u+r,u+s)}const q=(r,s,u)=>{const f=k(r.x,r.y,r.z,se,1);let g=-1;for(let d=0;d<=u;d++){const[S,F]=s(d/u),A=k(S,r.y,F,se,1);g>=0&&x.push(f,g,A),g=A}};q(new M(0,.005,-.36+.04),r=>{const s=Oe(-1.05,1.05,r),u=.27*(.7+.3*Math.pow(Math.abs(Math.sin(2*s)),.7));return[Math.sin(s)*u,-.36+.04-Math.cos(s)*u]},24);for(const r of[-1,1]){const s=new M(r*.12,-.02,.2),u=r*.55;q(s,f=>{const g=f*Math.PI*2,d=Math.cos(g)*.075,S=Math.sin(g)*.05;return[s.x+d*Math.cos(u)-S*Math.sin(u),s.z+d*Math.sin(u)+S*Math.cos(u)]},16)}const z=new ot;return z.setAttribute("position",new oe(h,3)),z.setAttribute("normal",new oe(c,3)),z.setAttribute("aAlong",new oe(i,1)),z.setAttribute("aFin",new oe(a,1)),z.setIndex(x),z}const dt=`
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
`;function We(h,c,i){return h.onBeforeCompile=a=>{a.vertexShader=a.vertexShader.replace("#include <common>",`#include <common>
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
if (kind > 1.5 && kind < 2.5) metalnessFactor = 0.55;`))},h.customProgramCacheKey=()=>`koi-${c?"color":"depth"}`,h}function Mt(h,c){const{add:i,materials:a,wind:x,air:K,low:W}=h,l=Ye(7);let w="winter";const k=new Ze(40,28,W?140:220,W?98:154);k.rotateX(-Math.PI/2);{const t=k.getAttribute("position");for(let o=0;o<t.count;o++)t.setY(o,B(t.getX(o),t.getZ(o)));k.computeVertexNormals()}const _={value:new me},P={uBank:{value:new me},uWet:{value:new me},uPebble:{value:a.stone.clone().lerp(a.silt,.35)},uSilt:{value:a.silt},uSnowy:{value:0}},v=new Ie({roughness:1,sheenRoughness:.7});v.onBeforeCompile=t=>{Object.assign(t.uniforms,P),t.uniforms.uCaustics=_,t.uniforms.uTime=x.uTime,t.vertexShader=t.vertexShader.replace("#include <common>",`#include <common>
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
#include <opaque_fragment>`)},v.customProgramCacheKey=()=>"koi-bed";const O=new te(k,v);O.receiveShadow=!0,i(O);const ie=new U({color:a.stone,roughness:.85}),ae=new Ie({color:a.snow,roughness:.78,sheen:.6,sheenRoughness:.55}),q=[];let z=80;for(const t of ht)for(let o=0;o<t.count;o++){const n=t.size*(o===0?1:.35+l()*.4),e=ne(t.a+(o===0?0:(l()-.5)*.35),o===0?.15:-.3+l()*.9),m=new te(ge(z++,4,.5,2.4),ie);m.position.set(e.x,B(e.x,e.z)+n*.1,e.z),m.scale.set(n*1.3,n*.62,n),m.rotation.y=l()*Math.PI,m.castShadow=m.receiveShadow=!0,i(m);const b=new te(ge(z++,3,.2),ae);b.position.copy(m.position).add(new M(0,n*.45,0)),b.scale.set(n*.95,n*.18,n*.72),b.rotation.y=m.rotation.y,i(b),q.push(b)}const r=new U({color:a.stone.clone().lerp(a.silt,.55).multiplyScalar(.7),roughness:.9});for(let t=0;t<6;t++){const o=ne(l()*Math.PI*2,-1-l()*2.5),n=.3+l()*.35,e=new te(ge(z++,3,.5,2),r);e.position.set(o.x,B(o.x,o.z)+n*.1,o.z),e.scale.set(n*1.3,n*.5,n),e.receiveShadow=!0,i(e)}const s=ut({reflect:!W,time:x.uTime,wind:x.uWind,ground:xe,clarity:.8});i(s.mesh);const u=Qe(t=>1-.95*Math.exp(-((t-Math.PI)**2)/.012),48,.32),f=new U({roughness:.55,side:fe}),g=Array.from({length:W?8:14},(t,o)=>{const n=[3.75,5.45,2.35,.75][o%4],e=ne(n+(l()-.5)*.5,-.9-l()*1.4);return{x:e.x,z:e.z,spin:l()*Math.PI*2,size:1+l()*.8}}),d=new ve(u,f,g.length);d.receiveShadow=!0,i(d);const S=30,F=Array.from({length:S},()=>({x:0,z:0,age:-1})),A=new ve(new Je(.022,6,4),new U({color:a.bark.clone().multiplyScalar(1.8),roughness:.8}),S);A.frustumCulled=!1,i(A);const ye={value:0},ke=Math.max(1,...c.fish),R=c.fish.map((t,o)=>{const n=ne(l()*Math.PI*2,-1.5-l()*3);return{x:n.x,z:n.z,y:-.3,heading:l()*Math.PI*2,turn:0,speed:.3,phase:l()*10,length:.8+.7*Math.sqrt(t/ke),seed:o*1.37+.4,depth:.22+l()*.3}}),re=pt(),Z=new Ce(new Float32Array(R.length*4),4);Z.setUsage(et),re.setAttribute("aSwim",Z);const ze=[0,3,1,4,0,1],Ge=c.fish.indexOf(ke);re.setAttribute("aKind",new Ce(new Float32Array(R.flatMap((t,o)=>[o===Ge?2:ze[o%ze.length],t.seed])),2));const Te=We(new U({roughness:.4,side:fe}),{...a.koi,water:a.silt.clone().multiplyScalar(1.5)},ye),N=new ve(re,Te,R.length);N.castShadow=!0,N.frustumCulled=!1,N.customDepthMaterial=We(new tt),i(N);const j=new ct(W?500:1800,0,s.ripple,xe);i(j.points);const De=new U({side:fe,roughness:.75}),G=new lt(W?50:120,De,s.ripple,xe);i(G.mesh);const Ee=Array.from({length:24},()=>new M(-13+l()*16,4+l()*1.5,-6+l()*8)),Ne=new it(se,0),I=new M,T={x:0,z:0,until:-1};let Se=0,ce=0;const be=t=>t.intersectPlane(Ne,I)!==null&&B(I.x,I.z)<-.05,D=new st,V=new nt,Ke=new rt(0,0,0,"YXZ"),$=new M,Q=new M,He=(t,o)=>Math.atan2(Math.sin(o-t),Math.cos(o-t)),Ue=()=>w==="winter"?.45:1,qe=(t,o)=>{const n=Z.array;R.forEach((e,m)=>{const b=Math.sin(e.heading),J=Math.cos(e.heading);let H=.45*Math.sin(o*.27+e.seed*3.1)+.3*Math.sin(o*.11+e.seed*7.3),le=(.3+.12*Math.sin(o*.2+e.seed))*e.length*Ue(),Pe=e.depth*(w==="winter"?1.8:1);const Fe=.5+e.length,ue=p=>B(e.x+Math.sin(e.heading+p)*Fe,e.z+Math.cos(e.heading+p)*Fe),Ae=ue(0);if(Ae>-.4){const p=ue(.6),y=ue(-.6);H+=(p<y?1:-1)*2.4*Y(Ae,-.4,-.1)}for(let p=0;p<R.length;p++){if(p===m)continue;const y=R[p],C=y.x-e.x,ee=y.z-e.z,X=(e.length+y.length)*.55,de=C*C+ee*ee;if(de>X*X||de<1e-6)continue;const L=Math.sqrt(de),Le=b*ee-J*C;H-=Math.sign(Le)*2*(1-L/X),e.x-=C/L*(X-L)*.8*t,e.z-=ee/L*(X-L)*.8*t}let E=null,he=36;for(const p of F){if(p.age<0)continue;const y=(p.x-e.x)**2+(p.z-e.z)**2;y<he&&(he=y,E=p)}const pe=E!==null;if(!E&&o<T.until){const p=(T.x-e.x)**2+(T.z-e.z)**2;p<16&&p>.3&&(E=T)}if(E){const p=Math.atan2(E.x-e.x,E.z-e.z);H+=at.clamp(He(e.heading,p)*2.5,-2.6,2.6),le=(pe?.8:Math.max(le,.45))*e.length,pe&&he<2.5&&(Pe=.05)}e.turn+=(H-e.turn)*(1-Math.exp(-2.5*t)),e.heading+=e.turn*t,e.speed+=(le-e.speed)*(1-Math.exp(-1.5*t)),e.x+=Math.sin(e.heading)*e.speed*t,e.z+=Math.cos(e.heading)*e.speed*t,B(e.x,e.z)>-.25&&(e.x-=e.x*.4*t,e.z-=e.z*.4*t);const Xe=-B(e.x,e.z)-.08;if(e.y+=(-Math.min(Pe,Xe)-e.y)*(1-Math.exp(-1.2*t)),e.phase+=t*(3+e.speed*10),pe){const p=e.x+Math.sin(e.heading)*e.length*.5,y=e.z+Math.cos(e.heading)*e.length*.5;for(const C of F)C.age<0||(C.x-p)**2+(C.z-y)**2<.03&&e.y>-.15&&(C.age=-1,s.ripple(p,y,.35))}n[m*4]=e.phase,n[m*4+1]=.035+e.speed*.07,n[m*4+2]=-e.turn*.08,Ke.set(0,e.heading,-e.turn*.06),V.setFromEuler(Ke),$.set(e.x,e.y,e.z),Q.setScalar(e.length),D.compose($,V,Q),N.setMatrixAt(m,D)}),Z.needsUpdate=!0,N.instanceMatrix.needsUpdate=!0},je=t=>{const o=K.wind(.2,$);F.forEach((n,e)=>{n.age>=0&&(n.age+=t,n.x+=o.x*.05*t,n.z+=o.z*.05*t,(n.age>30||B(n.x,n.z)>-.02)&&(n.age=-1));const m=.004*Math.sin(ce*2+e);D.makeScale(n.age>=0?1:0,n.age>=0?1:0,n.age>=0?1:0),D.setPosition(n.x,.005+m,n.z),A.setMatrixAt(e,D)}),A.instanceMatrix.needsUpdate=!0};g.forEach((t,o)=>{V.setFromAxisAngle(se,t.spin+.05*Math.sin(ce*.2+o)),$.set(t.x,.008,t.z),Q.setScalar(t.size),D.compose($,V,Q),d.setMatrixAt(o,D)}),d.instanceMatrix.needsUpdate=!0;const $e=(t,o)=>{s.ripple(t,o,.6);for(let n=0;n<7;n++){const e=F.findIndex(H=>H.age<0),m=F[e>=0?e:n],b=l()*Math.PI*2,J=Math.sqrt(l())*.35;m.x=t+Math.cos(b)*J,m.z=o+Math.sin(b)*J,m.age=0}};return{view:{look:new M(0,-.4,.4),pitch:56,fit:5,near:6.5,far:8,focus:new M(0,0,.4),shade:{center:new M(0,-.4,.4),size:12}},season(t,o){w=t;const n=w==="winter";for(const e of q)e.visible=n;j.points.visible=n,G.mesh.visible=!n,G.clear(),G.mesh.geometry.dispose(),G.mesh.geometry=w==="spring"?Re.petal():Re.maple(),G.recolor(a.canopy[w]),d.visible=w==="spring"||w==="summer",f.color.copy(a.canopy.summer[1]).multiplyScalar(w==="spring"?.85:.7),P.uBank.value.copy(n?a.snow:a.moss),P.uWet.value.copy(o.horizon).lerp(o.sky,.5).multiplyScalar(.4),P.uSnowy.value=n?1:0,v.sheen=n?.6:0},daylight(t){s.daylight(t),j.daylight(t,a.snow),ye.value=.22*t.night,_.value.copy(t.light).multiplyScalar(t.sunDir.y>0?t.lightIntensity*.3:.05)},step(t,o,n){if(ce=o,qe(t,o),je(t),w==="winter")n||j.update(t,o,K);else{const e=(w==="summer"?.06:.35)+h.gust()*(w==="summer"?.3:2);G.update(t,K,e,Ee)}if(!n&&l()<t*.15){const e=R[Math.floor(l()*R.length)];e&&e.y>-.25&&s.ripple(e.x+Math.sin(e.heading)*e.length*.5,e.z+Math.cos(e.heading)*e.length*.5,.25)}},resize({height:t,halfFov:o,pixels:n}){s.resize(n.x,n.y),j.resize(t,o)},hover(t,o){return be(t)?(T.x=I.x,T.z=I.z,T.until=o+2.5,o-Se>.16&&K.push.velocity.lengthSq()>.5&&(s.ripple(I.x,I.z,.22),Se=o),!0):!1},tap(t){be(t)&&$e(I.x,I.z)},dispose(){s.dispose()}}}export{Mt as create};
