// The pilot is built from a tapered head, haunches, paws and small fur
// tufts, with the cream markings following the surface of the muzzle.
export function makePilot(api,seat) {
  const {T,group,mesh,standard,egg,cyl,ring,rod,box,hose,rim,steel,rubber}=api;
  const pi=Math.PI;
  const coat=standard(0xffffff,.01,.86,{vertexColors:true});
  const apricot=new T.Color(0xd4771c),cream=new T.Color(0xffdeaa),russet=new T.Color(0x9f4f24);
  const nose=standard(0xf48e82,.03,.38);
  const pink=standard(0xffac98,0,.68);
  const black=standard(0x1d0f0d,.03,.15);
  const brown=standard(0x5e2a1c,.04,.62);
  const milk=standard(0xffe6c6,.01,.74);
  const glint=standard(0xfffbdf,0,.13,{emissive:0xffffff,emissiveIntensity:1});
  const tube=standard(0xffc900,.05,.22), orange=standard(0xff5306,.025,.27);
  const blue=standard(0x175fea,.17,.22), lens=standard(0x113875,.38,.105);
  const red=standard(0xd52f22,.2,.39);
  const body=group(seat,0,0,.025);
  body.scale.set(1.055,1.02,1.04);
  let seed=8140;
  function random() {
    seed=Math.imul(seed,1664525)+1013904223>>>0;
    return seed/4294967296;
  }

  function fluff(parent,x,y,z,w,h,d,head,quantity) {
    const geo=new T.SphereGeometry(1,48,30);
    const {position:p}=geo.attributes;
    const c=new T.Color(),cols=[],pos=[],hairColors=[],normals=[];
    // The lower half flares towards the cheek pouches.
    function sample(u,v,k) {
      const cheek=Math.exp(-((v+.31)**2)*7);
      const side=Math.abs(u),front=Math.max(0,k);
      const width=head?1+.13*cheek-.051*v:1;
      const light=head ? (-v-.21+.36*front**6+.23*side*front+.04*Math.sin(13*u+8*v)) : k-.41;
      c.copy(apricot).lerp(russet,.14*(1-k)).lerp(cream,T.MathUtils.smoothstep(light,-.15,.095));
      return [u*w*width,v*h,k*d+(head ? front*cheek*.036 : 0)];
    }
    for(let i=0;i<p.count;i++) {
      const pt=sample(p.getX(i),p.getY(i),p.getZ(i));
      p.setXYZ(i,...pt);
      cols.push(c.r,c.g,c.b);
    }
    geo.setAttribute("color",new T.Float32BufferAttribute(cols,3));
    geo.computeVertexNormals();
    mesh(parent,geo,coat,x,y,z);

    for(let i=0;i<quantity;i++) {
      const v=random()*2-1,theta=random()*pi*2,s=Math.sqrt(1-v*v);
      const u=Math.sin(theta)*s, k=Math.cos(theta)*s;
      const [a,b,f]=sample(u,v,k);
      const l=.009+random()*.016,t=.0017+random()*.0024;
      c.multiplyScalar(.68+.56*random());
      const dx=t*Math.cos(theta),dz=-t*Math.sin(theta);
      pos.push(a-dx,b,f-dz, a+u*l*.83,b+v*l-l*.58,f+k*l*.71, a+dx,b,f+dz);
      for(let j=0;j<3;j++) {
        hairColors.push(c.r,c.g,c.b);
        normals.push(u,v,k);
      }
    }
    const tufts=new T.BufferGeometry();
    tufts.setAttribute("position",new T.Float32BufferAttribute(pos,3));
    tufts.setAttribute("color",new T.Float32BufferAttribute(hairColors,3));
    tufts.setAttribute("normal",new T.Float32BufferAttribute(normals,3));
    mesh(parent,tufts,coat,x,y,z);
  }
  fluff(body,0,.334,-.057,.363,.357,.33,false,2900);
  const head=group(body,0,.644,.041);
  head.rotation.x=-.11;
  head.scale.set(1.095,1.08,1.09);
  fluff(head,0,0,0,.345,.298,.299,true,14400);
  // Cheeks, inner and outer ears, eyes and fine whiskers.
  for(const s of [-1,1]) {
    const ear=group(head,s*.263,.179,-.036);
    ear.rotation.z=-s*.32;ear.rotation.y=s*.52;
    egg(ear,standard(0xc6773d,0,.76),0,0,0,.097,.113,.054);
    egg(ear,pink,0,.003,.022,.081,.093,.041);
    egg(ear,nose,0,-.013,.044,.059,.067,.024);
    egg(head,brown,s*.147,.045,.268,.056,.055,.041);
    egg(head,black,s*.147,.046,.276,.05,.049,.043);
    egg(head,glint,s*.147-.012,.065,.315,.01);
    egg(head,glint,s*.147+.012,.033,.316,.0045);
    egg(head,milk,s*.047,-.034,.319,.07,.053,.045);
    hose(head,brown,[[0,-.044,.361],[s*.036,-.069,.355],[s*.078,-.066,.339]],.0048);
    for(let i=0;i<4;i++) {
      hose(head,milk,[[s*.064,-.066+i*.014,.35],[s*.231,-.067+i*.021,.355],
        [s*(.417+.04*(i%2)),-.145+i*.062,.321]],.00155,8);
    }
    // Blue goggles tucked above the brow, elastic band behind the ears.
    const eyepiece=group(head,s*.104,.24,.155);
    eyepiece.rotation.y=s*.33;
    eyepiece.rotation.x=-.81;
    egg(eyepiece,blue,0,0,0,.108,.073,.043);
    egg(eyepiece,rim,0,0,.019,.09,.059,.039);
    egg(eyepiece,lens,0,0,.031,.083,.05,.034);
    egg(eyepiece,glint,-.022,.02,.062,.025,.004,.004);
    hose(head,blue,[[s*.174,.241,.15],[s*.264,.167,.111],[s*.332,.033,.015],[s*.278,-.023,-.163],[s*.167,.005,-.265],[0,.008,-.301]],.018);
  }
  rod(head,blue,[-.035,.243,.18],[.035,.243,.18],.019);
  egg(head,nose,0,.007,.356,.036,.023,.024);
  for(const s of [-1,1])egg(head,brown,s*.019,.007,.375,.006,.003,.003);

  // Inflatable swim ring, rubber duck and arm floats.
  ring(body,tube,0,.181,0,.36,.088);
  ring(body,tube,0,.179,0,.448,.005);
  const duck=group(body,.01,.303,.395);
  egg(duck,tube,0,0,0,.102,.098,.098);
  egg(duck,orange,0,-.019,.087,.063,.024,.051);
  for(const s of [-1,1])egg(duck,black,s*.057,.011,.078,.014,.018,.012);
  for(const s of [-1,1]) {
    const arm=group(body,s*.374,.34,.15);
    arm.rotation.z=-s*.24;
    egg(arm,milk,0,0,.047,.099,.098,.222);
    const cuff=egg(arm,orange,0,.011,-.014,.159,.159,.129);
    cuff.rotation.y=s*.1;
    ring(arm,orange,0,.011,.002,.158,.007).rotation.x=0;
    box(arm,api.ivory,0,.151,-.017,.087,.012,.048);
    const lever=group(body,s*.386,.117,.448);
    cyl(lever,steel,0,0,0,.081,.059,.09);
    cyl(lever,rubber,0,.044,0,.057,.044,.063);
    cyl(lever,red,0,.093,0,.035,.092);
    egg(lever,rubber,0,.152,0,.059);
    egg(lever,pink,0,.204,-.045,.071,.061,.099);
    for(let j=-1;j<3;j++)egg(lever,pink,s*(j-.5)*.032,.184,.023,.018,.04,.031);
  }
}