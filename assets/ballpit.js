import { makeBalls } from "./ballpit-motion.js?v=26";
import { makePilot } from "./ballpit-pilot.js?v=26";

const pi=Math.PI, tau=2*pi;
const colors=[0xf40c1d,0xffb200,0x00c5d5,0xf71563,0xff4a02,0x03c5ca];

export function createBallpit(T) {
  const root=new T.Group();
  const body=new T.Group();
  root.add(body);
  const Y=1.74, R=1.20;
  const V=T.Vector3;
  const standard=(color,metalness=.1,roughness=.38,extra={})=>
    new T.MeshStandardMaterial({color,metalness,roughness,...extra});
  const blue=standard(0x244580,.48,.33), gold=standard(0xffac04,.33,.31);
  const ivory=standard(0xf6f1dc,.28,.26), rim=standard(0xa6adba,.84,.28);
  const steel=standard(0x474a56,.75,.32), rubber=standard(0x14182b,.07,.63);
  const lamp=standard(0x9fffff,.07,.25,{emissive:0x00eaff,emissiveIntensity:3.1});
  const aqua=standard(0x097eae,.36,.25,{emissive:0x00a5e5,emissiveIntensity:.65});
  const gloss=standard(0xffffff,.02,.22);
  // Contact shade across each ball suggests the surrounding packed layer.
  gloss.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace("#include <opaque_fragment>",`
      float edge = 1.-max(0.,normal.z);
      float falloff = smoothstep(-.86,.45,normal.y);
      outgoingLight *= (.55+.45*falloff)*(1.-.6*edge*edge);
      #include <opaque_fragment>`);
  };
  const group=(parent,x=0,y=0,z=0)=>{
    const g=new T.Group(); g.position.set(x,y,z);parent.add(g);return g;
  };
  const mesh=(parent,geometry,mat,x=0,y=0,z=0)=>{
    const o=new T.Mesh(geometry,mat);o.position.set(x,y,z);parent.add(o);return o;
  };
  const unitSphere=new T.SphereGeometry(1,24,16);
  function egg(parent,m,x,y,z,w,h=w,d=w) {
    const o=mesh(parent,unitSphere,m,x,y,z);o.scale.set(w,h,d);return o;
  }
  function cyl(parent,m,x,y,z,r,h,bot=r,n=32) {
    return mesh(parent,new T.CylinderGeometry(r,bot,h,n),m,x,y,z);
  }
  function ring(parent,m,x,y,z,r,t,n=56) {
    const o=mesh(parent,new T.TorusGeometry(r,t,8,n),m,x,y,z);
    o.rotation.x=pi/2;return o;
  }
  function rod(parent,m,a,b,r,bottom=r,n=14) {
    const start=new V(...a),end=new V(...b),mid=start.clone().lerp(end,.5);
    const o=cyl(parent,m,...mid.toArray(),r,start.distanceTo(end),bottom,n);
    o.quaternion.setFromUnitVectors(new V(0,1,0),end.sub(start).normalize());
    return o;
  }
  function hose(parent,m,pts,r,n=18) {
    const path=new T.CatmullRomCurve3(pts.map(p=>new V(...p)));
    return mesh(parent,new T.TubeGeometry(path,n,r,8,false),m);
  }
  // Bevel corners in all three dimensions, including the small latch hardware.
  function box(parent,m,x,y,z,w,h,d,rad=.012) {
    const geo=new T.BoxGeometry(w,h,d,3,3,3);
    const pos=geo.attributes.position,norm=geo.attributes.normal;
    const round=Math.min(rad,w*.43,h*.43,d*.43);
    const size=new V(w/2,h/2,d/2),core=size.clone().addScalar(-round);
    const pt=new V(),v=new V(),q=new V(),sign=new V();
    for(let i=0;i<pos.count;i++) {
      pt.fromBufferAttribute(pos,i);
      sign.set(Math.sign(pt.x),Math.sign(pt.y),Math.sign(pt.z));
      v.set(Math.abs(pt.x),Math.abs(pt.y),Math.abs(pt.z));
      q.copy(core).multiply(sign);
      v.sub(size).addScalar(round).max(new V()).multiply(sign).normalize();
      pt.copy(q).addScaledVector(v,round);
      pos.setXYZ(i,pt.x,pt.y,pt.z);norm.setXYZ(i,v.x,v.y,v.z);
    }
    return mesh(parent,geo,m,x,y,z);
  }
  function bolt(parent,x,y,z,r=.026) {
    const o=cyl(parent,rim,x,y,z,r,.016,r,6);o.rotation.x=pi/2;
    const head=cyl(parent,steel,x,y,z+.009,r*.51,.004,r*.51,6);head.rotation.x=pi/2;
  }
  function light(parent,x,y,z,width=.195,height=.047) {
    box(parent,rubber,x,y,z,width+.046,height+.044,.035,.017);
    box(parent,aqua,x,y,z+.016,width+.025,height+.018,.025);
    box(parent,lamp,x,y,z+.032,width,height,.018);
  }
  const api={T,group,mesh,standard,egg,cyl,ring,rod,box,hose,bolt,light,ivory,blue,gold,rim,steel,rubber,lamp};
  const globe=group(body,0,Y,0);

  // Equatorial chassis and four curved steel straps around the clear drum.
  function belt(parent,m,height,r,width,thickness,start=0,length=tau) {
    const shape=[[r-thickness,-width/2],[r-.009,-width/2],[r,-width/2+.009],
      [r,width/2-.009],[r-.009,width/2],[r-thickness,width/2],[r-thickness,-width/2]];
    mesh(parent,new T.LatheGeometry(shape.map(([x,y])=>new T.Vector2(x,y)),80,start,length),m,0,height,0);
  }
  belt(globe,blue,0,1.235,.163,.043);
  for(const s of [-1,1])belt(globe,rim,s*.078,1.23,.012,.021);
  for(let i=0;i<12;i++){
    const bracket=group(globe);bracket.rotation.y=i*pi/6;
    if(i%3!==0 || i%6===0)light(bracket,0,0,1.231);
    bolt(bracket,.17,0,1.23,.019);
  }
  for(let i=0;i<4;i++){
    const brace=group(globe);brace.rotation.y=(i+.5)*pi/2;
    const strap=group(brace);strap.rotation.z=pi/2;
    belt(strap,blue,0,1.22,.13,.032,-1.21,2.035);
    for(const s of [-1,1])belt(strap,rim,s*.065,1.214,.008,.015,-1.21,2.035);
    box(brace,ivory,0,0,1.243,.17,.247,.067,.024);
    for(const x of [-.052,.052])for(const y of [-.086,.086])bolt(brace,x,y,1.279,.018);
    const buckle=group(brace);buckle.rotation.x=-.783;
    box(buckle,gold,0,0,1.228,.185,.164,.073);
    box(buckle,steel,0,0,1.264,.081,.092,.032);
    for(const x of [-.068,.068])bolt(buckle,x,0,1.27,.015);
  }
  // The hemisphere braces also meet at the underside of the drum.
  cyl(globe,steel,0,-1.15,0,.49,.136,.37,48);
  cyl(globe,blue,0,-1.225,0,.359,.081,.31);
  ring(globe,lamp,0,-1.258,0,.285,.019);
  for(let i=0;i<8;i++){
    const g=group(globe);g.rotation.y=i*pi/4;
    light(g,0,-1.18,.432,.126,.032);
  }

  // Four suspension struts with pinned knees, pistons and curved toe armor.
  for(let i=0;i<4;i++) {
    const leg=group(body);leg.rotation.y=pi/4+i*pi/2;
    const hip=group(leg,0,Y,0);hip.rotation.x=.635;
    for(const [z,r,d,m] of [[1.17,.23,.115,rim],[1.24,.19,.09,rubber],[1.306,.157,.18,steel],
        [1.32,.172,.028,rubber],[1.385,.145,.12,rim]]) {
      cyl(hip,m,0,0,z,r,d).rotation.x=pi/2;
    }
    const pin=(y,z,r,m)=>{
      rod(leg,m,[-.14,y,z],[.14,y,z],r);
      for(const s of [-1,1]){
        rod(leg,steel,[s*.14,y,z],[s*.165,y,z],r*.72);
        rod(leg,rim,[s*.165,y,z],[s*.18,y,z],r*.52);
        rod(leg,aqua,[s*.18,y,z],[s*.184,y,z],r*.32);
      }
    };
    pin(.83,1.16,.145,gold);
    rod(leg,rubber,[0,.82,1.155],[0,.58,1.485],.106);
    rod(leg,rim,[0,.779,1.22],[0,.61,1.454],.078);
    for(const s of [-1,1])rod(leg,rim,[s*.102,.79,1.17],[s*.102,.562,1.466],.034);
    const fairing=box(leg,gold,0,.753,1.365,.298,.155,.38,.043);
    fairing.rotation.x=.65;
    const white=box(leg,ivory,0,.712,1.493,.281,.123,.285,.035);
    white.rotation.x=.75;
    pin(.534,1.506,.129,ivory);
    for(const s of [-1,1]) {
      const rail=group(leg,s*.147,.435,1.619);
      rail.rotation.y=s*pi/2;
      box(rail,ivory,0,0,0,.254,.122,.043,.018).rotation.z=s*.64;
      const hub=group(leg,s*.155,.393,1.715);
      hub.rotation.y=s*pi/2;
      cyl(hub,steel,0,0,0,.079,.041).rotation.x=pi/2;
      cyl(hub,rim,0,0,.026,.067,.027).rotation.x=pi/2;
      cyl(hub,aqua,0,0,.048,.045,.02).rotation.x=pi/2;
    }
    const toe=new T.Shape();
    toe.moveTo(1.43,.49);toe.lineTo(1.5,.616);
    toe.bezierCurveTo(1.75,.585,1.899,.39,1.876,.107);
    toe.lineTo(1.836,.045);toe.lineTo(1.657,.045);
    toe.bezierCurveTo(1.66,.25,1.58,.403,1.423,.411);toe.closePath();
    const foot=mesh(leg,new T.ExtrudeGeometry(toe,{depth:.257,bevelSegments:2,steps:1,bevelThickness:.018,bevelSize:.014,curveSegments:9}),gold,.1285);
    foot.rotation.y=-pi/2;
    box(leg,rubber,0,.049,1.764,.307,.098,.25,.016);
    for(let j=0;j<4;j++)box(leg,steel,0,.114+j*.071,1.86-j*j*.005,.26,.026,.057);
    for (const s of [-1,1]) {
      const axle=group(leg,.147*s,.359,1.708);
      axle.rotation.y=s*pi/2;
      bolt(axle,0,0,0,.051);
    }
    const cap=group(leg,0,.53,1.626);cap.rotation.x=-.81;
    box(cap,ivory,0,0,0,.275,.208,.126,.034);
    light(cap,0,0,.06,.133,.036);
    for(const s of [-1,1])bolt(cap,s*.097,.073,.065,.016);
  }

  // Clear acrylic uses edge Fresnel plus reflected studio softboxes,
  // avoiding a costly second rendering of the entire scene for refraction.
  const glass=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 vN;
      void main(){
        vN=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 vN;
      void main(){
        vec3 n=normalize(vN);
        float edge=pow(1.-abs(n.z),2.65);
        vec3 r=reflect(vec3(0.,0.,-1.),n);
        vec2 p=r.xy;
        float window=(1.-smoothstep(.072,.103,abs(abs(p.x)-.73)))*
          (1.-smoothstep(.112,.13,abs(p.y-.508)))*smoothstep(.06,.15,r.z);
        float strip=(1.-smoothstep(.012,.036,abs(abs(p.x)-.48)))*
          smoothstep(-.3,.5,p.y)*smoothstep(.1,.3,r.z);
        float glint=pow(max(0.,dot(r,normalize(vec3(-.6,.6,.54)))),200.);
        vec3 tint=mix(vec3(.33,.69,.97),vec3(1.,.94,.83),smoothstep(.2,.8,p.y));
        float arc = (1.-smoothstep(.015,.03,abs(abs(n.x)-.85+.72*n.y*n.y)))*
          smoothstep(-.6,.56,n.y);
        float sky=smoothstep(.22,.75,n.y);
        float white=window*.56+strip*.32+glint*.64+arc*.56;
        gl_FragColor=vec4(mix(tint,vec3(1.),.15+min(.84,white*1.6)),
          min(1.,.04+sky*.12+edge*.8+white));
      }`
  });
  const shell=mesh(root,new T.SphereGeometry(R,64,40,0,tau,.69,pi-1.0),glass,0,Y,0);
  shell.renderOrder=3;

  const chambers=[];
  function fill(parent,x,y,z,radius,ballRadius,count,halfHeight=0) {
    const solver=makeBalls(radius,ballRadius,count,halfHeight);
    const geometry=new T.SphereGeometry(ballRadius,halfHeight?10:16,halfHeight?7:10);
    const balls=new T.InstancedMesh(geometry,gloss,count);
    balls.frustumCulled=false;
    balls.position.set(x,y,z);
    balls.instanceMatrix.setUsage(T.DynamicDrawUsage);
    parent.add(balls);
    const mat=new T.Matrix4(), c=new T.Color();
    const paint=()=>{
      solver.balls.forEach(({x,y,z},i)=>{
        balls.setMatrixAt(i,mat.makeTranslation(x,y,z));
        const ao=halfHeight ? .77 : .29+.55*Math.min(1,Math.hypot(x,z)/radius+.28+y*.37);
        balls.setColorAt(i,c.setHex(colors[(i*13+Math.floor(i/7)*11)%colors.length]).multiplyScalar(ao));
      });
      balls.instanceMatrix.needsUpdate=balls.instanceColor.needsUpdate=true;
    };
    for(let i=0;i<10;i++)solver.advance(0,.045,true);
    paint();
    chambers.push({solver,balls,paint});
  }
  fill(root,0,Y,0,1.184,.13,320);

  // Each side dispenser has a separate cylindrical chamber of loose balls.
  for(const s of [-1,1]) {
    const pod=group(body,s*1.68,Y+.08,0);
    for(const [x,w,r,m] of [[1.24,.146,.204,steel],[1.307,.073,.175,rim],[1.386,.164,.114,rubber]]) {
      rod(body,m,[s*(x-w/2),Y,0],[s*(x+w/2),Y,0],r);
    }
    const tank=mesh(root,new T.CylinderGeometry(.267,.267,.452,36,1,true),glass,s*1.68,Y+.08,0);
    tank.renderOrder=4;
    fill(root,s*1.68,Y+.08,0,.255,.067,18,.21);
    for(const sign of [-1,1]){
      ring(pod,rim,0,sign*.204,0,.27,.016);
      cyl(pod,ivory,0,sign*.242,0,.294,.086,.293,12);
      cyl(pod,steel,0,sign*.195,0,.24,.021);
      ring(pod,lamp,0,sign*.184,0,.19,.012);
    }
    for(const x of [-.203,.203])box(pod,blue,x,0,-.181,.052,.48,.05);
    egg(pod,gold,0,.27,0,.279,.152,.277);
    box(pod,blue,0,.415,0,.129,.03,.184);
    cyl(pod,ivory,0,-.348,0,.298,.15,.22,12);
    box(pod,gold,0,-.36,.218,.268,.24,.153,.029);
    box(pod,rubber,0,-.364,.295,.193,.165,.047);
    box(pod,ivory,0,-.433,.348,.225,.045,.171).rotation.x=.15;
    egg(pod,standard(s===1?0xff3883:0x00cce1,.05,.18),0,-.361,.35,.066);
    for(const x of [-.184,.184])bolt(pod,x,.24,.218);
    const handle=group(pod,s*.257,0,0);
    box(handle,gold,0,0,0,.056,.55,.102,.016);
    box(handle,ivory,0,.228,0,.069,.156,.121,.011);
    const indicator=group(pod,s*.225,-.273,.156);
    indicator.rotation.y=s*.9;
    light(indicator,0,0,.023,.091,.047);
    light(indicator,0,-.069,.023,.091,.047);
  }

  // Pilot hatch and hinged lid.
  const port=group(body,0,Y+.9,0);
  cyl(port,blue,0,0,0,.774,.125,.86,56);
  ring(port,rim,0,.058,0,.758,.033);
  ring(port,gold,0,.089,0,.67,.023);
  cyl(port,rubber,0,.063,0,.711,.044,.71,56);
  for(let i=0;i<8;i++){
    const bracket=group(port);bracket.rotation.y=i*pi/4;
    light(bracket,0,-.014,.82,.145,.028);
    for(const x of [-.13,.13])bolt(bracket,x,0,.812,.016);
  }
  const cover=group(port,-.412,.086,-.451);
  cover.rotation.y=.67;
  cover.rotation.x=-.14;
  const lid=group(cover,-.039,.436,-.338);
  lid.rotation.x=.866+pi;
  cyl(lid,gold,0,0,0,.618,.099,.6,48);
  cyl(lid,steel,0,-.052,0,.57,.033,.57,48);
  ring(lid,ivory,0,-.05,0,.579,.022);
  cyl(lid,blue,0,.044,0,.523,.061,.551,24);
  ring(lid,rim,0,.073,0,.497,.019);
  cyl(lid,rim,0,.09,0,.33,.041,.39,6);
  cyl(lid,rubber,0,.119,0,.244,.034,.25,6);
  for(let i=-2;i<=2;i++)box(lid,steel,0,.14,i*.068,.38-.027*Math.abs(i),.021,.028);
  for(let i=0;i<8;i++){
    const g=group(lid);g.rotation.y=i*pi/4;
    cyl(g,steel,0,.054,.559,.034,.025,.034,6);
    cyl(g,rim,0,-.073,.505,.026,.015,.026,6);
    box(g,rubber,0,-.076,.31,.009,.012,.401);
  }
  rod(cover,rim,[-.3,0,0],[.3,0,0],.067);
  for(const x of [-.21,.21])box(cover,steel,x,.056,0,.081,.197,.126);
  // Soft occlusion underneath the chassis and at each foot on the plinth.
  const shade=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 coord;
      void main(){
        coord=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 coord;
      void main(){
        float base=1.-smoothstep(.2,1.8,length(coord));
        float feet=1.-smoothstep(.06,.32,length(abs(coord)-vec2(1.224)));
        gl_FragColor=vec4(.051,.039,.096,.52*base+.78*feet);
      }`
  });
  const floor=new T.CircleGeometry(1.839,64);
  floor.rotateX(-pi/2);
  mesh(root,floor,shade,0,.005,0);
  makePilot(api,port);
  batch(T,body);

  let stamp;
  function reset() {
    stamp=undefined;
    for(const c of chambers) c.solver.reset(0);
  }
  function update(time,turn,motion) {
    const dt=stamp===undefined ? 0 : time-stamp;
    stamp=time;
    let moving=false;
    for(const chamber of chambers) {
      if(chamber.solver.advance(turn,dt,motion)) moving=true;
      chamber.balls.rotation.y=-turn;
      if(motion) chamber.paint();
    }
    return moving;
  }
  return {model:root,update,reset};
}

// Bake the rigid fittings into one indexed buffer per finish so the
// hundreds of bolts, trims and light strips don't each need a draw call.
function batch(T,body) {
  const finishes=new Map();
  body.updateMatrixWorld(true);
  body.traverse(part=>{
    if(!part.isMesh)return;
    const m=part.material;
    if(!finishes.has(m))finishes.set(m,[]);
    finishes.get(m).push(part);
  });
  body.clear();
  for(const [material,parts] of finishes) {
    let count=0,indices=0;
    for(const {geometry:g} of parts) {
      count+=g.attributes.position.count;
      indices+=g.index ? g.index.count:g.attributes.position.count;
    }
    const vertices=new Float32Array(count*3),normals=new Float32Array(count*3);
    const rgb=material.vertexColors ? new Float32Array(count*3) : null;
    const ix=count>65535 ? new Uint32Array(indices) : new Uint16Array(indices);
    const v=new T.Vector3(),normal=new T.Matrix3();
    let base=0,ptr=0;
    for(const part of parts) {
      const {geometry:g,matrixWorld:matrix}=part;
      normal.getNormalMatrix(matrix);
      const {position,normal:n,color}=g.attributes;
      for(let j=0;j<position.count;j++){
        v.fromBufferAttribute(position,j).applyMatrix4(matrix).toArray(vertices,(base+j)*3);
        v.fromBufferAttribute(n,j).applyNormalMatrix(normal).toArray(normals,(base+j)*3);
      }
      if(rgb)rgb.set(color.array,base*3);
      const length=g.index ? g.index.count : position.count;
      for(let j=0;j<length;j++)ix[ptr++]=base+(g.index ? g.index.array[j] : j);
      base+=position.count;
    }
    const geo=new T.BufferGeometry();
    geo.setIndex(new T.BufferAttribute(ix,1));
    geo.setAttribute("position",new T.BufferAttribute(vertices,3));
    geo.setAttribute("normal",new T.BufferAttribute(normals,3));
    if(rgb)geo.setAttribute("color",new T.BufferAttribute(rgb,3));
    body.add(new T.Mesh(geo,material));
  }
}