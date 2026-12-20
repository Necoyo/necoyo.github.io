// Loft the pilot from the belly through the cheek pouches. Angles start
// at the nose and increase toward the pilot's left. Units match the hatch.
export function makePilot(api,seat) {
  const {T,group,mesh,standard,egg,cyl,ring,rod,box,hose,rim,steel,rubber}=api;
  const {sin,cos,abs,PI:pi}=Math, tau=2*pi;
  const V=T.Vector3, C=T.Color;
  const fade=T.MathUtils.smoothstep;
  const bump=(u,w)=>Math.exp(-((u/w)**2));
  let seed=8140;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pilot=group(seat,0,-.004,.006);
  pilot.scale.set(1.02,1.066,1);
  const neck=group(pilot,0,.536,0);
  neck.rotation.x=-.114;
  const body=group(neck,0,-.52,0);

  const fur=standard(0xffffff,0,.89,{vertexColors:true});
  // Grazing light catches the fine ends of the coat.
  fur.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace("#include <opaque_fragment>",`
      float fuzz=pow(1.-clamp(normal.z,0.,1.),3.);
      outgoingLight+=fuzz*vec3(1.16,.71,.3)*smoothstep(-.9,.45,normal.y)+vec3(.125,.053,.019);
      #include <opaque_fragment>`);
  };
  const amber=new C(0xb85819), honey=new C(0xe58722), milk=new C(0xffe6c6);
  const fold=new C(0x7d3613), blush=new C(0xff8476), tan=new C(0xf5c985);
  const inside=standard(0xffffff,0,.63,{vertexColors:true});
  const tanFleck=standard(0xae6a42,0,.8);
  const pink=standard(0xff826e,.02,.51);
  const rose=standard(0xf27167,.04,.32);
  const brown=standard(0x561e16,.05,.53);
  const black=standard(0x100d0b,.09,.135);
  const shine=standard(0xfffcf4,.04,.08,{emissive:0xffe6cc,emissiveIntensity:1.55});
  const pale=standard(0xffedce,.01,.62,{emissive:0xffe6c6,emissiveIntensity:.42});
  const yellow=standard(0xffc000,.03,.22);
  const orange=standard(0xff4504,.015,.245);
  const blue=standard(0x0052d9,.25,.225);
  const lens=standard(0x274498,.37,.11);
  lens.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace("#include <opaque_fragment>",`
      vec3 sky=reflect(vec3(0.,0.,-1.),normal);
      float horizon=smoothstep(.43,.64,sky.y);
      outgoingLight+=vec3(.14,.28,.66)*horizon;
      outgoingLight+=vec3(.6,.81,1.)*pow(max(0.,dot(sky,normalize(vec3(-.25,.84,.48)))),21.);
      #include <opaque_fragment>`);
  };
  const red=standard(0xd52f22,.2,.39);
  const c=new C();

  // Closed sections around the local y-axis. The same parameterization
  // lets us vary muzzle, brow and chin without seams between primitives.
  function loft(parent,mat,n,m,sample) {
    const xyz=[],rgb=[],indices=[];
    for(let j=0;j<=m;j++) for(let i=0;i<n;i++) {
      const k=j*n+i, l=j*n+(i+1)%n;
      xyz.push(...sample(i*tau/n,j/m,c));
      rgb.push(c.r,c.g,c.b);
      if(j<m)indices.push(k,l,k+n, l,l+n,k+n);
    }
    const geo=new T.BufferGeometry();
    geo.setIndex(indices);
    const attr=data=>new T.Float32BufferAttribute(data,3);
    geo.setAttribute("position",attr(xyz));
    geo.setAttribute("color",attr(rgb));
    geo.computeVertexNormals();
    mesh(parent,geo,mat);
    return geo;
  }

  // Smooth cross-sections, specified as height, half-width, front and back.
  const profile=[
    [.064,.13,.102,-.18],[.16,.325,.247,-.322],[.28,.369,.295,-.35],
    [.36,.337,.307,-.342],[.405,.352,.35,-.337],[.463,.391,.386,-.329],
    [.525,.389,.395,-.32],[.592,.353,.389,-.312],[.654,.313,.335,-.294],
    [.718,.275,.27,-.264],[.786,.216,.204,-.207],[.842,.124,.129,-.113],
    [.866,.002,.02,.016]
  ];
  function section(t) {
    const k=t*(profile.length-1), i=Math.min(Math.floor(k),profile.length-2), w=k-i;
    const a=profile[Math.max(0,i-1)], b=profile[i], d=profile[i+1], e=profile[Math.min(i+2,profile.length-1)];
    return b.map((v,j)=>v+.5*w*(d[j]-a[j]+w*(2*a[j]-5*v+4*d[j]-e[j]+w*(3*(v-d[j])+e[j]-a[j]))));
  }
  const face=loft(body,fur,112,72,(a,t,col)=>{
    const [y,w,front,back]=section(t);
    const k=cos(a),x=w*sin(a),u=abs(x), f=Math.max(k,0);
    const eye=bump(u-.13,.076)*bump(y-.665,.048)*f;
    const brow=bump(u-.127,.101)*bump(y-.713,.033)*f;
    const pad=bump(u-.053,.06)*bump(y-.593,.05)*f;
    const cheek=bump(u-.21,.126)*bump(y-.516,.084)*f;
    const nose=bump(u,.079)*bump(y-.638,.055)*f;
    let z=(back+front)*.5+(front-back)*.5*k;
    z+=.051*nose+.054*pad+.034*cheek-.026*eye+.019*brow;
    const chin=1-fade(y,.298,.437);
    const bib=1-fade(u,.19,.378);
    const stripe=.481+.132*f**3+.05*bump(u,.058)+.004*sin(33*a+21*t);
    const white=(1-fade(y,stripe-.03,stripe+.018))*f**.48;
    col.copy(amber).lerp(honey,.35+.41*f).lerp(tan,.31*bump(y-.56,.077));
    col.lerp(milk,Math.max(white,bib*f*chin*.96)).lerp(fold,.95*eye+.14*brow);
    const throat=1-.36*bump(y-.357,.054)*f;
    const underMask=1-.34*bump(y-.789,.048)*f;
    col.multiplyScalar(throat*underMask*(.85+.14*f+.026*sin(23*a)));
    return [x,y,z];
  });

  // Grow tapered strands from barycentric points on the sculpt. Comb
  // them away from the nose, across the cheeks and down the chest.
  function groom(parent,geo,count,arm=false) {
    const {position,normal,color}=geo.attributes,idx=geo.index.array;
    const points=new Float32Array(count*9),colors=new Float32Array(count*9),norms=new Float32Array(count*9);
    const p=new V(),n=new V(),side=new V(),v=new V(),shade=new V(),d=new V();
    for(let i=0;i<count;i++) {
      const index=3*Math.floor(rand()*idx.length/3);
      let a=rand(),b=rand();
      if(a+b>1){a=1-a;b=1-b;}
      p.setScalar(0);n.setScalar(0);shade.setScalar(0);
      for(let j=0;j<3;j++){
        const w=j===0?a:j===1?b:1-a-b, k=idx[index+j];
        p.addScaledVector(v.fromBufferAttribute(position,k),w);
        n.addScaledVector(v.fromBufferAttribute(normal,k),w);
        shade.addScaledVector(v.fromBufferAttribute(color,k),w);
      }
      n.normalize();
      const f=fade(p.z,.03,.32);
      const sideburn=bump(p.y-.52,.129), snout=bump(p.x,.122)*bump(p.y-.62,.093)*f;
      if(arm)d.set(.17*(rand()-.5),-.17,-1);
      else d.set(Math.tanh(p.x*23)*(.58+sideburn)*f,-1+1.53*fade(p.y,.528,.768)*f,-.41);
      d.addScaledVector(n,-n.dot(d)).normalize();
      side.crossVectors(d,n).normalize();
      const len=(arm ? .024 : .025+.028*sideburn-.023*snout)*(.64+.68*rand());
      const width=.00075+.0016*rand();
      d.addScaledVector(side,(rand()-.5)*.4).addScaledVector(n,.23+.28*rand());
      const gain=.53+.72*rand();
      for(let j=0;j<3;j++) {
        const offset=9*i+3*j;
        v.copy(p).addScaledVector(side,j===0?-width:j===1?width:0);
        if(j===2)v.addScaledVector(d,len);
        else v.addScaledVector(n,-.0003);
        v.toArray(points,offset);
        v.copy(n).addScaledVector(side,.13*(rand()-.5)).normalize().toArray(norms,offset);
        v.copy(shade).multiplyScalar(j===2?gain*1.22:gain*.88).toArray(colors,offset);
      }
    }
    const coat=new T.BufferGeometry();
    coat.setAttribute("position",new T.BufferAttribute(points,3));
    coat.setAttribute("normal",new T.BufferAttribute(norms,3));
    coat.setAttribute("color",new T.BufferAttribute(colors,3));
    const hair=mesh(parent,coat,fur);
    hair.userData.fibers=true;
  }
  groom(body,face,31000);

  function taper(parent,m,pts,r0,r1) {
    const path=new T.CatmullRomCurve3(pts.map(p=>new V(...p)));
    const geo=new T.TubeGeometry(path,14,r0,6,false),attr=geo.attributes.position;
    for(let i=0;i<=14;i++){
      const center=path.getPointAt(i/14);
      for(let j=0;j<=6;j++){
        const k=i*7+j,pt=new V().fromBufferAttribute(attr,k);
        pt.lerp(center,(1-r1/r0)*i/14);
        attr.setXYZ(k,pt.x,pt.y,pt.z);
      }
    }
    mesh(parent,geo,m);
  }

  // Cup-shaped pinnae with a rolled edge, lit from behind.
  for(const s of [-1,1]) {
    const ear=group(body,s*.258,.737,-.013);
    ear.rotation.y=s*.675;
    ear.rotation.z=-s*.32;
    const folds=[[.001,-.034],[.64,-.03],[.96,-.01],[1,.018],[.93,.038],[.8,.042],[.72,.035],[.59,.01],[.35,-.003],[.001,-.009]];
    loft(ear,inside,48,folds.length-1,(a,t,col)=>{
      const [r,z]=folds[Math.round(t*(folds.length-1))];
      col.copy(amber).lerp(milk,fade(t,.15,.46)).lerp(blush,fade(t,.45,.65)).lerp(rose.color,fade(t,.67,1));
      return [cos(a)*r*.091,sin(a)*r*.111,z+.014*cos(2*a)*r];
    });
    const eye=group(body,s*.128,.664,.284);
    eye.rotation.y=s*.39;
    eye.rotation.x=-.22;
    egg(eye,brown,0,0,-.013,.047,.037,.036);
    egg(eye,black,0,.001,.001,.039,.034,.034);
    egg(eye,shine,-.012,.013,.033,.0061);
    egg(eye,shine,.012,.008,.035,.0029);
    taper(eye,brown,[[-s*.033,.013,.008],[-s*.01,.032,.011],[s*.023,.025,.004],[s*.046,.002,-.009]],.0048,.0006);
    for(let i=0;i<5;i++){
      const k=i/4;
      taper(body,pale,[[s*.067,.585+k*.035,.433],[s*.239,.56+k*.087,.42],
        [s*(.508+.058*sin(i*8)),.475+.246*k,.329-.012*i]],.00178,.00026);
    }
    for(let i=0;i<9;i++){
      const x=.056+i%3*.011,y=.583+Math.floor(i/3)*.011;
      egg(body,tanFleck,s*x,y,.438-(x-.056)*.77-(y-.593)**2*6,.00245);
    }
    taper(body,brown,[[0,.589,.444],[s*.017,.57,.436],[s*.048,.551,.424],[s*.078,.532,.401]],.0038,.0006);
  }
  hose(body,brown,[[0,.631,.445],[0,.61,.448],[0,.589,.444]],.0033,8);
  const tip=egg(body,rose,0,.636,.438,.037,.021,.018);
  const nosePts=tip.geometry.clone();
  tip.geometry=nosePts;
  const pos=nosePts.attributes.position;
  for(let i=0;i<pos.count;i++)pos.setX(i,pos.getX(i)*(.78+.36*pos.getY(i)));
  nosePts.computeVertexNormals();
  for(const s of [-1,1])egg(body,brown,s*.018,.64,.452,.005,.003,.003);
  egg(body,shine,-.005,.646,.453,.005,.002,.002);

  // Goggles with a curved bridge, transparent-looking inserts, a seam
  // around the gasket and an adjustable band routed below each ear.
  for(const s of [-1,1]) {
    const cup=group(body,s*.105,.811,.153);
    cup.rotation.order="YXZ";cup.rotation.y=s*.375;cup.rotation.x=-.76;
    egg(cup,blue,0,0,.002,.111,.075,.05);
    const seal=ring(cup,api.ivory,0,0,.031,.071,.007);
    seal.rotation.x=0;seal.scale.set(1.33,.79,.9);
    egg(cup,lens,0,0,.032,.091,.053,.024);
    taper(cup,shine,[[-.067,.012,.048],[-.054,.031,.049],[-.024,.039,.049]],.0033,.0009);
    hose(body,blue,[[s*.184,.789,.141],[s*.244,.746,.091],[s*.298,.67,.039],
      [s*.333,.601,-.072],[s*.243,.583,-.233],[s*.097,.583,-.302],[0,.583,-.315]],.016);
    const clasp=group(body,s*.276,.709,.073);
    clasp.rotation.z=-s*.78;clasp.rotation.y=s*.93;
    box(clasp,rim,0,0,0,.039,.051,.035,.005);
    box(clasp,blue,0,0,.016,.018,.036,.009,.003);
  }
  hose(body,blue,[[-.038,.822,.188],[0,.836,.207],[.038,.822,.188]],.016);

  // Welded edges, shallow wrinkles and valve plugs on the inflatables.
  function float(parent,m,major,tube,folds) {
    const shape=new T.TorusGeometry(major,tube,24,112);
    const pos=shape.attributes.position;
    for(let i=0;i<pos.count;i++){
      const a=Math.atan2(pos.getY(i),pos.getX(i)),r=Math.hypot(pos.getX(i),pos.getY(i));
      const l=1-.064*Math.pow(.5+.5*cos(a*folds+1.1*sin(17*a)),5)*bump(abs(pos.getZ(i))-tube*.24,tube*.37);
      const d=major+l*(r-major);
      pos.setXYZ(i,d*cos(a),d*sin(a),pos.getZ(i)*l);
    }
    shape.computeVertexNormals();
    mesh(parent,shape,m);
    ring(parent,m,0,0,0,major+tube*.995,.004,96).rotation.x=0;
  }
  const lifeRing=group(pilot,0,.175,0);
  lifeRing.rotation.x=pi/2;
  float(lifeRing,yellow,.363,.087,57);
  const duck=group(pilot,0,.305,.411);
  egg(duck,yellow,0,0,0,.102,.101,.095);
  egg(duck,red,0,-.013,.105,.065,.016,.051);
  egg(duck,orange,0,-.024,.102,.06,.012,.052);
  egg(duck,orange,0,-.005,.104,.067,.017,.055);
  for(const s of [-1,1]){
    egg(duck,black,s*.061,.01,.077,.014,.017,.012);
    egg(duck,shine,s*.061-.004,.015,.089,.003);
    const arm=group(pilot,s*.38,.326,.219);
    arm.rotation.x=pi/2+.198;arm.rotation.z=-s*.11;
    const paw=loft(arm,fur,36,22,(a,t,col)=>{
      const r=.103*Math.sqrt(Math.max(.0001,1-((t-.5)*2)**2))*(1.16-.24*t);
      col.copy(amber).lerp(milk,fade(t,.49,1)*.88);
      return [cos(a)*r,-.258+.497*t,-sin(a)*r];
    });
    groom(arm,paw,1800,true);
    const band=group(pilot,s*.404,.361,.134);
    band.rotation.x=.217;band.rotation.y=s*.23;
    float(band,orange,.13,.066,35);
    band.scale.set(.98,1,1.61);
    const seam=ring(band,orange,0,0,.057,.161,.003,64);
    seam.rotation.x=0;
    box(band,api.ivory,0,.193,0,.08,.008,.035,.004);
    for(let k=-2;k<3;k++)box(band,blue,.012*k,.198,0,.006,.003,.022,.001);
    const lever=group(pilot,s*.382,.107,.495);
    cyl(lever,steel,0,0,0,.087,.045,.099);
    cyl(lever,rubber,0,.027,0,.064,.032,.071);
    cyl(lever,rim,0,.052,0,.045,.019,.058);
    cyl(lever,red,0,.092,0,.037,.08);
    cyl(lever,rubber,0,.139,0,.059,.046,.048);
    egg(lever,rubber,0,.162,0,.063,.032,.062);
    egg(lever,pink,0,.186,-.052,.073,.047,.061);
    for(let j=0;j<4;j++){
      const x=s*(j-1.5)*.032,dy=.009*Math.abs(1.5-j);
      taper(lever,pink,[[x,.202-dy,-.046],[x,.206-dy,.009],[x,.19-dy,.045],[x,.156-dy,.056]],.024,.013);
      egg(lever,pink,x,.156-dy,.056,.013,.015,.013);
    }
  }
}