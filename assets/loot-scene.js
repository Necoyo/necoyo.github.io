import * as THREE from "./loot/three.module.min.js";
import { createCrate } from "./loot-crate.js?v=2";
import { crateOpenBy, releaseAt, launchAt, landAt } from "./loot-motion.js";

const TIER_LIGHTS = { common:0xcbd6e3,rare:0x50c5ff,legendary:0xffb84f };
const clamp = THREE.MathUtils.clamp;
const ease = t => t * t * (3 - 2 * t);

export function createScene(canvas, vault) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha:true, antialias:true });
  renderer.setClearColor(0,0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,1.65));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera();
  const forward = new THREE.Vector3(3.55,3.35,7.1).normalize();
  const side = new THREE.Vector3().crossVectors(new THREE.Vector3(0,1,0),forward).normalize();
  const up = new THREE.Vector3().crossVectors(forward,side).normalize();
  const mark = new THREE.Vector3();
  scene.add(new THREE.HemisphereLight(0xbad7f3,0x33415b,1.52));
  const key = new THREE.DirectionalLight(0xfff0db,3.1);
  key.position.set(-4,7,5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x8bcfff,3.1);
  rim.position.set(1,4,-5);
  scene.add(rim);

  // Softboxes give the crate's metal a broad reflection instead of a flat tint.
  const softbox = document.createElement("canvas");
  softbox.width = 256;
  softbox.height = 128;
  const paint = softbox.getContext("2d");
  paint.fillStyle = "#34475d";
  paint.fillRect(0,0,256,128);
  for (const [x,y,size,color] of [[74,33,52,"#f7efdf"],[174,29,53,"#80b6f3"],[219,64,28,"#bdd8f2"]]) {
    const falloff = paint.createRadialGradient(x,y,5,x,y,size);
    falloff.addColorStop(0,color);
    falloff.addColorStop(1,color+"00");
    paint.fillStyle = falloff;
    paint.fillRect(0,0,256,128);
  }
  const lightMap = new THREE.CanvasTexture(softbox);
  lightMap.mapping = THREE.EquirectangularReflectionMapping;
  lightMap.colorSpace = THREE.SRGBColorSpace;
  scene.environment = lightMap;
  scene.environmentIntensity = .76;

  const crate = createCrate(THREE);
  scene.add(crate.group);
  const glow = new THREE.PointLight(0x88ccff,0,10,2);
  glow.position.set(0,2.9,1);
  scene.add(glow);

  const gradient = document.createElement("canvas");
  gradient.width = gradient.height = 96;
  const ctx = gradient.getContext("2d");
  const fade = ctx.createRadialGradient(48,48,1,48,48,47);
  fade.addColorStop(0,"#030614dc");
  fade.addColorStop(.52,"#0306148a");
  fade.addColorStop(1,"#03061400");
  ctx.fillStyle = fade;
  ctx.fillRect(0,0,96,96);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(5.1,4.2),new THREE.MeshBasicMaterial({
    map:new THREE.CanvasTexture(gradient),transparent:true,depthWrite:false
  }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = .008;
  scene.add(shadow);

  const dock = new THREE.Group();
  const dockBase = new THREE.Mesh(new THREE.CylinderGeometry(2.07,2.21,.13,12),new THREE.MeshStandardMaterial({
    color:0x26374a,metalness:.62,roughness:.36
  }));
  dockBase.position.y = -.069;
  dock.add(dockBase);
  const dockLineGeometry = new THREE.TorusGeometry(1.95,.016,8,66);
  const dockLine = new THREE.Mesh(dockLineGeometry,new THREE.MeshStandardMaterial({
    color:0x487c92,metalness:.4,roughness:.3,emissive:0x226487,emissiveIntensity:.65
  }));
  dockLine.rotation.x = -Math.PI/2;
  dockLine.position.y = .004;
  dock.add(dockLine);
  for(let i=0;i<8;i++){
    const marker = new THREE.Mesh(new THREE.BoxGeometry(.24,.012,.045),dockLine.material);
    const angle = i*Math.PI/4;
    marker.position.set(1.65*Math.cos(angle),.011,1.65*Math.sin(angle));
    marker.rotation.y = -angle;
    dock.add(marker);
  }
  scene.add(dock);
  const pulse = new THREE.Mesh(new THREE.TorusGeometry(.8,.018,8,66),new THREE.MeshBasicMaterial({
    color:0x8bdfff,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending
  }));
  pulse.rotation.x = -Math.PI/2;
  pulse.position.y = .025;
  scene.add(pulse);

  const plumeMap = document.createElement("canvas");
  plumeMap.width = 64;
  plumeMap.height = 192;
  const plumePaint = plumeMap.getContext("2d");
  const cross = plumePaint.createLinearGradient(0,0,64,0);
  cross.addColorStop(0,"#ffffff00");
  cross.addColorStop(.38,"#ffffff20");
  cross.addColorStop(.5,"#ffffffd9");
  cross.addColorStop(.62,"#ffffff20");
  cross.addColorStop(1,"#ffffff00");
  plumePaint.fillStyle = cross;
  plumePaint.fillRect(0,0,64,192);
  plumePaint.globalCompositeOperation = "destination-in";
  const taper = plumePaint.createLinearGradient(0,0,0,192);
  taper.addColorStop(0,"#ffffff00");
  taper.addColorStop(.76,"#ffffffa8");
  taper.addColorStop(.93,"#ffffffff");
  taper.addColorStop(1,"#ffffff00");
  plumePaint.fillStyle = taper;
  plumePaint.fillRect(0,0,64,192);
  const plume = new THREE.Sprite(new THREE.SpriteMaterial({
    map:new THREE.CanvasTexture(plumeMap),transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending
  }));
  plume.center.set(.5,.04);
  scene.add(plume);

  const discGeometry = new THREE.CylinderGeometry(.257,.285,.087,32);
  const coreGeometry = new THREE.CylinderGeometry(.21,.21,.012,32);
  const rimGeometry = new THREE.TorusGeometry(.238,.015,8,28);
  const trailGeometry = new THREE.CylinderGeometry(.12,.008,1,12,1,true);
  const discs = Array.from({length:4},() => {
    const disc = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({color:0x8c9aaa,metalness:.7,roughness:.27});
    const material = new THREE.MeshStandardMaterial({color:0xe4f6ff,emissive:0x99ccff,emissiveIntensity:1.55});
    const upper = new THREE.Mesh(coreGeometry,material);
    upper.position.y = .048;
    const edge = new THREE.Mesh(rimGeometry,material);
    edge.rotation.x = -Math.PI/2;
    edge.position.y = .044;
    disc.add(new THREE.Mesh(discGeometry,metal),upper,edge);
    const trail = new THREE.Mesh(trailGeometry,new THREE.MeshBasicMaterial({
      color:0x99ccff,transparent:true,opacity:.55,depthWrite:false,blending:THREE.AdditiveBlending
    }));
    scene.add(disc,trail);
    return {disc,material,trail};
  });

  const sparksCount = 74;
  const speeds = Array.from({length:sparksCount},(_,i) => ({
    angle:i * 2.39996, radius:.4 + (i % 7) * .17, height:1.55 + (i % 9) * .23
  }));
  const particles = new Float32Array(sparksCount * 3);
  const sparkGeometry = new THREE.BufferGeometry();
  sparkGeometry.setAttribute("position",new THREE.BufferAttribute(particles,3));
  const sparkMaterial = new THREE.PointsMaterial({color:0xa8e9ff,size:.043,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
  const sparks = new THREE.Points(sparkGeometry,sparkMaterial);
  sparks.frustumCulled = false;
  scene.add(sparks);

  const turntable = new THREE.Group();
  const plinth = new THREE.Group();
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(1.04,1.21,.2,48),new THREE.MeshStandardMaterial({
    color:0x5b5352,metalness:.77,roughness:.28
  }));
  foot.position.y = .045;
  const gold = new THREE.Mesh(new THREE.CylinderGeometry(.95,.96,.04,48),new THREE.MeshStandardMaterial({
    color:0xffd582,emissive:0xffa43d,emissiveIntensity:1.6,metalness:.22,roughness:.37
  }));
  gold.position.y = .162;
  const outerGold = new THREE.Mesh(new THREE.TorusGeometry(1.018,.027,10,66),gold.material);
  outerGold.position.y = .16;
  outerGold.rotation.x = -Math.PI/2;
  plinth.add(foot,gold,outerGold);
  scene.add(plinth,turntable);
  turntable.position.y = .185;
  const spotlight = new THREE.PointLight(0xffb650,0,9,2);
  scene.add(spotlight);
  const worldUp = new THREE.Vector3(0,1,0);
  const previous = new THREE.Vector3();
  const direction = new THREE.Vector3();

  let ratio = 1;
  function resize() {
    const width = Math.max(1,vault.clientWidth);
    const height = Math.max(1,vault.clientHeight);
    ratio = width / height;
    renderer.setSize(width,height,false);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(vault);
  resize();

  function moveCamera(legendary,openingAge) {
    const narrow = ratio < 1.33;
    const pushIn = openingAge < 0 ? 0 : .18 * ease(clamp(openingAge/1.82,0,1)) * (1-ease(clamp((openingAge-1.94)/.74,0,1)));
    const size = legendary ? (narrow ? 6.65 : 4.85) : Math.max(3.95,3.65 / ratio)-pushIn;
    camera.left = -size * ratio / 2;
    camera.right = -camera.left;
    camera.top = size / 2;
    camera.bottom = -camera.top;
    camera.near = .1;
    camera.far = 35;
    const aimY = legendary ? (narrow ? 2.45 : 1.88) : 1.02;
    mark.set(0,aimY,0);
    camera.position.copy(forward).multiplyScalar(10).add(mark);
    camera.lookAt(mark);
    camera.updateProjectionMatrix();
    return legendary && !narrow ? size * ratio * .17 : 0;
  }

  function flightPosition(vector,progress,destination,index) {
    const fan = index-1.5;
    const spread = ease(clamp((progress-.32)/.68,0,1));
    const upstroke = progress < .36
      ? .63 + 1.58 * (1-Math.pow(1-progress/.36,2.3))
      : 2.21 * (1-Math.pow((progress-.36)/.64,1.72));
    vector.copy(side).multiplyScalar(fan*.065*(1-spread) + destination.x * camera.right * 2 * spread);
    vector.addScaledVector(up,destination.y * camera.top * 2 * spread + upstroke);
    vector.y += mark.y;
  }

  function render({state,elapsed,time,turn,legendary,tiers,motion,landingPoints}) {
    const showingSkin = state === "legendary" && turntable.children.length > 0;
    const playing = motion && state === "opening";
    const shift = moveCamera(showingSkin,playing ? elapsed : -1);
    const progress = playing ? clamp(elapsed / crateOpenBy,0,1) : 0;
    const retreat = playing ? ease(clamp((elapsed-2.37)/.75,0,1)) : 0;
    crate.group.visible = state === "ready" || (playing && retreat < .995);
    shadow.visible = crate.group.visible;
    dock.visible = crate.group.visible;
    dock.position.y = -retreat*2.7;
    shadow.position.y = dock.position.y+.008;
    crate.group.position.y = dock.position.y;
    if (crate.group.visible) crate.animate(motion ? time : 0,progress,legendary);
    const charge = playing ? ease(clamp((elapsed-.55)/1.4,0,1)) : 0;
    const burstAge = elapsed - releaseAt;
    const blast = playing && burstAge >= 0 ? Math.max(0,1-burstAge/.54) : 0;
    glow.color.setHex(legendary ? TIER_LIGHTS.legendary : TIER_LIGHTS.rare);
    glow.intensity = 30 * blast + 9 * charge * (1-retreat);
    dockLine.material.emissiveIntensity = .5 + 2.4 * charge;
    pulse.visible = playing && burstAge >= 0 && burstAge < .69;
    if (pulse.visible) {
      pulse.scale.setScalar(.8 + burstAge*6.9);
      pulse.material.opacity = .85*(1-burstAge/.69);
      pulse.material.color.copy(glow.color);
    }
    plume.visible = playing && burstAge > -.12 && burstAge < .74;
    if (plume.visible) {
      const rising = clamp((burstAge+.12)/.22,0,1);
      plume.position.set(0,1.66,0);
      plume.scale.set(.5 + .55*rising,1.0 + 1.49*rising,1);
      plume.material.color.copy(glow.color);
      plume.material.opacity = .94 * rising * (1-clamp(burstAge/.74,0,1));
    }
    for (const [i,{disc,material,trail}] of discs.entries()) {
      const progress = (elapsed-launchAt(i))/(landAt(i)-launchAt(i));
      const destination = landingPoints[i];
      disc.visible = trail.visible = playing && Boolean(destination) && progress >= 0 && progress < 1;
      if (!disc.visible) continue;
      flightPosition(disc.position,progress,destination,i);
      flightPosition(previous,Math.max(0,progress-.015),destination,i);
      direction.subVectors(disc.position,previous);
      const trailLength = clamp(direction.length()*24,.19,1.04);
      if (direction.lengthSq() > .000001) {
        direction.normalize();
        trail.quaternion.setFromUnitVectors(worldUp,direction);
        trail.position.copy(disc.position).addScaledVector(direction,-trailLength*.53);
      }
      trail.scale.y = trailLength;
      disc.rotation.set(Math.sin(progress*Math.PI)*6.2,progress*7,(i-1.5)*.3*Math.sin(progress*Math.PI));
      trail.material.opacity = .61 * (1-.52*progress);
      trail.material.color.setHex(TIER_LIGHTS[tiers[i]]);
      material.color.setHex(TIER_LIGHTS[tiers[i]]);
      material.emissive.copy(material.color);
    }

    const goldAge = state === "legendary" ? elapsed : -1;
    sparks.visible = motion && ((playing && burstAge > 0 && burstAge < 1.12) || (showingSkin && goldAge < 2.2));
    if (sparks.visible) {
      const age = showingSkin ? goldAge / 2.2 : burstAge / 1.12;
      sparkMaterial.color.setHex(legendary ? TIER_LIGHTS.legendary : 0xa8e9ff);
      sparkMaterial.opacity = 1-age;
      speeds.forEach(({angle,radius,height},i) => {
        particles[i*3] = side.x*shift + Math.cos(angle)*radius*age*1.7;
        particles[i*3+1] = (showingSkin ? .15 : 1.65)+height*Math.sin(Math.PI*age*.73);
        particles[i*3+2] = side.z*shift + Math.sin(angle)*radius*age*1.7;
      });
      sparkGeometry.attributes.position.needsUpdate = true;
    }

    turntable.visible = plinth.visible = showingSkin;
    if (showingSkin) {
      const t = motion ? clamp(goldAge/.6,0,1) : 1;
      turntable.position.copy(side).multiplyScalar(shift);
      turntable.position.y = .185 + (t-1)*.52;
      turntable.rotation.y = turn + (1-t)*1.15;
      turntable.scale.setScalar(.85 + t*.15);
      plinth.position.copy(side).multiplyScalar(shift);
      spotlight.position.copy(plinth.position).add(new THREE.Vector3(0,1.1,2.4));
      spotlight.intensity = 28 - 10*t;
    } else spotlight.intensity = 0;
    renderer.render(scene,camera);
  }
  return {
    render,
    async prepareKnight() {
      if (!turntable.children.length) {
        const {createKnight} = await import("./loot-knight.js");
        if (!turntable.children.length) turntable.add(createKnight(THREE));
      }
    }
  };
}
