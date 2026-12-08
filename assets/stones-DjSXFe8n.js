import{r as v}from"./random-BPjScmPt.js";import{u as h,aa as p,q as y,M as S,v as w,V as f}from"./kit-BuMASzxU.js";function g(a,c=5){const t=w(a,c,.55,2.6),l=v(a+1),i=Array.from({length:5},()=>{const o=l()*Math.PI*2,e=.2+l()*1.1;return{normal:new f(Math.cos(o)*Math.sin(e),Math.cos(e),Math.sin(o)*Math.sin(e)),depth:.62+l()*.25}}),n=t.getAttribute("position"),s=new f;for(let o=0;o<n.count;o++){s.fromBufferAttribute(n,o);for(const{normal:e,depth:u}of i){const m=s.dot(e)-u;m>0&&s.addScaledVector(e,-m)}n.setXYZ(o,s.x,s.y,s.z)}return t.computeVertexNormals(),t}function x(a,c={}){const{materials:t}=a,l={value:c.moss??.5},i={value:0},n=new h({color:t.stone.clone().multiplyScalar(c.tint??1),roughness:.9});n.onBeforeCompile=o=>{Object.assign(o.uniforms,{uMoss:{value:t.moss},uMossy:l,uSnowy:i,uSnowColor:{value:t.snow}}),o.vertexShader=o.vertexShader.replace("#include <common>",`#include <common>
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
${p}`).replace("#include <color_fragment>",`#include <color_fragment>
vec2 sp = vStone.xz + vStone.y * 0.7;
float mottle = gardenFbm(sp * 3.0 + vStone.y);
diffuseColor.rgb *= 0.82 + 0.3 * mottle + 0.08 * gardenNoise(sp * 22.0);
// Moss creeps over the tops of stones, in patches, never on the sides.
float up = smoothstep(0.35, 0.85, vStoneUp.y);
float mossPatch = smoothstep(0.42, 0.62, gardenFbm(sp * 4.5 + 3.0) + 0.25 * up - 0.1);
diffuseColor.rgb = mix(diffuseColor.rgb, uMoss * (0.7 + 0.5 * mottle), uMossy * up * mossPatch * (1.0 - uSnowy));
// Snow lies on whatever faces the sky, thinning where the stone turns away.
float drift = smoothstep(0.5, 0.78, vStoneUp.y + 0.3 * (gardenFbm(sp * 7.0 + 9.0) - 0.5));
diffuseColor.rgb = mix(diffuseColor.rgb, uSnowColor * (0.94 + 0.06 * mottle), uSnowy * drift);`)},n.customProgramCacheKey=()=>"garden-stone";const s=new y({color:t.snow,roughness:.78,sheen:.6,sheenRoughness:.55});return{material:n,snowMaterial:s,place(o){const{w:e,h:u}=o,m=o.d??e*.8,d=o.y??0,r=new S(g(o.seed),n);return r.position.set(o.x,d+u*.32,o.z),r.scale.set(e,u*.75,m),r.rotation.set(0,o.yaw??0,o.tilt??0),r.castShadow=r.receiveShadow=!0,a.add(r),r},season(o){i.value=o==="winter"?1:0}}}export{x as c};
