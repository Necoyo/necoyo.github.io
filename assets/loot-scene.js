import * as THREE from "./loot/three.module.min.js";
import { createCrate } from "./loot-crate.js?v=4";
import { beachhardtOpening, beachhardtSceneTime, releaseAt, launchAt, landAt } from "./loot-motion.js?v=14";
import { createEruption } from "./loot-eruption.js";

const TIER_LIGHTS = { common:0xcbd6e3,rare:0x50c5ff,epic:0xbf72ef,legendary:0xffb84f };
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
  const crateView = new THREE.Vector3(-3.85,2.38,7.48).normalize();
  const skinView = new THREE.Vector3(3.55,3.35,7.1).normalize();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();
  const mark = new THREE.Vector3();
  scene.add(new THREE.HemisphereLight(0xbad7f3,0x33415b,1.52));
  const key = new THREE.DirectionalLight(0xffedd7,3.25);
  key.position.set(1.5,7,5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x74d9ff,3.4);
  rim.position.set(-5,4,-2);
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
  crate.group.scale.set(.98,1.22,.96);
  scene.add(crate.group);
  const glow = new THREE.PointLight(0x88ccff,0,10,2);
  glow.position.set(0,2.9,1);
  scene.add(glow);

  // A single textured plane keeps the illuminated markings on the floor as the camera moves.
  const pad = document.createElement("canvas");
  pad.width = pad.height = 768;
  const lines = pad.getContext("2d");
  lines.translate(384,384);
  lines.strokeStyle = lines.shadowColor = "#fff";
  lines.shadowBlur = 12;
  for (const [radius,thickness,dash,alpha] of [
    [265,2,[],.35], [290,5,[222,81.7],.95], [310,11,[2,14.23],.52], [335,2,[],.34]
  ]) {
    lines.globalAlpha = alpha;
    lines.lineWidth = thickness;
    lines.setLineDash(dash);
    lines.beginPath();
    lines.arc(0,0,radius,0,Math.PI*2);
    lines.stroke();
  }
  const platform = new THREE.Mesh(new THREE.PlaneGeometry(5.5,5.5),new THREE.MeshBasicMaterial({
    map:new THREE.CanvasTexture(pad),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending
  }));
  platform.rotation.x = -Math.PI/2;
  platform.position.y = .012;
  scene.add(platform);

  const gradient = document.createElement("canvas");
  gradient.width = gradient.height = 96;
  const ctx = gradient.getContext("2d");
  const fade = ctx.createRadialGradient(48,48,1,48,48,47);
  fade.addColorStop(0,"#fff");
  fade.addColorStop(.42,"#ffffffa6");
  fade.addColorStop(1,"#ffffff00");
  ctx.fillStyle = fade;
  ctx.fillRect(0,0,96,96);
  const falloffMap = new THREE.CanvasTexture(gradient);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(4.6,4.2),new THREE.MeshBasicMaterial({
    map:falloffMap,color:0x030916,transparent:true,depthWrite:false
  }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.x = -.12;
  shadow.position.y = .008;
  scene.add(shadow);

  const pulse = new THREE.Mesh(new THREE.TorusGeometry(.8,.018,8,66),new THREE.MeshBasicMaterial({
    color:0x8bdfff,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending
  }));
  pulse.rotation.x = -Math.PI/2;
  pulse.position.y = .025;
  scene.add(pulse);

  const eruption = createEruption(THREE);
  scene.add(eruption.root);

  const discDiameter = .57;
  const discGeometry = new THREE.CylinderGeometry(.257,discDiameter/2,.087,32);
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
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map:falloffMap,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false
    }));
    scene.add(disc,trail,halo);
    return {disc,material,trail,halo};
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
  const stageRing = new THREE.Mesh(new THREE.TorusGeometry(1.54,.013,6,72),new THREE.MeshBasicMaterial({
    color:0xffcb76,transparent:true,opacity:.5,depthWrite:false,blending:THREE.AdditiveBlending
  }));
  stageRing.rotation.x = -Math.PI/2;
  stageRing.position.y = .012;
  plinth.add(stageRing);
  plinth.scale.set(1.14,1,1.14);
  scene.add(plinth,turntable);
  turntable.position.y = .185;
  const spotlight = new THREE.PointLight(0xffb650,0,9,2);
  const stageRim = new THREE.DirectionalLight(0xffc073,0);
  scene.add(spotlight,stageRim,stageRim.target);
  const worldUp = new THREE.Vector3(0,1,0);
  const previous = new THREE.Vector3();
  const direction = new THREE.Vector3();
  let floorLift = -1;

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
    const recoilAge = openingAge-releaseAt;
    const panBack = 1-ease(clamp((recoilAge-.31)/.36,0,1));
    const pushIn = .18 * ease(clamp(openingAge/releaseAt,0,1)) * (1-ease(clamp(recoilAge/.25,0,1)));
    const rise = ease(clamp((recoilAge+.18)/.25,0,1)) * panBack;
    const recoil = recoilAge >= 0 && recoilAge < .24 ? Math.sin(recoilAge*45)*Math.exp(-recoilAge*19) : 0;
    const lift = ease(clamp((recoilAge+.105)/.36,0,1)) * panBack;
    if (lift !== floorLift) {
      vault.style.setProperty("--loot-camera-lift",lift);
      floorLift = lift;
    }
    const size = legendary ? (narrow ? Math.max(5.85,3.75/ratio) : 4.40) : Math.max(3.95,3.65 / ratio)-pushIn+rise*(narrow ? 1.26 : 1.22)+.1*recoil;
    camera.left = -size * ratio / 2;
    camera.right = -camera.left;
    camera.top = size / 2;
    camera.bottom = -camera.top;
    camera.near = .1;
    camera.far = 35;
    const aimY = legendary ? (narrow ? 2.42 : 1.80) : 1.27+.62*rise+3.45*lift;
    mark.set(-.065*recoil,aimY+.15*recoil,0);
    const forward = legendary ? skinView : crateView;
    side.crossVectors(worldUp,forward).normalize();
    up.crossVectors(forward,side).normalize();
    camera.position.copy(forward).multiplyScalar(10).add(mark);
    camera.lookAt(mark);
    camera.updateProjectionMatrix();
    return legendary && !narrow ? size * ratio * .17 : 0;
  }

  function flightPosition(vector,progress,destination,index,fan) {
    const spread = ease(clamp((progress-.17)/.83,0,1));
    const apex = 4.65+.14*index;
    const descent = clamp((progress-.37)/.63,0,1);
    const upstroke = progress < .37
      ? apex * Math.sin(progress/.37*Math.PI/2)
      : apex * (1-Math.pow(descent,1.57));
    vector.copy(side).multiplyScalar(fan*.10*(1-spread) + destination.x * camera.right * 2 * spread);
    vector.addScaledVector(up,destination.y * camera.top * 2 * spread);
    vector.y += THREE.MathUtils.lerp(1.87,mark.y,descent) + upstroke;
  }

  function render({state,elapsed,time,turn,legendary,tiers,motion,landingPoints}) {
    const showingSkin = state === "legendary" && turntable.children.length > 0;
    const solo = tiers.length === 1;
    const playing = motion && state === "opening";
    const sceneAge = solo ? beachhardtSceneTime(elapsed) : elapsed;
    const shift = moveCamera(showingSkin,playing ? sceneAge : -1);
    const burstAge = elapsed - (solo ? beachhardtOpening.release : releaseAt);
    const retreat = playing ? ease(clamp((sceneAge-releaseAt-.21)/.29,0,1)) : 0;
    const progress = !playing ? 0 : burstAge < 0
      ? .565 * clamp(sceneAge/releaseAt,0,1)
      : .565 + .435 * (1-Math.pow(1-clamp(burstAge/.17,0,1),2.6));
    const goldenBurst = legendary && burstAge >= 0;
    crate.group.visible = state === "ready" || (playing && retreat < .995);
    shadow.visible = crate.group.visible;
    shadow.material.opacity = 1-retreat;
    const kick = playing && burstAge >= 0 && burstAge < .15 ? Math.sin(Math.PI*burstAge/.15)*.10 : 0;
    crate.group.position.y = kick-retreat*2.65;
    if (crate.group.visible) crate.animate(motion ? time : 0,progress,goldenBurst);
    const charge = playing ? ease(clamp((sceneAge-.12)/(releaseAt-.12),0,1)) : 0;
    const blast = playing && burstAge >= 0 ? Math.exp(-burstAge*9) : 0;
    const highlight = legendary ? TIER_LIGHTS.legendary : tiers.includes("epic") ? TIER_LIGHTS.epic : TIER_LIGHTS.rare;
    glow.color.setHex(burstAge >= 0 ? highlight : TIER_LIGHTS.rare);
    platform.visible = crate.group.visible;
    if (platform.visible) {
      platform.material.color.setHex(0x62eade).lerp(glow.color,charge);
      platform.material.opacity = (.67 + (motion ? .07*Math.sin(time*2) : 0) + .25*charge)*(1-retreat);
      platform.scale.setScalar(1-.12*charge+.2*blast);
    }
    glow.intensity = (solo ? 98 : 83) * blast + 10 * charge * (1-retreat) * (1-blast);
    pulse.visible = playing && burstAge >= 0 && burstAge < .35;
    if (pulse.visible) {
      pulse.scale.setScalar(.8+5.25*(1-Math.exp(-burstAge*13)));
      pulse.material.opacity = Math.exp(-burstAge*11);
      pulse.material.color.copy(glow.color);
    }
    eruption.render(playing ? burstAge*1.5 : -1,goldenBurst,camera,canvas.height/(camera.top-camera.bottom));
    for (const [i,{disc,material,trail,halo}] of discs.entries()) {
      const airborne = sceneAge-launchAt(i);
      const progress = airborne/(landAt(i)-launchAt(i));
      const destination = landingPoints[i];
      disc.visible = trail.visible = halo.visible = playing && Boolean(destination) && progress >= 0 && progress < 1;
      if (!disc.visible) continue;
      const fan = i-(tiers.length-1)/2;
      flightPosition(disc.position,progress,destination,i,fan);
      const growth = 1-Math.pow(1-clamp(airborne/.095,0,1),3);
      const launchScale = .72+growth*(solo ? 1.32 : 1.04);
      const landingScale = destination.width*camera.right*2/discDiameter;
      const scale = THREE.MathUtils.lerp(launchScale,landingScale,ease(clamp((progress-.78)/.22,0,1)));
      disc.scale.setScalar(scale);
      flightPosition(previous,Math.max(0,progress-.015),destination,i,fan);
      direction.subVectors(disc.position,previous);
      const trailLength = clamp(direction.length()*33,.18,progress < .31 ? 1.58 : 1.08);
      if (direction.lengthSq() > .000001) {
        direction.normalize();
        trail.quaternion.setFromUnitVectors(worldUp,direction);
        trail.position.copy(disc.position).addScaledVector(direction,-trailLength*.53);
      }
      trail.scale.y = trailLength;
      trail.scale.x = trail.scale.z = launchScale;
      const level = 1-ease(clamp((progress-.86)/.14,0,1));
      disc.rotation.set(Math.sin(progress*Math.PI)*6.2*level,progress*7,fan*.3*Math.sin(progress*Math.PI)*level);
      trail.material.opacity = .61 * (1-.52*progress);
      trail.material.color.setHex(TIER_LIGHTS[tiers[i]]);
      material.color.setHex(TIER_LIGHTS[tiers[i]]);
      material.emissive.copy(material.color);
      halo.position.copy(disc.position);
      halo.scale.setScalar(scale*1.28);
      halo.material.color.copy(material.color);
      halo.material.opacity = .48 + .32*(1-level);
    }

    const goldAge = state === "legendary" ? elapsed : -1;
    sparks.visible = motion && showingSkin && goldAge < 2.2;
    if (sparks.visible) {
      const age = goldAge / 2.2;
      sparkMaterial.color.setHex(TIER_LIGHTS.legendary);
      sparkMaterial.opacity = 1-age;
      speeds.forEach(({angle,radius,height},i) => {
        particles[i*3] = side.x*shift + Math.cos(angle)*radius*age*1.7;
        particles[i*3+1] = .15+height*Math.sin(Math.PI*age*.73);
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
      spotlight.intensity = 34 - 13*t;
      stageRim.target.position.copy(plinth.position);
      stageRim.position.copy(plinth.position).add(new THREE.Vector3(-3.2,4.6,-2.8));
      stageRim.intensity = 3.35;
      stageRing.scale.setScalar(motion ? .88+.12*t : 1);
      stageRing.material.opacity = .46+.29*(1-t);
    } else {
      spotlight.intensity = 0;
      stageRim.intensity = 0;
    }
    renderer.render(scene,camera);
  }
  return {
    render,
    hasKnight: () => turntable.children.length > 0,
    async prepareKnight() {
      if (!turntable.children.length) {
        const {loadBeachhardt} = await import("./loot/weave/load-beachhardt.js");
        const model = await loadBeachhardt(THREE);
        if (!turntable.children.length) turntable.add(model);
      }
    }
  };
}
