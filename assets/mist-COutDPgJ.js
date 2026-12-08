import{r as G}from"./random-BPjScmPt.js";import{k as V,V as f,C as _,S as q,aa as I,M as O,P as j,u as A,x as $,s as B,f as E,m as H}from"./kit-BuMASzxU.js";import{c as J}from"./moss-CT4YPqiU.js";import{c as K}from"./stones-DjSXFe8n.js";import{d as N,S as Q,L as R,l as k}from"./weather-Df1n_jF8.js";import{c as X}from"./water-n8BIHwVu.js";const D={near:3,far:15},t=new f(-.9,0,-.5);function y(l,a){const h=(l-t.x)/1.15,u=(a-t.z)/.75,p=Math.atan2(u,h),v=Math.hypot(h,u)/(1+.1*Math.sin(p*3+.7)+.06*Math.sin(p*5+2));return .24*(1-B(v,.1,1))-.1+.04*(E(l*1.5,a*1.5,3)-.5)}const M={height:y,top:.3},Y=`
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  vUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`,Z=`
uniform float uTime;
uniform float uDrift;
uniform float uDensity;
uniform vec3 uColor;
varying vec2 vUv;
varying vec3 vWorld;
${I}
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
`;function ae(l){const{add:a,materials:h,wind:u,air:p,low:v}=l,g=G(61);let n="winter";const P=J(l,{width:3.6,depth:2.6,density:22,height:y,center:new V(t.x,t.z)}),x=K(l,{moss:.5});for(const e of[{seed:900,x:t.x+.75,z:t.z+.35,w:.26,h:.24},{seed:910,x:t.x+.95,z:t.z+.05,w:.14,h:.12},{seed:920,x:t.x-.7,z:t.z+.4,w:.22,h:.14},{seed:930,x:.55,z:.15,w:.2,h:.12},{seed:940,x:1.2,z:-.25,w:.18,h:.1},{seed:950,x:1.75,z:-.75,w:.16,h:.09}])x.place({...e,y:Math.max(y(e.x,e.z),.03-e.h*.85),yaw:g()*Math.PI});const s=N(h,x.material,x.snowMaterial);s.group.position.set(t.x+.05,y(t.x+.05,t.z)-.02,t.z),s.group.rotation.y=.3,s.group.scale.setScalar(.72),a(s.group);const i=X({reflect:!v,time:u.uTime,wind:u.uWind,ground:M,fog:D});a(i.mesh);const S=new _,C=[{z:.9,y:-.1,h:.9,drift:.05,density:.38},{z:-1.4,y:-.1,h:1.4,drift:.035,density:.6},{z:-3.5,y:-.1,h:2.2,drift:.025,density:.8},{z:-7,y:-.2,h:3.4,drift:.018,density:.9}].map((e,o)=>{const r=new q({vertexShader:Y,fragmentShader:Z,uniforms:{uTime:{value:0},uDrift:{value:e.drift},uDensity:{value:e.density},uColor:{value:S}},transparent:!0,depthWrite:!1}),m=new O(new j(14+o*6,e.h),r);return m.position.set(0,e.y+e.h/2,e.z),m.renderOrder=2,a(m),r}),w=new Q(v?400:1300,0,i.ripple,M);a(w.points);const U=new A({side:$,roughness:.75}),d=new R(v?30:60,U,i.ripple,M);a(d.mesh);const F=Array.from({length:16},()=>new f(-2+g()*4,2+g()*.5,-1.2+g()*1.6)),L=new H(new f(0,1,0),0),c=new f,b=e=>e.distanceSqToPoint(s.center())<.3*.3,T=e=>e.intersectPlane(L,c)!==null&&y(c.x,c.z)<0;let W=0,z=0;return{view:{look:new f(-.1,.42,-.4),pitch:9,fit:2.7,near:3.9,far:5.6,focus:new f(0,.4,-.4),shade:{center:new f(-.5,0,-.5),size:3},fog:D},season(e){n=e;const o=n==="winter";P.season(n),x.season(n);for(const r of s.snow)r.visible=o;w.points.visible=o,d.mesh.visible=!o,d.clear(),d.mesh.geometry.dispose(),d.mesh.geometry=n==="spring"?k.petal():k.maple(),d.recolor(h.canopy[n])},daylight(e){i.daylight(e),s.daylight(e),w.daylight(e,h.snow),S.copy(e.horizon).lerp(e.light,.15)},step(e,o,r){z=o;for(const m of C)m.uniforms.uTime.value=o;if(s.step(o),n==="winter")r||w.update(e,o,p);else{const m=(n==="summer"?.03:.15)+l.gust()*(n==="summer"?.15:.8);d.update(e,p,m,F)}},resize({height:e,halfFov:o,pixels:r}){i.resize(r.x,r.y),w.resize(e,o)},hover(e){return b(e)?!0:(T(e)&&z-W>.16&&p.push.velocity.lengthSq()>.3&&(i.ripple(c.x,c.z,.25),W=z),!1)},tap(e){b(e)?s.toggle():T(e)&&i.ripple(c.x,c.z,.7)},dispose(){i.dispose(),s.dispose()}}}export{ae as create};
