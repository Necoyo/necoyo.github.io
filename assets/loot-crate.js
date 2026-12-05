/**
 * Rigid freight crate with a rear-hinged cap, sliding lock, and lift pistons.
 * The scene owns positioning, visibility, and the light outside the case.
 */
export function createCrate(THREE) {
  const group = new THREE.Group();
  group.name = 'Transit crate';
  const body = new THREE.Group();
  group.add(body);

  const material = (color, roughness, metalness) => (
    new THREE.MeshStandardMaterial({color,roughness,metalness})
  );
  const ivory = material(0xd0cec7,.49,.11);
  const ash = material(0x8795a4,.48,.33);
  const dark = material(0x6a6d6c,.43,.33);
  const bumper = material(0x3c474c,.59,.28);
  const seal = material(0x161b22,.88,.04);
  const rail = material(0x71819b,.39,.61);
  const brightRail = material(0x9ca5b0,.37,.47);
  const amber = material(0xdf8a34,.43,.36);
  const latchBlue = material(0x2785a7,.39,.33);
  const glow = new THREE.MeshStandardMaterial({
    color:0x50acbc, emissive:0x2698c8, emissiveIntensity:.42, metalness:.24, roughness:.37
  });
  const emitter = new THREE.MeshStandardMaterial({
    color:0x93d4e4, emissive:0x61d9fa, emissiveIntensity:.04, roughness:.37, metalness:.3
  });

  function corners(width,height,cut) {
    const x = width/2, y = height/2;
    return [[-x+cut,-y],[x-cut,-y],[x,-y+cut],[x,y-cut],[x-cut,y],[-x+cut,y],[-x,y-cut],[-x,-y+cut]];
  }

  function softenBevels(geometry) {
    const side=geometry.groups.find(group=>group.materialIndex===1);
    if (!side) return;
    const {position,normal}=geometry.attributes;
    const corners=new Map();
    for (let i=side.start;i<side.start+side.count;i++) {
      const key=[position.getX(i),position.getY(i),position.getZ(i)].map(value=>Math.round(value*1e5)).join(':');
      const copies=corners.get(key) ?? [];
      copies.push(i);
      corners.set(key,copies);
    }
    const from=new THREE.Vector3();
    const to=new THREE.Vector3();
    const sum=new THREE.Vector3();
    const original=normal.clone();
    for (const copies of corners.values()) {
      for (const i of copies) {
        from.fromBufferAttribute(original,i);
        sum.set(0,0,0);
        for (const j of copies) {
          to.fromBufferAttribute(original,j);
          if (from.dot(to)>.8) sum.add(to);
        }
        sum.normalize();
        normal.setXYZ(i,sum.x,sum.y,sum.z);
      }
    }
    normal.needsUpdate=true;
  }

  function octagon(radius,x,y) {
    return Array.from({length:8},(_,i) => {
      const angle=Math.PI*(i+.5)/4;
      return [x+radius*Math.cos(angle),y+radius*Math.sin(angle)];
    });
  }

  function beveled(parent,points,depth,radius,finish,x=0,y=0,z=0,taper=0,hole) {
    const shape = new THREE.Shape();
    points.forEach(([px,py],i) => i ? shape.lineTo(px,py) : shape.moveTo(px,py));
    shape.closePath();
    if (hole) {
      const path=new THREE.Path();
      hole.forEach(([px,py],i) => i ? path.lineTo(px,py) : path.moveTo(px,py));
      path.closePath();
      shape.holes.push(path);
    }
    const geometry = new THREE.ExtrudeGeometry(shape,{
      depth:depth-radius*2, bevelEnabled:true, bevelThickness:radius, bevelSize:radius,
      bevelSegments:5, steps:1
    });
    geometry.translate(0,0,radius);
    if (taper) {
      const positions=geometry.attributes.position;
      for (let i=0;i<positions.count;i++) {
        const scale=1-taper*positions.getZ(i)/depth;
        positions.setXY(i,positions.getX(i)*scale,positions.getY(i)*scale);
      }
      geometry.computeVertexNormals();
    }
    softenBevels(geometry);
    const mesh=new THREE.Mesh(geometry,finish);
    mesh.position.set(x,y,z);
    parent.add(mesh);
    return mesh;
  }

  function plate(parent,w,h,cut,depth,radius,finish,x,y,z) {
    return beveled(parent,corners(w,h,cut),depth,radius,finish,x,y,z);
  }

  function deck(parent,w,d,cut,height,radius,finish,y,x=0,z=0,taper=0,hole) {
    const item=beveled(parent,corners(w,d,cut),height,radius,finish,x,y,z,taper,hole);
    item.rotation.x=-Math.PI/2;
    return item;
  }

  function adjuster(parent,radius,length,finish,x,y,z) {
    const item=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,length,18),finish);
    item.position.set(x,y,z);
    parent.add(item);
    return item;
  }

  // The lower case is a continuous cast shell, interrupted by one service spine.
  deck(body,2.43,2.19,.14,.15,.042,bumper,0);
  deck(body,2.45,2.23,.135,.996,.087,dark,.058,0,0,-.016);
  deck(body,2.44,2.24,.146,.11,.031,bumper,1.003);
  deck(body,2.48,2.29,.135,.086,.027,seal,1.098);
  deck(body,2.16,1.99,.13,.051,.016,rail,1.135);
  deck(body,1.98,1.83,.13,.05,.02,bumper,1.162);
  deck(body,1.8,1.59,.14,.019,.005,emitter,1.209);
  const spill=new THREE.PointLight(0x6ad2f3,0,4.7,2);
  spill.position.y=1.29;
  body.add(spill);

  // Front panels leave most of the powder-coated wall visible.
  plate(body,.79,.799,.12,.042,.022,dark,-.687,.545,1.199);
  plate(body,.738,.799,.115,.042,.021,dark,.734,.545,1.199);
  const lockX=.086;
  plate(body,.575,.968,.109,.05,.023,bumper,lockX,.567,1.195);
  plate(body,.469,.934,.101,.066,.029,latchBlue,lockX,.585,1.225);
  plate(body,.289,.478,.057,.019,.008,bumper,lockX,.651,1.292);
  for (let i=0;i<3;i++) {
    plate(body,.179,.038,.015,.013,.005,glow,lockX,.505+.089*i,1.310);
  }
  plate(body,.258,.097,.03,.017,.007,latchBlue,lockX,.31,1.31);
  const bolt=new THREE.Group();
  body.add(bolt);
  bolt.position.set(lockX,.883,1.3);
  plate(bolt,.25,.22,.043,.041,.014,rail,0,.021,0);
  plate(bolt,.337,.112,.031,.062,.025,amber,0,0,.035);

  for (const sign of [-1,1]) {
    const side=new THREE.Group();
    side.rotation.y=sign*Math.PI/2;
    body.add(side);
    // Two recessed carry handles and the low diagonal reinforcement keep the case distinct.
    plate(side,.59,.274,.066,.029,.012,bumper,0,.722,1.303);
    for (const x of [-.22,.22]) {
      plate(side,.104,.18,.024,.044,.014,rail,x,.722,1.324);
    }
    plate(side,.43,.07,.021,.047,.015,brightRail,0,.676,1.359);
    if (sign===1) {
      beveled(side,[[-.82,-.074],[-.71,-.102],[.77,-.102],[.85,-.016],[.75,.058],[-.71,.058]],
        .027,.011,ash,0,.267,1.303);
    }
  }
  for (const x of [-.96,.97]) {
    plate(body,.12,.14,.026,.031,.011,rail,x,.181,1.222);
  }

  if (typeof document!=='undefined') {
    const stencil=document.createElement('canvas');
    stencil.width=256;
    stencil.height=96;
    const ctx=stencil.getContext('2d');
    ctx.fillStyle='#748795';
    ctx.font='bold 34px monospace';
    ctx.fillText('NC  17',9,39);
    ctx.font='17px monospace';
    ctx.fillText('SEALED CARGO',10,66);
    for (let i=0;i<7;i++) ctx.fillRect(165+i*11,14,i%3 ? 5 : 8,56);
    const texture=new THREE.CanvasTexture(stencil);
    texture.colorSpace=THREE.SRGBColorSpace;
    body.userData.stencil=new THREE.MeshBasicMaterial({map:texture,transparent:true,opacity:.81,depthWrite:false});
  }

  const cap=new THREE.Group();
  cap.position.set(0,1.159,-1.153);
  body.add(cap);
  const capZ=1.153;
  const insetX=-.22;
  const insetZ=-.205;
  const capHeight=.71;
  const cutout=octagon(.43,insetX,-insetZ);
  deck(cap,2.49,2.306,.16,.09,.028,ash,.013,0,capZ);
  deck(cap,2.50,2.30,.145,capHeight,.093,ivory,.035,0,capZ,.046,cutout);
  const inset=new THREE.Group();
  inset.position.set(insetX,0,capZ+insetZ*.954);
  cap.add(inset);
  function insetPlate(radius,y,height,finish) {
    const piece=beveled(inset,octagon(radius,0,0),height,.009,finish,0,y,0);
    piece.rotation.x=-Math.PI/2;
  }
  insetPlate(.436,.684,.043,rail);
  insetPlate(.351,.722,.047,charcoalForInset());
  insetPlate(.249,.760,.026,ash);
  function charcoalForInset() {
    return material(0x394349,.54,.38);
  }
  for (const [x,z] of [[-.277,.205],[.264,-.172],[.215,.264]]) {
    deck(inset,.09,.075,.025,.02,.006,seal,.758,x,z);
  }
  const brace=beveled(cap,[[-.398,-.053],[-.303,-.087],[.398,-.087],[.426,.009],[.364,.069],[-.378,.069]],
    .026,.008,ash,.741,.741,.847);
  brace.rotation.set(-Math.PI/2,0,-.96);
  const frontTab=plate(cap,.24,.084,.033,.019,.007,ash,-.65,.258,2.354);
  frontTab.rotation.z=-.16;
  if (body.userData.stencil) {
    const decal=new THREE.Mesh(new THREE.PlaneGeometry(.35,.131),body.userData.stencil);
    decal.position.set(.843,.286,2.385);
    cap.add(decal);
  }
  const struts=[-.94,.94].map(x=>({
    from:new THREE.Vector3(x,1.135,-.82),
    socket:new THREE.Vector3(x,.049,.89),
    housing:adjuster(body,.059,1,bumper,0,0,0),
    piston:adjuster(body,.029,1,brightRail,0,0,0)
  }));
  const up=new THREE.Vector3(0,1,0);
  const endpoint=new THREE.Vector3();
  const direction=new THREE.Vector3();

  function animate(seconds,progress,legendary=false) {
    const t=THREE.MathUtils.clamp(progress,0,1);
    const smooth=THREE.MathUtils.smoothstep;
    const pressure=smooth(t,.06,.65);
    const unlock=smooth(t,.20,.40);
    const snap=smooth(t,.59,.85);
    const ringdown=Math.sin(Math.PI*smooth(t,.59,.91));
    const shake=Math.sin(t*84)*pressure*(1-snap);
    body.rotation.z=shake*.031;
    body.rotation.x=-shake*.021;
    body.position.y=Math.abs(shake)*.023+ringdown*.13;
    bolt.position.y=.883-unlock*.126;
    bolt.position.z=1.3+Math.sin(Math.PI*unlock)*.034;
    bolt.rotation.x=unlock*.32;

    const lift=smooth(t,.42,.615);
    const swing=smooth(t,.59,.85);
    const over=Math.sin(Math.PI*smooth(t,.77,.99))*.10;
    cap.rotation.x=-(lift*.065+swing*1.24+over);
    cap.position.z=-1.153-swing*.092;
    cap.position.y=1.159+lift*.071;
    inset.position.y=lift*.055;
    cap.updateMatrix();
    for (const {from,socket,housing,piston} of struts) {
      endpoint.copy(socket).applyMatrix4(cap.matrix);
      direction.subVectors(endpoint,from);
      const length=direction.length();
      piston.position.copy(from).lerp(endpoint,.5);
      piston.quaternion.setFromUnitVectors(up,direction.normalize());
      piston.scale.y=length;
      housing.position.copy(from).lerp(endpoint,.25);
      housing.quaternion.copy(piston.quaternion);
      housing.scale.y=length*.55;
    }
    const color=legendary ? 0xffb348 : 0x66ccf4;
    const pulse=.95+.05*Math.sin(seconds*4);
    glow.emissiveIntensity=.33*pulse+.67*pressure+ringdown*.8;
    emitter.emissive.setHex(color);
    emitter.emissiveIntensity=.01+pressure*1.15+ringdown*4.3;
    spill.color.setHex(color);
    spill.intensity=pressure*.65+ringdown*7;
  }

  animate(0,0);
  return {group,animate};
}
