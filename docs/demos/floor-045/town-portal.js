// MIT · AI-assisted · Blender-authored transfer arch at the plaza edge.
import * as T from '../floor-041/three.module.min.js';
import {owners} from './objects.mjs';
import {townPortal} from './town-portal-data.mjs';

export function buildTownPortal(scene,r,x,z){
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(townPortal.positions),3));
 geometry.setAttribute('color',new T.BufferAttribute(new Float32Array(townPortal.colors),3));
 geometry.computeVertexNormals();geometry.computeBoundingSphere();
 const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:.82,side:T.DoubleSide}));
 mesh.name='town.transfer-arch';
 mesh.matrixAutoUpdate=false;
 mesh.matrix.copy(r.graph.place('portal',new T.Matrix4().makeTranslation(x,r.ground(x,z),z)));
 owners(mesh,'town-portal.js',Array(geometry.attributes.position.count/3).fill('portal'));
 scene.add(mesh);
 return mesh;
}
