export function createEruption(THREE) {
  const light = new THREE.Color();
  const cream = new THREE.Color(0xffe6bc);
  const blue = new THREE.Color(0xa6e7ff);
  const hot = new THREE.Color(0xffbd62);
  const ice = new THREE.Color(0x5ca7ed);
  const originY = 1.77;

  // The column widens into a ragged front, then burns out as the debris takes over.
  const column = new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{age:{value:0},tint:{value:light}},
    vertexShader:`
      varying vec2 uv0;
      void main(){ uv0=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }
    `,
    fragmentShader:`
      varying vec2 uv0;
      uniform float age;
      uniform vec3 tint;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
      }
      void main(){
        float y=uv0.y;
        float x=uv0.x-.5;
        float air=noise(vec2(uv0.x*9.,y*6.-age*9.));
        float detail=noise(vec2(uv0.x*23.,y*14.-age*19.));
        float drift=(air-.5)*(.08+.18*y);
        float width=mix(.16,.42,smoothstep(.04,.7,y))*(.81+.42*air);
        float body=1.-smoothstep(width*.18,width,abs(x+drift));
        float crest=clamp(sqrt(age)*2.8,0.,1.15);
        float top=1.-smoothstep(crest-.22,crest, y+.22*(detail-.5));
        float fade=(1.-smoothstep(.07,.69,age))*(1.-smoothstep(.44,1.,y));
        float base=smoothstep(.002,.045,y);
        float alpha=body*top*fade*base*(.55+.45*detail);
        float white=body*body*(1.-smoothstep(.045,.6,age))*(1.-y*.85);
        gl_FragColor=vec4(mix(tint,vec3(1.,.98,.93),white)*1.2,alpha);
      }
    `
  }));
  column.renderOrder=3;

  const count=232;
  const positions=new Float32Array(count*3);
  const velocities=new Float32Array(count*3);
  const metadata=new Float32Array(count*3);
  for(let i=0;i<count;i++){
    const seed=((i*193)%239)/239;
    const angle=i*2.399963;
    const debris=i%4===0;
    const scatter=((i*71)%233)/233;
    const spread=debris ? 3.8+3.7*scatter : .43+2.25*scatter;
    const speed=debris ? 1.9+3.1*seed : 3.8+5.9*seed;
    velocities.set([Math.cos(angle)*spread,speed,Math.sin(angle)*spread],i*3);
    positions.set([Math.cos(angle)*.2,0,Math.sin(angle)*.2],i*3);
    metadata.set([.36+1.02*((i*53)%229)/229,seed,.01+.13*((i*103)%231)/231],i*3);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.BufferAttribute(positions,3));
  geometry.setAttribute("velocity",new THREE.BufferAttribute(velocities,3));
  geometry.setAttribute("traits",new THREE.BufferAttribute(metadata,3));
  const sparks=new THREE.Points(geometry,new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{age:{value:0},tint:{value:light},pointScale:{value:65}},
    vertexShader:`
      attribute vec3 velocity;
      attribute vec3 traits;
      uniform float age;
      uniform float pointScale;
      varying float alive;
      varying float heat;
      void main(){
        float t=age-traits.z;
        float life=clamp(t/traits.x,0.,1.);
        alive=step(0.,t)*pow(1.-life,1.35);
        heat=1.-life;
        vec3 p=position+velocity*max(t,0.);
        p.y-=7.8*t*t;
        alive*=smoothstep(-.8,-.4,p.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=pointScale*(.023+.042*traits.y)*(.63+.37*heat);
      }
    `,
    fragmentShader:`
      uniform vec3 tint;
      varying float alive;
      varying float heat;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float ember=1.-smoothstep(.20,.5,length(p));
        gl_FragColor=vec4(mix(tint,vec3(1.,.93,.75),heat*.72)*1.36,ember*alive);
      }
    `
  }));
  sparks.position.y=originY;
  sparks.frustumCulled=false;
  sparks.renderOrder=4;

  const root=new THREE.Group();
  root.add(column,sparks);
  function render(age,gold,camera,pointScale){
    root.visible=age>=0 && age<1.53;
    if(!root.visible) return;
    light.copy(gold?hot:ice).lerp(gold?cream:blue,.45);
    const height=2.2+1.35*Math.min(1,age*5);
    column.visible=age<.72;
    column.scale.set(1.85+1.7*age,height,1);
    column.position.y=originY+height*.48;
    column.quaternion.copy(camera.quaternion);
    column.material.uniforms.age.value=age;
    sparks.material.uniforms.age.value=age;
    sparks.material.uniforms.pointScale.value=pointScale;
  }
  return {root,render};
}
