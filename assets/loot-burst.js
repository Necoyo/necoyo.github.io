// One static mesh of luminous streaks, shared by the launch and the four
// landings. Time is relative to each impact, so slow frames don't change
// the trajectories. Coordinates use stage height as their unit.
export function makeBurst(THREE) {
  const vertices = [], traits = [];
  const count = 252;
  for (let j=0;j<count;j++) {
    const theta = j*2.399963;
    const speed = .31+1.15*((j*71)%251)/251;
    const duration = .39+.92*((j*157)%257)/257;
    for (const [x,y] of [[0,-1],[1,-1],[1,1],[0,-1],[1,1],[0,1]]) {
      vertices.push(x,y,0);
      traits.push(theta,speed,duration,j%5);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  geo.setAttribute("traits",new THREE.Float32BufferAttribute(traits,4));
  const root = new THREE.Group();
  function emitter(landing) {
    const uniforms = {
      age:{value:0},origin:{value:new THREE.Vector2()},aspect:{value:1},
      tint:{value:new THREE.Color()},landing:{value:landing?1:0},power:{value:1}
    };
    const mat = new THREE.ShaderMaterial({
      uniforms,depthTest:false,depthWrite:false,transparent:true,
      blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
      vertexShader:`
        attribute vec4 traits;
        uniform float age, aspect, landing, power;
        uniform vec2 origin;
        varying vec2 coord;
        varying float light, heat;
        void main() {
          float angle=traits.x, speed=traits.y, life=traits.z;
          float streak=step(3.,traits.w);
          float t=max(age,0.);
          vec2 dir=vec2(cos(angle),sin(angle));
          if(landing>.5) dir.y=abs(dir.y)-.09;
          vec2 velocity=dir*speed*vec2(1.65,1.08);
          float drag=1.-exp(-t*3.4);
          vec2 p=velocity*drag*.79;
          p.y+=t*(.33-.58*t);
          vec2 travel=normalize(velocity*2.686*(1.-drag)+vec2(.0,.33-1.16*t));
          float len=mix(.013,.18,streak)*speed*(1.-drag)+.006;
          float width=.0019+.0028*fract(angle*.67);
          light=pow(max(0.,1.-t/life),1.25);
          heat=clamp(1.-t*1.6,0.,1.);
          if(age<0.){
            float remaining=-age;
            p=dir*(.13+speed*remaining*1.5);
            travel=-dir;
            light=streak*smoothstep(.0,.16,.51-remaining)*.7;
            len=.04+.054*speed;
            width*=.72;
          }
          vec2 normal=vec2(-travel.y,travel.x);
          p-=travel*position.x*len;
          p+=normal*position.y*width;
          p*=power;
          gl_Position=vec4((origin+p/vec2(aspect,1.))*2.,0.,1.);
          coord=position.xy;
        }`,
      fragmentShader:`
        uniform vec3 tint;
        varying vec2 coord;
        varying float light,heat;
        void main(){
          float coverage=(1.-abs(coord.y))*(1.-coord.x*coord.x);
          vec3 warm=mix(tint,vec3(1.,.98,.85),.48*heat);
          gl_FragColor=vec4(warm*1.5,coverage*light);
        }`
    });
    mat.forceSinglePass = true;
    const mesh = new THREE.Mesh(geo,mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    mesh.visible = false;
    root.add(mesh);
    return (age,aspect,color,x,y,power) => {
      mesh.visible = age>=(landing?0:-.51) && age<1.32;
      if (!mesh.visible) return;
      uniforms.age.value=age;
      uniforms.origin.value.set(x,y);
      uniforms.aspect.value=aspect;
      uniforms.tint.value.setHex(color);
      uniforms.power.value=power;
    };
  }
  return {root,launch:emitter(false),hits:Array.from({length:4},()=>emitter(true))};
}
