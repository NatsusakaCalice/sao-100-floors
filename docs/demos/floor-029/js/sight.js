// 只讓鏡頭與角色間的樹冠呈現網點透視，保留樹幹碰撞及原有陰影。
export function sightShader(shader,focus){
 shader.uniforms.uSight=focus;
 shader.vertexShader='uniform vec4 uSight; varying float vClear;\n'+shader.vertexShader.replace('#include <project_vertex>',`
 #include <project_vertex>
 vec4 treePoint=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 treePoint=instanceMatrix*treePoint;
 #endif
 vec3 toTree=(modelMatrix*treePoint).xyz-cameraPosition;
 vec3 toBoss=uSight.xyz-cameraPosition;
 float along=dot(toTree.xz,toBoss.xz)/max(.01,dot(toBoss.xz,toBoss.xz));
 float side=length(toTree.xz-toBoss.xz*along);
 vClear=uSight.w*(1.-smoothstep(1.9,4.4,side))*(1.-smoothstep(.94,1.1,along))*smoothstep(-.16,.0,along);
 `);
 shader.fragmentShader='varying float vClear;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
 #include <clipping_planes_fragment>
 if(vClear>0.001){
  vec2 cell=mod(floor(gl_FragCoord.xy),4.);
  float threshold=fract(dot(cell,vec2(.75487766,.56984029)));
  if(threshold<min(1.,vClear*1.16))discard;
 }
 `)
}
