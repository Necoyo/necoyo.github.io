import * as THREE from "./loot/three.module.min.js";
import { createCrate } from "./loot-crate.js";

const TIER_LIGHTS = { common:0xcbd6e3,rare:0x50c5ff,legendary:0xffb84f };
const clamp = THREE.MathUtils.clamp;

export function createScene(canvas, vault) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha:true, antialias:true });
  renderer.setClearColor(0,0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,1.65));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.26;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera();
  const forward = new THREE.Vector3(4.2,3.8,7.1).normalize();
  const side = new THREE.Vector3().crossVectors(new THREE.Vector3(0,1,0),forward).normalize();
  const up = new THREE.Vector3().crossVectors(forward,side).normalize();
  const mark = new THREE.Vector3();
  scene.add(new THREE.HemisphereLight(0xdcecff,0x35415b,2.0));
  const key = new THREE.DirectionalLight(0xffeed9,3.25);
  key.position.set(-4,7,5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x71bcff,2.8);
  rim.position.set(1,4,-5);
  scene.add(rim);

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
  scene.add(shadow);

  const discGeometry = new THREE.CylinderGeometry(.28,.31,.11,32);
  const coreGeometry = new THREE.CylinderGeometry(.23,.23,.012,32);
  const trailGeometry = new THREE.CylinderGeometry(.015,.1,1,9,1,true);
  const discs = Array.from({length:4},() => {
    const disc = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({color:0x8c9aaa,metalness:.7,roughness:.27});
    const material = new THREE.MeshStandardMaterial({color:0xe4f6ff,emissive:0x99ccff,emissiveIntensity:2});
    const upper = new THREE.Mesh(coreGeometry,material);
    upper.position.y = .062;
    disc.add(new THREE.Mesh(discGeometry,metal),upper);
    const trail = new THREE.Mesh(trailGeometry,new THREE.MeshBasicMaterial({
      color:0x99ccff,transparent:true,opacity:.65,depthWrite:false
    }));
    trail.position.y = -.55;
    disc.add(trail);
    scene.add(disc);
    return {disc,material,trail};
  });

  const sparksCount = 44;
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

  function moveCamera(legendary) {
    const narrow = ratio < 1.33;
    const size = legendary ? (narrow ? 6.65 : 4.85) : Math.max(3.9,3.65 / ratio);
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

  function render({state,elapsed,time,turn,legendary,tiers,motion,landingPoints}) {
    const showingSkin = state === "legendary" && turntable.children.length > 0;
    const shift = moveCamera(showingSkin);
    const playing = state === "opening";
    const progress = playing ? clamp(elapsed / 1.08,0,1) : 0;
    crate.group.visible = state === "ready" || playing;
    shadow.visible = crate.group.visible;
    crate.group.position.y = playing ? -clamp((elapsed - 1.39) / .56,0,1) * 2.8 : 0;
    if (crate.group.visible) crate.animate(motion ? time : 0,progress,legendary);
    const blast = playing ? Math.max(0,1-Math.abs(elapsed-.88)*2.1) : 0;
    glow.color.setHex(legendary ? TIER_LIGHTS.legendary : TIER_LIGHTS.rare);
    glow.intensity = 36 * blast;
    for (const [i,{disc,material,trail}] of discs.entries()) {
      const progress = (elapsed - .74 - i * .085) / 1.13;
      disc.visible = playing && progress >= 0 && progress <= 1;
      if (!disc.visible) continue;
      const destination = landingPoints[i];
      const outward = Math.pow(progress,1.3);
      disc.position.copy(side).multiplyScalar(destination.x * camera.right * 2 * outward);
      disc.position.addScaledVector(up,destination.y * camera.top * 2 * outward);
      disc.position.y += 1.02 + .68*(1-progress) + 1.95*Math.sin(progress*Math.PI);
      disc.rotation.set(progress*5.7,progress*3.4,(i-1.5)*.24);
      trail.material.opacity = .68 * (1-progress);
      trail.material.color.setHex(TIER_LIGHTS[tiers[i]]);
      material.color.setHex(TIER_LIGHTS[tiers[i]]);
      material.emissive.copy(material.color);
    }

    const goldAge = state === "legendary" ? elapsed : -1;
    sparks.visible = motion && ((playing && elapsed > .68 && elapsed < 1.78) || (showingSkin && goldAge < 2.2));
    if (sparks.visible) {
      const age = showingSkin ? goldAge / 2.2 : (elapsed - .68) / 1.1;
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
