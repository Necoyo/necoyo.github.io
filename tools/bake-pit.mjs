// Run node tools/bake-pit.mjs after changing the static Wrecking Ballpit
// geometry. This is a build step only. No ray tracing on the player's GPU.
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const moduleAt = path => import(pathToFileURL(resolve(path)));
const T = await moduleAt(process.argv[2] || 'assets/loot/three.module.min.js');
const {createBallpit} = await moduleAt(process.argv[3] || 'assets/ballpit.js');
const meshes = createBallpit(T).model.children[0].children;
const n = meshes.reduce((sum,m)=>sum+m.geometry.attributes.position.count,0);
const points = new Float32Array(3*n), normals = new Float32Array(3*n);
const tris = [];
let offset = 0;
for(const {geometry:g} of meshes) {
  points.set(g.attributes.position.array,3*offset);
  normals.set(g.attributes.normal.array,3*offset);
  for(const i of g.index.array) tris.push(offset+i);
  offset += g.attributes.position.count;
}
const indices = Uint32Array.from(tris);
const size = 1024, steps = 112;
const x = new Float32Array(n), y = new Float32Array(n), z = new Float32Array(n);
const depth = new Float32Array(size*size);
const sky = new Float32Array(n), sum = new Float32Array(n);
const scale = size/5.9;
function sample(s) {
  // Orthographic views distributed over a Fibonacci sphere. Skip subpixel
  // occluders, such as individual hairs, but let them receive shadows.
  const phi=s*2.39996323, u=Math.cos(phi), v=Math.sin(phi);
  const h=1-(s+.5)*2/steps, q=Math.sqrt(1-h*h);
  const dx=q*u, dz=q*v;
  for(let i=0;i<n;i++) {
    const a=points[i*3], b=points[i*3+1]-1.66, c=points[i*3+2];
    x[i]=size/2+scale*(u*c-v*a);
    y[i]=size/2+scale*(q*b-h*(u*a+v*c));
    z[i]=dx*a+h*b+dz*c;
  }
  depth.fill(-20);
  // A soft blocker accounts for the mass of moving balls without
  // imprinting the outlines of a particular stack onto the metal.
  for(let j=0;j<size;j++){
    const t=((j-size/2)/scale)**2;
    if(t>1.085)continue;
    for(let i=0;i<size;i++){
      const d=1.085-t-((i-size/2)/scale)**2;
      if(d>0)depth[j*size+i]=Math.sqrt(d);
    }
  }
  for(let k=0;k<indices.length;k+=3) {
    const a=indices[k], b=indices[k+1], c=indices[k+2];
    const ax=x[a],ay=y[a],az=z[a];
    const bx=x[b]-ax, by=y[b]-ay, bz=z[b]-az;
    const cx=x[c]-ax, cy=y[c]-ay, cz=z[c]-az;
    const det=bx*cy-cx*by;
    if(Math.abs(det)<.47)continue;
    const left=Math.ceil(Math.min(ax,x[b],x[c])), right=Math.floor(Math.max(ax,x[b],x[c]));
    const low=Math.ceil(Math.min(ay,y[b],y[c])), high=Math.floor(Math.max(ay,y[b],y[c]));
    for(let j=low;j<=high;j++)for(let i=left;i<=right;i++){
      const u=((i-ax)*cy-(j-ay)*cx)/det;
      const v=((j-ay)*bx-(i-ax)*by)/det;
      if(u<0 || v<0 || u+v>1)continue;
      const p=size*j+i;
      depth[p]=Math.max(depth[p],az+u*bz+v*cz);
    }
  }
  for(let i=0;i<n;i++) {
    const cosine=dx*normals[i*3]+h*normals[i*3+1]+dz*normals[i*3+2];
    if(cosine<=0)continue;
    const weight=cosine*(.73+.27*h);
    sum[i]+=weight;
    const gap=depth[Math.round(y[i])*size+Math.round(x[i])]-z[i];
    const light=gap<.002+.0036/cosine ? 1 : .22*Math.min(1,gap);
    sky[i]+=weight*light;
  }
}
for(let s=0;s<steps;s++)sample(s);
// Quantize to six bits before compression. Store normalized bytes for
// the shader in exactly the same order as the material batches.
const light = Uint8Array.from(sky,(v,i)=>Math.round(Math.round(63*v/(sum[i]||1))*255/63));
const data = gzipSync(light,{level:9});
writeFileSync(process.argv[4] || 'assets/pit-shade.dat',data);
console.log(light.length+' vertices, '+data.length+' bytes');