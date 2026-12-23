import{r as Ce}from"./random-BPjScmPt.js";import{q as me,R as ze}from"./index-DEc5sp0R.js";import{b as A,Z as oe,G as q,D as ue,a8 as D,o as Pe,V as r,T as _e,e as Ae,v as pe,r as Be,a as v,s as K,C as Ie,O as Fe,x as Ve,ab as Te,f as Ee,u as Le,c as Oe,a2 as te,a3 as Re,a4 as $e}from"./stage-D2aMHxkO.js";import{c as We}from"./moss-DEpZFY6T.js";import{c as qe}from"./stones-CzhIBrNC.js";import{d as De,S as Ke,L as Ne,l as we}from"./weather-DeXcNyk8.js";import"./sound-Di31ckTo.js";const je={near:5,far:24},p=2.62,M=.92,B=1.16,I=M+.3,S=1.35,ne=p-I,he=.2;function N(l,i){return .07*(Ee(l*.5+9,i*.5,3)-.5)+.02*Math.max(-i-2,0)}const ge={height:N,top:.2,water:()=>-1/0};function He(){const l=[[.36,0],[.415,0],[.425,.035],[.41,.09],[.385,.2],[.366,.42],[.356,.68],[.342,.86],[.31,1],[.235,1.1],[.12,1.15],[.001,B]].map(([G,k])=>new te(G,k)),i=new Re(l.slice(1)).getPoints(90),c=[[.001,.9],[.28,.82],[.32,.4],[.35,.05],[.36,0]].map(([G,k])=>new te(G,k));return new $e([...c,...i],96)}function*oo(l){const{add:i,materials:c,air:G,low:k}=l,w=Ce(108);let m="winter";const ve=We(l,{width:34,depth:26,density:5,height:N,center:new te(0,-8)});yield;const C=qe(l,{moss:.45});for(let e=0;e<3;e++)for(let o=0;o<5;o++)C.place({seed:1200+e*7+o,x:-1.36+o*.68+e%2*.2+(w()-.5)*.06,z:-.52+e*.6+(w()-.5)*.06,w:.36,h:.12,d:.3,y:-.045,yaw:w()*.3}),yield;for(const e of[{seed:1250,x:-3,z:-1.7,w:.62,h:.66},{seed:1260,x:-2.35,z:-1.35,w:.28,h:.2},{seed:1270,x:3.6,z:-3,w:.75,h:.55}])C.place({...e,y:N(e.x,e.z),yaw:w()*3});yield;const F=new A({color:c.wood.clone().multiplyScalar(.5),roughness:.85});F.onBeforeCompile=e=>{e.vertexShader=e.vertexShader.replace("#include <common>",`#include <common>
varying vec3 vGrain;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vGrain = position;`),e.fragmentShader=e.fragmentShader.replace("#include <common>",`#include <common>
varying vec3 vGrain;
${oe}`).replace("#include <color_fragment>",`#include <color_fragment>
float along = vGrain.y * 1.2;
float grain = gardenNoise(vec2((vGrain.x + vGrain.z) * 38.0, along * 2.0));
float weather = gardenFbm(vec2((vGrain.x - vGrain.z) * 6.0, along * 3.0));
diffuseColor.rgb *= 0.72 + 0.34 * grain + 0.26 * weather;`)},F.customProgramCacheKey=()=>"bell-timber";const j=[],H=new q,V=(e,o,n,s=!1)=>{const t=e.distanceTo(o),a=new v(s?new K(n/2,n/2,t,28):new Le(n,t,n),F);return a.position.copy(e).lerp(o,.5),a.quaternion.setFromUnitVectors(new r(0,1,0),o.clone().sub(e).normalize()),a.castShadow=a.receiveShadow=!0,H.add(a),a},h=1.62,f=.92;for(const e of[-1,1])for(const o of[-1,1])V(new r(e*(h+.1),-.05,o*(f+.06)-.1),new r(e*h,p+.5,o*f-.1),.19,!0);for(const e of[-1,1])V(new r(-h-.42,p+.16,e*f-.1),new r(h+.42,p+.16,e*f-.1),.15),V(new r(-h-.1,.42,e*f-.1),new r(h+.1,.42,e*f-.1),.09);for(const e of[-1,0,1])V(new r(e*h,p+.05,-f-.45),new r(e*h,p+.05,f+.25),e===0?.2:.14);const ae=(e,o,n,s,t)=>{const a=new v(Oe(j.length+70,4,.1),C.snowMaterial);a.position.set(e,o,n),a.scale.set(s,.05,t),a.castShadow=a.receiveShadow=!0,H.add(a),j.push(a)};for(const[e,o]of[[-1.3,.62],[-.35,.45],[.75,.75],[1.7,.32]])ae(e,p+.235,f-.1,o,.085),ae(e*.92,.465,f-.1,o*.9,.055);i(H),yield;const T=new A({color:c.bronze,roughness:.5,metalness:.62,side:ue});T.onBeforeCompile=e=>{Object.assign(e.uniforms,{uVerdigris:{value:c.verdigris}}),e.vertexShader=e.vertexShader.replace("#include <common>",`#include <common>
varying vec3 vBell;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vBell = position;`),e.fragmentShader=e.fragmentShader.replace("#include <common>",`#include <common>
uniform vec3 uVerdigris;
varying vec3 vBell;
${oe}`).replace("#include <color_fragment>",`#include <color_fragment>
float angle = atan(vBell.z, vBell.x);
vec2 skin = vec2(angle * 2.2, vBell.y * 4.0);
float patina = smoothstep(0.42, 0.75, gardenFbm(skin * 1.6) * 0.75 + 0.25 * gardenNoise(vec2(angle * 14.0, vBell.y * 1.4)));
// Verdigris runs down from the crown and gathers under the bands.
patina *= 0.35 + 0.65 * smoothstep(0.1, 1.0, vBell.y);
diffuseColor.rgb = mix(diffuseColor.rgb * (0.75 + 0.4 * gardenFbm(skin * 5.0)), uVerdigris, patina * 0.72);
if (!gl_FrontFacing) diffuseColor.rgb *= 0.25;`).replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, 0.92, patina);`).replace("#include <metalnessmap_fragment>",`#include <metalnessmap_fragment>
metalnessFactor *= 1.0 - 0.8 * patina;`)},T.customProgramCacheKey=()=>"bell-bronze";const g=new q;g.position.set(0,p-.05,0);const E=new q;E.position.y=M-g.position.y,g.add(E),i(g);const z=e=>{const o=new v(e,T);return o.castShadow=o.receiveShadow=!0,E.add(o),o};z(He());for(const[e,o]of[[.13,.405],[.17,.396],[.5,.368],[.54,.366],[.72,.36],[.96,.329]]){const n=z(new D(o,.0085,8,96));n.rotation.x=Math.PI/2,n.position.y=e}for(let e=0;e<4;e++){const o=e/4*Math.PI*2+Math.PI/4;for(const n of[-.035,.035]){const s=new Pe([[.401,.15],[.375,.34],[.364,.54],[.358,.72],[.328,.96]].map(([t,a])=>new r(Math.cos(o+n/t)*t,a,Math.sin(o+n/t)*t)));z(new _e(s,24,.006,6))}}const U=new Ae(new pe(.017,14,10),T,48);{const e=new Be;let o=0;for(let n=0;n<4;n++)for(let s=0;s<4;s++)for(let t=0;t<3;t++){const a=n/4*Math.PI*2+(s-1.5)*.27,ke=.775+t*.068,de=.358-t*.01;e.setPosition(Math.cos(a)*de,ke,Math.sin(a)*de),U.setMatrixAt(o++,e)}}U.castShadow=!0,E.add(U);const X=z(new pe(.085,32,16));X.scale.set(.16,1,1),X.position.set(.378,I-M,0);const re=z(new D(.088,.011,8,40));re.rotation.y=Math.PI/2,re.position.copy(X.position);const ye=z(new D(.11,.032,14,40,Math.PI));ye.position.y=B-.03;const xe=new A({color:c.koi.ink,roughness:.6,metalness:.5}),se=new v(new K(.022,.022,g.position.y-M-B,12),xe);se.position.y=(M+B-g.position.y)/2+.04,g.add(se),yield;const L=new q,O=new v(new K(.085,.09,S,32),F);O.rotation.z=Math.PI/2,O.castShadow=O.receiveShadow=!0;const ie=new A({color:c.gravel.clone().lerp(c.wood,.35),roughness:1});L.add(O);for(const e of[-S*.3,S*.3])for(const o of[-.018,0,.018]){const n=new v(new D(.093,.012,8,32),ie);n.rotation.y=Math.PI/2,n.position.x=e+o,n.castShadow=!0,L.add(n)}i(L);const Z=.392+he+S/2,le=new K(.0105,.0105,1,8);le.translate(0,.5,0);const be=[-S*.3,S*.3].map(e=>{const o=new v(le,ie);return o.castShadow=!0,i(o),{rope:o,x:e}});yield;const y=De(c,C.material,C.snowMaterial);y.group.position.set(-2.5,N(-2.5,-.7)-.02,-.7),y.group.rotation.y=.4,i(y.group);const _=3,R={uAges:{value:Array.from({length:_},()=>99)},uColor:{value:new Ie}},J=new v(new Fe(16,16),new Ve({vertexShader:`
varying vec2 vAt;
void main() {
  vAt = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,fragmentShader:`
uniform float uAges[${_}];
uniform vec3 uColor;
varying vec2 vAt;
${oe}
void main() {
  float r = length(vAt);
  float mist = 0.55 + 0.45 * gardenFbm(vAt * 1.4 + 3.0);
  float a = 0.0;
  for (int i = 0; i < ${_}; i++) {
    float age = uAges[i];
    if (age > 6.0) continue;
    for (int k = 0; k < 3; k++) {
      float t = age - float(k) * 0.34;
      if (t < 0.0) continue;
      float front = 0.45 + t * 1.5;
      float width = 0.05 + t * 0.09;
      a += exp(-pow((r - front) / width, 2.0)) * exp(-t * 0.95) * (1.0 - 0.3 * float(k));
    }
  }
  gl_FragColor = vec4(uColor, min(a * mist * 0.34, 0.5));
  #include <colorspace_fragment>
}`,uniforms:R,transparent:!0,depthWrite:!1}));J.position.set(0,I+.2,-.2),J.renderOrder=2,i(J),yield;const P=new Ke(k?500:1700,24,()=>{},ge);i(P.points);const Se=new A({side:ue,roughness:.75}),x=new Ne(k?40:100,Se,()=>{},ge);i(x.mesh);const Me=Array.from({length:24},()=>new r(-5+w()*9,3.6+w(),-3.5+w()*5));let d=0,b=0,u=null,Q=0,$=0,W=0,Y=0;const Ge=e=>{if(l.hear("bell",e),R.uAges.value[Y]=0,Y=(Y+1)%_,W-=.16*e,m==="winter")for(let o=0;o<8*e;o++)P.drop(new r(-1.7+w()*3.4,p+.2,f-.02));l.found("bell"),me.ring()===ze&&(l.found("new-year"),me.setTime("dawn"))},ee=e=>{if(u!==null){u=Math.min(1,u+e/.75);const n=u*u*(3-2*u);d=Q+(.72-Q)*n,b=0,u===1&&(u=null)}else{b+=(-7*d-.24*b)*e,d+=b*e;const n=-he+$*.9;d<n&&(d=n,b<-.45&&Ge(Math.min(1,-b/1.75)),b*=-.3)}W+=(-$*9.8-W*.5)*e,$+=W*e,g.rotation.z=$;const o=ne-Math.sqrt(ne*ne-d*d);L.position.set(Z+d,I+o,0);for(const{rope:n,x:s}of be){n.position.set(Z+d+s,I+o+.08,0);const t=-d,a=p-n.position.y;n.scale.y=Math.hypot(t,a),n.rotation.z=-Math.atan2(t,a)}};ee(0);const ce=new Te(new r(-.42-.1,M-.1,-.5),new r(Z+S/2+.2,M+B+.1,.5)),fe=new r;return{view:{look:new r(.3,1.36,0),pitch:2.5,fit:2.6,near:6.7,far:9.4,focus:new r(0,1.4,.6),shade:{center:new r(0,.8,-.3),size:4.4},fog:je},bed:{leaves:.4},season(e){m=e;const o=m==="winter";ve.season(m),C.season(m);for(const n of[...j,...y.snow])n.visible=o;P.points.visible=o,x.mesh.visible=!o,x.clear(),x.mesh.geometry.dispose(),x.mesh.geometry=m==="spring"?we.petal():we.maple(),x.recolor(c.canopy[m])},daylight(e){y.daylight(e),P.daylight(e,c.snow),R.uColor.value.copy(e.horizon).lerp(e.light,.7).multiplyScalar(1-.35*e.night)},step(e,o,n){if(y.step(o),!n){ee(e/2),ee(e/2);const s=R.uAges.value;for(let t=0;t<_;t++)s[t]=s[t]+e}if(m==="winter")n||P.update(e,o,G);else{const s=(m==="summer"?.05:.35)+l.gust()*(m==="summer"?.2:1.8);x.update(e,G,s,Me)}},resize({height:e,halfFov:o}){P.resize(e,o)},hover(e){return e.intersectBox(ce,fe)!==null},tap(e){u!==null||!e.intersectBox(ce,fe)||(Q=d,u=0)},dispose(){y.dispose()}}}export{oo as create};
