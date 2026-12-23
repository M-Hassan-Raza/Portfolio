import{r as Y}from"./random-BPjScmPt.js";import{X as ue,Y as fe,N as B,b as H,V as w,Z as me,a as W,O as de,n as pe,_ as q,F as ge,D as we,P as ve,C as xe,f as ze,h as ye}from"./stage-D2aMHxkO.js";import{c as Me}from"./stones-CzhIBrNC.js";import{S as ke,L as Se,l as J}from"./weather-DeXcNyk8.js";import"./index-DEc5sp0R.js";import"./sound-Di31ckTo.js";const Ae=.1,$=.3,k=[{x:-3.4,z:-1.8,reach:1,stones:[{x:-.1,z:-.1,w:.6,h:1.1},{x:.55,z:.3,w:.42,h:.5},{x:-.6,z:.38,w:.32,h:.3}]},{x:2.4,z:-3.2,reach:.85,stones:[{x:0,z:0,w:.65,h:.6},{x:.55,z:.32,w:.32,h:.28}]},{x:5.2,z:.4,reach:.7,stones:[{x:-.1,z:-.1,w:.58,h:.38},{x:.5,z:.4,w:.24,h:.26}]},{x:-.4,z:.9,reach:.48,stones:[{x:0,z:0,w:.45,h:.2}]}],Q={height:()=>.004,top:.05},l={x:-10,z:-7,w:20,d:11},x=512,M=256,P=4,be=`
uniform vec3 uGroups[${k.length}];
uniform sampler2D uRake;
uniform vec4 uRakeArea;
uniform vec4 uTaps[${P}];
uniform float uTime;
uniform float uSnow;
uniform vec3 uSnowColor;
varying vec3 vGravel;
const float SPACING = ${Ae.toFixed(3)};
const float RAKE = ${$.toFixed(3)};
float ridge(float phase) { return 0.5 + 0.5 * cos(6.2831853 * phase); }
float gravelPhase(vec2 p) {
  float d = 1e3;
  for (int i = 0; i < ${k.length}; i++)
    d = min(d, length(p - uGroups[i].xy) - uGroups[i].z);
  // Rings around the stones out to a dozen grooves, straight lines beyond.
  return (d < 1.2 ? max(d, 0.0) : p.y) / SPACING;
}
// The groove height at p, and how freshly raked it is there.
float gravelHeight(vec2 p, out float fresh) {
  float h = ridge(gravelPhase(p));
  vec4 rake = texture2D(uRake, (p - uRakeArea.xy) / uRakeArea.zw);
  h = mix(h, ridge((rake.g * 2.0 - 1.0) * RAKE / SPACING), rake.r);
  fresh = rake.r;
  for (int i = 0; i < ${P}; i++) {
    vec4 t = uTaps[i];
    float age = uTime - t.z;
    if (age < 0.0 || age > 40.0) continue;
    float r = length(p - t.xy);
    float k = exp(-age / 10.0) * (1.0 - smoothstep(0.4, 0.55, r)) * smoothstep(0.0, 0.4, age);
    h = mix(h, ridge(r / SPACING + 0.5), k);
    fresh = max(fresh, k);
  }
  return h;
}
${me}
`;function*_e(z){const{add:S,materials:v,wind:I,air:D,low:K}=z,R=Y(11);let h="winter";const u=new Uint8Array(x*M*4),m=new ue(u,x,M);m.magFilter=m.minFilter=fe,m.needsUpdate=!0;const U=Array.from({length:P},()=>new B(0,0,-99,0));let T=0;const j={value:0},N=new H({color:v.gravel,roughness:.95});N.onBeforeCompile=e=>{Object.assign(e.uniforms,{uGroups:{value:k.map(t=>new w(t.x,t.z,t.reach))},uRake:{value:m},uRakeArea:{value:new B(l.x,l.z,l.w,l.d)},uTaps:{value:U},uTime:I.uTime,uSnow:j,uSnowColor:{value:v.snow}}),e.vertexShader=e.vertexShader.replace("#include <common>",`#include <common>
varying vec3 vGravel;`).replace("#include <worldpos_vertex>",`#include <worldpos_vertex>
vGravel = (modelMatrix * vec4(transformed, 1.0)).xyz;`),e.fragmentShader=e.fragmentShader.replace("#include <common>",`#include <common>
${be}`).replace("#include <color_fragment>",`#include <color_fragment>
vec2 gp = vGravel.xz;
// Grooves finer than a pixel would only shimmer: fade them with distance.
float fade = 1.0 - smoothstep(0.25, 0.7, fwidth(gravelPhase(gp)));
float e = 0.012;
float fresh;
float unused;
float h0 = gravelHeight(gp, fresh);
float hx = gravelHeight(gp + vec2(e, 0.0), unused);
float hz = gravelHeight(gp + vec2(0.0, e), unused);
// Fresh raking cuts deeper, and turns up gravel the weather hasn't paled.
float depth = 0.018 * fade * (1.0 - 0.6 * uSnow) * (1.0 + 0.8 * fresh);
vec3 gravelNormal = vec3(-(hx - h0) / e * depth, 1.0, -(hz - h0) / e * depth);
// Each stone of gravel catches the light a little differently.
vec2 cell = floor(gp * 45.0);
float grain = 1.0 - smoothstep(0.3, 0.9, fwidth(gp.x * 45.0));
gravelNormal.xz += (vec2(gardenHash(cell), gardenHash(cell + 7.0)) - 0.5) * 0.35 * grain;
gravelNormal = normalize(gravelNormal);
diffuseColor.rgb *= (0.9 + 0.2 * gardenHash(cell + 3.0) * grain) * (0.8 + 0.2 * mix(1.0, h0, fade));
// Snow lies thicker on the ridges, so the raking still shows through it.
diffuseColor.rgb = mix(diffuseColor.rgb, uSnowColor, uSnow * (0.55 + 0.4 * mix(1.0, h0, fade)) * (1.0 - 0.6 * fresh));
diffuseColor.rgb *= 1.0 - 0.14 * fresh * (1.0 - h0 * fade);`).replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
normal = normalize((viewMatrix * vec4(gravelNormal, 0.0)).xyz);`)},N.customProgramCacheKey=()=>"gravel";const A=new W(new de(44,26),N);A.rotation.x=-Math.PI/2,A.position.z=2,A.receiveShadow=!0,S(A),yield;const L=Me(z,{tint:.82,moss:.3}),ee=new H({vertexColors:!0,roughness:1}),O=[];k.forEach((e,t)=>{const r=Y(300+t),n=[r()*6,r()*6,r()*6],s=new W(pe(o=>.88+.06*Math.sin(o*3+n[0])+.04*Math.sin(o*5+n[1])+.03*Math.sin(o*9+n[2]),96,e.reach),ee),a=s.geometry.getAttribute("position");for(let o=0;o<a.count;o++){const i=Math.hypot(a.getX(o),a.getZ(o))/e.reach;a.setY(o,.07*q(1-i,0,.5))}s.geometry.computeVertexNormals(),s.geometry.setAttribute("color",new ge(new Float32Array(a.count*3),3)),s.position.set(e.x,.005,e.z),s.receiveShadow=!0,S(s),O.push(s),e.stones.forEach((o,i)=>{L.place({seed:400+t*10+i,x:e.x+o.x,z:e.z+o.z,w:o.w,h:o.h,yaw:r()*Math.PI,tilt:(r()-.5)*.12})})}),yield;const y=new ke(K?500:1800,0,()=>{},Q);S(y.points);const te=new H({side:we,roughness:.75}),d=new Se(K?50:120,te,()=>{},Q);S(d.mesh);const oe=Array.from({length:24},()=>new w(-13+R()*8,3.5+R()*1.5,-6+R()*7));yield;const ae=()=>{const e=h==="winter",t=new xe;for(const r of O){const n=r.geometry.getAttribute("position"),s=r.geometry.getAttribute("color");for(let a=0;a<n.count;a++){const o=n.getX(a)+r.position.x,i=n.getZ(a)+r.position.z,g=ze(o*4,i*4,3);t.copy(v.moss).multiplyScalar(.7+.45*g),e&&t.lerp(v.snow,.55+.35*g),s.setXYZ(a,t.r,t.g,t.b)}s.needsUpdate=!0}};yield;let _=!1,b=0;const p={x:0,z:0,at:-1},re=(e,t,r,n)=>{const s=f=>(f-l.x)/l.w*x,a=f=>(f-l.z)/l.d*M,o=$*1.1,i=Math.max(0,Math.floor(s(e-o))),g=Math.min(x-1,Math.ceil(s(e+o))),ie=Math.max(0,Math.floor(a(t-o))),ce=Math.min(M-1,Math.ceil(a(t+o)));for(let f=ie;f<=ce;f++)for(let C=i;C<=g;C++){const E=l.x+(C+.5)/x*l.w-e,F=l.z+(f+.5)/M*l.d-t;if(E*E+F*F>o*o)continue;const Z=(E*r+F*n)/$,he=1-q(Math.abs(Z),.8,1.05),G=(f*x+C)*4,V=Math.round(he*255);V<=u[G]*.6||(u[G]=Math.max(u[G],V),u[G+1]=Math.round((.5+.5*ye.clamp(Z,-1,1))*255))}_=!0,m.needsUpdate=!0},ne=(e,t,r)=>{if(r-p.at>.25){Object.assign(p,{x:e,z:t,at:r});return}const n=e-p.x,s=t-p.z,a=Math.hypot(n,s);if(a<.03)return;const o=Math.ceil(a/.04);for(let i=1;i<=o;i++){const g=i/o;re(p.x+n*g,p.z+s*g,-s/a,n/a)}z.hear("rake",Math.min(1,a*4)),Object.assign(p,{x:e,z:t,at:r})},se=e=>{const t=Math.exp(-e/12);let r=!1;for(let n=0;n<u.length;n+=4){const s=u[n];if(!s)continue;const a=Math.floor(s*t);u[n]=a,a&&(r=!0)}_=r,m.needsUpdate=!0},le=new ve(new w(0,1,0),0),c=new w,X=e=>e.intersectPlane(le,c)!==null&&c.z>l.z&&c.z<l.z+l.d&&Math.abs(c.x)<l.w/2&&k.every(t=>Math.hypot(c.x-t.x,c.z-t.z)>t.reach);return{view:{look:new w(0,0,-.6),pitch:34,fit:5.5,near:8,far:10.5,focus:new w(0,.5,-.6),shade:{center:new w(0,0,-1.4),size:9}},bed:{leaves:.35},season(e){h=e;const t=h==="winter";L.season(h),j.value=t?1:0,y.points.visible=t,d.mesh.visible=!t,d.clear(),d.mesh.geometry.dispose(),d.mesh.geometry=h==="spring"?J.petal():J.maple(),d.recolor(v.canopy[h]),ae()},daylight(e){y.daylight(e,v.snow)},step(e,t,r){if(h==="winter")r||y.update(e,t,D);else{const n=(h==="summer"?.06:.4)+z.gust()*(h==="summer"?.3:2.2);d.update(e,D,n,oe)}_&&(b+=e,b>.2&&(se(b),b=0))},resize({height:e,halfFov:t}){y.resize(e,t)},hover(e,t){return X(e)?(ne(c.x,c.z,t),!0):!1},tap(e){X(e)&&(U[T].set(c.x,c.z,I.uTime.value,1),T=(T+1)%P,z.hear("rake"))},dispose(){m.dispose()}}}export{_e as create};
