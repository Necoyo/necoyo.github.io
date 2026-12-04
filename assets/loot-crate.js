/**
 * Rigid freight crate with a two-part lid, sliding locks, and lift pistons.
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
  const ivory = material(0xc5c8c3,.58,.14);
  const ash = material(0x758594,.51,.31);
  const dark = material(0x474e54,.54,.42);
  const bumper = material(0x282e35,.66,.23);
  const seal = material(0x161b22,.88,.04);
  const rail = material(0x71819b,.39,.61);
  const brightRail = material(0x9ca5b0,.37,.47);
  const amber = material(0xb87939,.43,.48);
  const latchBlue = material(0x20728e,.42,.49);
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

  function beveled(parent,points,depth,radius,finish,x=0,y=0,z=0,taper=0) {
    const shape = new THREE.Shape();
    points.forEach(([px,py],i) => i ? shape.lineTo(px,py) : shape.moveTo(px,py));
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape,{
      depth:depth-radius*2, bevelEnabled:true, bevelThickness:radius, bevelSize:radius,
      bevelSegments:4, steps:1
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
    const mesh=new THREE.Mesh(geometry,finish);
    mesh.position.set(x,y,z);
    parent.add(mesh);
    return mesh;
  }

  function plate(parent,w,h,cut,depth,radius,finish,x,y,z) {
    return beveled(parent,corners(w,h,cut),depth,radius,finish,x,y,z);
  }

  function deck(parent,w,d,cut,height,radius,finish,y,x=0,z=0,taper=0) {
    const item=beveled(parent,corners(w,d,cut),height,radius,finish,x,y,z,taper);
    item.rotation.x=-Math.PI/2;
    return item;
  }

  function adjuster(parent,radius,length,finish,x,y,z) {
    const item=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,length,18),finish);
    item.position.set(x,y,z);
    parent.add(item);
    return item;
  }

  // The straight sides, black seam and tall, matte lid give the case its silhouette.
  deck(body,2.4,2.20,.135,.16,.045,bumper,.0);
  deck(body,2.46,2.26,.15,.78,.062,dark,.106,0,0,-.021);
  deck(body,2.45,2.25,.14,.12,.038,bumper,.842);
  deck(body,2.39,2.21,.145,.095,.025,seal,.933);
  deck(body,2.19,2.012,.115,.067,.018,rail,.983);
  deck(body,1.98,1.83,.13,.057,.024,bumper,1.017);
  deck(body,1.82,1.60,.14,.019,.005,emitter,1.066);
  const spill=new THREE.PointLight(0x6ad2f3,0,4.7,2);
  spill.position.y=1.18;
  body.add(spill);

  // Front panels leave most of the powder-coated wall visible.
  plate(body,.91,.56,.11,.041,.018,dark,-.607,.47,1.17);
  plate(body,.92,.56,.11,.043,.018,dark,.598,.47,1.17);
  const lockX=-.087;
  plate(body,.322,.665,.072,.054,.021,latchBlue,lockX,.553,1.19);
  plate(body,.206,.478,.045,.02,.008,bumper,lockX,.544,1.242);
  for (let i=0;i<3;i++) {
    plate(body,.119,.022,.01,.01,.004,glow,lockX,.383+.072*i,1.261);
  }
  const bolt=new THREE.Group();
  body.add(bolt);
  bolt.position.set(lockX,.717,1.244);
  plate(bolt,.181,.22,.043,.047,.013,rail,0,.031,0);
  plate(bolt,.267,.098,.033,.052,.016,amber,0,0,.038);

  for (const sign of [-1,1]) {
    const side=new THREE.Group();
    side.rotation.y=sign*Math.PI/2;
    body.add(side);
    // Two recessed carry handles and the low diagonal reinforcement keep the case distinct.
    plate(side,.59,.274,.066,.029,.012,bumper,0,.603,1.264);
    for (const x of [-.22,.22]) {
      plate(side,.104,.18,.024,.044,.014,rail,x,.603,1.283);
    }
    plate(side,.43,.07,.021,.047,.015,brightRail,0,.557,1.315);
    if (sign===1) {
      beveled(side,[[-.82,-.074],[-.71,-.102],[.77,-.102],[.85,-.016],[.75,.058],[-.71,.058]],
        .029,.011,ash,0,.258,1.26);
    }
  }
  for (const x of [-.96,.97]) {
    plate(body,.12,.14,.026,.031,.011,rail,x,.181,1.18);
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

  const lids=[-1,1].map(sign=>{
    const hinge=new THREE.Group();
    hinge.position.set(sign*1.17,1.016,0);
    body.add(hinge);
    const width=sign===1 ? 1.18 : 1.26;
    const center=-sign*(sign===1 ? .508 : .563);
    deck(hinge,width,2.262,.125,.11,.036,ash,.012,center);
    deck(hinge,width,2.235,.133,.698,.106,ivory,.062,center,0,.141);
    if (sign===1) {
      // The brace is cropped to this half and follows the slab on release.
      const brace=beveled(hinge,[[-.22,-.79],[-.12,-.79],[.30,.72],[.23,.79],[.15,.72],[-.24,-.71]],
        .025,.007,ash,center,.759);
      brace.rotation.x=-Math.PI/2;
      if (body.userData.stencil) {
        const decal=new THREE.Mesh(new THREE.PlaneGeometry(.31,.116),body.userData.stencil);
        decal.rotation.x=-Math.PI/2;
        decal.position.set(center-.168,.763,.503);
        hinge.add(decal);
      }
    }
    const latch=new THREE.Group();
    hinge.add(latch);
    latch.position.set(center,.219,1.09);
    plate(latch,.102,.164,.024,.022,.007,brightRail,0,0,0);
    const struts=[-.65,.65].map(z=>({
      from:new THREE.Vector3(sign*.91,.963,z),
      socket:new THREE.Vector3(-sign*.32,.029,z),
      housing:adjuster(body,.055,1,bumper,0,0,0),
      piston:adjuster(body,.025,1,brightRail,0,0,0)
    }));
    return {hinge,sign,struts};
  });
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
    bolt.position.y=.717-unlock*.136;
    bolt.position.z=1.244+Math.sin(Math.PI*unlock)*.034;
    bolt.rotation.x=unlock*.32;

    for (const {hinge,sign,struts} of lids) {
      const lag=sign>0 ? .032 : 0;
      const lift=smooth(t,.43+lag,.62+lag);
      const swing=smooth(t,.58+lag,.85+lag);
      const overshoot=Math.sin(Math.PI*smooth(t,.77+lag,.99))*.102;
      hinge.rotation.z=-sign*(lift*.085+swing*1.255+overshoot);
      hinge.position.x=sign*(1.17+lift*.057+swing*.15);
      hinge.position.y=1.016+lift*.079+swing*.125;
      hinge.updateMatrix();
      for (const {from,socket,housing,piston} of struts) {
        endpoint.copy(socket).applyMatrix4(hinge.matrix);
        direction.subVectors(endpoint,from);
        const length=direction.length();
        piston.position.copy(from).lerp(endpoint,.5);
        piston.quaternion.setFromUnitVectors(up,direction.normalize());
        piston.scale.y=length;
        housing.position.copy(from).lerp(endpoint,.25);
        housing.quaternion.copy(piston.quaternion);
        housing.scale.y=length*.55;
      }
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
