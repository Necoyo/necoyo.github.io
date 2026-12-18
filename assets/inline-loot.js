import { beachhardtOpening, landAt, releaseAt, revealComplete } from "./loot-motion.js?v=14";
import { playLootAudio, prepareLootAudio, setLootAudio } from "./loot-sound.js?v=14";
import { rewardPools } from "./loot-catalog.js";

const legendary = { name:"Beachhardt",kind:"Fan-made skin",rarity:"legendary" };
const rarityLabel = {common:"Common",rare:"Rare",epic:"Epic",legendary:"Legendary"};
const beachhardtOdds = "2% drop chance";

function randomBelow(limit) {
  const capacity = 0x100000000;
  const ceiling = capacity - capacity % limit;
  const buffer = new Uint32Array(1);
  do { crypto.getRandomValues(buffer); } while (buffer[0] >= ceiling);
  return buffer[0] % limit;
}

export function drawBox(roll = randomBelow) {
  const legendaryTicket = roll(10000);
  if (legendaryTicket < 200) return [legendary];
  const hasEpic = roll(10000) < 2193;
  const common = rewardPools.common.slice();
  const takeCommon = () => common.splice(roll(common.length),1)[0];
  const pick = tier => rewardPools[tier][roll(rewardPools[tier].length)];
  const last = pick(legendaryTicket < 709 ? "legendary" : "rare");
  return [takeCommon(),takeCommon(),hasEpic ? pick("epic") : takeCommon(),last];
}

const byId = id => document.getElementById(id);
const canvas = byId("loot-canvas");
const vault = byId("vault");
const drops = byId("drops");
const openBox = byId("open-box");
const feature = byId("loot-feature");
const controls = byId("legendary-controls");
const backDrops = byId("back-drops");
const featureName = byId("feature-name");
const nextBox = byId("next-loot");
const sound = byId("loot-audio");
const guide = byId("loot-guide");
const announcement = byId("announcement");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

let scene;
let items = [];
let state = "ready";
let stateStart = performance.now();
let turn = 0, targetTurn = 0;
let drag;
let frame = 0;
let inView = true;
let legendaryModelReady;
let activeDrop;
let boxNumber = 0;
let landingPoints = [];
let preparing = false;

function render(time) {
  frame = 0;
  if (!scene) return;
  turn += (targetTurn - turn) * (reduced.matches ? 1 : .22);
  const elapsed = (time - stateStart) / 1000;
  const firstFrame = vault.dataset.render === "loading";
  try {
    scene.render({
      state, elapsed, time:time/1000, turn,
      legendary:items.some(item => item.rarity === "legendary"), tiers:items.map(item => item.rarity), motion:!reduced.matches, landingPoints
    });
  } catch (error) {
    if (!firstFrame) throw error;
    useFallback(error);
    return;
  }
  if (firstFrame) enableBox("3d");
  if (!reduced.matches && (state === "ready" || state === "opening" ||
      (state === "legendary" && (elapsed < 2.3 || Math.abs(targetTurn - turn) > .001)))) requestFrame();
}

// Initialization and resizing need one frame even below the fold. Only
// keep animating while the stage is visible.
function drawOnce() {
  if (scene && !frame) frame = requestAnimationFrame(render);
}
function requestFrame() {
  if (inView) drawOnce();
}

function setState(next) {
  state = next;
  stateStart = performance.now();
  vault.dataset.state = next;
  requestFrame();
}

new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting;
  requestFrame();
}).observe(vault);
new ResizeObserver(() => {
  if (state === "opening") measureLandings();
  drawOnce();
}).observe(vault);
reduced.addEventListener("change",requestFrame);
if (sound.checked) prepareLootAudio();
sound.addEventListener("change",() => {
  setLootAudio(sound.checked);
  if (sound.checked) prepareLootAudio();
});

function enableBox(mode) {
  vault.dataset.render = mode;
  vault.setAttribute("aria-busy","false");
  openBox.disabled = false;
  guide.textContent = mode === "3d" ? "Select the crate to open it" : "3D preview unavailable. You can still open the box.";
}

function useFallback(error) {
  scene = undefined;
  enableBox("fallback");
  console.info("The 3D loot stage is unavailable.",error.message);
}

import("./loot-scene.js?v=14").then(({createScene}) => {
  scene = createScene(canvas,vault);
  drawOnce();
}).catch(useFallback);

function buildDrop(item) {
  const button = document.createElement("button");
  button.className = "drop";
  button.type = "button";
  button.dataset.rarity = item.rarity;
  button.inert = true;
  const art = item.art ? new Image() : document.createElement("span");
  if (item.art) {
    art.src = item.art;
    art.alt = "";
    art.addEventListener("error",() => { art.style.visibility = "hidden"; },{once:true});
  } else {
    art.className = "legend-mark";
    art.textContent = "◆";
    art.setAttribute("aria-hidden","true");
  }
  const base = document.createElement("span");
  base.className = "pedestal";
  base.setAttribute("aria-hidden","true");
  const label = document.createElement("span");
  const name = document.createElement("strong");
  name.textContent = item.name;
  const kind = document.createElement("small");
  kind.textContent = rarityLabel[item.rarity] + " · " + item.kind;
  label.append(name,kind);
  button.append(art,base,label);
  button.addEventListener("click",() => showFeature(item,button));
  return button;
}

function showFeature(item,button) {
  const gold = item === legendary;
  activeDrop = button;
  guide.textContent = gold ? "Legendary reward" : "Inspecting reward";
  byId("feature-type").textContent = rarityLabel[item.rarity] + " · " + item.kind;
  featureName.textContent = item.name;
  const help = byId("feature-help");
  help.textContent = gold ? `${beachhardtOdds} · Drag or use the arrows to rotate` : item.hero;
  const source = byId("feature-source");
  source.hidden = !item.url;
  if (item.url) source.href = item.url;
  const artwork = byId("feature-art");
  artwork.hidden = !item.art;
  if (item.art) artwork.src = item.art;
  const openedBox = boxNumber;
  if (gold) {
    turn = targetTurn = -.14;
    const modelIsReady = scene?.hasKnight();
    controls.hidden = !modelIsReady;
    if (!scene) help.textContent = `${beachhardtOdds} · 3D preview unavailable on this device`;
    else {
      if (!modelIsReady) help.textContent = `${beachhardtOdds} · Loading 3D model…`;
      legendaryModelReady ||= scene.prepareKnight().catch(() => false);
      legendaryModelReady.then(result => {
        if (state !== "legendary" || boxNumber !== openedBox) return;
        if (result === false) {
          help.textContent = `${beachhardtOdds} · 3D preview unavailable`;
          return;
        }
        controls.hidden = false;
        help.textContent = `${beachhardtOdds} · Drag or use the arrows to rotate`;
        if (!modelIsReady) setState("legendary");
      });
    }
  } else controls.hidden = true;
  drops.hidden = true;
  feature.hidden = false;
  backDrops.hidden = gold;
  setState(gold ? "legendary" : "inspect");
  (gold ? featureName : backDrops).focus({preventScroll:true});
}

backDrops.addEventListener("click",() => {
  feature.hidden = true;
  drops.hidden = false;
  guide.textContent = "Select a reward to inspect it";
  setState("drops");
  activeDrop?.focus({preventScroll:true});
});

function measureLandings() {
  const bounds = vault.getBoundingClientRect();
  landingPoints = Array.from(drops.children,button => {
    const base = button.children[1].getBoundingClientRect();
    return {
      x:(base.x + base.width/2 - bounds.x)/bounds.width-.5,
      y:.5-(base.y + base.height/2 - bounds.y)/bounds.height,
      width:base.width/bounds.width
    };
  });
}

async function startOpening() {
  if (preparing || state === "opening") return;
  boxNumber++;
  feature.hidden = true;
  nextBox.disabled = true;
  items = drawBox();
  const gotBeachhardt = items.includes(legendary);
  const gotGold = items.some(item => item.rarity === "legendary");
  vault.dataset.gold = String(gotGold);
  vault.dataset.solo = String(gotBeachhardt);
  vault.style.setProperty("--loot-release",`${gotBeachhardt ? beachhardtOpening.release : releaseAt}s`);
  const buttons = items.map(buildDrop);
  drops.replaceChildren(...buttons);
  drops.hidden = false;
  if (scene && gotBeachhardt) legendaryModelReady ||= scene.prepareKnight().catch(() => false);
  guide.textContent = "Opening…";
  announcement.textContent = "Opening loot box.";
  const instant = reduced.matches;
  let playingFullAudio = false;
  if (sound.checked) {
    preparing = true;
    try {
      const playback = playLootAudio(items.map(item => item.rarity),instant);
      if (gotBeachhardt) playingFullAudio = await playback;
    } catch { /* Opening stays usable without audio. */ }
    finally { preparing = false; }
  }
  setState("opening");
  measureLandings();

  const currentBox = boxNumber;
  const resultsDelay = instant ? 0 : revealComplete(items.length,gotBeachhardt)*1000;
  if (playingFullAudio) {
    setTimeout(() => {
      if (boxNumber === currentBox) nextBox.disabled = false;
    },(beachhardtOpening.audioDuration+.03)*1000);
  }

  buttons.forEach((button,index) => {
    const arrive = () => { button.dataset.arrived = "true"; };
    if (instant) arrive();
    else setTimeout(arrive,landAt(index,gotBeachhardt)*1000);
  });

  setTimeout(() => {
    buttons.forEach(button => { button.inert = false; });
    nextBox.hidden = false;
    nextBox.disabled = gotBeachhardt;
    guide.textContent = "Select a reward to inspect it";
    announcement.textContent = items.map(item => rarityLabel[item.rarity] + " " + item.name).join(", ");
    setState("drops");
    if (!gotBeachhardt && [document.body,openBox,nextBox].includes(document.activeElement)) {
      nextBox.focus({preventScroll:true});
    }
    if (gotBeachhardt) {
      setTimeout(() => {
        if (boxNumber !== currentBox) return;
        if (state === "drops") showFeature(legendary,buttons[0]);
        if (!playingFullAudio) nextBox.disabled = false;
      },instant ? 0 : 230);
    }
  },resultsDelay);
}

openBox.addEventListener("click",startOpening);
nextBox.addEventListener("click",startOpening);

controls.addEventListener("pointerdown",event => {
  if (event.target.closest("button") || event.button > 0) return;
  drag = {x:event.clientX,turn:targetTurn,id:event.pointerId};
  controls.setPointerCapture(event.pointerId);
});
controls.addEventListener("pointermove",event => {
  if (drag?.id !== event.pointerId) return;
  targetTurn = drag.turn + (event.clientX - drag.x) * .018;
  requestFrame();
});
controls.addEventListener("lostpointercapture",() => { drag = undefined; });
controls.addEventListener("click",event => {
  const button = event.target.closest("[data-turn]");
  if (!button) return;
  targetTurn += Number(button.dataset.turn) * Math.PI / 4;
  requestFrame();
});
