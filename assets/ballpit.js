import { makeBalls } from "./ballpit-motion.js?v=26";
import { acrylic, displayBase, finish, lightSpill } from "./pit-finish.js?v=27";

const pi=Math.PI, tau=2*pi;
const colors=[0xf40c1d,0xffb200,0x00c5d5,0xf71563,0xff4a02,0x03c5ca];

export function createBallpit(T,visibility,pilot) {
  const root=new T.Group();
  const body=new T.Group();
  root.add(body);
  const Y=1.66, R=1.20;
  const V=T.Vector3;
  const standard=(color,metalness=.1,roughness=.38,extra={})=>
    new T.MeshStandardMaterial({color,metalness,roughness,...extra});
  const blue=standard(0x304b86,.38,.326), gold=standard(0xffa90d,.29,.315);
  const ivory=standard(0xffefd8,.265,.334), rim=standard(0xccc6c3,.84,.259);
  const steel=standard(0x575560,.64,.321), rubber=standard(0x141525,.08,.54);
  const lamp=standard(0x53faff,.02,.28,{emissive:0x00edff,emissiveIntensity:2.8});
  const aqua=standard(0x0472ad,.36,.25,{emissive:0x00c5f8,emissiveIntensity:1.04});
  const gloss=standard(0xffffff,.02,.22);
  // Contact shade across each ball suggests the surrounding packed layer.
  gloss.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace("#include <opaque_fragment>",`
      float edge = 1.-max(0.,normal.z);
      float falloff = smoothstep(-.86,.45,normal.y);
      outgoingLight *= (.48+.52*falloff)*(1.-.53*edge*edge);
      outgoingLight+=vec3(.87,.86,.97)*pow(max(0.,dot(normal,normalize(vec3(.69,.46,.51)))),53.);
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
  const lights=[];
  function light(parent,x,y,z,width=.181,height=.046) {
    lights.push([parent,x,y,z,width,height]);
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
  belt(globe,blue,0,1.245,.19,.05);
  for(const s of [-1,1])belt(globe,rim,s*.092,1.24,.015,.023);
  for(let i=0;i<12;i++){
    const bracket=group(globe);bracket.rotation.y=i*pi/6;
    if(i%3!==0 || i%6===0)light(bracket,0,0,1.246);
    bolt(bracket,.17,0,1.237,.019);
  }
  for(let i=0;i<4;i++){
    const brace=group(globe);brace.rotation.y=(i+.5)*pi/2;
    const strap=group(brace);strap.rotation.z=pi/2;
    belt(strap,blue,0,1.231,.166,.043,-1.21,2.035);
    for(const s of [-1,1])belt(strap,rim,s*.083,1.229,.013,.018,-1.21,2.035);
    box(brace,ivory,0,0,1.254,.192,.263,.087,.024);
    for(const x of [-.061,.061])for(const y of [-.094,.094])bolt(brace,x,y,1.299,.022);
    const buckle=group(brace);buckle.rotation.x=-.783;
    box(buckle,gold,0,0,1.232,.196,.183,.081);
    box(buckle,steel,0,0,1.27,.081,.105,.032);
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

  // A low, load-bearing suspension. The drive boot pivots below the
  // hydraulic knee and the arched shoe transfers its weight into the tread.
  for(let i=0;i<4;i++) {
    const leg=group(body);
    leg.rotation.y=pi/4+i*pi/2;
    const hip=group(leg,0,Y,0);
    hip.rotation.x=.702;
    const axle=(parent,mat,z,r,w,r2=r,n=32)=>{
      const part=cyl(parent,mat,0,0,z,r,w,r2,n);
      part.rotation.x=pi/2;
      return part;
    };
    axle(hip,rubber,1.167,.292,.112,.324);
    axle(hip,rim,1.228,.277,.067,.298);
    axle(hip,steel,1.273,.249,.054,.265);
    axle(hip,rubber,1.369,.184,.198,.221);
    for(let k=0;k<4;k++){
      const radius=.213-k*.012;
      axle(hip,rubber,1.321+k*.045,radius,.022,radius+.014);
      ring(hip,steel,0,0,1.305+k*.045,radius+.003,.009,32).rotation.x=0;
    }
    axle(hip,rim,1.482,.19,.076);
    // Each knuckle has an inset pin, a bearing ring and a bolted flange.
    function joint(y,z,r,w,mat,telltale=false) {
      rod(leg,rubber,[-w,y,z],[w,y,z],r*.84,r*.84,24);
      for(const s of [-1,1]) {
        const g=group(leg,s*w,y,z);g.rotation.y=s*pi/2;
        axle(g,mat,0,r,.067,r,16);
        axle(g,steel,.033,r*.775,.036);
        axle(g,rim,.056,r*.676,.02);
        axle(g,rubber,.069,r*.509,.012);
        if(telltale)ring(g,aqua,0,0,.079,r*.424,.011,24).rotation.x=0;
        axle(g,rim,.08,r*.34,.021,r*.35,8);
        if(!telltale)axle(g,steel,.091,.022,.006,.02,6);
      }
    }
    joint(.667,1.144,.157,.179,gold);
    rod(leg,steel,[0,.674,1.154],[0,.753,1.446],.134,.114);
    for(const s of [-1,1]){
      const x=.148*s;
      rod(leg,rim,[x,.648,1.12],[x,.741,1.428],.062);
      rod(leg,steel,[x,.687,1.245],[x,.718,1.353],.069);
      rod(leg,rubber,[x,.745,1.415],[x,.455,1.663],.069);
      rod(leg,rim,[x,.69,1.468],[x,.46,1.65],.055);
      rod(leg,steel,[x,.596,1.547],[x,.49,1.638],.064);
      hose(leg,rubber,[[x,.633,1.06],[x,.54,1.197],[x,.56,1.38],[x,.482,1.582]],.025,10);
    }
    const crown=group(leg,0,.78,1.383);
    crown.rotation.x=.297;
    box(crown,gold,0,0,0,.445,.229,.334,.055);
    box(crown,steel,0,.109,-.029,.196,.035,.149);
    for(let v=-1;v<=1;v++)box(crown,rubber,0,.127,-.03+v*.039,.143,.011,.021,.004);
    joint(.716,1.406,.134,.201,gold);
    const shin=group(leg,0,.65,1.577);
    shin.rotation.x=.82;
    box(shin,rubber,0,0,0,.292,.211,.41,.035);
    box(shin,ivory,0,.082,-.027,.34,.146,.414,.047);
    for(const s of [-1,1]){
      const rail=group(shin,s*.168,.047,-.021);
      rail.rotation.y=s*pi/2;
      box(rail,ivory,0,0,0,.301,.132,.042,.014);
      bolt(rail,.079,0,.021);
      bolt(rail,-.097,0,.021);
    }
    const led=group(shin,0,.151,.078);led.rotation.x=-pi/2;
    light(led,0,0,0,.159,.039);
    for(const s of [-1,1])bolt(led,s*.123,.194,0,.017);
    joint(.408,1.648,.148,.194,ivory,true);

    // Sweep the heavy toe cap around the arch, with a second layer of
    // exposed black rubber and four ribs wrapping under its front edge.
    function shoe(mat,points,width,bevel) {
      const curve=new T.Shape();
      for(const p of points) {
        if(p.length===6)curve.bezierCurveTo(...p);
        else if(p===points[0])curve.moveTo(...p);
        else curve.lineTo(...p);
      }
      curve.closePath();
      const part=mesh(leg,new T.ExtrudeGeometry(curve,{depth:width,bevelThickness:bevel,bevelSize:bevel,
        bevelSegments:3,steps:1,curveSegments:23}),mat,width/2);
      part.rotation.y=-pi/2;
    }
    shoe(rubber,[[1.515,.489],[1.635,.489],[1.801,.409,1.848,.199,1.843,.019],
      [1.579,.019],[1.592,.179,1.521,.224,1.441,.278]],.355,.015);
    shoe(gold,[[1.48,.497],[1.617,.532],[1.817,.513,1.94,.322,1.903,.056],
      [1.744,.04],[1.74,.265,1.601,.298,1.485,.345]],.404,.031);
    box(leg,steel,0,.048,1.758,.449,.076,.326,.015);
    box(leg,rubber,0,.019,1.74,.464,.036,.363,.009);
    for(let j=0;j<4;j++) {
      const y=.099+j*.072,z=1.94-.004*j*j;
      const tread=box(leg,rubber,0,y,z,.189,.067,.037,.008);
      tread.rotation.x=-.078*j;
    }
    for(const s of [-1,1]) {
      const side=group(leg,.239*s,.313,1.785);side.rotation.y=s*pi/2;
      bolt(side,0,0,0,.022);
      bolt(side,-.077*s,-.198,0,.019);
      const runner=box(leg,steel,.13*s,.322,1.864,.014,.021,.19,.004);
      runner.rotation.x=.87;
    }
  }

  const glass=acrylic(T);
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
    const pos=s*1.725;
    const pod=group(body,pos,Y+.067,0);
    const tube=group(root,pos,Y+.067,0);
    pod.scale.setScalar(1.151);
    tube.scale.copy(pod.scale);
    for(const [x,w,r,m] of [[1.23,.12,.233,steel],[1.297,.073,.208,rim],[1.346,.074,.144,rubber],[1.408,.083,.158,rim],[1.441,.072,.191,gold]]) {
      rod(body,m,[s*(x-w/2),Y,0],[s*(x+w/2),Y,0],r);
    }
    const tank=mesh(tube,new T.CylinderGeometry(.267,.267,.452,40,1,true),glass);
    tank.renderOrder=4;
    fill(tube,0,0,0,.255,.067,18,.21);
    for(const sign of [-1,1]){
      ring(pod,rim,0,sign*.204,0,.27,.016);
      cyl(pod,ivory,0,sign*.242,0,.294,.086,.293,12);
      cyl(pod,steel,0,sign*.195,0,.24,.021);
      ring(pod,lamp,0,sign*.179,0,.19,.014);
      cyl(pod,aqua,0,sign*.18,0,.21,.019);
    }
    for(const x of [-.203,.203])box(pod,blue,x,0,-.181,.052,.48,.05);
    egg(pod,gold,0,.27,0,.293,.165,.293);
    box(pod,blue,0,.423,0,.125,.044,.188);
    for(let i=0;i<8;i++){
      const flange=group(pod);flange.rotation.y=i*pi/4;
      for(const y of [.242,-.236])bolt(flange,0,y,.289,.016);
    }
    for(const dir of [-1,1]){
      const arm=group(pod);arm.rotation.y=dir*.968;
      box(arm,ivory,0,.276,.261,.158,.157,.088,.015).rotation.x=-.452;
      box(arm,gold,0,-.25,.25,.152,.103,.119,.014);
      bolt(arm,0,.283,.316,.023);
    }
    const arch=group(pod);arch.rotation.z=pi/2;
    belt(arch,blue,0,.298,.089,.015,-.19,3.54);
    arch.position.y=.261;arch.scale.x=.64;
    const clamp=group(pod,-s*.275,.012,0);clamp.rotation.y=-s*pi/2;
    box(clamp,gold,0,0,0,.276,.471,.108,.04);
    box(clamp,ivory,0,.199,0,.284,.154,.106,.017);
    for(const x of [-.106,.106])bolt(clamp,x,-.176,.062,.025);
    cyl(pod,ivory,0,-.348,0,.298,.15,.22,12);
    box(pod,gold,0,-.36,.218,.268,.24,.153,.029);
    box(pod,rubber,0,-.364,.295,.193,.165,.047);
    box(pod,ivory,0,-.446,.359,.238,.041,.197).rotation.x=.15;
    box(pod,steel,0,-.428,.367,.185,.016,.166).rotation.x=.15;
    for(const dx of [-1,1]){
      box(pod,gold,.117*dx,-.393,.34,.036,.087,.164).rotation.x=.383;
      bolt(pod,.112*dx,-.283,.296,.016);
      box(pod,ivory,.111*dx,-.438,.409,.024,.046,.09).rotation.x=.132;
    }
    egg(pod,standard(s===1?0xff3883:0x00cce1,.05,.18),0,-.361,.35,.066);
    for(const x of [-.184,.184])bolt(pod,x,.24,.218);
    const handle=group(pod,s*.246,0,-.094);
    box(handle,gold,0,0,0,.056,.55,.102,.016);
    box(handle,ivory,0,.228,0,.069,.156,.121,.011);
    const indicator=group(pod,s*.218,-.285,.192);
    indicator.rotation.y=s*.9;
    light(indicator,0,0,.023,.091,.047);
    light(indicator,0,-.069,.023,.091,.047);
  }

  // Pilot hatch and hinged lid.
  const port=group(body,0,Y+.90,0);
  belt(port,rubber,-.075,.85,.042,.034);
  cyl(port,blue,0,0,0,.789,.151,.893,56);
  ring(port,rim,0,.075,0,.772,.023);
  belt(port,rim,.073,.723,.049,.043);
  belt(port,rubber,.087,.689,.048,.036);
  ring(port,gold,0,.089,0,.67,.023);
  cyl(port,rubber,0,.063,0,.711,.044,.71,56);
  for(let i=0;i<8;i++){
    const bracket=group(port);bracket.rotation.y=i*pi/4;
    light(bracket,0,-.014,.849,.149,.032);
    for(const x of [-.13,.13])bolt(bracket,x,0,.845,.017);
  }
  const cover=group(port,-.424,.112,-.465);
  cover.rotation.y=.34;
  cover.rotation.x=-.036;
  const lid=group(cover,-.002,.524,-.318);
  lid.rotation.x=1.009+pi;
  cyl(lid,gold,0,0,0,.618,.099,.6,48);
  cyl(lid,steel,0,-.052,0,.57,.033,.57,48);
  cyl(lid,rubber,0,-.067,0,.539,.018,.533,48);
  cyl(lid,steel,0,-.081,0,.472,.016,.478,36);
  cyl(lid,rim,0,-.095,0,.183,.021,.194,16);
  cyl(lid,steel,0,-.109,0,.169,.022,.17,16);
  for(const z of [-.414,.414]) {
    const led=group(lid,0,-.105,z);led.rotation.x=pi/2;
    light(led,0,0,0,.117,.022);
  }
  ring(lid,rim,0,-.05,0,.579,.021);
  for(const a of [-1.32,1.32,pi]){
    const handle=group(lid);handle.rotation.y=a;
    box(handle,ivory,0,0,.612,.135,.116,.037);
    bolt(handle,0,0,.633,.021);
  }
  cyl(lid,blue,0,.044,0,.523,.061,.551,24);
  ring(lid,rim,0,.073,0,.497,.019);
  cyl(lid,rim,0,.09,0,.33,.041,.39,6);
  cyl(lid,rubber,0,.119,0,.244,.034,.25,6);
  for(let i=-2;i<=2;i++)box(lid,steel,0,.14,i*.068,.38-.027*Math.abs(i),.021,.028);
  for(let i=0;i<8;i++){
    const g=group(lid);g.rotation.y=i*pi/4;
    cyl(g,steel,0,.054,.559,.034,.025,.034,6);
    cyl(g,rim,0,-.083,.511,.022,.022,.022,6);
    box(g,rubber,0,-.091,.331,.007,.012,.278);
  }
  rod(cover,rim,[-.3,0,0],[.3,0,0],.067);
  for(const x of [-.21,.21]){
    box(cover,steel,x,.056,0,.093,.239,.159);
    box(cover,rim,x,.097,-.05,.109,.156,.101).rotation.x=-.42;
    cyl(cover,rubber,x,0,0,.078,.099).rotation.z=pi/2;
  }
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
        float feet=1.-smoothstep(.16,.42,length(abs(coord)-vec2(1.236)));
        gl_FragColor=vec4(.051,.039,.096,.68*base+.92*feet);
      }`
  });
  const floor=new T.CircleGeometry(2.045,80);
  floor.rotateX(-pi/2);
  mesh(root,floor,shade,0,.005,0);
  // Keep the downloadable pilot separate. Its mesh uses texture maps
  // and must retain the UVs that the rigid hardware batches can discard.
  batch(T,body);
  lightSpill(T,root,lights);
  finish(T,body,visibility,[blue,gold,ivory,rim,steel],[aqua,lamp]);
  displayBase(T,root,gloss);
  if(pilot){
    const mount=group(root,0,port.position.y,0);
    if(pilot.isObject3D) mount.add(pilot);
    else {
      const spare=new T.Group();
      pilot(api,spare);
      batch(T,spare);
      mount.add(spare);
    }
  }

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
  body.updateMatrixWorld(true);
  const finishes=new Map();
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