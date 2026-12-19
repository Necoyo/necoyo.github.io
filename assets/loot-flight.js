import { releaseAt, launchAt, landAt } from "./loot-motion.js?v=23";

// Mount the flight rig in the camera plane. The initial rise is in screen
// heights, the pullback and landing are fitted to the actual DOM targets.
export function createFlight(THREE,camera) {
  const smooth=(a,b,x)=>THREE.MathUtils.smoothstep(x,a,b);
  const lerp=THREE.MathUtils.lerp;
  const rig=new THREE.Group();
  camera.add(rig);
  rig.position.z=-7;
  const casing=new THREE.MeshStandardMaterial({color:0xc2cbd8,roughness:.27,metalness:.63});
  const edge=new THREE.MeshStandardMaterial({color:0xe9f0ff,roughness:.18,metalness:.46});
  const groove=new THREE.MeshStandardMaterial({color:0x273148,roughness:.47,metalness:.35});
  const shell=new THREE.CylinderGeometry(.495,.5,.136,48);
  const lip=new THREE.TorusGeometry(.469,.024,8,48);
  const bezel=new THREE.CylinderGeometry(.441,.441,.017,48);
  const lens=new THREE.CylinderGeometry(.403,.403,.016,48);
  const bright=new THREE.TorusGeometry(.398,.011,6,40);
  const steps=34;
  const glass=document.createElement("canvas");
  glass.width=glass.height=128;
  const ctx=glass.getContext("2d");
  const shine=ctx.createRadialGradient(64,58,4,64,64,64);
  shine.addColorStop(0,"#ffffff");
  shine.addColorStop(.44,"#c0c6d6");
  shine.addColorStop(.91,"#373d51");
  shine.addColorStop(1,"#121931");
  ctx.fillStyle=shine;
  ctx.fillRect(0,0,128,128);
  const texture=new THREE.CanvasTexture(glass);
  texture.colorSpace=THREE.SRGBColorSpace;
  const orbs=Array.from({length:4},()=>{
    const disc=new THREE.Group();
    const lensMat=new THREE.MeshStandardMaterial({roughness:.4,metalness:.37,map:texture,emissiveMap:texture});
    const line=new THREE.MeshBasicMaterial({toneMapped:false});
    disc.add(new THREE.Mesh(shell,casing));
    for (const sign of [-1,1]) {
      for (const [geo,finish,y] of [[lip,edge,.063],[bezel,groove,.073],[lens,lensMat,.09],[bright,line,.102]]) {
        const part=new THREE.Mesh(geo,finish);
        if(geo===lip || geo===bright) part.rotation.x=Math.PI/2;
        part.position.y=y*sign;
        disc.add(part);
      }
    }
    const geo=new THREE.PlaneGeometry(1,1,1,steps);
    const mat=new THREE.ShaderMaterial({
      uniforms:{tone:{value:new THREE.Color()},strength:{value:0}},
      depthWrite:false,transparent:true,side:THREE.DoubleSide,
      vertexShader:`
        varying vec2 coord;
        void main(){coord=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
      `,
      fragmentShader:`
        varying vec2 coord;
        uniform vec3 tone;
        uniform float strength;
        void main(){
          float across=abs(2.*coord.x-1.);
          float along=coord.y;
          float wall=1.-smoothstep(.76,.99,across);
          float seam=exp(-pow(abs(across-.77)*23.,2.));
          vec3 beam=mix(tone,vec3(1.),.24*(1.-across)+.33*seam);
          float alpha=(.75*wall+.18*seam+.22*(1.-across))*smoothstep(.0,.86,along);
          gl_FragColor=vec4(beam,strength*alpha);
        }
      `
    });
    mat.forceSinglePass=true;
    const ribbon=new THREE.Mesh(geo,mat);
    ribbon.frustumCulled=false;
    ribbon.renderOrder=4;
    rig.add(disc,ribbon);
    return {disc,lensMat,line,ribbon};
  });
  const points=Array.from({length:steps+1},()=>new THREE.Vector2());
  const shades={common:0xd9f4ff,rare:0x47cfff,epic:0xdd63ff,legendary:0xffa524};
  return function(t,height,aspect,top,tiers,targets) {
    rig.visible=t>=releaseAt && (tiers.length===4 || t<landAt(0,true));
    if (!rig.visible) return;
    rig.scale.setScalar(height);
    const solo=tiers.length===1;
    const age=t-releaseAt;
    for (const [i,{disc,lensMat,line,ribbon}] of orbs.entries()) {
      const dest=targets[i];
      const elapsed=t-launchAt(i);
      const end=landAt(i,solo)-releaseAt;
      disc.visible=!!dest && elapsed>=0 && (!solo || age<end);
      ribbon.visible=disc.visible && age<end;
      if (!disc.visible) continue;
      const color=shades[tiers[i]];
      line.color.setHex(color);
      lensMat.color.copy(line.color).multiplyScalar(.37);
      lensMat.emissive.copy(line.color).multiplyScalar(.64);
      const lane=solo ? 0 : (dest.twoRows ? (i<2 ? .107:.194)*Math.sign(dest.x) : (i-1.5)*.136);
      const laneX=lane*Math.min(1,aspect/.9);
      const rise=smooth(.261+.014*i,.394+.020*i,age);
      const heightAtApex=(solo ? .34:.413-.063*Math.sin(.93*i)-.02*(i%2))-.206*smooth(.375,.78,age);
      const approach=smooth(.199,.29,age);
      const fallStart=solo ? .81:.613+.039*i;
      const falling=THREE.MathUtils.clamp((age-fallStart)/(end-fallStart),0,1);
      const closeUp=1-smooth(.242,.402,age);
      const apexWidth=solo ? .139:.088;
      const headWidth=lerp(apexWidth+.203*closeUp,dest.width*aspect,smooth(.6,1,falling));
      const size=headWidth*(.43+.57*smooth(0,.068,elapsed));
      const spread=laneX*rise;
      const x=lerp(spread,dest.x*aspect,smooth(0,.93,falling));
      // The leading discs clear the rim first. Accelerate past the lens,
      // then ease the camera up behind them without crossing the stack.
      const rocket=top+elapsed*(2.72+.72*smooth(.155,.232,age));
      const catchUp=heightAtApex-(1-rise)*(.087+.191*i);
      const y=lerp(lerp(rocket,catchUp,approach),dest.y,falling*falling);
      disc.position.set(x,y,(i-1.5)*.303*(1-smooth(.34,.45,age))+.014*i);
      disc.scale.setScalar(size);
      const spin=(solo?11:15)*elapsed+i*1.43;
      const finalSpin=.23+Math.PI*Math.round(((end-.066-.033*i)*(solo?11:15)+i*1.43)/Math.PI);
      disc.rotation.set(lerp(.258,lerp(spin,finalSpin,smooth(.74,1,falling)),smooth(.189,.344,age)),
        .46*Math.sin(spin*.89),.54*Math.sin(spin*.67+i)*(1-falling)*smooth(.21,.33,age));
      if(age>=end) {
        // The spinning token becomes the display base. Settle the rim on the
        // floor and hold it steady when the stage stops rendering.
        const dt=age-end;
        const bounce=Math.sin(Math.min(dt/.156,1)*Math.PI);
        disc.position.y+=size*.057*bounce;
        disc.rotation.set(.218+.071*bounce,0,0);
        disc.scale.y*=.67-.24*bounce;
        lensMat.emissive.copy(line.color).multiplyScalar(1.42+1.25*bounce);
        continue;
      }
      const buf=ribbon.geometry.attributes.position;
      const liftLength=Math.min(Math.max(0,y-top),.066+Math.min(elapsed,.225)*5.7)*(1-smooth(.42,.754,age));
      const fallLength=smooth(.0,.64,falling)*.29;
      // Following the head backwards creates a curved tip and a vertical core.
      for(let j=0;j<=steps;j++) {
        const u=j/steps;
        const tail=Math.max(0,falling-u*.29);
        const oldX=lerp(laneX*rise,dest.x*aspect,smooth(0,.93,tail));
        const oldY=lerp(heightAtApex,dest.y,tail*tail);
        points[j].set(lerp(x,x*.737,smooth(0,.135,u)*rise*(1-smooth(.46,.69,age)))+oldX-x,
          y-u*liftLength+(oldY-lerp(heightAtApex,dest.y,falling*falling))+fallLength*u);
      }
      for(let j=0;j<=steps;j++) {
        const here=points[j];
        const before=points[Math.max(0,j-1)],after=points[Math.min(steps,j+1)];
        const dx=after.x-before.x,dy=after.y-before.y;
        const radius=(.47+.094*j/steps)*Math.min(size,apexWidth+.1*closeUp);
        const q=radius/Math.max(.0001,Math.hypot(dx,dy));
        buf.setXYZ(2*j,here.x+dy*q,here.y-dx*q,-.61);
        buf.setXYZ(2*j+1,here.x-dy*q,here.y+dx*q,-.61);
      }
      buf.needsUpdate=true;
      const m=ribbon.material.uniforms;
      m.tone.value.copy(line.color).convertLinearToSRGB();
      m.strength.value=(1-smooth(.49,.74,age))*.77+.7*smooth(.07,.49,falling)*(1-smooth(.85,1,falling));
    }
  };
}
