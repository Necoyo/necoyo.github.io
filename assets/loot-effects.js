import { impactAt, unlockAt, releaseAt } from "./loot-motion.js?v=23";

// Ground, sky, light and particulate effects share the camera's projected
// floor and magazine positions. Units on both axes are viewport heights.
export function createEffects(THREE,scene) {
  const values = {
    age:{value:0}, hit:{value:0}, charge:{value:0},
    ratio:{value:1}, size:{value:1}, rows:{value:1}, solo:{value:0}, sky:{value:0}, fade:{value:0},
    topY:{value:0}, floorY:{value:0}, tint:{value:new THREE.Color()}
  };
  const shared=`
    uniform float age,hit,charge,ratio,size,rows,solo,sky,fade,topY,floorY;
    uniform vec3 tint;
    varying vec2 uv0;
    float sq(float x) { return x*x; }
    float bell(float x) { return exp(-x*x); }
  `;
  function plane(frag,layer) {
    const mat=new THREE.ShaderMaterial({
      uniforms:values,depthWrite:false,depthTest:false,transparent:layer>0,
      blending: layer>0 ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader:`
        varying vec2 uv0;
        void main(){ uv0=uv-.5; gl_Position=vec4(position.xy,0.,1.); }
      `,fragmentShader:shared+frag
    });
    const m=new THREE.Mesh(new THREE.PlaneGeometry(2,2),mat);
    m.frustumCulled=false;
    m.renderOrder=layer;
    scene.add(m);
    return m;
  }
  plane(`
    void main() {
      vec2 p=uv0*vec2(ratio,1.);
      vec3 studio=mix(vec3(.714,.825,.918),vec3(.51,.601,.68),smoothstep(-.05,.72,p.y));
      studio+=vec3(.01,.026,.025)*sin(2.2*p.x-3.*p.y);
      vec2 pool=vec2(p.x,(p.y-floorY)*2.29);
      studio=mix(studio,vec3(.171,.243,.483),exp(-dot(pool,pool)/sq(.592*size)));
      studio+=.09*exp(-sq((length(pool)-.64)/.48))*vec3(.55,.78,1.);
      vec3 upper=mix(vec3(.416,.524,.628),vec3(.069,.093,.261),smoothstep(-.65,.58,p.y-.27*sq(p.x)));
      upper+=vec3(.21,.123,.02)*bell(p.x/.25)*(1.-smoothstep(-.55,.18,p.y));
      float ribbon=p.y-.84+.53*sq(p.x+.26)+age*.5;
      upper+=vec3(.042,.083,.061)*bell(ribbon/.022)*smoothstep(.15,.83,abs(p.x));
      upper+=vec3(.084,.066,.06)*bell((ribbon+.05)/.008)*smoothstep(.22,.91,abs(p.x));
      // Short slivers of disturbed powder skim the floor after impact.
      float shock=smoothstep(.074,.115,hit)*(1.-smoothstep(.148,.32,hit));
      float dist=length(pool);
      float dir=atan(pool.y,pool.x);
      float rays=pow(abs(sin(7.*dir+.56*sin(11.*dir))),28.);
      studio+=shock*rays*bell((dist-.27-hit)/.154)*vec3(.276,.241,.179);
      vec3 col=mix(studio,upper,sky);
      vec3 dusk=mix(vec3(.062,.113,.192),vec3(.153,.274,.40),exp(-sq(p.x/1.1)-sq((p.y-.5)/.83)));
      // Tilt back down into the blue-lit exhibition floor.
      float deck=1.-smoothstep(-.21,.02,p.y);
      vec3 hall=mix(vec3(.708,.824,.938),vec3(.385,.481,.598),smoothstep(.0,.56,p.y));
      hall=mix(hall,vec3(.227,.342,.557),deck*.94);
      hall*=1.-.23*sq(uv0.x*1.7);
      hall+=.06*bell((p.y+.06)/.13);
      hall=mix(hall,vec3(.132,.216,.36),smoothstep(.18,.61,-p.y));
      // When the stage wraps, the rear platforms stand on a second pool of light.
      hall=mix(hall,vec3(.24,.336,.524),(rows-1.)*.89*bell((p.y-.081)/.128));
      col=mix(col,mix(hall,dusk,solo),fade);
      gl_FragColor=vec4(col,1.);
    }
  `,-100);
  const coil=plane(`
    void main(){
      vec2 p=vec2(uv0.x*ratio,uv0.y-topY);
      vec3 warm=vec3(1.,.805,.055);
      float on=smoothstep(.0,.11,charge)*(1.-smoothstep(.09,.218,age));
      float wrap=smoothstep(.025,.25,charge)*(1.-smoothstep(.55,.93,charge));
      float h=max(p.y,0.);
      float v=h/(.67+.33*wrap);
      float start=smoothstep(-.012,.045,p.y);
      float end=1.-smoothstep(.04,.37,v);
      float light=bell(length(p)/.069)*.58+bell(length(p)/.149)*.18;
      light+=bell(p.x/.007)*start*end*.47+bell(p.x/.026)*start*end*.28;
      vec3 col=light*warm*on*.62;
      if(p.y>0. && wrap>0.){
        for(int i=0;i<4;i++){
          float id=float(i);
          float angle=1.5708*id+charge*9.7-13.*v+sin(v*16.+id)*.33;
          float width=.003+v*.03+.006*(1.+cos(angle+v*33.));
          float x=p.x-(.01+1.09*v)*sin(angle);
          float thread=.34*bell(x/width)+.205*bell(x/(width*2.7));
          thread*=.67+.26*cos(54.*v+id*4.+charge*19.)+.11*sin(v*145.+id*11.+charge*30.);
          vec3 beam=mix(vec3(.16,.59,.38),warm,.56+.42*cos(angle));
          col+=thread*beam*wrap*start*(1.-smoothstep(.17,.53,v));
        }
      }
      float flare=smoothstep(-.015,.079,age)*(1.-smoothstep(.095,.217,age));
      vec3 flash=mix(tint,vec3(1.,.935,.462),.63);
      float ball=length(p*vec2(1.,.84));
      col+=flash*flare*(bell(ball/.215)*.62+bell(ball/.43)*.215)*smoothstep(-.345,.061,p.y);
      col+=flash*flare*bell((p.y+.137)/.009)*bell(p.x/.47);
      float shaft=smoothstep(-.02,.09,age)*(1.-smoothstep(.17,.57,age));
      col+=shaft*flash*(.22*bell(p.x/.185)+.17*bell(p.x/.078))*smoothstep(-.145,.04,p.y);
      gl_FragColor=vec4(col,1.);
    }
  `,3);
  const traits=[],corners=[];
  // Dust clouds, flying grit, charging flecks, holo tiles, glittering stars.
  for(const [kind,count] of [[0,48],[1,15],[2,133],[3,38],[4,87]]) {
    for(let i=0;i<count;i++){
      const a=i*2.399963;
      for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]) {
        traits.push(kind,a,(i*71%137)/137,(i*113%157)/157);
        corners.push(x,y,0);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("traits",new THREE.Float32BufferAttribute(traits,4));
  geo.setAttribute("position",new THREE.Float32BufferAttribute(corners,3));
  const mat=new THREE.ShaderMaterial({
    uniforms:values,depthWrite:false,depthTest:false,transparent:true,side:THREE.DoubleSide,
    vertexShader:shared+`
      attribute vec4 traits;
      varying vec4 pigment;
      varying float kind;
      void main(){
        kind=traits.x;
        float a=traits.y,b=traits.z,c=traits.w;
        vec2 dir=vec2(cos(a),sin(a));
        vec2 origin=vec2(0.,floorY);
        vec2 dims=vec2(.0);
        float spin=0.;
        vec4 color=vec4(0.);
        if(kind<.5){
          float dt=max(0.,hit-.064);
          float u=1.-exp(-dt*5.2);
          float d=.142+(.065+.191*b)*u;
          origin+=dir*vec2(d,.048+.027*u)*size;
          origin.y+=dt*(.03+.032*c)-.005;
          dims=vec2(.111,.078)*u*(.72+b)*size;
          color=vec4(.91,.892,.816,.265*smoothstep(.03,.135,dt)*(1.-smoothstep(.38,1.07+.28*c,dt)));
          if(sin(a)>.0 && abs(origin.x)<.187) color.a=0.;
        } else if(kind<1.5){
          float dt=max(0.,hit-.095);
          origin+=dir*vec2(.18+.64*dt*(1.+b),.062+.15*dt);
          origin.y+=max(0.,dt*(.27+c*.92-2.8*dt));
          spin=a+dt*21.;
          dims=vec2(.006,.0028)*(.4+c);
          color=vec4(.26,.26,.28,smoothstep(.0,.052,dt)*(1.-smoothstep(.16,.59,dt)));
        } else if(kind<2.5){
          float u=fract(.67*b+charge*(1.12+.8*c));
          origin.y=topY+u*(.058+.213*c);
          origin.x=sin(a+charge*6.)*(.04+u*.125);
          dims=vec2(.0013+.003*b);
          color=vec4(1.,.978,.55,sin(u*3.14159)*smoothstep(.02,.17,charge)*(1.-smoothstep(.03,.21,age)));
        } else if(kind<3.5) {
          float u=smoothstep(-.075,.228,age);
          origin.y=topY+.023;
          origin+=dir*(.045+u*(.19+.23*c));
          spin=a+age*7.;
          dims=vec2(.005+.019*b,.002+.009*c)*(.53+u);
          color=vec4(.247,.93,1.,smoothstep(-.084,-.014,age)*(1.-smoothstep(.062,.205,age))*.51);
        } else {
          float dt=max(.0,age-.175*b);
          origin.y=mix(topY,-.58,sky)+dt*(1.65+c*2.1-2.2*dt);
          origin.x=dir.x*(.03+.27*dt+.093*b);
          float gleam=pow(.5+.5*sin(a+dt*29.),3.);
          dims=vec2(.004+.008*gleam,.005+.014*gleam+.012*(1.-smoothstep(.16,.48,age)));
          color=vec4(mix(vec3(1.,.74,.22),vec3(1.),b),smoothstep(.0,.116,dt)*(.31+.62*c)*(1.-smoothstep(.47,1.13,age)));
        }
        uv0=position.xy;
        pigment=color;
        vec2 offset=dims*position.xy;
        origin+=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*offset;
        gl_Position=vec4(origin*vec2(2./ratio,2.),0.,1.);
      }
    `,
    fragmentShader:shared+`
      varying vec4 pigment;
      varying float kind;
      void main(){
        float opacity=pigment.a;
        float rad=length(uv0);
        if(kind<.5){
          opacity*=(.86+.14*sin(uv0.y*11.+charge*5.+sin(13.*uv0.x)))*bell(rad*1.81)*(1.-smoothstep(.76,1.,rad));
        } else if(kind<1.5) opacity*=1.-smoothstep(.69,1.14,rad);
        else if(kind>3.5){
          vec2 d=abs(uv0);
          opacity*=clamp(bell(d.x*7.)*(1.-d.y)+bell(d.y*7.)*(1.-d.x)+.84*bell(rad*2.),0.,1.);
        } else if(kind<2.5) opacity*=1.-smoothstep(.21,1.,rad);
        gl_FragColor=vec4(pigment.rgb,opacity);
      }`
  });
  mat.forceSinglePass=true;
  const particles=new THREE.Mesh(geo,mat);
  particles.renderOrder=6;
  particles.frustumCulled=false;
  scene.add(particles);
  return function(t,aspect,height,top,floor,sky,fade,color,solo,twoRows) {
    values.rows.value=twoRows ? 2 : 1;
    values.solo.value=solo ? 1 : 0;
    values.age.value=t-releaseAt;
    values.hit.value=t-impactAt;
    values.charge.value=t-unlockAt;
    values.ratio.value=aspect;
    values.size.value=7.6/height;
    values.topY.value=top;
    values.floorY.value=floor;
    values.sky.value=sky;
    values.fade.value=fade;
    values.tint.value.setHex(color);
    coil.visible=t>unlockAt && t<releaseAt+.6;
    particles.visible=t>impactAt && t<releaseAt+1.14;
  };
}
