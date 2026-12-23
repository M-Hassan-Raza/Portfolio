import{b as M,D as S,Z as G,a as _,G as z,a2 as I,s as A,a0 as V,m as N,L as w,r as F,e as P}from"./stage-D2aMHxkO.js";function v(t){const{length:c,radius:e,spacing:o}=t,n=t.radial??16,g=Math.ceil(c/o*10),a=new A(e,e,c,n,g,!0);a.translate(0,c/2,0);const u=a.getAttribute("position"),d=Math.tan(t.cut??0);for(let s=0;s<u.count;s++){const b=u.getX(s);let f=u.getY(s);const i=u.getZ(s),l=(f/o%1+1)%1,r=Math.min(l,1-l)*o,h=1+.07*Math.exp(-((r/(e*.35))**2));d&&(f=Math.min(f,c-(b+e)*d)),u.setXYZ(s,b*h,f,i*h)}if(a.computeVertexNormals(),!t.closed)return a;const p=new V(e*1.04,n);p.rotateX(Math.PI/2);const m=N([a,p]);return a.dispose(),p.dispose(),m}function Z(t,c,e={}){const{vertex:o}=e,n=e.dry?t.bamboo.clone().lerp(t.wood,.6).lerp(t.gravel,.1):t.bamboo,g=new M({color:n,roughness:e.dry?.8:.42,side:S});return g.onBeforeCompile=a=>{Object.assign(a.uniforms,{uSpacing:{value:c},uInner:{value:n.clone().lerp(t.gravel,.65)}}),a.vertexShader=a.vertexShader.replace("#include <common>",`#include <common>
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
// Each segment matures a little differently.
diffuseColor.rgb *= 0.92 + 0.14 * gardenHash(vec2(floor(along), 3.0));
if (!gl_FrontFacing) diffuseColor.rgb = uInner * 0.7;`),o?.(a)},g.customProgramCacheKey=()=>`garden-bamboo-${o?"bend":""}`,g}function y(t,c){const e=c.clone().sub(t).normalize(),o=new w(0,1,0).addScaledVector(e,-e.y);o.lengthSq()<1e-6&&o.set(1,0,0),o.normalize();const n=new w().crossVectors(o,e);return new F().makeBasis(o,e,n).setPosition(t)}function j(t,c,e,o){const n=new _(v({...c,length:e.distanceTo(o)}),t);return y(e,o).decompose(n.position,n.quaternion,n.scale),n.castShadow=n.receiveShadow=!0,n}function q(t,c){const{from:e,to:o,height:n,base:g}=c,a=new z,u=(i,l)=>{const r=new P(i,t,l.length);l.forEach(([h,x],C)=>r.setMatrixAt(C,y(h,x))),r.castShadow=r.receiveShadow=!0,a.add(r)},d=e.distanceTo(o),p=o.clone().sub(e).normalize(),m=new I(-p.y,p.x);m.y+m.x<0&&m.negate();const s=(i,l,r)=>{const h=e.x+(o.x-e.x)*i+m.x*l,x=e.y+(o.y-e.y)*i+m.y*l;return new w(h,g(h,x)+r,x)},b=Math.max(2,Math.round(d/1.8)+1);u(v({length:n+.1,radius:.034,spacing:.3,radial:12}),Array.from({length:b},(i,l)=>{const r=l/(b-1);return[s(r,0,-.1),s(r,0,n)]})),u(v({length:d,radius:.016,spacing:.34,radial:10}),[.28,.58,.86].map(i=>[s(0,.04,n*i),s(1,.04,n*i)]));const f=Math.round(d/.3);return u(v({length:n*.96+.08,radius:.012,spacing:.3,radial:8}),Array.from({length:f},(i,l)=>{const r=(.15+(d-.3)*(l/(f-1)))/d;return[s(r,.065,-.08),s(r,.065,n*.96)]})),a}export{q as a,Z as b,j as c,v as d};
