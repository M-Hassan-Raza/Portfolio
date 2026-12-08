import{u as C,x as S,aa as G,G as _,k as z,Z as A,ag as I,A as V,M as N,y as F,a7 as y,Y as P}from"./kit-BuMASzxU.js";function v(t){const{length:s,radius:e,spacing:o}=t,n=t.radial??16,g=Math.ceil(s/o*10),a=new A(e,e,s,n,g,!0);a.translate(0,s/2,0);const u=a.getAttribute("position"),d=Math.tan(t.cut??0);for(let c=0;c<u.count;c++){const b=u.getX(c);let f=u.getY(c);const i=u.getZ(c),l=(f/o%1+1)%1,r=Math.min(l,1-l)*o,h=1+.07*Math.exp(-((r/(e*.35))**2));d&&(f=Math.min(f,s-(b+e)*d)),u.setXYZ(c,b*h,f,i*h)}if(a.computeVertexNormals(),!t.closed)return a;const p=new I(e*1.04,n);p.rotateX(Math.PI/2);const m=V([a,p]);return a.dispose(),p.dispose(),m}function Y(t,s,e={}){const{vertex:o}=e,n=e.dry?t.bamboo.clone().lerp(t.wood,.6).lerp(t.gravel,.1):t.bamboo,g=new C({color:n,roughness:e.dry?.8:.42,side:S});return g.onBeforeCompile=a=>{Object.assign(a.uniforms,{uSpacing:{value:s},uInner:{value:n.clone().lerp(t.gravel,.65)}}),a.vertexShader=a.vertexShader.replace("#include <common>",`#include <common>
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
if (!gl_FrontFacing) diffuseColor.rgb = uInner * 0.7;`),o?.(a)},g.customProgramCacheKey=()=>`garden-bamboo-${o?"bend":""}`,g}function w(t,s){const e=s.clone().sub(t).normalize(),o=new y(0,1,0).addScaledVector(e,-e.y);o.lengthSq()<1e-6&&o.set(1,0,0),o.normalize();const n=new y().crossVectors(o,e);return new P().makeBasis(o,e,n).setPosition(t)}function Z(t,s,e,o){const n=new N(v({...s,length:e.distanceTo(o)}),t);return w(e,o).decompose(n.position,n.quaternion,n.scale),n.castShadow=n.receiveShadow=!0,n}function j(t,s){const{from:e,to:o,height:n,base:g}=s,a=new _,u=(i,l)=>{const r=new F(i,t,l.length);l.forEach(([h,x],M)=>r.setMatrixAt(M,w(h,x))),r.castShadow=r.receiveShadow=!0,a.add(r)},d=e.distanceTo(o),p=o.clone().sub(e).normalize(),m=new z(-p.y,p.x);m.y+m.x<0&&m.negate();const c=(i,l,r)=>{const h=e.x+(o.x-e.x)*i+m.x*l,x=e.y+(o.y-e.y)*i+m.y*l;return new y(h,g(h,x)+r,x)},b=Math.max(2,Math.round(d/1.8)+1);u(v({length:n+.1,radius:.034,spacing:.3,radial:12}),Array.from({length:b},(i,l)=>{const r=l/(b-1);return[c(r,0,-.1),c(r,0,n)]})),u(v({length:d,radius:.016,spacing:.34,radial:10}),[.28,.58,.86].map(i=>[c(0,.04,n*i),c(1,.04,n*i)]));const f=Math.round(d/.3);return u(v({length:n*.96+.08,radius:.012,spacing:.3,radial:8}),Array.from({length:f},(i,l)=>{const r=(.15+(d-.3)*(l/(f-1)))/d;return[c(r,.065,-.08),c(r,.065,n*.96)]})),a}export{j as a,Y as b,Z as c,v as d};
