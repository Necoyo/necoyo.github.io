// Four independent shell panels, the sliding catches and a telescoping magazine.
import { impactAt, unlockAt, releaseAt } from "./loot-motion.js?v=23";

export function createCrate(THREE) {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const material = (color,roughness=.43,metalness=.3) =>
    new THREE.MeshStandardMaterial({color,roughness,metalness});
  const ivory = material(0xf7fbff,.35,.08);
  const dark = material(0x7d7e78,.49,.3);
  const bumper = material(0x364253,.45,.5);
  const seal = material(0x172334,.71,.12);
  const rail = material(0x748598,.34,.62);
  const silver = material(0xcfd7df,.25,.7);
  const amber = material(0xfc8709,.38,.21);
  const blue = material(0x559ac0,.4,.32);
  const ribs = material(0x6399c6,.4,.34);
  const recess = material(0x295984,.38,.28);
  const well = material(0x46525b,.22,.46);
  const shine = material(0x515e69,.28,.22);
  const smooth = THREE.MathUtils.smoothstep;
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
      bevelSegments:3, steps:1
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


  function ring(parent,r,h,y,finish) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,56),finish);
    mesh.position.y=y;
    parent.add(mesh);
    return mesh;
  }

  deck(body,2.4,2.4,.125,.129,.036,bumper,0);
  const hull=deck(body,2.414,2.414,.134,1.254,.064,dark,.034);
  deck(body,2.46,2.46,.133,.079,.023,rail,1.221);
  deck(body,2.38,2.38,.118,.092,.02,seal,1.285);
  deck(body,1.746,1.746,.251,.117,.032,rail,1.32);
  ring(body,.851,.346,1.557,bumper);
  ring(body,.786,.222,1.811,rail);
  ring(body,.703,.156,1.988,well);

  // Light contact shading along the chassis and underneath the shell lips.
  function powderCoat(part,depth,base,top) {
    const attr=part.geometry.attributes.position;
    const colors=new THREE.BufferAttribute(new Float32Array(attr.count*3),3);
    for(let i=0;i<attr.count;i++) {
      const t=attr.getZ(i)/depth;
      const x=attr.getX(i);
      const bounce=.5+.5*Math.cos(x*2.7+t*.85);
      const value=base+(top-base)*t+.12*bounce;
      colors.setXYZ(i,value,value,value+.034);
    }
    part.geometry.setAttribute("color",colors);
    part.material=part.material.clone();
    part.material.vertexColors=true;
  }
  powderCoat(hull,1.254,.57,.99);

  // The cut-out follows the outside of the circular pressure chamber.
  const wedge=[[-1.077,-1.273],[1.077,-1.273],[1.131,-1.206],[1.131,-1.194]];
  for(let i=0;i<=16;i++) {
    const a=.714-i*1.428/16;
    wedge.push([.694*Math.sin(a),-.694*Math.cos(a)]);
  }
  wedge.push([-1.131,-1.194],[-1.131,-1.206]);
  const stencil=document.createElement("canvas");
  stencil.width=256;
  stencil.height=96;
  const ctx=stencil.getContext("2d");
  ctx.fillStyle="#32414d";
  for(let i=0;i<32;i++) ctx.fillRect(6+7*i,7,2+((i*13)%5),30);
  ctx.font="bold 44px monospace";
  ctx.fillText("02",170,82);
  const label=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(stencil),transparent:true,opacity:.76,depthWrite:false});
  const locks=[];
  for(let i=0;i<4;i++){
    const wall=new THREE.Group();
    wall.rotation.y=i*Math.PI/2;
    body.add(wall);
    // Inset blue tracks are repeated on all four faces.
    plate(wall,.685,1.176,.092,.038,.017,bumper,0,.645,1.265);
    plate(wall,.602,1.113,.079,.052,.021,blue,0,.635,1.292);
    plate(wall,.465,.658,.048,.032,.011,recess,0,.772,1.341);
    for(let j=0;j<4;j++) plate(wall,.381,.064,.017,.024,.009,ribs,0,.531+j*.135,1.37);
    plate(wall,.244,.034,.011,.021,.006,ribs,0,.32,1.34);
    for(const dir of [-1,1]) {
      plate(wall,.066,.07,.025,.023,.008,bumper,dir*.527,.206,1.269);
      plate(wall,.036,.034,.011,.017,.005,silver,dir*.527,.206,1.288);
    }
    const foot=new THREE.Group();
    foot.rotation.y=-Math.PI/4;
    wall.add(foot);
    plate(foot,.189,.248,.041,.046,.017,bumper,0,.174,1.648);
    plate(foot,.127,.143,.024,.031,.011,rail,0,.157,1.694);
    const bolt=new THREE.Group();
    wall.add(bolt);
    plate(bolt,.462,.184,.023,.048,.016,rail,0,0,0);
    plate(bolt,.505,.127,.021,.073,.018,amber,0,.013,.047);
    plate(bolt,.315,.014,.004,.012,.003,ivory,0,.046,.12);

    const jaw=new THREE.Group();
    wall.add(jaw);
    const shell=beveled(jaw,wedge,1.023,.041,ivory,0,0,0,.056);
    shell.rotation.x=-Math.PI/2;
    powderCoat(shell,1.023,.77,1.36);
    const liner=beveled(jaw,wedge,.057,.012,rail,0,-.045,0);
    liner.rotation.x=-Math.PI/2;
    const decal=new THREE.Mesh(new THREE.PlaneGeometry(.398,.148),label);
    decal.rotation.x=-.072;
    decal.position.set(.779,.804,1.266);
    if(i===0) jaw.add(decal);
    for(const dir of [-1,1]) {
      const notch=plate(jaw,.022,.104,.006,.014,.004,rail,dir*.41,.105,1.303);
      notch.rotation.z=-dir*.58;
    }
    // Guides are fixed to the chassis, exposed as the shell descends.
    const rib=new THREE.Group();
    rib.rotation.y=-Math.PI/4;
    wall.add(rib);
    deck(rib,.156,.756,.029,.903,.021,bumper,1.374,0,.967);
    deck(rib,.134,.818,.018,.062,.015,silver,2.26,0,.956);
    deck(rib,.088,.355,.015,.059,.011,rail,2.328,0,1.067);
    locks.push({jaw,bolt});
  }

  const magazine=new THREE.Group();
  body.add(magazine);
  ring(magazine,.616,.68,-.301,well);
  for(let i=0;i<4;i++){
    const y=-.562+i*.152;
    ring(magazine,.632,.063,y,shine);
    ring(magazine,.644,.078,y+.064,silver);
  }
  ring(magazine,.662,.093,.017,bumper);
  ring(magazine,.646,.085,.066,silver);
  
  ring(magazine,.465,.026,.133,shine);
  ring(magazine,.559,.034,.105,bumper);
  ring(magazine,.542,.015,.128,silver);
  for (let i=0;i<16;i++) {
    const tooth=new THREE.Mesh(new THREE.BoxGeometry(.074,.042,.063),bumper);
    const a=2*Math.PI*i/16;
    tooth.position.set(.639*Math.sin(a),.067,.639*Math.cos(a));
    tooth.rotation.y=a;
    magazine.add(tooth);
  }

  function animate(t,color) {
    const age=t-impactAt;
    const falling=age<0 && t>=0;
    const squash=age<0 ? 0 : Math.sin(age*48)*Math.exp(-age*18);
    const drop=falling ? 5.8*(1-(t/impactAt)**2) : 0;
    group.position.y=drop+(age>=0 ? .096*Math.abs(Math.sin(age*31))*Math.exp(-age*12):0);
    group.scale.set(1+.076*squash,1-.34*squash+(falling ? .18:0),1+.076*squash);
    const unlock=smooth(t,unlockAt,1.42);
    const lift=smooth(t,1.33,1.95);
    const burst=smooth(t,releaseAt,releaseAt+.16);
    const power=smooth(t,unlockAt,1.23);
    body.rotation.y=.013*Math.sin(73*t)*smooth(t,1.08,1.68)*(1-burst);
    for(const [i,{jaw,bolt}] of locks.entries()){
      const travel=smooth(t,1.71+(.053*i),1.95+.054*i);
      bolt.position.set(0,1.127-.48*smooth(t,.972,1.87),1.38);
      jaw.position.z=.234*unlock+.108*travel+.174*burst;
      jaw.position.y=1.347+.037*unlock-.541*travel-.19*burst;
    }
    magazine.position.y=2.225+.179*lift+.258*burst;
    shine.emissive.setHex(color);
    shine.emissiveIntensity=power*(.14+lift*.26+burst*1.65);
    well.emissive.copy(shine.emissive);
    well.emissiveIntensity=power*(.24+burst*1.8);
  }
  animate(-1,0);
  return {group,animate};
}
