// Load the Weave pilot only for this reward. Use the same self-contained
// glTF reader as Beachhardt and keep the physics independent of the pilot.
export async function loadPilot(T) {
  try {
    const count=9;
    const directory=new URL("./",import.meta.url);
    const signal=AbortSignal.timeout(18000);
    const parts=Array.from({length:count},async (_,i)=>{
      const url=new URL("pit-pilot-"+(i+1)+".dat?v=27",directory);
      const response=await fetch(url,{signal});
      if(!response.ok)throw Error("Pilot part "+(i+1)+" failed");
      return response.arrayBuffer();
    });
    const [loader,buffers]=await Promise.all([
      import("./loot/weave/loot-gltf.js"),Promise.all(parts)
    ]);
    const stream=new Blob(buffers).stream().pipeThrough(new DecompressionStream("gzip"));
    const data=await new Response(stream).arrayBuffer();
    const gltf=await new loader.GLTFLoader().parseAsync(data,directory.href);
    return seatPilot(T,gltf.scene);
  } catch(error) {
    // A missing model should still leave a complete, playable reward.
    console.info("Using the built-in Ballpit pilot.",error.message);
    return (await import("./ballpit-pilot.js?v=27")).makePilot;
  }
}

function seatPilot(T,model) {
  const pilot=new T.Group();
  pilot.name="Ballpit pilot";
  pilot.add(model);
  // Tripo exports this bust facing +X. Level the ring without tipping
  // the pilot's face upward. Keep the texture coordinates and tangents.
  const mesh=model.getObjectByProperty("isMesh",true);
  const g=mesh.geometry, {position,normal,tangent}=g.attributes;
  const angle=y=>-.076+.183*T.MathUtils.smoothstep(y,-.16,.145);
  const v=new T.Vector3(),axis=new T.Vector3(0,0,1);
  function incline(pt,a) {
    pt.y-=.056;
    pt.applyAxisAngle(axis,-a);
    pt.y+=.056;
    return pt;
  }
  for(let i=0;i<position.count;i++){
    const a=angle(position.getY(i));
    incline(v.fromBufferAttribute(position,i),a);
    position.setXYZ(i,v.x,v.y,v.z);
    for(const attr of [normal,tangent])if(attr) {
      v.fromBufferAttribute(attr,i).applyAxisAngle(axis,-a);
      attr.setXYZ(i,v.x,v.y,v.z);
    }
  }
  g.computeBoundingSphere();
  g.computeBoundingBox();
  pilot.rotation.y=-Math.PI/2;
  pilot.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(pilot,true);
  const size=bounds.getSize(new T.Vector3());
  if(!(size.y>0 && Number.isFinite(size.y)))throw Error("Invalid pilot dimensions");
  const center=bounds.getCenter(new T.Vector3());
  const width=1.135/size.x, height=.914/size.y, depth=1.07/size.z;
  pilot.scale.set(depth,height,width);
  pilot.position.set(-center.x*width,.051-bounds.min.y*height,-center.z*depth+.049);
  mesh.material.color.setRGB(.86,.76,.74);
  combCoat(T,mesh);

  // The scanned surface captures the roots but loses the loose ends.
  const whisker=new T.MeshStandardMaterial({color:0xffe6c6,emissive:0xffdfa0,
    emissiveIntensity:.31,roughness:.7});
  for(const s of [-1,1]) for(let i=0;i<5;i++){
    const t=i/4;
    const points=[
      [.167,.199+.046*t,.073],
      [.208,.201+.062*t,.155],
      [.224,.185+.105*t,.267],
      [.225-.022*t,.12+.213*t,.408+.045*Math.sin(i*9)]
    ].map(([x,y,z])=>incline(new T.Vector3(x,y,s*z),angle(.24)));
    const curve=new T.CatmullRomCurve3(points);
    const hair=new T.TubeGeometry(curve,12,.00136,5,false);
    const p=hair.attributes.position;
    for(let k=0;k<13;k++) {
      const mid=curve.getPointAt(k/12);
      for(let j=0;j<6;j++){
        const id=6*k+j;
        v.fromBufferAttribute(p,id).lerp(mid,k/14);
        p.setXYZ(id,v.x,v.y,v.z);
      }
    }
    mesh.add(new T.Mesh(hair,whisker));
  }
  return pilot;
}

// Short, tapered fibers grow from the textured surface. Sample the
// existing UVs at each root so the coat follows the original markings.
function combCoat(T,mesh) {
  const {position,normal,uv}=mesh.geometry.attributes;
  const idx=mesh.geometry.index.array;
  const xyz=[],norms=[],coords=[],tones=[];
  const point=new T.Vector3(),n=new T.Vector3(),v=new T.Vector3();
  const across=new T.Vector3(),dir=new T.Vector3();
  let seed=2171;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<71000;i++){
    const face=3*Math.floor(rand()*idx.length/3);
    let u=rand(),v1=rand(),a=0,b=0;
    if(u+v1>1){u=1-u;v1=1-v1;}
    point.setScalar(0);n.setScalar(0);
    for(let j=0;j<3;j++){
      const k=idx[face+j],weight=j===0?u:j===1?v1:1-u-v1;
      point.addScaledVector(v.fromBufferAttribute(position,k),weight);
      n.addScaledVector(v.fromBufferAttribute(normal,k),weight);
      a+=weight*uv.getX(k);b+=weight*uv.getY(k);
    }
    const {x,y,z}=point,w=Math.abs(z);
    if(y<-.174 || (y<.036 && (w>.24 || x>.167)) || (y>.275 && w>.202))continue;
    if(x>0 && ((w<.093 && y>.137) || (y>.223 && w<.17)))continue;
    const cheek=T.MathUtils.smoothstep(y,.028,.131)*(1-T.MathUtils.smoothstep(y,.166,.27));
    const front=T.MathUtils.smoothstep(x,-.25,.148);
    n.normalize();
    dir.set(-.37,-.98+.43*cheek,Math.tanh(16*z)*front*(.79+cheek));
    dir.addScaledVector(n,-dir.dot(n)).normalize();
    across.crossVectors(dir,n).normalize();
    dir.addScaledVector(across,(rand()-.5)*.49).addScaledVector(n,.23+.24*rand());
    const length=(.011+.021*cheek)*(.62+.78*rand());
    const width=.00058+.00095*rand(),gain=.57+.65*rand();
    for(let j=0;j<3;j++){
      v.copy(point).addScaledVector(across,j===0?-width:j===1?width:0);
      if(j===2)v.addScaledVector(dir,length);
      else v.addScaledVector(n,-.00015);
      xyz.push(v.x,v.y,v.z);
      v.copy(n).addScaledVector(across,(rand()-.5)*.21).normalize();
      norms.push(v.x,v.y,v.z);
      coords.push(a,b);
      const c=gain*(j===2?1.26:.87);
      tones.push(c,c,c);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute("normal",new T.Float32BufferAttribute(norms,3));
  geo.setAttribute("uv",new T.Float32BufferAttribute(coords,2));
  geo.setAttribute("color",new T.Float32BufferAttribute(tones,3));
  const coat=new T.MeshStandardMaterial({map:mesh.material.map,color:mesh.material.color,roughness:.9,vertexColors:true});
  coat.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace("#include <map_fragment>",`#include <map_fragment>
      if(diffuseColor.b>diffuseColor.r || diffuseColor.r<.19 || diffuseColor.g<.075)discard;`)
      .replace("#include <opaque_fragment>",`
        outgoingLight+=vec3(.93,.61,.29)*pow(1.-clamp(normal.z,0.,1.),3.)*smoothstep(-.8,.5,normal.y);
        #include <opaque_fragment>`);
  };
  mesh.add(new T.Mesh(geo,coat));
}
