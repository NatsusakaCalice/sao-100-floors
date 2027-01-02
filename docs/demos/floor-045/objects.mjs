// MIT · AI-assisted · R1 landmark anchors, independent of route control points.
// X,Z metres. Contact is in the channel. Approach is a separate walkable point.
export const works={
 intake:{name:'引花堰',contact:[-965,-1000],approach:[-989,-1021],lift:2},
 reservoir:{name:'蓄水堰',contact:[415,-1154],approach:[458,-1170],lift:2},
 ruin:{name:'東谷水力遺跡',contact:[641,780],approach:[622,851],lift:9.25},
 mill:{name:'水輪街磨坊',contact:[742,-1130],approach:[765,-1151],lift:9.25},
 split:{name:'分水庭雙閘',contact:[594,-570],approach:[615,-579],lift:7},
 gauge:{name:'水位橋',contact:[-796,1224],approach:[-810,1260],lift:2},
 ferry:{name:'蘆灣渡口',contact:[-854,1530],approach:[-873,1530],lift:2},
 ford:{name:'舊石堤',contact:[-810,1116],approach:[-763,1116],lift:.3},
 reeds:{name:'溪谷葦廊',contact:[-901,826],approach:[-949,863],lift:2},
 lake:{name:'南湖望塔亭',contact:[450,1095],approach:[450,875],lift:8},
 harbour:{name:'西橋市船埠',contact:[12,-1350],approach:[-9,-1324],lift:3},
 glass:{name:'上城琉璃水橋',contact:[550,-1278],approach:[550,-1251],lift:13}
};
export const arrivals={6:'split',11:'reeds',12:'ferry',14:'ruin',21:'mill',22:'intake',26:'reservoir',25:'gauge',27:'glass',29:'ford'};
export const marks=[[-838,1111],[-782,1121],[-866,1524]];
export function contactLevel(r,[x,z]){
 if(!r.wetAt(x,z))throw Error('R1 缺少水面 '+[x,z]);
 return r.waterLevelAt(x,z);
}
// Generators author in the reference frame. The graph applies the placement once.
export function reference(r,id){
 const {contact:[x,z],lift}=works[id];
 return [x,r.graph.get(id).binding.level+lift,z];
}
export function target(r,id){
 const {contact:[x,z],lift}=(r.works??works)[id];
 const level=contactLevel(r,[x,z]);
 // Shafts are fixed at the design low-water datum, unlike a float.
 return [x,(id==='ruin'||id==='mill'?r.ground(x,z):level)+lift,z];
}
export function flyToWork(r,id){
 const [x,y,z]=target(r,id);
 if(id==='glass')return [works[id].name,...r.graph.map('glass',552,233.1,-1240),x,y+1,z];
 const [a,b,c]=id==='ferry'?[22,13,29]:id==='ruin'?[-38,14,25]:[-33,16,32];
 const aim=['mill','ruin','glass','split','lake','reeds'].includes(id)?y-3:id==='gauge'?y-1.8:y;
 return [works[id].name,x+a,y+b,z+c,x,aim,z];
}
// Group consecutive instances by logical owner without splitting render batches.
// End is exclusive. Mesh triangles use faceIndex, instanced meshes use instanceId.
export function owners(mesh,source,ids){
 const spans=[];
 for(let i=0;i<ids.length;i++){
  const id=ids[i],last=spans.at(-1);
  if(!id)throw Error('R1 missing owner in '+source);
  if(id===last?.id)last.end++;
  else spans.push({id,start:i,end:i+1});
 }
 mesh.userData.owners={source,spans};
 return mesh;
}
export function ownerOf({object,instanceId,faceIndex}){
 const data=object.userData.owners;
 if(!data)return;
 const i=object.isInstancedMesh?(object.userData.traceSource?.ids?.[instanceId]??instanceId):faceIndex;
 return data.spans.find(s=>s.start<=i&&i<s.end)?.id;
}
