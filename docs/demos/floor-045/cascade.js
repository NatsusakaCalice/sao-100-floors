// MIT · Floor 045 · shared Blender parts, in metres, Y up in game.
import * as T from '../floor-041/three.module.min.js';
import {dressingMeshes} from './dressing-data.mjs';

export function sculpture(name){
 const {positions,colors}=dressingMeshes[name];
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.computeVertexNormals();
 return g;
}

// Normalized gravity time. Use real distance across the whole fall so adjacent
// pieces share the same current even at a nonuniformly divided spillway.
export const cascadeLight=`
 float spray045(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  vec4 n=vec4(0.,1.,79.,80.)+dot(i,vec2(1.,79.));
  vec4 value=fract(sin(mod(n,639.))*4375.897);
  return mix(mix(value.x,value.y,f.x),mix(value.z,value.w,f.x),f.y);
 }
 vec3 cascade045(float x,float age,float time){
  float t=age-time*.47;
  float bend=.19*spray045(vec2(x*.55,t*4.))+.12*age*sin(t*7.+x);
  float strand=spray045(vec2((x+bend)*2.,t*3.8));
  float grain=spray045(vec2((x+bend)*12.,t*21.));
  float veil=spray045(vec2(.88*x,t*6.+strand));
  float impact=smoothstep(.66,1.,age+.12*grain);
  float fizz=clamp(.16+.51*strand+.18*grain+.22*veil+.45*impact,0.,1.);
  return mix(vec3(.022,.155,.185),vec3(.84,.97,1.),fizz*fizz);
 }
`;
