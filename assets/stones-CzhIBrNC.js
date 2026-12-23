import{r as p}from"./random-BPjScmPt.js";import{b as v,Z as w,$ as y,M as S,a as M,j as g,p as x,O as b,e as C,r as P,Q as U,U as z,V as h,c as A}from"./stage-D2aMHxkO.js";function F(r,i=5){const s=A(r,i,.55,2.6),l=p(r+1),n=Array.from({length:5},()=>{const t=l()*Math.PI*2,o=.2+l()*1.1;return{normal:new h(Math.cos(t)*Math.sin(o),Math.cos(o),Math.sin(t)*Math.sin(o)),depth:.62+l()*.25}}),a=s.getAttribute("position"),e=new h;for(let t=0;t<a.count;t++){e.fromBufferAttribute(a,t);for(const{normal:o,depth:c}of n){const u=e.dot(o)-c;u>0&&e.addScaledVector(o,-u)}a.setXYZ(t,e.x,e.y,e.z)}return s.computeVertexNormals(),s}function O(r,i=40){const s=new g({color:r.materials.silt.clone().multiplyScalar(.12),map:x(64,64,(t,o)=>.62*Math.max(1-Math.hypot(t-.5,o-.5)*2,0)**1.5,"alpha"),transparent:!0,depthWrite:!1,polygonOffset:!0,polygonOffsetFactor:-4,polygonOffsetUnits:-4}),l=new b(2,2);l.rotateX(-Math.PI/2);const n=new C(l,s,i);n.count=0,n.frustumCulled=!1,r.add(n);const a=new P,e=new U;return(t,o,c,u,f,d=0)=>{n.count>=i||(e.setFromAxisAngle(z,d),a.compose(new h(t,o+.012,c),e,new h(u,1,f)),n.setMatrixAt(n.count++,a),n.instanceMatrix.needsUpdate=!0)}}function B(r,i={}){const{materials:s}=r,l=O(r),n={value:i.moss??.5},a={value:0},e=new v({color:s.stone.clone().multiplyScalar(i.tint??1),roughness:.9});e.onBeforeCompile=o=>{Object.assign(o.uniforms,{uMoss:{value:s.moss},uMossy:n,uSnowy:a,uSnowColor:{value:s.snow}}),o.vertexShader=o.vertexShader.replace("#include <common>",`#include <common>
varying vec3 vStone;
varying vec3 vStoneUp;`).replace("#include <worldpos_vertex>",`#include <worldpos_vertex>
vStone = (modelMatrix * vec4(transformed, 1.0)).xyz;
vStoneUp = normalize(mat3(modelMatrix) * objectNormal);`),o.fragmentShader=o.fragmentShader.replace("#include <common>",`#include <common>
uniform vec3 uMoss;
uniform float uMossy;
uniform float uSnowy;
uniform vec3 uSnowColor;
varying vec3 vStone;
varying vec3 vStoneUp;
${w}${y}`).replace("#include <color_fragment>",`#include <color_fragment>
vec2 sp = vStone.xz + vStone.y * 0.7;
float mottle = gardenFbm(sp * 3.0 + vStone.y);
diffuseColor.rgb *= 0.82 + 0.3 * mottle + 0.08 * gardenNoise(sp * 22.0);
// Moss creeps over the tops of stones, in patches, never on the sides.
float up = smoothstep(0.35, 0.85, vStoneUp.y);
float mossPatch = smoothstep(0.42, 0.62, gardenFbm(sp * 4.5 + 3.0) + 0.25 * up - 0.1);
diffuseColor.rgb = mix(diffuseColor.rgb, uMoss * (0.7 + 0.5 * mottle), uMossy * up * mossPatch * (1.0 - uSnowy));
// Snow lies on whatever faces the sky, thinning where the stone turns away.
float drift = smoothstep(0.5, 0.78, vStoneUp.y + 0.3 * (gardenFbm(sp * 7.0 + 9.0) - 0.5));
diffuseColor.rgb = mix(diffuseColor.rgb, gardenSnow(uSnowColor, vStone, cameraPosition), uSnowy * drift);`)},e.customProgramCacheKey=()=>"garden-stone";const t=new S({color:s.snow,roughness:.78,sheen:.6,sheenRoughness:.55});return{material:e,snowMaterial:t,place(o){const{w:c,h:u}=o,f=o.d??c*.8,d=o.y??0,m=new M(F(o.seed),e);return m.position.set(o.x,d+u*.32,o.z),m.scale.set(c,u*.75,f),m.rotation.set(0,o.yaw??0,o.tilt??0),m.castShadow=m.receiveShadow=!0,r.add(m),l(o.x,d,o.z,c*1.5,f*1.5,o.yaw),m},season(o){a.value=o==="winter"?1:0}}}export{B as c};
