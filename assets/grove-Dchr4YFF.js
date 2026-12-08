import{r as he}from"./random-BPjScmPt.js";import{b as Z,a as pe,d as we}from"./bamboo-DJeeCSvG.js";import{u as j,aa as ve,P as ge,M as xe,f as ie,k as B,ae as ye,al as Se,am as be,y as Q,C as Me,X as J,ad as ee,Y as te,V as c,x as oe,ab as Pe,aj as ze,ak as Te,an as Ae}from"./kit-BuMASzxU.js";import{S as Fe,L as Ce}from"./weather-Df1n_jF8.js";const Ge={near:5,far:28},z={width:.85,slant:.07},ne=u=>u*z.slant-.1;function E(u,i){return .05*(ie(u*.5,i*.5,3)-.5)}const ae={height:E,top:.1,water:()=>-1/0},se=`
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
`;function re(){const u=new ze,i=.2,r=.018;u.moveTo(0,0),u.bezierCurveTo(i*.2,r*1.2,i*.6,r,i,0),u.bezierCurveTo(i*.6,-r,i*.2,-r*1.2,0,0);const w=new Te(u,6);w.rotateX(-Math.PI/2);const g=w.getAttribute("position");for(let f=0;f<g.count;f++){const s=g.getX(f);g.setY(f,-1.2*s*s)}return w.computeVertexNormals(),w}function Le(u){const{add:i,materials:r,wind:w,air:g,low:f}=u,s=he(51);let v="winter";const N={uLitter:{value:r.bamboo.clone().lerp(r.wood,.6).multiplyScalar(.8)},uPath:{value:r.wood.clone().lerp(r.gravel,.4).multiplyScalar(.85)},uSnow:{value:r.snow},uSnowy:{value:0},uSlant:{value:z.slant},uWidth:{value:z.width}},W=new j({roughness:1});W.onBeforeCompile=e=>{Object.assign(e.uniforms,N),e.vertexShader=e.vertexShader.replace("#include <common>",`#include <common>
varying vec3 vFloor;`).replace("#include <worldpos_vertex>",`#include <worldpos_vertex>
vFloor = (modelMatrix * vec4(transformed, 1.0)).xyz;`),e.fragmentShader=e.fragmentShader.replace("#include <common>",`#include <common>
uniform vec3 uLitter;
uniform vec3 uPath;
uniform vec3 uSnow;
uniform float uSnowy;
uniform float uSlant;
uniform float uWidth;
varying vec3 vFloor;
${ve}`).replace("#include <color_fragment>",`#include <color_fragment>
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
c = mix(c, uSnow * (0.9 + 0.1 * n), uSnowy * (1.0 - 0.35 * onPath * (1.0 - smoothstep(0.0, uWidth, abs(side + uWidth)))));
diffuseColor.rgb = c;`)},W.customProgramCacheKey=()=>"grove-floor";const b=new ge(40,64,80,128);b.rotateX(-Math.PI/2),b.translate(0,0,-28);{const e=b.getAttribute("position");for(let t=0;t<e.count;t++)e.setY(t,E(e.getX(t),e.getZ(t)));b.computeVertexNormals()}const D=new xe(b,W);D.receiveShadow=!0,i(D);const ce=Z(r,.3,{dry:!0});for(const e of[-1,1]){const t=n=>ne(n)+e*(z.width+.25);i(pe(ce,{from:new B(t(3),3),to:new B(t(-16),-16),height:.8,base:E}))}const d=[],le=f?150:300;for(let e=0;d.length<le&&e<6e3;e++){const t=3-s()*26,n=(s()*2-1)*(7+-t*.25);Math.abs(n-ne(t))-z.width<.55+s()*.6||ie(n*.35+7,t*.35,2)<.38+s()*.18||d.some(o=>Math.hypot(o.x-n,o.z-t)<.32)||d.push({x:n,z:t,scale:.8+s()*.45,lean:new B((s()-.5)*.06,(s()-.5)*.06)})}const h=d.length,X=new Float32Array(h*4),T=new ye(X,h,1,Se,be);T.needsUpdate=!0;const V={uTime:w.uTime,uWind:w.uWind,uPush:{value:T}},Y=9,k=.42,ue=Z(r,k,{vertex(e){Object.assign(e.uniforms,V),e.vertexShader=e.vertexShader.replace("#include <common>",`#include <common>
${se}`).replace("#include <begin_vertex>",`#include <begin_vertex>
float culmScale = length(instanceMatrix[0].xyz);
transformed.xz += culmBend(instanceMatrix[3].xz, float(gl_InstanceID), position.y * culmScale) / culmScale;`)}}),x=new Q(we({length:Y,radius:.05,spacing:k,radial:f?8:12}),ue,h);{const e=new te,t=new J,n=new ee,a=new Me;d.forEach((o,m)=>{t.setFromEuler(n.set(o.lean.y,0,o.lean.x)),e.compose(new c(o.x,-.05,o.z),t,new c().setScalar(o.scale)),x.setMatrixAt(m,e),x.setColorAt(m,a.setScalar(.75+s()*.4))})}x.castShadow=x.receiveShadow=!0,x.frustumCulled=!1,i(x);const I=[];d.forEach((e,t)=>{const n=Y*e.scale;for(let a=3.4+s()*.5;a<n-.2;a+=k*e.scale){if(s()<.35)continue;const o=s()*Math.PI*2,m=.25+s()*.45*(1-a/n*.5);I.push({culm:t,at:new c(e.x+Math.cos(o)*m,a+.15,e.z+Math.sin(o)*m),dir:o})}});const _=f?4:6,q=I.length*_,H=re(),A=new Float32Array(q*3),F=new j({side:oe,roughness:.55});F.onBeforeCompile=e=>{Object.assign(e.uniforms,V),e.vertexShader=e.vertexShader.replace("#include <common>",`#include <common>
attribute vec3 aRoot;
${se}`).replace("#include <project_vertex>",`
vec4 mvPosition = instanceMatrix * vec4(transformed, 1.0);
mvPosition.xz += culmBend(aRoot.xy, aRoot.z, mvPosition.y);
float seed = dot(instanceMatrix[3].xyz, vec3(17.1, 9.3, 13.7));
mvPosition.y += 0.01 * sin(uTime * 4.0 + seed) * (0.4 + length(uWind) * 12.0);
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;
`)},F.customProgramCacheKey=()=>"grove-leaf";const C=new Q(H,F,q);{const e=new te,t=new J,n=new ee;let a=0;for(const o of I){const m=d[o.culm];for(let y=0;y<_;y++){const R=-o.dir+(y/(_-1)-.5)*1.6+s()*.2;t.setFromEuler(n.set(0,R,-.5-s()*.5,"YZX"));const S=.8+s()*.5;e.compose(o.at,t,new c(S,S,S)),C.setMatrixAt(a,e),A[a*3]=m.x,A[a*3+1]=m.z,A[a*3+2]=o.culm,a++}}}H.setAttribute("aRoot",new Pe(A,3)),C.castShadow=!0,C.frustumCulled=!1,i(C);const M=new Fe(f?500:1600,0,()=>{},ae);i(M.points);const me=new j({side:oe,roughness:.7}),p=new Ce(f?50:110,me,()=>{},ae);p.mesh.geometry.dispose(),p.mesh.geometry=re(),i(p.mesh);const fe=Array.from({length:30},()=>{const e=d[Math.floor(s()*h)];return new c(e.x,3.6+s()*1.5,e.z)}),P=new Float32Array(h*2),l=new Float32Array(h*2);let G=!1;const de=e=>{if(!G)return;let t=!1;for(let n=0;n<h;n++)for(let a=0;a<2;a++){const o=n*2+a;l[o]=l[o]+(-P[o]*5-l[o]*1.1)*e,P[o]=P[o]+l[o]*e,X[n*4+a]=P[o],(Math.abs(P[o])>1e-4||Math.abs(l[o])>1e-4)&&(t=!0)}T.needsUpdate=!0,G=t},O=new c,L=new c,U=e=>{let t=-1,n=.35,a=0;for(let o=0;o<h;o++){const m=d[o],y=new Ae(new c(m.x,0,m.z),new c(0,1,0)),R=e.distanceSqToSegment(y.origin,y.origin.clone().setY(5),L,O),S=Math.sqrt(R)/(1+e.origin.distanceTo(L)*.04);S<n&&O.y>.3&&(n=S,t=o,a=e.origin.distanceTo(L))}return{index:t,along:a}},$=new c;let K=!1;return{view:{look:new c(-.2,1.55,-4),pitch:3,fit:3.4,near:5,far:6.5,focus:new c(0,1.5,-1.5),shade:{center:new c(-.3,0,-3.5),size:8},fog:Ge},season(e){v=e;const t=v==="winter";N.uSnowy.value=t?1:0,M.points.visible=t,F.color.copy(r.canopy.summer[1]).lerp(r.bamboo,.3).multiplyScalar(v==="spring"?1.08:.92),p.clear(),p.recolor(r.canopy.summer.map(n=>n.clone().lerp(r.canopy.autumn[1],.55))),p.mesh.visible=!t},daylight(e){M.daylight(e,r.snow)},step(e,t,n){if(de(e),v==="winter")n||M.update(e,t,g);else{const a=(v==="spring"?.6:.12)+u.gust()*(v==="spring"?2.5:.8);p.update(e,g,a,fe)}},resize({height:e,halfFov:t}){M.resize(e,t)},hover(e){const{index:t,along:n}=U(e);if(K&&t>=0){const a=e.direction.clone().sub($).multiplyScalar(n*2.2);l[t*2]=l[t*2]+a.x*4,l[t*2+1]=l[t*2+1]+a.z*4,G=!0}return $.copy(e.direction),K=!0,t>=0},tap(e){const{index:t}=U(e);if(t<0)return;const n=d[t],a=s()*Math.PI*2;if(l[t*2]=l[t*2]+Math.cos(a)*.9,l[t*2+1]=l[t*2+1]+Math.sin(a)*.9,G=!0,v!=="winter")for(let o=0;o<6;o++)p.release(new c(n.x+(s()-.5)*.8,3.2+s()*1.4,n.z+(s()-.5)*.8))},dispose(){T.dispose()}}}export{Le as create};
