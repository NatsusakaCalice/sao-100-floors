import * as T from 'three';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {readFileSync} from 'node:fs';
await MeshoptDecoder.ready;
export function loadFace(name,low=false){
 const src=readFileSync(new URL('../assets/'+name+'.glb',import.meta.url)),len=src.readUInt32LE(12),j=JSON.parse(src.subarray(20,20+len)),bin=src.subarray(28+len),views=new Map();
 function data(i){
  if(views.has(i))return views.get(i);
  const v=j.bufferViews[i],e=v.extensions?.EXT_meshopt_compression;let bytes;
  if(e){bytes=new Uint8Array(e.count*e.byteStride);MeshoptDecoder.decodeGltfBuffer(bytes,e.count,e.byteStride,bin.subarray(e.byteOffset||0,(e.byteOffset||0)+e.byteLength),e.mode,e.filter||'NONE');}
  else bytes=bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength);
  views.set(i,bytes);return bytes;
 }
 const types={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array};
 function attr(i){const a=j.accessors[i],v=j.bufferViews[a.bufferView],n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type],K=types[a.componentType],b=data(a.bufferView),stride=v.byteStride||v.extensions?.EXT_meshopt_compression?.byteStride||K.BYTES_PER_ELEMENT*n;let arr=new K(a.count*n);const dv=new DataView(b.buffer,b.byteOffset,b.byteLength),get={5120:'getInt8',5121:'getUint8',5122:'getInt16',5123:'getUint16',5125:'getUint32',5126:'getFloat32'}[a.componentType];for(let k=0;k<a.count;k++)for(let z=0;z<n;z++)arr[k*n+z]=dv[get]((a.byteOffset||0)+k*stride+z*K.BYTES_PER_ELEMENT,true);return new T.BufferAttribute(arr,n,a.normalized||false)}
 const node=j.nodes.find(x=>x.name===(low?'LowFace':'Face')),p=j.meshes[node.mesh].primitives[0],g=new T.BufferGeometry();
 for(const [src,dst] of Object.entries({POSITION:'position',NORMAL:'normal',TEXCOORD_0:'uv',JOINTS_0:'skinIndex',WEIGHTS_0:'skinWeight'}))g.setAttribute(dst,attr(p.attributes[src]));
 g.setIndex(attr(p.indices));return {g,meta:j.nodes.find(x=>x.name==='Face').extras};
}
