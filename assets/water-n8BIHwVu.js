import{M as k,C as g,Y as _,a4 as G,a5 as B,S as L,a6 as I,a7 as y,m as q,a8 as P,a0 as O,a1 as H,P as $,a3 as Y,a9 as X,O as J}from"./kit-BuMASzxU.js";class D extends k{constructor(m,r={}){super(m),this.isReflector=!0,this.type="Reflector",this.forceUpdate=!1,this._reflectionCameras=new WeakMap;const f=this,p=r.color!==void 0?new g(r.color):new g(8355711),v=r.textureWidth||512,i=r.textureHeight||512,l=r.clipBias||0,e=r.shader||D.ReflectorShader,c=r.multisample!==void 0?r.multisample:4,s=new q,h=new y,w=new y,z=new y,b=new _,R=new y(0,0,-1),u=new P,C=new y,S=new y,d=new P,M=new _,W=new G(v,i,{samples:c,type:B}),T=new L({name:e.name!==void 0?e.name:"unspecified",uniforms:I.clone(e.uniforms),fragmentShader:e.fragmentShader,vertexShader:e.vertexShader});T.uniforms.tDiffuse.value=W.texture,T.uniforms.color.value=p,T.uniforms.textureMatrix.value=M,this.material=T,this.onBeforeRender=function(a,F,x){const o=this.getReflectionCamera(x);if(w.setFromMatrixPosition(f.matrixWorld),z.setFromMatrixPosition(x.matrixWorld),b.extractRotation(f.matrixWorld),h.set(0,0,1),h.applyMatrix4(b),C.subVectors(w,z),C.dot(h)>0===!0&&this.forceUpdate===!1)return;C.reflect(h).negate(),C.add(w),b.extractRotation(x.matrixWorld),R.set(0,0,-1),R.applyMatrix4(b),R.add(z),S.subVectors(w,R),S.reflect(h).negate(),S.add(w),o.position.copy(C),o.up.set(0,1,0),o.up.applyMatrix4(b),o.up.reflect(h),o.lookAt(S),o.far=x.far,o.updateMatrixWorld(),o.projectionMatrix.copy(x.projectionMatrix),o.projectionMatrix.elements[8]*=-1,o.projectionMatrix.elements[12]*=-1,M.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1),M.multiply(o.projectionMatrix),M.multiply(o.matrixWorldInverse),M.multiply(f.matrixWorld),s.setFromNormalAndCoplanarPoint(h,w),s.applyMatrix4(o.matrixWorldInverse),u.set(s.normal.x,s.normal.y,s.normal.z,s.constant);const n=o.projectionMatrix;o.isOrthographicCamera?(d.x=(Math.sign(u.x)+n.elements[8])/n.elements[0],d.y=(Math.sign(u.y)+n.elements[9])/n.elements[5],d.z=-x.far,d.w=1):(d.x=(Math.sign(u.x)+n.elements[8])/n.elements[0],d.y=(Math.sign(u.y)+n.elements[9])/n.elements[5],d.z=-1,d.w=(1+n.elements[10])/n.elements[14]),u.multiplyScalar(2/u.dot(d)),n.elements[2]=u.x,n.elements[6]=u.y,o.isOrthographicCamera?(n.elements[10]=u.z-l,n.elements[14]=u.w-1):(n.elements[10]=u.z+1-l,n.elements[14]=u.w),f.visible=!1;const N=a.getRenderTarget(),E=a.xr.enabled,V=a.shadowMap.autoUpdate;a.xr.enabled=!1,a.shadowMap.autoUpdate=!1,a.setRenderTarget(W),a.state.buffers.depth.setMask(!0),a.autoClear===!1&&a.clear(),a.render(F,o),a.xr.enabled=E,a.shadowMap.autoUpdate=V,a.setRenderTarget(N);const j=x.viewport;j!==void 0&&a.state.viewport(j),f.visible=!0,this.forceUpdate=!1},this.getRenderTarget=function(){return W},this.dispose=function(){W.dispose(),f.material.dispose()},this.getReflectionCamera=function(a){let F=this._reflectionCameras.get(a);return F===void 0&&(F=a.clone(),this._reflectionCameras.set(a,F)),F}}}D.ReflectorShader={name:"ReflectorShader",uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null}},vertexShader:`
		uniform mat4 textureMatrix;
		varying vec4 vUv;

		#include <common>
		#include <logdepthbuf_pars_vertex>

		void main() {

			vUv = textureMatrix * vec4( position, 1.0 );

			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

			#include <logdepthbuf_vertex>

		}`,fragmentShader:`
		uniform vec3 color;
		uniform sampler2D tDiffuse;
		varying vec4 vUv;

		#include <logdepthbuf_pars_fragment>

		float blendOverlay( float base, float blend ) {

			return( base < 0.5 ? ( 2.0 * base * blend ) : ( 1.0 - 2.0 * ( 1.0 - base ) * ( 1.0 - blend ) ) );

		}

		vec3 blendOverlay( vec3 base, vec3 blend ) {

			return vec3( blendOverlay( base.r, blend.r ), blendOverlay( base.g, blend.g ), blendOverlay( base.b, blend.b ) );

		}

		void main() {

			#include <logdepthbuf_fragment>

			vec4 base = texture2DProj( tDiffuse, vUv );
			gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );

			#include <tonemapping_fragment>
			#include <colorspace_fragment>

		}`};const U=24,K=`
uniform mat4 textureMatrix;
varying vec4 vUv;
varying vec3 vWorld;
varying float vDepth;
void main() {
  vUv = textureMatrix * vec4(position, 1.0);
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vec4 mv = viewMatrix * world;
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`,A=`
uniform vec3 color;
uniform sampler2D tDiffuse;
uniform vec3 uSkyReflect;
uniform vec3 uFogColor;
uniform vec3 uLightDir;
uniform vec3 uLightColor;
uniform float uFogNear;
uniform float uFogFar;
uniform float uTime;
uniform vec2 uWind;
uniform vec4 uRipples[${U}];
uniform float uClarity;
varying vec4 vUv;
varying vec3 vWorld;
varying float vDepth;

vec2 ripples(vec2 xz) {
  vec2 g = vec2(0.0);
  for (int i = 0; i < ${U}; i++) {
    vec4 r = uRipples[i];
    float age = uTime - r.z;
    if (r.w <= 0.0 || age < 0.0 || age > 8.0) continue;
    vec2 d = xz - r.xy;
    float dist = length(d) + 1e-4;
    float x = dist - age * 0.38;
    float env = exp(-x * x * 9.0) * exp(-age * 0.55) * r.w / (1.0 + dist * 2.5);
    g += d / dist * env * cos(x * 30.0) * 0.32;
  }
  return g;
}

void main() {
  vec2 g = ripples(vWorld.xz);
  // The breeze roughens the surface a little, more when it gusts, and less
  // far away, where the detail would only shimmer.
  float rough = (0.003 + length(uWind) * 0.04) / (1.0 + vDepth * 0.02);
  vec2 p = vWorld.xz;
  g += rough * vec2(
    sin(p.x * 2.3 + uTime * 0.7) + sin(p.y * 3.7 - uTime * 0.9 + p.x)
      + 0.5 * sin(p.x * 7.1 - p.y * 3.3 + uTime * 1.7),
    cos(p.y * 2.9 + uTime * 0.6) + sin(p.x * 4.1 + uTime * 1.1)
      + 0.5 * cos(p.y * 6.3 + p.x * 2.9 - uTime * 1.5)
  );
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  vec3 view = normalize(cameraPosition - vWorld);
  float facing = pow(1.0 - max(dot(n, view), 0.0), 4.0);
  float fresnel = 0.3 + 0.7 * facing;
  #ifdef REFLECT
    vec4 uv = vUv;
    uv.xy += n.xz * uv.w * 0.05;
    vec3 reflection = texture2DProj(tDiffuse, uv).rgb;
    // Looking down into clear water, the sun's glare would swamp what's
    // beneath; the glint below keeps the sparkle.
    if (uClarity > 0.0) reflection = min(reflection, uSkyReflect * 1.15);
  #else
    vec3 reflection = uSkyReflect;
  #endif
  vec3 c = mix(color, reflection, fresnel);
  // A glint of the sun or moon, broken up by the ripples.
  vec3 h = normalize(uLightDir + view);
  // Clear water is seen from above, close to where the sun's image falls:
  // there it's a true pinpoint, and the broad sheen would hide the bed.
  float glint = pow(max(dot(n, h), 0.0), mix(900.0, 40000.0, uClarity)) * 6.0
    + pow(max(dot(n, h), 0.0), 90.0) * 0.12 * (1.0 - uClarity);
  c += uLightColor * glint;
  float fog = smoothstep(uFogNear, uFogFar, vDepth);
  // Clear water shows what's beneath where you look down into it, and
  // turns to mirror at a glance; glints and distance stay opaque.
  float alpha = max(1.0 - uClarity * (1.0 - facing), max(min(glint, 1.0), fog));
  gl_FragColor = vec4(mix(c, uFogColor, fog), alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;function ae(t){const m=Array.from({length:U},()=>new P(0,0,-99,0));let r=0;const f={name:"GardenWater",uniforms:{color:{value:new g},tDiffuse:{value:null},textureMatrix:{value:new _},uSkyReflect:{value:new g},uFogColor:{value:new g},uLightDir:{value:new y(0,1,0)},uLightColor:{value:new g},uFogNear:{value:t.fog?.near??H},uFogFar:{value:t.fog?.far??O},uTime:t.time,uWind:t.wind,uRipples:{value:m},uClarity:{value:t.clarity??0}},vertexShader:K,fragmentShader:A},p=t.shape??new $(320,320);let v=null,i;t.reflect?(v=new D(p,{shader:{...f,fragmentShader:`#define REFLECT
${A}`},textureWidth:512,textureHeight:512,clipBias:.003,multisample:4}),i=v):i=new k(p,new L(f)),i.rotation.x=-Math.PI/2;const l=i.material.uniforms;return l.uTime=t.time,l.uWind=t.wind,l.uRipples={value:m},t.clarity&&(i.material.transparent=!0),{mesh:i,uniforms:l,ripple(e,c,s){t.ground.height(e,c)>=Y(t.ground,e,c)||(m[r].set(e,c,t.time.value,s),r=(r+1)%U)},daylight(e){l.color.value.copy(e.horizon).lerp(e.sky,.55).multiplyScalar(.4),l.uSkyReflect.value.copy(e.sky).lerp(e.horizon,.5),l.uFogColor.value.copy(e.horizon);const c=e.night>.5;l.uLightDir.value.copy(c?e.moonDir:e.sunDir),l.uLightColor.value.copy(e.light).multiplyScalar(c?.6:e.sunDir.y>0?1:0)},resize(e,c){v?.getRenderTarget().setSize(Math.round(e*.6),Math.round(c*.6))},dispose(){p.dispose(),i.material.dispose(),v?.dispose()}}}const Q=`
varying vec2 vUv;
varying float vFog;
varying float vHeight;
uniform float uFogNear;
uniform float uFogFar;
void main() {
  vUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vHeight = world.y;
  vec4 mv = viewMatrix * world;
  vFog = smoothstep(uFogNear, uFogFar, -mv.z);
  gl_Position = projectionMatrix * mv;
}
`,Z=`
uniform float uTime;
uniform vec3 uColor;
uniform vec3 uFogColor;
uniform float uFlow;
uniform float uCut;
varying vec2 vUv;
varying float vFog;
varying float vHeight;
void main() {
  if (vHeight < uCut) discard;
  // Bright threads running down the stream, thinning at its edges.
  float across = abs(vUv.y - 0.5) * 2.0;
  float threads = 0.55 + 0.45 * sin(vUv.x * 60.0 - uTime * 24.0 + sin(vUv.y * 12.0) * 2.0);
  float alpha = (1.0 - across * across) * (0.35 + 0.4 * threads) * uFlow;
  gl_FragColor = vec4(mix(uColor * (0.9 + 0.3 * threads), uFogColor, vFog), alpha * (1.0 - vFog));
  #include <colorspace_fragment>
}
`;function re(t){const{from:m,velocity:r,to:f}=t,p=(r.y+Math.sqrt(r.y**2+2*9.8*(m.y-f)))/9.8,v=Array.from({length:13},(e,c)=>{const s=c/12*p;return m.clone().addScaledVector(r,s).setY(m.y+r.y*s-4.9*s*s)}),i={uTime:t.time,uColor:{value:new g},uFogColor:{value:new g},uFlow:{value:1},uCut:{value:-1/0},uFogNear:{value:t.fog?.near??H},uFogFar:{value:t.fog?.far??O}};return{mesh:new k(new X(new J(v),24,t.width,6),new L({vertexShader:Q,fragmentShader:Z,uniforms:i,transparent:!0,depthWrite:!1})),landing:v[12].clone(),flow:i.uFlow,cut:i.uCut,daylight(e){i.uColor.value.copy(e.sky).lerp(e.light,.5).multiplyScalar(.9+.3*(1-e.night)),i.uFogColor.value.copy(e.horizon)}}}export{re as a,ae as c};
