import{a2 as d,O as f,b as v,L as g,Z as w,$ as h,a as p}from"./stage-D2aMHxkO.js";const M={spring:[1.04,1.08,.92],summer:[.9,.94,.9],autumn:[1.02,.94,.8],winter:[1,1,1]};function y(i,o){const{materials:m,low:u}=i,l=o.center??new d,c=u?o.density*.6:o.density,t=new f(o.width,o.depth,Math.ceil(o.width*c),Math.ceil(o.depth*c));t.rotateX(-Math.PI/2),t.translate(l.x,0,l.y);const s=t.getAttribute("position");for(let e=0;e<s.count;e++)s.setY(e,o.height(s.getX(e),s.getZ(e)));t.computeVertexNormals();const n={uMoss:{value:m.moss},uSnow:{value:m.snow},uTint:{value:new g(1,1,1)},uSnowy:{value:0}},r=new v({roughness:1});r.onBeforeCompile=e=>{Object.assign(e.uniforms,n),e.vertexShader=e.vertexShader.replace("#include <common>",`#include <common>
varying vec3 vMoss;`).replace("#include <worldpos_vertex>",`#include <worldpos_vertex>
vMoss = (modelMatrix * vec4(transformed, 1.0)).xyz;`),e.fragmentShader=e.fragmentShader.replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
normal = normalize(mix(normal, (viewMatrix * vec4(gardenDrift(mp), 0.0)).xyz, 0.6 * cover));`).replace("#include <common>",`#include <common>
uniform vec3 uMoss;
uniform vec3 uSnow;
uniform vec3 uTint;
uniform float uSnowy;
varying vec3 vMoss;
${w}${h}`).replace("#include <color_fragment>",`#include <color_fragment>
vec2 mp = vMoss.xz;
float big = gardenFbm(mp * 0.8);
float mid = gardenFbm(mp * 3.3 + 5.0);
// Fine detail fades out before it would shimmer.
float fineFade = 1.0 - smoothstep(0.2, 0.6, fwidth(mp.x * 26.0));
float fine = mix(0.5, gardenNoise(mp * 26.0), fineFade);
vec3 moss = uMoss * uTint * (0.5 + 0.48 * big) * (0.84 + 0.26 * mid);
// Old moss greys a little in its hollows; tones never sit flat.
moss = mix(moss, vec3(dot(moss, vec3(0.3, 0.55, 0.15))), 0.18 + 0.2 * (1.0 - mid));
// Cushions catch the light on their tops.
moss *= 0.93 + 0.12 * fine;
moss = mix(moss, uMoss * uTint * vec3(1.2, 1.22, 0.85), smoothstep(0.7, 0.98, fine) * 0.2);
float cover = uSnowy;
diffuseColor.rgb = mix(moss, gardenSnow(uSnow, vMoss, cameraPosition), cover);
// Under water, the bank darkens to silt.
diffuseColor.rgb *= 1.0 - 0.6 * smoothstep(0.015, -0.06, vMoss.y);`)},r.customProgramCacheKey=()=>"garden-moss";const a=new p(t,r);return a.receiveShadow=!0,i.add(a),{mesh:a,season(e){n.uTint.value.set(...M[e]),n.uSnowy.value=e==="winter"?1:0}}}export{y as c};
