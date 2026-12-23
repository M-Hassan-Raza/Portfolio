import{r as Fe}from"./random-BPjScmPt.js";import{b as he,a as We,d as De}from"./bamboo-0O7zfGLp.js";import{G as O,b as ee,v as fe,a7 as me,j as ke,a as q,ad as pe,B as Ie,w as Be,F as we,C as Te,x as Ee,D as re,A as Ue,Z as Ce,V as w,$ as Ne,O as ve,f as Ge,a3 as ae,X as Re,ae as Le,af as Ve,e as ge,s as xe,Q as ye,a2 as Me,a5 as je,p as Oe,ag as Xe,ah as He,ai as $e}from"./stage-DW_QFa4u.js";import{f as Ye,c as se,s as be}from"./clay-sJjCfLmB.js";import{S as qe,L as Ze}from"./weather-DlaEnMsq.js";import"./index-CoaRsLdW.js";import"./sound-CQWd9hIK.js";const Ke=14,J=-19,Se=-6.6;function*Qe(r,h){const{materials:c}=r,p=new O;p.visible=!1;const m=Ye("fox",`
fur = uFox * (0.85 + 0.3 * furNoise(fp * 14.0));
// White bib and muzzle below, black stockings, a white tip to the tail.
float line = 0.3 + 0.128 * smoothstep(0.1, 0.27, fp.z);
fur = mix(fur, uPale, (1.0 - smoothstep(line - 0.008, line + 0.012, fp.y)) * smoothstep(-0.02, 0.1, fp.z));
fur = mix(uPale, fur, smoothstep(-0.6, -0.55, fp.z));
fur = mix(uDark, fur, smoothstep(0.12, 0.17, fp.y));`,{uFox:c.fox,uPale:c.koi.white,uDark:c.koi.ink},.16),d=(u,f)=>{const b=new q(u,f);return b.castShadow=!0,b},n=new O;p.add(n),n.add(d(se([...be([[0,.34,-.2],[0,.355,-.06],[0,.35,.09],[0,.36,.17]],8,u=>.078-.012*Math.sin(u*Math.PI)+.006*u),[0,.31,.14,.066]],44),m)),yield;const v=new O;v.position.set(0,.36,-.24);const N=d(se(be([[0,.36,-.24],[0,.31,-.36],[0,.26,-.48],[0,.25,-.64]],10,u=>.022+.044*Math.sin(Math.PI*Math.min(u*.85+.12,1))),36),m);N.position.set(0,-.36,.24),v.add(N),n.add(v),yield;const g=new O;g.position.set(0,.45,.24);const S=d(se([[0,.45,.24,.056],[.028,.437,.262,.032],[-.028,.437,.262,.032],[0,.43,.3,.028],[0,.424,.335,.019],[0,.421,.36,.013],[0,.4,.2,.05]],44),m);yield,S.position.set(0,-.45,-.24),g.add(S);const I=new ee({color:c.koi.ink,roughness:.35}),B=d(new fe(.009,12,8),I);B.position.set(0,-.024,.134),g.add(B);const y=[-1,1].map(u=>{const f=d(new me(.03,.085,14),m),b=d(new me(.031,.07,14),I);return b.position.z=-.006,b.position.y=.012,f.add(b),f.geometry.scale(1,1,.45),b.geometry.scale(1,1,.45),f.position.set(u*.037,.066,-.012),f.rotation.z=-u*.22,g.add(f),f}),P=new ke({color:c.glow.clone().multiplyScalar(2.2)});for(const u of[-1,1]){const f=new q(new fe(.0095,12,8),P);f.position.set(u*.03,.006,.0565),g.add(f)}n.add(g);const x=[{x:.045,z:.15,phase:0},{x:-.045,z:.15,phase:Math.PI},{x:.045,z:-.2,phase:Math.PI},{x:-.045,z:-.2,phase:0}].map(({x:u,z:f,phase:b})=>{const D=new O;D.position.set(u,.3,f);const E=d(new pe(.026,.1,6,12),m);E.geometry.translate(0,.24,0),E.position.y=-.3;const k=new O;k.position.y=-.13;const T=d(new pe(.0145,.13,6,10),I);return T.position.y=-.078,k.add(T),D.add(E,k),n.add(D),{hip:D,knee:k,phase:b}});r.add(p);let l="away",i=J,A=0,M=0,F=0,_=0,W=0;return{step(u,f,b){const D=r.stillness();if(l==="away")if(W+=u,b>.8&&D>Ke&&W>6)l="coming",i=J,F=0,p.visible=!0;else return;_+=u,D<.5&&l!=="bolting"&&i>J+5&&(r.found("fox"),r.hear("rustle",.8),l="bolting",_=0),l==="coming"&&i>=Se&&(l="watching",_=0),l==="watching"&&_>5.5&&(r.found("fox"),l="leaving",_=0);const k=l==="coming"?1.15*Math.min(1,(Se+.5-i)/1.5+.15):l==="leaving"?.95:l==="bolting"?4.6:0,T=l==="leaving"||l==="bolting";if(F+=((T?Math.PI:0)-F)*(1-Math.exp(-(l==="bolting"?11:2.6)*u)),M+=(k-M)*(1-Math.exp(-(T?5:3)*u)),i+=Math.cos(F)*M*u,T&&i<J){l="away",W=0,p.visible=!1;return}A+=u*(M*7.5);const R=Math.min(M,1.4);for(const{hip:H,knee:U,phase:Z}of x){const K=Math.sin(A+Z);H.rotation.x=-K*.42*R,U.rotation.x=(.12+.75*Math.max(0,Math.cos(A+Z)))*R}const C=h.at(i)+.12*Math.sin(i*.8);p.position.set(C,h.height(C,i)+.005,i),p.rotation.y=F+.06*Math.sin(i*1.1),n.position.y=.012*Math.abs(Math.sin(A))*R;const X=l==="watching"?1:0;g.rotation.set(.1-.12*X+.03*Math.sin(A*2)*R,X*.3*Math.sin(f*.8),X*.16*Math.sin(f*.55+1)),y.forEach((H,U)=>{H.rotation.y=Math.max(0,Math.sin(f*1.7+U*2.1)-.9)*5*(U?1:-1)}),v.rotation.set(.1+.12*R,.18*Math.sin(A)*R+.12*Math.sin(f*1.1),0)}}}const Je=`
attribute float aSeed;
varying vec2 vUv;
varying float vSeed;
varying float vDepth;
void main() {
  vUv = uv;
  vSeed = aSeed;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`,et=`
uniform vec3 uColor;
uniform float uStrength, uTime;
uniform vec2 uWind;
varying vec2 vUv;
varying float vSeed;
varying float vDepth;
${Ce}
void main() {
  float across = abs(vUv.x - 0.5) * 2.0;
  float sway = length(uWind) * 6.0;
  // Fine streaks inside each beam, coming and going as the leaves move.
  float streaks = gardenNoise(vec2(vUv.x * 9.0 + vSeed * 17.0 + uTime * 0.05, vSeed * 5.0 + uTime * (0.08 + 0.1 * sway)));
  float body = exp(-across * across * 4.5) * (0.35 + 0.65 * streaks);
  float ends = smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
  float breathe = 0.65 + 0.35 * sin(uTime * 0.21 + vSeed * 40.0);
  float air = smoothstep(1.0, 4.0, vDepth) * smoothstep(26.0, 10.0, vDepth);
  gl_FragColor = vec4(uColor * body * ends * breathe * air * uStrength, 1.0);
  #include <colorspace_fragment>
}
`;function tt(r,h,c){const p=Fe(17),m=new Ie,d=new Be(new Float32Array(h.length*12),3),n=[],v=[],N=[];h.forEach((P,x)=>{n.push(0,0,1,0,0,1,1,1);const l=p();v.push(l,l,l,l);const i=x*4;N.push(i,i+1,i+2,i+1,i+3,i+2)}),m.setAttribute("position",d),m.setAttribute("uv",new we(n,2)),m.setAttribute("aSeed",new we(v,1)),m.setIndex(N);const g={uColor:{value:new Te},uStrength:{value:0},uTime:r.wind.uTime,uWind:r.wind.uWind},S=new q(m,new Ee({vertexShader:Je,fragmentShader:et,uniforms:g,blending:Ue,transparent:!0,depthWrite:!1,side:re}));S.frustumCulled=!1,S.renderOrder=3,S.visible=!r.low,r.add(S);const I=new w,B=new w,y=new w(0,0,1);return{daylight(P){const{lightDir:x}=P;I.crossVectors(x,y).normalize(),h.forEach((i,A)=>{for(let M=0;M<4;M++){const F=M%2-.5,_=M<2?0:c.length;B.set(i.x,0,i.z).addScaledVector(x,_).addScaledVector(I,F*i.width*(1+_*.03)),d.setXYZ(A*4+M,B.x,B.y,B.z)}}),d.needsUpdate=!0;const l=Math.exp(-(((P.elevation-12)/16)**2));g.uColor.value.copy(P.light),g.uStrength.value=c.strength*(P.night>.5?.16*P.night:P.sunDir.y>0?.4+.6*l:0)}}}const ot={near:5,far:24},Y={width:.85,slant:.07},ie=r=>r*Y.slant-.1;function te(r,h){return .05*(Ge(r*.5,h*.5,3)-.5)}const ze={height:te,top:.1,water:()=>-1/0},Pe=`
uniform float uTime;
uniform vec2 uWind;
uniform sampler2D uPush;
// How far a culm rooted at root has moved at height h.
vec2 culmBend(vec2 root, float index, float h) {
  float phase = fract(sin(dot(root, vec2(12.9898, 78.233))) * 43758.5453) * 6.2831;
  float k = h / 9.0;
  k *= k;
  vec2 sway = uWind * 10.0 * (0.8 + 0.2 * sin(uTime * 0.6 + phase));
  sway += 0.07 * vec2(sin(uTime * 0.8 + phase), cos(uTime * 0.67 + phase * 1.3));
  vec2 push = texelFetch(uPush, ivec2(int(index), 0), 0).xy;
  return (sway + push) * k;
}
`;function Ae(){const r=new Xe,h=.2,c=.018;r.moveTo(0,0),r.bezierCurveTo(h*.2,c*1.2,h*.6,c,h,0),r.bezierCurveTo(h*.6,-c,h*.2,-c*1.2,0,0);const p=new He(r,6);p.rotateX(-Math.PI/2);const m=p.getAttribute("position");for(let d=0;d<m.count;d++){const n=m.getX(d);m.setY(d,-1.2*n*n)}return p.computeVertexNormals(),p}function*ut(r){const{add:h,materials:c,wind:p,air:m,low:d}=r,n=Fe(51);let v="winter";const N={uLitter:{value:c.bamboo.clone().lerp(c.wood,.6).multiplyScalar(.8)},uPath:{value:c.wood.clone().lerp(c.gravel,.4).multiplyScalar(.85)},uSnow:{value:c.snow},uSnowy:{value:0},uSlant:{value:Y.slant},uWidth:{value:Y.width}},g=new ee({roughness:1});g.onBeforeCompile=e=>{Object.assign(e.uniforms,N),e.vertexShader=e.vertexShader.replace("#include <common>",`#include <common>
varying vec3 vFloor;`).replace("#include <worldpos_vertex>",`#include <worldpos_vertex>
vFloor = (modelMatrix * vec4(transformed, 1.0)).xyz;`),e.fragmentShader=e.fragmentShader.replace("#include <common>",`#include <common>
uniform vec3 uLitter;
uniform vec3 uPath;
uniform vec3 uSnow;
uniform float uSnowy;
uniform float uSlant;
uniform float uWidth;
varying vec3 vFloor;
${Ce}${Ne}`).replace("#include <color_fragment>",`#include <color_fragment>
vec2 fp = vFloor.xz;
float fine = 1.0 - smoothstep(0.2, 0.6, fwidth(fp.x * 30.0));
float n = gardenFbm(fp * 1.3);
// Leaves lie in drifts, each one catching the light its own way.
vec3 litter = uLitter * (0.7 + 0.45 * n) * (0.85 + 0.3 * mix(0.5, gardenNoise(fp * vec2(30.0, 9.0)), fine));
vec3 path = uPath * (0.86 + 0.2 * n) * (0.92 + 0.16 * mix(0.5, gardenHash(floor(fp * 40.0)), fine));
float side = abs(fp.x - (fp.y * uSlant - 0.1)) - uWidth;
float onPath = 1.0 - smoothstep(-0.1, 0.12 + 0.1 * n, side);
vec3 c = mix(litter, path, onPath);
// Snow lies everywhere but the trodden middle of the path.
c = mix(c, gardenSnow(uSnow, vFloor, cameraPosition), uSnowy * (1.0 - 0.35 * onPath * (1.0 - smoothstep(0.0, uWidth, abs(side + uWidth)))));
diffuseColor.rgb = c;`).replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
normal = normalize(mix(normal, (viewMatrix * vec4(gardenDrift(fp), 0.0)).xyz, 0.55 * uSnowy));`)},g.customProgramCacheKey=()=>"grove-floor";const S=new ve(40,64,80,128);S.rotateX(-Math.PI/2),S.translate(0,0,-28);{const e=S.getAttribute("position");for(let t=0;t<e.count;t++)e.setY(t,te(e.getX(t),e.getZ(t)));S.computeVertexNormals()}const I=new q(S,g);I.receiveShadow=!0,h(I),yield;const B=he(c,.3,{dry:!0});for(const e of[-1,1]){const t=a=>ie(a)+e*(Y.width+.25);h(We(B,{from:new ae(t(3),3),to:new ae(t(-16),-16),height:.8,base:te}))}yield;const y=[],P=d?150:300;for(let e=0;y.length<P&&e<6e3;e++){const t=3-n()*26,a=(n()*2-1)*(7+-t*.25);Math.abs(a-ie(t))-Y.width<.55+n()*.6||Ge(a*.35+7,t*.35,2)<.38+n()*.18||y.some(o=>Math.hypot(o.x-a,o.z-t)<.32)||y.push({x:a,z:t,scale:.8+n()*.45,lean:new ae((n()-.5)*.06,(n()-.5)*.06)})}const x=y.length,l=new Float32Array(x*4),i=new Re(l,x,1,Le,Ve);i.needsUpdate=!0;const A={uTime:p.uTime,uWind:p.uWind,uPush:{value:i}},M=9,F=.42,_=he(c,F,{vertex(e){Object.assign(e.uniforms,A),e.vertexShader=e.vertexShader.replace("#include <common>",`#include <common>
${Pe}`).replace("#include <begin_vertex>",`#include <begin_vertex>
float culmScale = length(instanceMatrix[0].xyz);
transformed.xz += culmBend(instanceMatrix[3].xz, float(gl_InstanceID), position.y * culmScale) / culmScale;`)}}),W=new ge(De({length:M,radius:.05,spacing:F,radial:d?8:12}),_,x);{const e=new xe,t=new ye,a=new Me,s=new Te;y.forEach((o,G)=>{t.setFromEuler(a.set(o.lean.y,0,o.lean.x)),e.compose(new w(o.x,-.05,o.z),t,new w().setScalar(o.scale)),W.setMatrixAt(G,e),W.setColorAt(G,s.setScalar(.75+n()*.4))})}W.castShadow=W.receiveShadow=!0,W.frustumCulled=!1,h(W),yield;const u=[];y.forEach((e,t)=>{const a=M*e.scale;for(let s=3.4+n()*.5;s<a-.2;s+=F*e.scale){if(n()<.35)continue;const o=n()*Math.PI*2,G=.25+n()*.45*(1-s/a*.5);u.push({culm:t,at:new w(e.x+Math.cos(o)*G,s+.15,e.z+Math.sin(o)*G),dir:o})}});const f=d?4:6,b=u.length*f,D=Ae(),E=new Float32Array(b*3),k=new ee({side:re,roughness:.55});k.onBeforeCompile=e=>{Object.assign(e.uniforms,A),e.vertexShader=e.vertexShader.replace("#include <common>",`#include <common>
attribute vec3 aRoot;
${Pe}`).replace("#include <project_vertex>",`
vec4 mvPosition = instanceMatrix * vec4(transformed, 1.0);
mvPosition.xz += culmBend(aRoot.xy, aRoot.z, mvPosition.y);
float seed = dot(instanceMatrix[3].xyz, vec3(17.1, 9.3, 13.7));
mvPosition.y += 0.01 * sin(uTime * 4.0 + seed) * (0.4 + length(uWind) * 12.0);
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;
`)},k.customProgramCacheKey=()=>"grove-leaf";const T=new ge(D,k,b);{const e=new xe,t=new ye,a=new Me;let s=0;for(const o of u){const G=y[o.culm];for(let V=0;V<f;V++){const ne=-o.dir+(V/(f-1)-.5)*1.6+n()*.2;t.setFromEuler(a.set(0,ne,-.5-n()*.5,"YZX"));const j=.8+n()*.5;e.compose(o.at,t,new w(j,j,j)),T.setMatrixAt(s,e),E[s*3]=G.x,E[s*3+1]=G.z,E[s*3+2]=o.culm,s++}}}D.setAttribute("aRoot",new je(E,3)),T.castShadow=!0,T.frustumCulled=!1,h(T),yield;const L=new qe(d?500:1600,0,()=>{},ze);h(L.points);const R=new ee({side:re,roughness:.7}),C=new Ze(d?50:110,R,()=>{},ze);C.mesh.geometry.dispose(),C.mesh.geometry=Ae(),h(C.mesh);const X=Array.from({length:30},()=>{const e=y[Math.floor(n()*x)];return new w(e.x,3.6+n()*1.5,e.z)});yield;const H=tt(r,[{x:-1.4,z:-2.6,width:.5},{x:.5,z:-4.2,width:.75},{x:-2.6,z:-5.4,width:.9},{x:1.9,z:-5.8,width:.6},{x:-.5,z:-7.4,width:1.1},{x:-4.4,z:-7.8,width:.9},{x:3.6,z:-8.6,width:1.2},{x:.9,z:-10.8,width:1.3},{x:-2.4,z:-12,width:1.5}],{length:8,strength:.085}),U=new q(new ve(70,9),new ke({map:Oe(8,64,(e,t)=>1.25*Math.exp(-(((t-.5)/.2)**2)),"alpha"),transparent:!0,depthWrite:!1,fog:!1}));U.position.set(0,.9,-19),U.renderOrder=1,h(U);const Z=yield*Qe(r,{at:ie,height:te});let K=0;yield;const $=new Float32Array(x*2),z=new Float32Array(x*2);let Q=!1;const _e=e=>{if(!Q)return;let t=!1;for(let a=0;a<x;a++)for(let s=0;s<2;s++){const o=a*2+s;z[o]=z[o]+(-$[o]*5-z[o]*1.1)*e,$[o]=$[o]+z[o]*e,l[a*4+s]=$[o],(Math.abs($[o])>1e-4||Math.abs(z[o])>1e-4)&&(t=!0)}i.needsUpdate=!0,Q=t},ce=new w,oe=new w,le=e=>{let t=-1,a=.35,s=0;for(let o=0;o<x;o++){const G=y[o],V=new $e(new w(G.x,0,G.z),new w(0,1,0)),ne=e.distanceSqToSegment(V.origin,V.origin.clone().setY(5),oe,ce),j=Math.sqrt(ne)/(1+e.origin.distanceTo(oe)*.04);j<a&&ce.y>.3&&(a=j,t=o,s=e.origin.distanceTo(oe))}return{index:t,along:s}},ue=new w;let de=!1;return{view:{look:new w(-.2,1.55,-4),pitch:3,fit:3.4,near:5,far:6.5,focus:new w(0,1.5,-1.5),shade:{center:new w(-.3,0,-3.5),size:8},fog:ot},bed:{leaves:1},season(e){v=e;const t=v==="winter";N.uSnowy.value=t?1:0,L.points.visible=t,k.color.copy(c.canopy.summer[1]).lerp(c.bamboo,.3).multiplyScalar(v==="spring"?1.08:.92),C.clear(),C.recolor(c.canopy.summer.map(a=>a.clone().lerp(c.canopy.autumn[1],.55))),C.mesh.visible=!t},daylight(e){K=e.night,U.material.color.copy(e.horizon),H.daylight(e),L.daylight(e,c.snow)},step(e,t,a){if(_e(e),a||Z.step(e,t,K),v==="winter")a||L.update(e,t,m);else{const s=(v==="spring"?.6:.12)+r.gust()*(v==="spring"?2.5:.8);C.update(e,m,s,X)}},resize({height:e,halfFov:t}){L.resize(e,t)},hover(e){const{index:t,along:a}=le(e);if(de&&t>=0){const s=e.direction.clone().sub(ue).multiplyScalar(a*2.2);z[t*2]=z[t*2]+s.x*4,z[t*2+1]=z[t*2+1]+s.z*4,Q=!0}return ue.copy(e.direction),de=!0,t>=0},tap(e){const{index:t}=le(e);if(t<0)return;const a=y[t],s=n()*Math.PI*2;if(z[t*2]=z[t*2]+Math.cos(s)*.9,z[t*2+1]=z[t*2+1]+Math.sin(s)*.9,Q=!0,r.hear("rustle",.7),v!=="winter")for(let o=0;o<6;o++)C.release(new w(a.x+(n()-.5)*.8,3.2+n()*1.4,a.z+(n()-.5)*.8))},dispose(){i.dispose()}}}export{ut as create};
