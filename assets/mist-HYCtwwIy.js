import{r as _}from"./random-BPjScmPt.js";import{a2 as G,V as p,C as O,x as V,Z as q,a as I,O as j,b as A,D as Z,_ as $,f as B,P as E}from"./stage-D2aMHxkO.js";import{c as H}from"./moss-DEpZFY6T.js";import{c as J}from"./stones-CzhIBrNC.js";import{d as K,S as N,L as Q,l as W}from"./weather-DeXcNyk8.js";import{c as R}from"./water-DeqizyZl.js";import"./index-DEc5sp0R.js";import"./sound-Di31ckTo.js";const P={near:3,far:15},t=new p(-.9,0,-.5);function y(s,i){const f=(s-t.x)/1.15,u=(i-t.z)/.75,h=Math.atan2(u,f),v=Math.hypot(f,u)/(1+.1*Math.sin(h*3+.7)+.06*Math.sin(h*5+2));return .24*(1-$(v,.1,1))-.1+.04*(B(s*1.5,i*1.5,3)-.5)}const M={height:y,top:.3},X=`
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  vUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`,Y=`
uniform float uTime;
uniform float uDrift;
uniform float uDensity;
uniform vec3 uColor;
varying vec2 vUv;
varying vec3 vWorld;
${q}
void main() {
  vec2 p = vec2(vWorld.x * 0.22 - uTime * uDrift, vWorld.y * 0.9 + vWorld.z * 0.13);
  float n = gardenFbm(p) * 0.65 + gardenFbm(p * 2.3 + vec2(uTime * uDrift * 0.6, 4.0)) * 0.35;
  // Thick over the water, thinning upwards and towards the sides.
  float low = 1.0 - smoothstep(0.0, 1.0, vUv.y);
  float sides = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
  float alpha = smoothstep(0.35, 0.8, n) * low * low * sides * uDensity;
  gl_FragColor = vec4(uColor, alpha);
  #include <colorspace_fragment>
}
`;function*le(s){const{add:i,materials:f,wind:u,air:h,low:v}=s,x=_(61);let n="winter";const k=H(s,{width:3.6,depth:2.6,density:22,height:y,center:new G(t.x,t.z)}),z=J(s,{moss:.5});for(const e of[{seed:900,x:t.x+.75,z:t.z+.35,w:.26,h:.24},{seed:910,x:t.x+.95,z:t.z+.05,w:.14,h:.12},{seed:920,x:t.x-.7,z:t.z+.4,w:.22,h:.14},{seed:930,x:.55,z:.15,w:.2,h:.12},{seed:940,x:1.2,z:-.25,w:.18,h:.1},{seed:950,x:1.75,z:-.75,w:.16,h:.09}])z.place({...e,y:Math.max(y(e.x,e.z),.03-e.h*.85),yaw:x()*Math.PI});const r=K(f,z.material,z.snowMaterial);r.group.position.set(t.x+.05,y(t.x+.05,t.z)-.02,t.z),r.group.rotation.y=.3,r.group.scale.setScalar(.72),i(r.group),yield;const l=R({reflect:!v,time:u.uTime,wind:u.uWind,ground:M,fog:P});i(l.mesh),yield;const b=new O,C=[{z:.9,y:-.1,h:.9,drift:.05,density:.38},{z:-1.4,y:-.1,h:1.4,drift:.035,density:.6},{z:-3.5,y:-.1,h:2.2,drift:.025,density:.8},{z:-7,y:-.2,h:3.4,drift:.018,density:.9}].map((e,o)=>{const a=new V({vertexShader:X,fragmentShader:Y,uniforms:{uTime:{value:0},uDrift:{value:e.drift},uDensity:{value:e.density},uColor:{value:b}},transparent:!0,depthWrite:!1}),m=new I(new j(14+o*6,e.h),a);return m.position.set(0,e.y+e.h/2,e.z),m.renderOrder=2,i(m),a});yield;const w=new N(v?400:1300,0,l.ripple,M);i(w.points);const U=new A({side:Z,roughness:.75}),d=new Q(v?30:60,U,l.ripple,M);i(d.mesh);const F=Array.from({length:16},()=>new p(-2+x()*4,2+x()*.5,-1.2+x()*1.6)),L=new E(new p(0,1,0),0),c=new p,S=e=>e.distanceSqToPoint(r.center())<.3*.3,D=e=>e.intersectPlane(L,c)!==null&&y(c.x,c.z)<0;let T=0,g=0;return{view:{look:new p(-.1,.42,-.4),pitch:9,fit:2.7,near:3.9,far:5.6,focus:new p(0,.4,-.4),shade:{center:new p(-.5,0,-.5),size:3},fog:P},bed:{pond:.8},season(e){n=e;const o=n==="winter";k.season(n),z.season(n);for(const a of r.snow)a.visible=o;w.points.visible=o,d.mesh.visible=!o,d.clear(),d.mesh.geometry.dispose(),d.mesh.geometry=n==="spring"?W.petal():W.maple(),d.recolor(f.canopy[n])},daylight(e){l.daylight(e),r.daylight(e),w.daylight(e,f.snow),b.copy(e.horizon).lerp(e.light,.15)},step(e,o,a){g=o;for(const m of C)m.uniforms.uTime.value=o;if(r.step(o),n==="winter")a||w.update(e,o,h);else{const m=(n==="summer"?.03:.15)+s.gust()*(n==="summer"?.15:.8);d.update(e,h,m,F)}},resize({height:e,halfFov:o,pixels:a}){l.resize(a.x,a.y),w.resize(e,o)},hover(e){return S(e)?!0:(D(e)&&g-T>.16&&h.push.velocity.lengthSq()>.3&&(l.ripple(c.x,c.z,.25),T=g),!1)},tap(e){S(e)?(r.toggle(),s.hear("puff")):D(e)&&(l.ripple(c.x,c.z,.7),s.hear("drop"))},dispose(){l.dispose(),r.dispose()}}}export{le as create};
