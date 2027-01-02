/* Adapted for F045 from https://github.com/waterdolphinkiller/sao-100-floors/blob/main/docs/demos/floor-001/aincrad-lighting.js
 * Local r170 import, indoor exposure, depth tint, ACES and mobile sample cap.
MIT License

Copyright (c) 2026 SAO 100 Floors Contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
/**
 * SAO 100 Floors — Floor 001 Aincrad Cinema Lighting & Depth-Aware Contact AO Pipeline
 *
 * Inspired by Floor 041's lightweight single-pass depth-aware architecture (credit: @michaelthwan),
 * tailored specifically for Town of Beginnings' four canon moods (Afternoon, Dawn, Dusk, Warning):
 *  - 1x WebGL2 4x MSAA RenderTarget + DepthTexture (rock-solid, zero HalfFloat MRT white-screen traps)
 *  - Quarter-resolution bloom extraction and 10-tap golden-spiral blur buffers
 *  - 14-tap golden-angle Screen-Space Contact AO with sky-cool crevice tint & 110m sky/horizon cutoff
 *  - Smooth Filmic highlight roll-off + SAO A-1 Pictures anime cinema color grade + mood-reactive vignette
 */

import * as THREE from '../floor-041/three.module.min.js';

export function createAincradCinemaPipeline(renderer, camera) {
  if (!renderer.capabilities.isWebGL2) return null;

  const samples = Math.min(renderer.capabilities.maxSamples || 0, matchMedia('(pointer:coarse)').matches ? 2 : 4);
  const surface = new THREE.WebGLRenderTarget(2, 2, {
    samples,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter
  });
  surface.depthTexture = new THREE.DepthTexture(2, 2, THREE.UnsignedIntType);

  const bloomTarget = new THREE.WebGLRenderTarget(2, 2, {
    depthBuffer: false,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter
  });

  const texel = { value: new THREE.Vector2(1 / 1280, 1 / 720) };
  const stretch = { value: new THREE.Vector2(1, 1) };
  const frustum = { value: new THREE.Vector2(camera.near, camera.far) };
  const uDusk = { value: 0.0 };
  const uNight = { value: 0.0 };
  const uDawn = { value: 0.0 };
  const uWarning = { value: 0.0 };

  const orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadGeo = new THREE.PlaneGeometry(2, 2);
  const quadVS = /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `;

  function makePass(fragmentShader, uniforms) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: quadVS,
      fragmentShader,
      uniforms,
      depthTest: false,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(quadGeo, mat);
    mesh.frustumCulled = false;
    const sc = new THREE.Scene();
    sc.add(mesh);
    return { scene: sc, material: mat };
  }

  // Pass 1: Quarter-resolution linear luminance threshold bloom extract
  const bloomPass = makePass(
    /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D uPicture;
    uniform vec2 uTexel;
    uniform float uDusk;
    uniform float uWarning;

    void main() {
      vec3 acc = vec3(0.0);
      float low = mix(0.62, 0.44, max(uDusk, uWarning));
      float high = mix(1.08, 0.86, max(uDusk, uWarning));
      for (int i = 0; i < 4; i++) {
        vec2 off = vec2(float(i % 2), float(i / 2)) * 2.0 - 1.0;
        vec3 c = texture2D(uPicture, vUv + uTexel * off * 1.4).rgb;
        float lum = dot(c, vec3(0.299, 0.587, 0.114));
        acc += c * smoothstep(low, high, lum);
      }
      gl_FragColor = vec4(acc * 0.25, 1.0);
    }
    `,
    { uPicture: { value: surface.texture }, uTexel: texel, uDusk, uWarning }
  );

  // 泛光模糊也放在四分之一寬高處理，保留原本以畫面像素計算的半徑。
  const softGlow = bloomTarget.clone();
  const blurPass = makePass(/* glsl */ `
    varying vec2 vUv;
    uniform vec2 uTexel;
    uniform sampler2D uBright;
    void main() {
      vec3 glow = texture2D(uBright, vUv).rgb * 2.0;
      for (int j = 0; j < 10; j++) {
        float ang = float(j) * 2.39996;
        vec2 off = vec2(cos(ang), sin(ang)) * uTexel * (4.0 + float(j) * 1.65);
        glow += texture2D(uBright, vUv + off).rgb;
      }
      gl_FragColor = vec4(glow / 12.0, 1.0);
    }
  `, { uBright: { value: bloomTarget.texture }, uTexel: texel });

  // Pass 3: Screen-Space Contact AO + Bloom + Cinema Grade
  const compositePass = makePass(
    /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D uPicture;
    uniform sampler2D uDepth;
    uniform sampler2D uBloom;
    uniform vec2 uTexel;
    uniform vec2 uStretch;
    uniform vec2 uFrustum;
    uniform float uWeight,uSample;
    uniform float uDusk;
    uniform float uDawn;
    uniform float uWarning;

    float linearZ(vec2 uv) {
      float d = texture2D(uDepth, uv).r;
      return (uFrustum.x * uFrustum.y) / (uFrustum.y + d * (uFrustum.x - uFrustum.y));
    }

    vec3 eyePos(vec2 uv) {
      return vec3((uv - 0.5) * uStretch, -1.0) * linearZ(uv);
    }

    vec3 bestSlope(vec3 p, vec2 delta) {
      vec3 a = eyePos(vUv + delta) - p;
      vec3 b = p - eyePos(vUv - delta);
      return abs(a.z) < abs(b.z) ? a : b;
    }

    uniform mat4 uWorld, uMirrorVP;
    uniform sampler2D uMirror,uTrace;
    uniform vec4 uRegion;
    uniform vec3 uSun;
    uniform float uTime, uPlane;
    uniform int uWater, uAO, uLight;
    uniform bool uIndoor, uFXAA;

    float luma(vec3 c){return dot(c,vec3(.299,.587,.114));}
    vec3 smoothEdge(vec3 c){
      vec2 t=uTexel;
      float a=luma(texture2D(uPicture,vUv-t).rgb);
      float b=luma(texture2D(uPicture,vUv+vec2(t.x,-t.y)).rgb);
      float d=luma(texture2D(uPicture,vUv+vec2(-t.x,t.y)).rgb);
      float e=luma(texture2D(uPicture,vUv+t).rgb);
      vec2 dir=vec2(d+e-a-b,a+d-b-e);
      dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+.03125*(a+b+d+e)+.008),-6.,6.)*t;
      vec3 mid=.5*(texture2D(uPicture,vUv-dir/6.).rgb+texture2D(uPicture,vUv+dir/6.).rgb);
      vec3 wide=.5*mid+.25*(texture2D(uPicture,vUv-dir*.5).rgb+texture2D(uPicture,vUv+dir*.5).rgb);
      float y=luma(wide);
      return y<min(min(a,b),min(d,e))||y>max(max(a,b),max(d,e))?mid:wide;
    }
    float border(vec2 uv){
      vec2 edge=min(uv,1.-uv);
      return smoothstep(0.,.055,min(edge.x,edge.y));
    }
    vec3 reflectedColor(vec3 eye,vec3 p,vec3 n,vec3 fallback){
      vec4 mirror=uMirrorVP*vec4(p+vec3(n.x,0.,n.z)*min(25.,-eye.z*.27),1.);
      if(abs(p.y-uPlane)<max(.12,-eye.z*.001)&&mirror.w>0.){
        vec2 uv=.5+.5*mirror.xy/mirror.w;
        fallback=mix(fallback,texture2D(uMirror,uv).rgb,border(uv));
      }
      vec3 ray=transpose(mat3(uWorld))*reflect(normalize(p-uWorld[3].xyz),n);
      int steps=uWater==2?10:uWater==3?18:32;
      float prev=0.;
      for(int i=1;i<=32;i++){
        if(i>steps)break;
        float s=float(i)/float(steps);
        float dist=.18+s*s*min(155.,30.-eye.z*1.5);
        vec3 q=eye+ray*dist;
        if(q.z>=-uFrustum.x)break;
        vec2 uv=.5-q.xy/(q.z*uStretch);
        if(border(uv)<=0.)break;
        float delta=-q.z-linearZ(uv);
        if(delta>0.&&delta<.35+(dist-prev)*1.25){
          vec4 hit=texture2D(uPicture,uv);
          if(hit.a>.94)return mix(fallback,hit.rgb,.82*border(uv)*(1.-s*s));
        }
        prev=dist;
      }
      return fallback;
    }
    // Interpolate coverage only after separating the two flags. Premultiply
    // reflected radiance to keep empty texels from darkening object edges.
    vec4 traceTap(vec2 uv,out float shade){
      vec4 t=texture2D(uTrace,uv);
      float mask=floor(t.a*3.+.5);
      shade=step(2.,mask);
      return vec4(t.rgb,mod(mask,2.));
    }
    vec4 filteredTrace(vec2 uv,out float shade){
      vec2 dim=vec2(textureSize(uTrace,0));
      vec2 p=uv*dim-.5,base=(floor(p)+.5)/dim,f=fract(p);
      float a,b,c,d;
      vec4 r0=traceTap(base,a);
      vec4 r1=traceTap(base+vec2(1.,0.)/dim,b);
      vec4 r2=traceTap(base+vec2(0.,1.)/dim,c);
      vec4 r3=traceTap(base+1./dim,d);
      shade=mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
      return mix(mix(r0,r1,f.x),mix(r2,r3,f.x),f.y);
    }
    uniform float uNight;
    vec3 waterColor(vec3 col,vec3 eye){
      vec3 p=(uWorld*vec4(eye,1.)).xyz;
      vec3 v=normalize(p-uWorld[3].xyz);
      float nearFade=1.-smoothstep(45.,210.,-eye.z);
      vec2 ripples=.63*sin(p.xz*vec2(1.7,3.2)+uTime*vec2(.81,-1.1)+sin(p.zx*2.))
                  +.37*sin(p.zx*vec2(5.1,7.7)-uTime*1.23+sin(p.xz*.8));
      vec3 n=normalize(vec3(.026*ripples.x*nearFade,1.,.041*ripples.y*nearFade));
      // Channels have no submerged triangles. Refract onto a procedural shoal.
      vec3 bent=refract(v,n,1./1.333);
      vec2 bed=p.xz+bent.xz*(1.7/max(.3,-bent.y));
      vec2 c=sin(bed*3.+sin(bed.yx*2.+uTime)+uTime*.6);
      float lens=pow(max(0.,1.-abs(c.x+c.y)),6.);
      float sand=.5+.5*sin(bed.x*1.5+sin(bed.y*3.))*sin(bed.y*.83);
      col+=vec3(.018,.041,.034)*(lens+.39*sand)*nearFade*max(0.,-v.y);
      if(v.y>=0.)return col;
      vec3 sky=mix(vec3(.36,.63,.79),vec3(.96,.49,.22),uDusk);
      sky=mix(sky,vec3(.016,.036,.095),uNight);
      float f=.13+.67*pow(1.-clamp(dot(n,-v),0.,1.),4.);
      vec3 refl=uWater>=2?reflectedColor(eye,p,n,sky):col;
      if(uRegion.w>0.&&abs(p.y-uRegion.y)<.12){
        vec2 uv=.5+(p.xz-uRegion.xz)/uRegion.w;
        float weight=border(uv);
        if(weight>0.){
          float shade;
          vec4 hit=filteredTrace(uv+ripples*.00095,shade);
          col*=1.-.35*shade*weight;
          refl+=.92*weight*(hit.rgb-hit.a*refl);
        }
      }
      return mix(col,refl,f*(1.-smoothstep(150.,420.,-eye.z)));
    }
    vec3 scattering(vec3 eye){
      int count=uLight==1?6:uLight==2?12:24;
      float sum=0.;
      if(uIndoor){
        // Integrate in the light well up to the first opaque surface.
        float len=min(length(eye),70.);
        vec3 stepV=mat3(uWorld)*normalize(eye)*len/float(count);
        for(int i=0;i<24;i++){
          if(i>=count)break;
          vec3 p=uWorld[3].xyz+stepV*(float(i)+.5);
          float r=length(p.xz-vec2(68.,-234.));
          sum+=(1.-smoothstep(2.,8.,r))*smoothstep(34.,46.,p.y);
        }
        return vec3(.65,.91,1.)*sum/float(count)*len*.009;
      }
      if(uSun.z<=.15)return vec3(0.);
      vec2 delta=uSun.xy-vUv;
      for(int i=0;i<24;i++){
        if(i>=count)break;
        vec2 uv=vUv+delta*(float(i)+.5)/float(count)*.72;
        sum+=smoothstep(140.,650.,linearZ(uv))*border(uv);
      }
      return mix(vec3(1.,.91,.65),vec3(1.,.52,.21),uDusk)*sum/float(count)
        *.12*exp(-dot(delta,delta)*2.5);
    }
    float computeContactAO() {
      vec3 p = eyePos(vUv);
      float distZ = -p.z;
      // Preserve pristine sky dome, clouds & overhead Floor 002 steel disk!
      if (distZ > 112.0 || distZ < 0.25) return 1.0;

      vec3 dx = bestSlope(p, vec2(uTexel.x, 0.0));
      vec3 dy = bestSlope(p, vec2(0.0, uTexel.y));
      vec3 n = normalize(cross(dx, dy));

      float radius = clamp(distZ * 0.083, 0.24, 2.4);
      float occ = 0.0;
      float seed = uSample*2.39996 + fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.28318;
      vec2 dir = vec2(cos(seed), sin(seed));
      // Golden-angle rotation matrix (~2.39996 rad) for noise-free circular sampling
      const mat2 rot = mat2(-0.73739, 0.67549, -0.67549, -0.73739);

      for (int i = 0; i < 24; i++) {
        if(i>=uAO)break;
        float s = (float(i) + .75) / float(uAO);
        vec2 sampleUv = vUv + dir * (0.06 + s * s * 0.94) * radius / (distZ * uStretch);
        vec3 delta = eyePos(sampleUv) - p;
        float len = max(0.0001, length(delta));
        occ += max(0.0, dot(n, delta) / len - 0.11) * (1.0 - smoothstep(0.0, radius, len));
        dir = rot * dir;
      }

      float fade = 1.0 - smoothstep(54.0, 112.0, distZ);
      return 1.0 - min(0.58, occ * (3.44 / float(uAO)) * (uAO>14?1.2:1.0)) * fade;
    }

    vec3 filmicToneMap(vec3 x) {
      // Smooth AgX/ACES-inspired cinema highlight rolloff (preserves ivory plaster & sky pastel clarity)
      const float a = 2.51;
      const float b = 0.03;
      const float c = 2.43;
      const float d = 0.59;
      const float e = 0.14;
      return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
    }

    void main() {
      vec4 raw=texture2D(uPicture,vUv);
      vec3 col=uFXAA?smoothEdge(raw.rgb):raw.rgb;
      vec3 eye=eyePos(vUv);
      if((uWater>0||uRegion.w>0.)&&abs(raw.a-.25)<.025&&-eye.z<420.)col=waterColor(col,eye);

      vec3 glow = texture2D(uBloom, vUv).rgb;

      // Sky-tinted Architectural Contact AO (grounds cobblestones, beams, arches, pillars & character boots!)
      float ao = uAO>0?computeContactAO():1.;
      vec3 aoShadowTint = mix(vec3(0.89, 0.93, 1.0), vec3(0.95, 0.86, 0.92), uDusk);
      aoShadowTint = mix(aoShadowTint, vec3(1.0, 0.82, 0.84), uWarning);
      col *= mix(aoShadowTint, vec3(1.0), ao) * mix(1.0, ao, 0.96);
      col += vec3(.021,.015,.008)*(1.-ao)*(.9-.5*uDusk);

      // Soft energy-conserving linear bloom (warm lanterns/braziers/rose-window glow)
      float bloomStrength = 0.16 + uDusk * 0.24 + uDawn * 0.10 + uWarning * 0.22;
      col += glow * bloomStrength * (1.0 - clamp(col * 0.72, 0.0, 0.88));

      if(uLight>0&&uNight<.5)col+=scattering(eye);
      col+=uNight*glow*.33;
      // Filmic highlight rolloff + single clean linear->sRGB gamma encode
      col = filmicToneMap(col * .88);
      col = pow(max(vec3(0.0), col), vec3(0.454545));

      // Restrained anime-cinema S-curve contrast + atmospheric shadow lift
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.19);
      vec3 shadowLift = mix(vec3(0.016, 0.022, 0.048), vec3(0.028, 0.016, 0.036), uDusk);
      shadowLift = mix(shadowLift, vec3(0.042, 0.010, 0.014), uWarning);
      col += shadowLift * (1.0 - col);

      // Warm sunlit highlight kiss (classic A-1 Pictures Town of Beginnings sunlit ivory/gold palette!)
      vec3 grade = mix(vec3(1.018, 1.002, 0.976), vec3(1.045, 0.985, 0.935), uDusk);
      grade = mix(grade, vec3(1.03, 1.005, 0.99), uDawn);
      grade = mix(grade, vec3(1.06, 0.92, 0.90), uWarning);
      col *= grade;

      // Delicate cinematic vignette
      vec2 centered = vUv - 0.5;
      float vigStrength = mix(0.28, 0.44, uWarning);
      col *= 1.025 - vigStrength * dot(centered, centered);

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), uWeight);
    }
    `,
    {
      uWeight:{value:1},uSample:{value:0},
      uTrace:{value:null},uRegion:{value:new THREE.Vector4(0,0,0,0)},
      uWorld:{value:camera.matrixWorld},uSun:{value:new THREE.Vector3()},
      uMirrorVP:{value:new THREE.Matrix4()},uMirror:{value:null},uPlane:{value:-10000},
      uTime:{value:0},uWater:{value:0},uAO:{value:14},uLight:{value:0},
      uIndoor:{value:false},uFXAA:{value:false},
      uPicture: { value: surface.texture },
      uDepth: { value: surface.depthTexture },
      uBloom: { value: softGlow.texture },
      uTexel: texel,
      uStretch: stretch,
      uFrustum: frustum,
      uDusk,uNight,
      uDawn,
      uWarning
    }
  );

  const uniforms=compositePass.material.uniforms;
  // One running mean buffer, allocated only when the shutter settles.
  const history=new THREE.WebGLRenderTarget(2,2,{depthBuffer:false});
  const present=makePass(`
    varying vec2 vUv;
    uniform sampler2D uStillColor;
    void main(){gl_FragColor=vec4(texture2D(uStillColor,vUv).rgb,1.);}
  `,{uStillColor:{value:history.texture}});
  const offsets=[[1,-3],[-1,3],[5,1],[-5,-1],[-3,-5],[3,5],[7,-7],[-7,7]];
  const mirror=new THREE.WebGLRenderTarget(2,2);
  const virtual=new THREE.PerspectiveCamera();
  const plane=new THREE.Plane(new THREE.Vector3(0,1,0));
  const dir=new THREE.Vector3(), target=new THREE.Vector3();
  const drawSize = new THREE.Vector2();
  let mirrorTime=-Infinity,mirrorMood=-1;
  const mirrorEye=new THREE.Vector3(),mirrorDir=new THREE.Vector3();
  function reflectScene(scene,w,h,levelAt){
    const lastLevel=uniforms.uPlane.value;
    uniforms.uPlane.value=-10000;
    const tier=uniforms.uWater.value;
    if(tier<3||uniforms.uIndoor.value)return;
    const p=camera.position;
    camera.getWorldDirection(dir);
    let level;
    for(const d of [8,18,40,75,125,200,0]){
      level=levelAt(p.x+dir.x*d,p.z+dir.z*d);
      if(level!==undefined&&level<p.y)break;
    }
    if(level===undefined||level>=p.y)return;
    const scale=Math.min(tier===3?.33:.55,1536/Math.max(w,h));
    mirror.setSize(Math.max(2,Math.floor(w*scale)),Math.max(2,Math.floor(h*scale)));
    // Reproject the last image between refreshes. A turn, teleport or a
    // change in water datum invalidates it immediately.
    const elapsed=uniforms.uTime.value-mirrorTime;
    const turn=dir.dot(mirrorDir),movement=p.distanceToSquared(mirrorEye);
    uniforms.uPlane.value=level;
    if(level===lastLevel&&mirrorMood===uDusk.value+uNight.value*2&&virtual.aspect===camera.aspect&&
       movement<4&&turn>.994&&elapsed<(movement<.0001&&turn>.999999?.2:1/(tier===3?15:30)))return;
    mirrorTime=uniforms.uTime.value;mirrorMood=uDusk.value+uNight.value*2;
    mirrorEye.copy(p);mirrorDir.copy(dir);
    virtual.copy(camera);
    virtual.far=460;
    virtual.updateProjectionMatrix();
    virtual.position.y=2*level-p.y;
    virtual.up.set(0,-1,0);
    dir.y*=-1;
    virtual.lookAt(target.copy(virtual.position).add(dir));
    virtual.updateMatrixWorld();
    uniforms.uMirrorVP.value.multiplyMatrices(virtual.projectionMatrix,virtual.matrixWorldInverse);
    plane.constant=-level-.06;
    const previous=renderer.clippingPlanes;
    try{
      renderer.clippingPlanes=[plane];
      renderer.setRenderTarget(mirror);
      renderer.render(scene,virtual);
    }finally{
      renderer.clippingPlanes=previous;
      renderer.setRenderTarget(surface);
    }
  }

  return {
    setRays(trace){
      uniforms.uTrace.value=trace?.texture||null;
      if(trace)uniforms.uRegion.value.copy(trace.region);
      else uniforms.uRegion.value.w=0;
    },
    get samples(){return surface.samples},
    configure(q,samples){
      if(surface.samples!==samples){
        surface.dispose();
        surface.samples=samples;
      }
      uniforms.uFXAA.value=q.aa===1;
      uniforms.uWater.value=q.water;
      uniforms.uAO.value=[0,7,14,18,24][q.ao];
      uniforms.uLight.value=q.shafts;
      mirrorTime=-Infinity;
      if(q.water<3)mirror.setSize(2,2);
    },
    setMood(timeKey) {
      uDusk.value = timeKey === 'dusk' ? 1.0 : 0.0;
      uNight.value = timeKey === 'night' ? 1.0 : 0.0;
      uDawn.value = timeKey === 'dawn' ? 1.0 : 0.0;
      uWarning.value = timeKey === 'warning' ? 1.0 : 0.0;
    },
    endPhoto(){history.setSize(2,2)},
    render(scene,now,sun,indoor,levelAt,sample=0) {
      renderer.getDrawingBufferSize(drawSize);
      const w = Math.max(2, Math.floor(drawSize.x));
      const h = Math.max(2, Math.floor(drawSize.y));
      if (surface.width !== w || surface.height !== h) {
        mirrorTime=-Infinity;
        surface.setSize(w, h);
        bloomTarget.setSize(Math.max(2, Math.ceil(w / 4)), Math.max(2, Math.ceil(h / 4)));
        softGlow.setSize(bloomTarget.width, bloomTarget.height);
        texel.value.set(1 / w, 1 / h);
      }
      frustum.value.set(camera.near, camera.far);
      stretch.value.set(
        2 / (camera.projectionMatrix.elements[0] || 1),
        2 / (camera.projectionMatrix.elements[5] || 1)
      );

      const originalAspect=camera.aspect;
      uniforms.uWeight.value=sample?1/sample:1;
      uniforms.uSample.value=sample;
      if(sample){
        const [dx,dy]=offsets[sample-1];
        camera.setViewOffset(w,h,dx/16,dy/16,w,h);
        history.setSize(w,h);
      }
      // Render linear scene into MSAA + Depth target
      const prevTone = renderer.toneMapping;
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.setRenderTarget(surface);
      renderer.render(scene, camera);
      if(sample){camera.aspect=originalAspect;camera.clearViewOffset()}
      uniforms.uTime.value=now*.001;
      uniforms.uIndoor.value=indoor;
      const light=uniforms.uSun.value;
      light.subVectors(sun.position,sun.target.position).transformDirection(camera.matrixWorldInverse);
      const facing=-light.z;
      if(facing>.15)light.applyMatrix4(camera.projectionMatrix).multiplyScalar(.5).addScalar(.5);
      light.z=facing;
      reflectScene(scene,w,h,levelAt);
      uniforms.uMirror.value=mirror.texture;

      renderer.setRenderTarget(bloomTarget);
      renderer.render(bloomPass.scene, orthoCam);
      renderer.setRenderTarget(softGlow);
      renderer.render(blurPass.scene, orthoCam);

      const auto=renderer.autoClear;
      renderer.setRenderTarget(sample?history:null);
      renderer.autoClear=sample<2;
      compositePass.material.transparent=sample>1;
      renderer.render(compositePass.scene, orthoCam);
      renderer.autoClear=auto;
      if(sample){
        renderer.setRenderTarget(null);
        renderer.render(present.scene,orthoCam);
      }
      renderer.toneMapping = prevTone;
    },
    dispose() {
      surface.dispose();
      history.dispose();present.material.dispose();
      mirror.dispose();
      bloomTarget.dispose();
      softGlow.dispose();
      blurPass.material.dispose();
      quadGeo.dispose();
      bloomPass.material.dispose();
      compositePass.material.dispose();
    }
  };
}
