/**
 * A four-petal cargo vault built from beveled metal sections. The scene
 * supplies lighting and moves the returned group as a single object.
 */
export function createCrate(THREE) {
  const group = new THREE.Group();
  group.name = 'Four-petal cargo vault';
  const frame = new THREE.Group();
  group.add(frame);

  const material = (color, roughness, metalness) => (
    new THREE.MeshStandardMaterial({ color, roughness, metalness })
  );
  const charcoal = material(0x252e39, .53, .42);
  const graphite = material(0x414b59, .46, .54);
  const armor = material(0x536879, .4, .54);
  const trim = material(0x849bac, .32, .67);
  const ceramic = material(0xb9c2c3, .46, .23);
  const gasket = material(0x131b24, .81, .11);
  const bronze = material(0x965129, .43, .52);
  const amber = material(0xefaa55, .37, .31);
  const energy = new THREE.MeshStandardMaterial({
    color:0x538dab, roughness:.37, metalness:.26,
    emissive:0x1999db, emissiveIntensity:.42
  });
  const lens = new THREE.MeshStandardMaterial({
    color:0xc2ecf4, roughness:.32, metalness:.28,
    emissive:0x44bde7, emissiveIntensity:.55
  });
  const containment = material(0x4c676d, .62, .52);
  const pistonAxis = new THREE.Vector3(0,1,0);
  const anchor = new THREE.Vector3();
  const aim = new THREE.Vector3();

  function shape(points) {
    const result = new THREE.Shape();
    points.forEach(([x,y],i) => i ? result.lineTo(x,y) : result.moveTo(x,y));
    result.closePath();
    return result;
  }

  function cutCorner(width,height,cut) {
    const x = width/2, y = height/2;
    return [
      [-x+cut,-y],[x-cut,-y],[x,-y+cut],[x,y-cut],
      [x-cut,y],[-x+cut,y],[-x,y-cut],[-x,-y+cut]
    ];
  }

  function solid(parent, geometry, material, x=0, y=0, z=0) {
    const mesh = new THREE.Mesh(geometry,material);
    mesh.position.set(x,y,z);
    parent.add(mesh);
    return mesh;
  }

  function plate(parent, points, depth, bevel, finish, x=0,y=0,z=0,taper=0) {
    const geometry = new THREE.ExtrudeGeometry(shape(points),{
      depth:depth-bevel*2, bevelEnabled:true, bevelThickness:bevel, bevelSize:bevel,
      bevelSegments:3, steps:1
    });
    geometry.translate(0,0,bevel);
    if (taper) {
      const positions = geometry.attributes.position;
      for (let i=0;i<positions.count;i++) {
        const scale = 1 - taper * positions.getZ(i) / depth;
        positions.setXY(i,positions.getX(i)*scale,positions.getY(i)*scale);
      }
      geometry.computeVertexNormals();
    }
    return solid(parent,geometry,finish,x,y,z);
  }

  function tier(parent, width, length, cut, height, bevel, finish, y, x=0,z=0,taper=0) {
    const item = plate(parent,cutCorner(width,length,cut),height,bevel,finish,x,y,z,taper);
    item.rotation.x = -Math.PI/2;
    return item;
  }

  function cylinder(parent, top, bottom, height, finish, x,y,z,segments=40) {
    return solid(parent,new THREE.CylinderGeometry(top,bottom,height,segments),finish,x,y,z);
  }

  function ring(parent, radius, width, finish, y) {
    const band = solid(parent,new THREE.TorusGeometry(radius,width,12,56),finish,0,y,0);
    band.rotation.x = -Math.PI/2;
    return band;
  }

  function label(parent,text,x,y,z) {
    if (typeof document === 'undefined') return;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 96;
    const pen = canvas.getContext('2d');
    pen.fillStyle = '#a4bfcb';
    pen.font = 'bold 34px monospace';
    pen.fillText(text,14,39);
    pen.fillStyle = '#71a2b9';
    pen.font = '19px monospace';
    pen.fillText('SEALED',16,68);
    for (let i=0;i<8;i++) pen.fillRect(162+i*9,13,i%3 ? 4 : 7,53);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    solid(parent,new THREE.PlaneGeometry(.5,.188),new THREE.MeshBasicMaterial({
      map,color:0xabc0cf,transparent:true,opacity:.85,depthWrite:false
    }),x,y,z);
  }

  // A true octagonal shell, with a slim dark toe and a beefy metal belt.
  tier(frame,2.18,1.92,.38,.14,.026,gasket,.018);
  tier(frame,2.36,2.10,.42,.18,.044,charcoal,.09);
  tier(frame,2.38,2.12,.42,.12,.038,trim,.235);
  tier(frame,2.40,2.13,.42,.95,.055,graphite,.27,0,0,.026);
  tier(frame,2.31,2.06,.39,.12,.04,charcoal,1.16);
  tier(frame,2.25,2.0,.38,.065,.022,gasket,1.265);

  const lock = new THREE.Group();
  frame.add(lock);
  lock.position.set(0,.82,1.072);
  plate(lock,cutCorner(.6,.64,.105),.07,.017,charcoal);
  const lockingPins = new THREE.Group();
  lock.add(lockingPins);
  for (const x of [-.187,.187]) {
    plate(lock,cutCorner(.083,.54,.026),.043,.014,trim,x,0,.064);
    plate(lockingPins,cutCorner(.062,.21,.019),.044,.012,bronze,x,.142,.089);
  }
  plate(lockingPins,[[-.155,-.049],[.135,-.049],[.17,-.015],[.17,.048],[-.12,.048],[-.155,.017]],.066,.017,amber,0,.12,.095);
  plate(lock,cutCorner(.165,.23,.041),.018,.006,energy,0,-.116,.069);
  for (let i=0;i<4;i++) {
    plate(lock,cutCorner(.112,.014,.006),.008,.003,gasket,0,-.197+i*.049,.089);
  }

  // Four painted armor cheeks, with darker isolation around the metal joints.
  for (let i=0;i<4;i++) {
    const face = new THREE.Group();
    face.rotation.y = Math.PI*i/2;
    frame.add(face);
    const width = i % 2 ? .56 : .62;
    const radius = i % 2 ? 1.2 : 1.067;
    for (const sign of [-1,1]) {
      const x = sign*(width*.53+.31);
      const cheek = [
        [-.29,-.29],[.19,-.29],[.30,-.14],[.30,.26],[.18,.34],[-.20,.34],[-.29,.19]
      ].map(([u,v]) => [sign*u*(width/.62),v]);
      plate(face,cheek,.082,.022,charcoal,x,.776,radius);
      const painted = cheek.map(([u,v]) => [u*.87,v*.91]);
      plate(face,painted,.053,.021,armor,x,.789,radius+.071,.08);
      plate(face,cutCorner(.21,.045,.013),.018,.007,trim,x,.548,radius+.127);
      const screw = cylinder(face,.026,.026,.014,gasket,x+sign*.17,.98,radius+.132,12);
      screw.rotation.x = Math.PI/2;
    }
    if (i !== 0) {
      for (let slot=0;slot<3;slot++) {
        plate(face,cutCorner(.27,.036,.012),.025,.009,charcoal,0,.612+slot*.082,radius+.031);
      }
      label(face,'NC-07',0,.958,radius+.063);
    }
  }
  for (let i=0;i<4;i++) {
    const corner = new THREE.Group();
    corner.rotation.y = (i+.5)*Math.PI/2;
    frame.add(corner);
    const skirt = [[-.105,-.44],[.105,-.44],[.164,-.26],[.125,.36],[.05,.51],[-.08,.51],[-.16,.33],[-.16,-.26]];
    plate(corner,skirt,.075,.025,trim,0,.687,1.32);
    plate(corner,cutCorner(.071,.49,.027),.023,.008,graphite,0,.72,1.397);
    plate(corner,cutCorner(.026,.11,.008),.013,.005,energy,0,.973,1.429);
  }

  // The pressurized center pod extends when the four ceramic doors retract.
  cylinder(frame,.493,.54,.112,charcoal,0,1.324,0,24);
  cylinder(frame,.44,.49,.082,trim,0,1.405,0,24);
  ring(frame,.412,.018,gasket,1.46);
  const guideColumn = cylinder(frame,.124,.167,1,graphite,0,1.462,0,14);
  const guideSleeve = cylinder(frame,.177,.198,.17,trim,0,1.48,0,14);
  const pod = new THREE.Group();
  pod.position.y = 1.418;
  frame.add(pod);
  cylinder(pod,.28,.35,.28,containment,0,.143,0,28);
  for (const y of [.033,.10,.176]) ring(pod,.298,.012,energy,y);
  cylinder(pod,.32,.28,.079,charcoal,0,.301,0,24);
  ring(pod,.287,.026,trim,.345);
  ring(pod,.247,.017,energy,.354);
  cylinder(pod,.222,.238,.047,lens,0,.346,0,40);
  const rotor = new THREE.Group();
  pod.add(rotor);
  for (let i=0;i<6;i++) {
    const sector = new THREE.Group();
    sector.rotation.y = Math.PI*i/3;
    rotor.add(sector);
    tier(sector,.075,.128,.021,.027,.009,graphite,.362,0,.171);
  }
  const spill = new THREE.PointLight(0x62c5fa,.55,4,2);
  spill.position.y = .34;
  pod.add(spill);

  const doors = Array.from({length:4},(_,i) => {
    const rail = new THREE.Group();
    rail.rotation.y = Math.PI*i/2;
    frame.add(rail);
    const door = new THREE.Group();
    door.position.set(0,1.32,.93);
    rail.add(door);
    // Broad outer edges and a narrow inner recess create a distinct radial silhouette.
    const profile = [
      [-.48,-.205],[-.83,-.013],[-.63,.163],[-.535,.23],
      [.535,.23],[.63,.163],[.83,-.013],[.48,-.205],
      [.283,-.464],[.204,-.514],[-.204,-.514],[-.283,-.464]
    ].map(([x,z]) => [x,-z]);
    const rubber = plate(door,profile,.105,.032,gasket);
    rubber.rotation.x = -Math.PI/2;
    const panel = plate(door,profile,.377,.067,ceramic,0,.075,0,.105);
    panel.rotation.x = -Math.PI/2;
    const contour = profile.map(([x,z]) => [x*.81,z*.91]);
    const shoulder = plate(door,contour,.052,.022,ceramic,0,.401);
    shoulder.rotation.x = -Math.PI/2;
    const lightStrip = [
      [-.392,-.075],[-.27,-.129],[.27,-.129],[.392,-.075],[.35,-.056],[-.35,-.056]
    ];
    const slot = plate(door,lightStrip,.017,.007,graphite,0,.455);
    slot.rotation.x = -Math.PI/2;
    const railGlow = plate(door,lightStrip.map(([x,z])=>[x*.9,z*.87]),.014,.005,energy,0,.466);
    railGlow.rotation.x = -Math.PI/2;
    for (const x of [-.412,.412]) {
      tier(door,.095,.105,.025,.023,.009,trim,.442,x,.011);
      tier(door,.036,.022,.006,.014,.004,charcoal,.465,x,.014);
    }
    const pad = [[-.17,-.077],[.16,-.077],[.19,-.03],[.19,.06],[-.19,.06],[-.19,-.034]];
    plate(door,pad,.035,.01,trim,0,.265,.146);
    plate(door,cutCorner(.15,.024,.008),.011,.004,graphite,0,.272,.184);
    const hinge = cylinder(rail,.065,.065,.57,charcoal,0,1.367,1.071,16);
    hinge.rotation.z = Math.PI/2;
    const arms = [-.257,.257].map(x => ({
      base:new THREE.Vector3(x,1.34,.73),
      socket:new THREE.Vector3(x,.052,-.09),
      sleeve:cylinder(rail,.047,.052,1,graphite,0,0,0,12),
      piston:cylinder(rail,.028,.028,1,trim,0,0,0,12)
    }));
    return {door,arms};
  });

  function animate(seconds, progress, legendary = false) {
    const t = THREE.MathUtils.clamp(progress,0,1);
    const smooth = THREE.MathUtils.smoothstep;
    const primed = smooth(t,.06,.49);
    const unlatch = smooth(t,.17,.37);
    const charge = smooth(t,.29,.69);
    const release = smooth(t,.62,.86);
    const recoil = Math.sin(Math.PI * smooth(t,.60,.92));
    const vibration = Math.sin(t*90)*primed*(1-release);
    frame.rotation.z = vibration*.031;
    frame.rotation.x = -vibration*.017;
    frame.position.y = Math.abs(vibration*.035) + recoil*.11;
    lockingPins.position.y = -unlatch*.16;
    lockingPins.position.z = Math.sin(unlatch*Math.PI)*.06;
    lockingPins.rotation.x = -.52*unlatch;

    doors.forEach(({door,arms},i) => {
      const offset = (i%2)*.034;
      const crack = smooth(t,.43+offset,.63+offset);
      const swing = smooth(t,.60+offset,.86+offset);
      const bounce = Math.sin(Math.PI*smooth(t,.72+offset,.97))*.075;
      door.position.z = .93 + crack*.105 + swing*.24;
      door.position.y = 1.32 + crack*.067 + swing*.12;
      door.rotation.x = crack*.062 + swing*1.16 + bounce;
      door.updateMatrix();
      for (const {base,socket,sleeve,piston} of arms) {
        anchor.copy(socket).applyMatrix4(door.matrix);
        aim.subVectors(anchor,base);
        const distance = aim.length();
        piston.position.copy(base).lerp(anchor,.54);
        piston.quaternion.setFromUnitVectors(pistonAxis,aim.normalize());
        piston.scale.y = distance;
        sleeve.position.copy(base).lerp(anchor,.29);
        sleeve.quaternion.copy(piston.quaternion);
        sleeve.scale.y = distance*.59;
      }
    });
    pod.position.y = 1.418 + charge*.11 + release*.41;
    const tower = Math.max(.03,pod.position.y-1.42);
    guideColumn.position.y = 1.445 + tower/2;
    guideColumn.scale.y = tower;
    guideSleeve.position.y = 1.45 + tower*.45;
    rotor.rotation.y = -seconds*.42 - charge*1.83;
    const color = legendary ? 0xffb946 : 0x45baff;
    const pulse = .9 + .1*Math.sin(seconds*4);
    energy.emissive.setHex(color);
    energy.emissiveIntensity = .38*pulse + charge*.51 + recoil*1.5;
    lens.emissive.setHex(color);
    lens.emissiveIntensity = .69*pulse + charge*1.4 + recoil*4.8;
    amber.emissiveIntensity = .09 + primed*.4*(1-release);
    spill.color.setHex(color);
    spill.intensity = .55 + charge*1.2 + recoil*4.5;
  }

  animate(0,0);
  return { group,animate };
}
