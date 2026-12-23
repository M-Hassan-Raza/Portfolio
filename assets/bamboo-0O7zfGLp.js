import{b as S,D as M,Z as G,a as I,G as _,a3 as z,k as N,a1 as k,n as A,L as y,s as V,e as F}from"./stage-DW_QFa4u.js";function x(t){const{length:l,radius:e,spacing:n}=t,o=t.radial??16,g=Math.ceil(l/n*10),a=new N(e,e,l,o,g,!0);a.translate(0,l/2,0);const u=a.getAttribute("position"),d=Math.tan(t.cut??0);for(let s=0;s<u.count;s++){const b=u.getX(s);let f=u.getY(s);const i=u.getZ(s),c=(f/n%1+1)%1,r=Math.min(c,1-c)*n,h=1+.07*Math.exp(-((r/(e*.35))**2));d&&(f=Math.min(f,l-(b+e)*d)),u.setXYZ(s,b*h,f,i*h)}if(a.computeVertexNormals(),!t.closed)return a;const p=new k(e*1.04,o);p.rotateX(Math.PI/2);const m=A([a,p]);return a.dispose(),p.dispose(),m}function X(t,l,e={}){const{vertex:n}=e,o=e.dry?t.bamboo.clone().lerp(t.wood,.6).lerp(t.gravel,.1):t.bamboo.clone().lerp(t.wood,.22).multiplyScalar(.78),g=new S({color:o,roughness:e.dry?.8:.5,side:M});return g.onBeforeCompile=a=>{Object.assign(a.uniforms,{uSpacing:{value:l},uInner:{value:o.clone().lerp(t.gravel,.65)}}),a.vertexShader=a.vertexShader.replace("#include <common>",`#include <common>
varying vec3 vCulm;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vCulm = position;`),a.fragmentShader=a.fragmentShader.replace("#include <common>",`#include <common>
uniform float uSpacing;
uniform vec3 uInner;
varying vec3 vCulm;
${G}`).replace("#include <color_fragment>",`#include <color_fragment>
float along = vCulm.y / uSpacing;
float f = fract(along);
float detail = 1.0 - smoothstep(0.02, 0.08, fwidth(vCulm.y));
float toNode = min(f, 1.0 - f) * uSpacing;
float ring = exp(-pow(toNode / 0.006, 2.0)) * detail;
// A pale bloom of wax just below each node.
float wax = smoothstep(0.07, 0.012, (1.0 - f) * uSpacing) * (1.0 - ring) * detail;
float angle = atan(vCulm.z, vCulm.x);
float fibre = mix(0.5, gardenNoise(vec2(angle * 26.0, vCulm.y * 1.2)), detail);
diffuseColor.rgb *= (0.9 + 0.16 * fibre) * (1.0 - 0.45 * ring);
diffuseColor.rgb = mix(diffuseColor.rgb, uInner, wax * 0.35);
// Weather leaves streaks and grey blotches down the skin.
float worn = gardenFbm(vec2(angle * 2.2 + 3.0, vCulm.y * 5.0));
float streaks = gardenNoise(vec2(angle * 11.0, vCulm.y * 2.5));
diffuseColor.rgb = mix(diffuseColor.rgb, uInner * 0.62, smoothstep(0.52, 0.8, worn * 0.7 + streaks * 0.3) * 0.5 * detail);
diffuseColor.rgb *= 1.0 - 0.35 * smoothstep(0.62, 0.85, gardenNoise(vec2(angle * 5.0 + 9.0, vCulm.y * 16.0))) * detail;
// Each segment matures a little differently.
diffuseColor.rgb *= 0.92 + 0.14 * gardenHash(vec2(floor(along), 3.0));
if (!gl_FrontFacing) diffuseColor.rgb = uInner * 0.7;`),n?.(a)},g.customProgramCacheKey=()=>`garden-bamboo-${n?"bend":""}`,g}function w(t,l){const e=l.clone().sub(t).normalize(),n=new y(0,1,0).addScaledVector(e,-e.y);n.lengthSq()<1e-6&&n.set(1,0,0),n.normalize();const o=new y().crossVectors(n,e);return new V().makeBasis(n,e,o).setPosition(t)}function Z(t,l,e,n){const o=new I(x({...l,length:e.distanceTo(n)}),t);return w(e,n).decompose(o.position,o.quaternion,o.scale),o.castShadow=o.receiveShadow=!0,o}function j(t,l){const{from:e,to:n,height:o,base:g}=l,a=new _,u=(i,c)=>{const r=new F(i,t,c.length);c.forEach(([h,v],C)=>r.setMatrixAt(C,w(h,v))),r.castShadow=r.receiveShadow=!0,a.add(r)},d=e.distanceTo(n),p=n.clone().sub(e).normalize(),m=new z(-p.y,p.x);m.y+m.x<0&&m.negate();const s=(i,c,r)=>{const h=e.x+(n.x-e.x)*i+m.x*c,v=e.y+(n.y-e.y)*i+m.y*c;return new y(h,g(h,v)+r,v)},b=Math.max(2,Math.round(d/1.8)+1);u(x({length:o+.1,radius:.034,spacing:.3,radial:12}),Array.from({length:b},(i,c)=>{const r=c/(b-1);return[s(r,0,-.1),s(r,0,o)]})),u(x({length:d,radius:.016,spacing:.34,radial:10}),[.28,.58,.86].map(i=>[s(0,.04,o*i),s(1,.04,o*i)]));const f=Math.round(d/.3);return u(x({length:o*.96+.08,radius:.012,spacing:.3,radial:8}),Array.from({length:f},(i,c)=>{const r=(.15+(d-.3)*(c/(f-1)))/d;return[s(r,.065,-.08),s(r,.065,o*.96)]})),a}export{j as a,X as b,Z as c,x as d};
