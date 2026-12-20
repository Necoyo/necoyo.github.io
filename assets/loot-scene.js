import * as THREE from "./loot/three.module.min.js";
import { createCrate } from "./loot-crate.js?v=23";
import { impactAt, releaseAt, landAt, revealComplete } from "./loot-motion.js?v=23";
import { makeBurst } from "./loot-burst.js?v=20";
import { createEffects } from "./loot-effects.js?v=24";
import { createFlight } from "./loot-flight.js?v=24";

const TIER_LIGHTS = { common:0xcbd6e3,rare:0x50c5ff,epic:0xbf72ef,legendary:0xffb84f };
const clamp = THREE.MathUtils.clamp;
const smooth = THREE.MathUtils.smoothstep;

export function createScene(canvas, vault) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha:true, antialias:true });
  renderer.setClearColor(0,0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,1.65));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera();
  const crateView = new THREE.Vector3();
  const skinView = new THREE.Vector3(3.55,3.35,7.1).normalize();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();
  const mark = new THREE.Vector3();
  const ambient=new THREE.HemisphereLight(0xbad7f3,0x33415b,1.52);
  scene.add(camera,ambient);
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


  const stage = new THREE.Group();
  scene.add(stage);
  const crate = createCrate(THREE);
  stage.add(crate.group);
  const glow = new THREE.PointLight(0xffe6a3,0,6,2);
  glow.position.set(0,3.18,0);
  stage.add(glow);
  const effects = createEffects(THREE,stage);
  const fly = createFlight(THREE,camera);
  const burst = makeBurst(THREE);
  stage.add(burst.root);

  // The key casts a long shadow to the right, with a tighter contact
  // patch beneath the feet. Bake the penumbra once, then track the drop.
  function makeShadow(contact) {
    const pad=document.createElement("canvas");
    pad.width=pad.height=256;
    const ctx=pad.getContext("2d");
    ctx.fillStyle="#fff";
    ctx.filter=contact ? "blur(13px)" : "blur(1px)";
    ctx.beginPath();
    if(contact) ctx.roundRect(24,24,208,208,20);
    else {
      ctx.moveTo(11,243);
      ctx.lineTo(11,112);
      ctx.lineTo(98,16);
      ctx.lineTo(242,16);
      ctx.lineTo(242,144);
      ctx.lineTo(146,243);
    }
    ctx.fill();
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(contact?3.46:5.35,contact?3.46:3.24),
      new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(pad),color:0x101c3b,
        transparent:true,depthWrite:false,toneMapped:false}));
    mesh.rotation.x=-Math.PI/2;
    mesh.position.y=.003;
    stage.add(mesh);
    return mesh;
  }
  const shade=makeShadow(false),contact=makeShadow(true);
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

  const models = new Map();
  const pitView = new THREE.Vector3(-.539,.126,1).normalize();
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


  let ratio = 1;
  let lastWidth=0, lastHeight=0;
  function resize() {
    const width = Math.max(1,vault.clientWidth);
    const height = Math.max(1,vault.clientHeight);
    if(width===lastWidth && height===lastHeight) return;
    lastWidth=width;
    lastHeight=height;
    ratio = width / height;
    renderer.setSize(width,height,false);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(vault);
  resize();

  const screenY=(y,height)=>up.y*(y-mark.y)/height;
  function aim(size,direction,y) {
    camera.left=-size*ratio/2;
    camera.right=-camera.left;
    camera.top=size/2;
    camera.bottom=-camera.top;
    camera.near=.1;
    camera.far=50;
    mark.set(0,y,0);
    side.crossVectors(worldUp,direction).normalize();
    up.crossVectors(direction,side).normalize();
    camera.position.copy(direction).multiplyScalar(15).add(mark);
    camera.lookAt(mark);
    camera.updateProjectionMatrix();
  }

  function render({state,time,elapsed,turn,model,magnification=1,focusY=3.65,legendary,tiers,motion,settling,landingPoints}) {
    const current = state === "legendary" && models.get(model);
    const showingSkin = !!current;
    const pit = showingSkin && model === "ballpit";
    let moving = false;
    const solo = tiers.length === 1;
    const playing = motion && state === "opening";
    const lineup = state==="drops";
    const t = lineup ? revealComplete(tiers.length,false)+(settling && motion ? elapsed : 1)
      : playing ? Math.max(0,elapsed) : -1;
    const age = t-releaseAt;
    const narrow = lastWidth < 640;
    const skinHeight = pit ? (narrow ? Math.max(6.84,4.35/ratio) : Math.max(4.76,6.85/ratio))
      : narrow ? Math.max(5.85,3.75/ratio) : 4.40;
    const shift = showingSkin && !narrow ? skinHeight*ratio*.17 : 0;
    stage.visible = state==="ready" || playing || lineup;
    if (stage.visible) {
      key.position.set(-6.3,6,3.8);
      key.intensity=4.1;
      rim.intensity=1.58;
      ambient.intensity=2.27;
      ambient.color.setHex(0xe6f4ff);
      ambient.groundColor.setHex(0x909db3);
      const hit=t-impactAt;
      const dip=hit>=0 ? Math.sin(hit*49)*Math.exp(-hit*15) : 0;
      const push=smooth(t,.866,2.18);
      const zoom=smooth(age,.111,.227);
      const tilt=smooth(age,.197,.384);
      const sky=smooth(age,.185,.338);
      const pitch=.287-.214*(1-smooth(t,.085,.244))*(playing?1:0)-.994*tilt;
      const yaw=-.56-(playing ? .131:0)*(1-smooth(t,.03,.254));
      crateView.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw));
      const height=playing || lineup ? Math.max(7.85-1.32*push-2.98*zoom,4.18/ratio-zoom*.48) : Math.max(5.31,4.33/ratio);
      const target=playing || lineup ? 1.528+.88*dip+.099*push+.33*zoom+8.8*tilt : 1.26;
      aim(height,crateView,target);
      const color=legendary ? TIER_LIGHTS.legendary : tiers.includes("epic") ? TIER_LIGHTS.epic : TIER_LIGHTS.rare;
      crate.group.visible=shade.visible=contact.visible=age<.38;
      if (crate.group.visible) {
        crate.animate(t,color);
        const lift=crate.group.position.y;
        shade.position.set(1.29+lift*1.52,.003,-.115-lift*.15);
        shade.material.opacity=.67/(1+.38*lift);
        contact.material.opacity=.84/(1+lift*3.1);
      }
      glow.color.setHex(0xffdf74);
      glow.intensity=smooth(t,1.014,1.229)*(.31+smooth(age,.0,.08)*6)*(1-sky);
      const top=screenY(2.415+.16*smooth(t,1.33,1.95)+.251*smooth(age,0,.16),height);
      const floor=screenY(0,height);
      const fade=smooth(age,.704,1.13);
      effects(t,ratio,height,top,floor,sky,fade,color,solo,landingPoints[0]?.twoRows);
      fly(t,height,ratio,top,tiers,landingPoints);
      for(let i=0;i<4;i++){
        const dest=landingPoints[i];
        burst.hits[i]((playing || (lineup && motion && settling)) && dest ? (t-landAt(i,solo))*1.65 : -1,
          ratio,TIER_LIGHTS[tiers[i]],dest?.x,dest?.y,solo ? .99:.36);
      }
    } else {
      fly(-1,skinHeight,ratio,0,tiers,landingPoints);
      key.position.set(1.5,7,5);
      key.intensity=3.25;
      rim.intensity=3.4;
      ambient.intensity=1.52;
      ambient.color.setHex(0xbad7f3);
      ambient.groundColor.setHex(0x33415b);
      // Zoom the camera about the model, keeping the offset turntable
      // in place on wide screens. The focus height is in scene units.
      const scale = showingSkin ? magnification : 1;
      const center = pit ? (narrow ? 2.42 : 1.85) : narrow ? 2.42 : 1.80;
      const weight = 1 - 1/scale;
      aim(skinHeight/scale,pit ? pitView : skinView,center + (focusY-center)*weight);
      camera.position.addScaledVector(side,shift*weight);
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

    turntable.visible = showingSkin;
    plinth.visible = showingSkin && !pit;
    if (showingSkin) {
      for (const asset of models.values()) asset.model.visible = asset === current;
      const t = motion ? clamp(goldAge/.6,0,1) : 1;
      turntable.position.copy(side).multiplyScalar(shift);
      turntable.position.y = .185 + (t-1)*.52;
      turntable.rotation.y = turn + (1-t)*1.15;
      turntable.scale.setScalar(.85 + t*.15);
      if (pit) {
        key.position.set(-4.85,5.6,4.1);
        key.intensity=2.36;
        ambient.intensity=1.04;
        rim.intensity=2.54;
        moving=current.update(time,turntable.rotation.y,motion);
      }
      plinth.position.copy(side).multiplyScalar(shift);
      spotlight.position.copy(plinth.position).add(new THREE.Vector3(0,1.1,2.4));
      spotlight.intensity = pit ? 8-4*t : 34 - 13*t;
      stageRim.target.position.copy(plinth.position);
      stageRim.position.copy(plinth.position).add(new THREE.Vector3(-3.2,4.6,-2.8));
      stageRim.intensity = pit ? 5.57 : 3.35;
      stageRing.scale.setScalar(motion ? .88+.12*t : 1);
      stageRing.material.opacity = .46+.29*(1-t);
    } else {
      spotlight.intensity = 0;
      stageRim.intensity = 0;
    }
    renderer.render(scene,camera);
    return moving;
  }
  return {
    render,
    hasModel: id => models.has(id),
    resetModel: id => models.get(id)?.reset?.(),
    async prepareModel(id) {
      if (models.has(id)) return;
      let asset;
      if (id === "ballpit") {
        const [{createBallpit},visibility,pilot] = await Promise.all([
          import("./ballpit.js?v=27"),
          import("./pit-finish.js?v=27").then(m=>m.loadShading()),
          import("./pit-model.js?v=27").then(m=>m.loadPilot(THREE))
        ]);
        asset = createBallpit(THREE,visibility,pilot);
      } else {
        const {loadBeachhardt} = await import("./loot/weave/load-beachhardt.js");
        asset = {model:await loadBeachhardt(THREE)};
      }
      asset.model.visible = false;
      models.set(id,asset);
      turntable.add(asset.model);
    }
  };
}
