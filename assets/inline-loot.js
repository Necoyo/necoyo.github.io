import { displayArt } from "./reward-display.js?v=24";
import { landAt, releaseAt, revealComplete } from "./loot-motion.js?v=23";
import { playLootAudio, setLootAudio } from "./loot-sound.js?v=22";
import { rewardPools } from "./loot-catalog.js";

const beachhardt = { name:"Beachhardt",model:"beachhardt",kind:"Fan-made skin",rarity:"legendary" };
const ballpit = { name:"Wrecking Ballpit",model:"ballpit",kind:"Fan-made skin",rarity:"legendary" };
const rarityLabel = {common:"Common",rare:"Rare",epic:"Epic",legendary:"Legendary"};
// Separate, non-overlapping ranges on a single 10,000-ticket draw.
const soloTickets = 500;
const otherLegendaryTickets = 509;
const soloOdds = `${soloTickets/100}% drop chance`;

function randomBelow(limit) {
  const capacity = 0x100000000;
  const ceiling = capacity - capacity % limit;
  const buffer = new Uint32Array(1);
  do { crypto.getRandomValues(buffer); } while (buffer[0] >= ceiling);
  return buffer[0] % limit;
}

export function drawBox(roll = randomBelow) {
  const legendaryTicket = roll(10000);
  if (legendaryTicket < soloTickets) return [beachhardt];
  if (legendaryTicket < 2*soloTickets) return [ballpit];
  const hasEpic = roll(10000) < 2193;
  const common = rewardPools.common.slice();
  const takeCommon = () => common.splice(roll(common.length),1)[0];
  const pick = tier => rewardPools[tier][roll(rewardPools[tier].length)];
  const last = pick(legendaryTicket < 2*soloTickets + otherLegendaryTickets ? "legendary" : "rare");
  return [takeCommon(),takeCommon(),hasEpic ? pick("epic") : takeCommon(),last];
}

const byId = id => document.getElementById(id);
const canvas = byId("loot-canvas");
const vault = byId("vault");
const drops = byId("drops");
const rewardList = byId("reward-list");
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
const homeTurn = -.14, homeHeight = 3.80;
const surface = byId("model-drag");
const pointers = new Map();
let turn = homeTurn, targetTurn = homeTurn;
let magnification = 1, targetZoom = 1, focusY = homeHeight;
let frame = 0;
let inView = true;
const loads = new Map();
function prepare(id) {
  if (!loads.has(id)) loads.set(id,scene.prepareModel(id).catch(error => {
    console.info("3D model unavailable.",error.message);
    loads.delete(id);
    return false;
  }));
  return loads.get(id);
}
let activeDrop;
let boxNumber = 0;
let landingPoints = [];

function render(time) {
  frame = 0;
  if (!scene) return;
  const instant = reduced.matches || pointers.size > 0;
  turn = instant || Math.abs(targetTurn-turn)<.001 ? targetTurn : turn + (targetTurn-turn)*.22;
  magnification = instant || Math.abs(targetZoom-magnification)<.001 ? targetZoom : magnification + (targetZoom-magnification)*.24;
  if (magnification === 1) focusY = homeHeight;
  const elapsed = (time - stateStart) / 1000;
  const firstFrame = vault.dataset.render === "loading";
  let moving;
  try {
    moving = scene.render({
      model:items[0]?.model,
      state, elapsed, time:time/1000, turn, magnification, focusY,
      legendary:items.some(item => item.rarity === "legendary"), tiers:items.map(item => item.rarity), motion:!reduced.matches, settling:!!vault.dataset.revealing, landingPoints
    });
  } catch (error) {
    if (!firstFrame) throw error;
    useFallback(error);
    return;
  }
  if (firstFrame) enableBox("3d");
  if (!reduced.matches && (state === "opening" || (state === "drops" && vault.dataset.revealing && elapsed<.65) ||
      (state === "legendary" && (moving || elapsed < 2.3 || turn !== targetTurn || magnification !== targetZoom)))) requestFrame();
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
  if (state === "opening" || state === "drops") measureLandings();
  drawOnce();
}).observe(vault);
reduced.addEventListener("change",requestFrame);
const volume = byId("loot-volume");
function updateAudio() {
  setLootAudio(sound.checked,Number(volume.value)/100);
  volume.setAttribute("aria-valuetext",volume.value + "%");
}
sound.addEventListener("change",() => {
  if (sound.checked && !Number(volume.value)) volume.value = volume.defaultValue;
  updateAudio();
});
volume.addEventListener("input",() => {
  sound.checked = Number(volume.value) > 0;
  updateAudio();
});
updateAudio();

function enableBox(mode) {
  vault.dataset.render = mode;
  vault.setAttribute("aria-busy","false");
  openBox.disabled = false;
  guide.textContent = mode === "3d" ? "Select the crate to open it" : "3D preview unavailable. You can still open the box.";
  // The direct viewer is separate from drawBox and never counts as a roll.
  if (new URLSearchParams(location.search).get("preview")==="ballpit") {
    items=[ballpit];
    vault.dataset.rarity="legendary";
    vault.dataset.solo="true";
    nextBox.hidden=false;
    nextBox.textContent="Open loot box";
    showFeature(ballpit,null,false);
    guide.textContent="3D preview";
    byId("feature-type").textContent="Preview · Legendary";
  }
}

function useFallback(error) {
  scene = undefined;
  enableBox("fallback");
  console.info("The 3D loot stage is unavailable.",error.message);
}

import("./loot-scene.js?v=27").then(({createScene}) => {
  scene = createScene(canvas,vault);
  drawOnce();
}).catch(useFallback);

function buildDrop(item) {
  const button = document.createElement("button");
  button.className = "drop";
  button.type = "button";
  button.dataset.rarity = item.rarity;
  button.inert = true;
  const art = document.createElement("span");
  art.className = "projection reward-art";
  art.setAttribute("aria-hidden","true");
  displayArt(art,item);
  button.dataset.kind=item.kind;
  if (item.name.length>15) button.dataset.long="true";
  const base = document.createElement("span");
  base.className = "pedestal";
  base.setAttribute("aria-hidden","true");
  const label = document.createElement("span");
  const name = document.createElement("strong");
  name.textContent = item.name;
  const kind = document.createElement("small");
  kind.textContent = item.kind;
  const tier = document.createElement("span");
  tier.className = "reward-tier";
  tier.textContent = rarityLabel[item.rarity];
  label.className = "reward-label";
  kind.prepend(tier);
  label.append(name,kind);
  const glints = document.createElement("span");
  glints.className = "glints";
  glints.setAttribute("aria-hidden","true");
  button.append(art,base,glints,label);
  button.setAttribute("aria-label",`Inspect ${item.name}, ${rarityLabel[item.rarity]} ${item.kind}${item.hero ? " for "+item.hero : ""}`);
  button.addEventListener("click",() => showFeature(item,button));
  return button;
}

function buildChoice(item,index) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.rarity = item.rarity;
  const thumb = document.createElement("span");
  thumb.className = "projection";
  displayArt(thumb,item);
  const title = document.createElement("span");
  title.textContent = item.name;
  button.append(thumb,title);
  button.addEventListener("click",()=>showFeature(item,drops.children[index],false));
  return button;
}

function showFeature(item,button,focus = true) {
  const gold = !!item.model;
  if (gold) vault.dataset.model = item.model;
  else delete vault.dataset.model;
  activeDrop = button;
  delete vault.dataset.revealing;
  feature.dataset.rarity = item.rarity;
  byId("reward-nav").hidden = gold;
  byId("reward-position").textContent = (items.indexOf(item)+1) + " / " + items.length;
  guide.textContent = gold ? "Legendary reward" : "Use the arrows to browse rewards";
  announcement.textContent = rarityLabel[item.rarity] + " " + item.name;
  byId("feature-type").textContent = rarityLabel[item.rarity] + " · " + item.kind;
  featureName.textContent = item.name;
  const help = byId("feature-help");
  help.textContent = gold ? modelHelp() : item.hero;
  const source = byId("feature-source");
  source.hidden = !item.url;
  if (item.url) source.href = item.url;
  const artwork = byId("feature-art");
  const beam = artwork.parentElement;
  beam.hidden = gold;
  rewardList.hidden = gold;
  if (!gold) {
    if (!rewardList.children.length) rewardList.replaceChildren(...items.map(buildChoice));
    Array.from(rewardList.children).forEach((choice,i)=>{
      choice.setAttribute("aria-pressed",String(items[i]===item));
    });
    displayArt(artwork,item);
    artwork.firstChild?.addEventListener("error",()=>{
      if(activeDrop===button) help.textContent = item.hero + " · Preview unavailable";
    },{once:true});
    // Restart the sweep only for a newly selected reward.
    for(const animation of beam.getAnimations({subtree:true})) {
      animation.currentTime=0;
      animation.play();
    }
  }
  const openedBox = boxNumber;
  if (gold) {
    resetView(true);
    byId("turntable").setAttribute("aria-label",item.name+" 3D view");
    scene?.resetModel(item.model);
    const modelIsReady = scene?.hasModel(item.model);
    controls.hidden = !modelIsReady;
    if (!scene) help.textContent = `${soloOdds} · 3D preview unavailable on this device`;
    else {
      if (!modelIsReady) help.textContent = `${soloOdds} · Loading 3D model…`;
      prepare(item.model).then(result => {
        if (state !== "legendary" || boxNumber !== openedBox) return;
        if (result === false) {
          help.textContent = `${soloOdds} · 3D preview unavailable`;
          return;
        }
        controls.hidden = false;
        help.textContent = modelHelp();
        if (!modelIsReady) setState("legendary");
      });
    }
  } else controls.hidden = true;
  drops.hidden = true;
  feature.hidden = false;
  setState(gold ? "legendary" : "inspect");
  if (focus) (gold ? featureName : backDrops).focus({preventScroll:true});
}

function browseReward(step) {
  const index = (Array.from(drops.children).indexOf(activeDrop)+step+items.length)%items.length;
  const focused = rewardList.contains(document.activeElement);
  showFeature(items[index],drops.children[index],false);
  if (focused) rewardList.children[index].focus({preventScroll:true});
}
byId("prev-drop").addEventListener("click",() => browseReward(-1));
byId("next-drop").addEventListener("click",() => browseReward(1));
feature.addEventListener("keydown",event => {
  if (state !== "inspect" || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === "Escape") backDrops.click();
  else if (event.key === "ArrowRight") browseReward(1);
  else if (event.key === "ArrowLeft") browseReward(-1);
  else return;
  event.preventDefault();
});

backDrops.addEventListener("click",() => {
  feature.hidden = true;
  drops.hidden = false;
  guide.textContent = "Select a reward to inspect it";
  setState("drops");
  measureLandings();
  activeDrop?.focus({preventScroll:true});
});

function measureLandings() {
  const bounds = vault.getBoundingClientRect();
  const twoRows = drops.children.length === 4 && drops.children[0].offsetTop !== drops.children[2].offsetTop;
  landingPoints = Array.from(drops.children,button => {
    const base = button.querySelector(".pedestal").getBoundingClientRect();
    return {
      x:(base.x + base.width/2 - bounds.x)/bounds.width-.5,
      y:.5-(base.y + base.height/2 - bounds.y)/bounds.height,
      width:base.width/bounds.width, twoRows
    };
  });
}

async function startOpening(event) {
  if (state === "opening" || event.currentTarget.disabled) return;
  event.currentTarget.disabled = true;
  const instant = reduced.matches;
  try { await playLootAudio(instant); }
  catch { /* Opening stays usable without audio. */ }
  if (!boxNumber && state==="legendary") {
    const url=new URL(location.href);
    url.searchParams.delete("preview");
    history.replaceState(history.state,"",url);
    nextBox.textContent="Open next box";
  }
  boxNumber++;
  delete vault.dataset.model;
  pointers.clear();
  delete vault.dataset.zoomed;
  feature.hidden = true;
  rewardList.replaceChildren();
  items = drawBox();
  const solo = !!items[0].model;
  delete vault.dataset.revealing;
  const gotGold = items.some(item => item.rarity === "legendary");
  vault.dataset.rarity = gotGold ? "legendary" : items.some(item => item.rarity === "epic") ? "epic" : "rare";
  vault.dataset.solo = String(solo);
  vault.style.setProperty("--loot-release",`${releaseAt}s`);
  const buttons = items.map(buildDrop);
  drops.replaceChildren(...buttons);
  drops.hidden = false;
  if (scene && solo) prepare(items[0].model);
  guide.textContent = "Opening…";
  announcement.textContent = "Opening loot box.";
  setState("opening");
  measureLandings();

  const resultsDelay = instant ? 0 : revealComplete(items.length,solo)*1000;

  buttons.forEach((button,index) => {
    const arrive = () => {
      if (!instant) vault.dataset.revealing = "true";
      button.dataset.arrived = "true";
    };
    if (instant) arrive();
    else setTimeout(arrive,landAt(index,solo)*1000);
  });

  setTimeout(() => {
    const opened = boxNumber;
    setTimeout(() => {
      if (opened === boxNumber) delete vault.dataset.revealing;
    },650);
    nextBox.hidden = false;
    nextBox.disabled = false;
    if (solo) {
      showFeature(items[0],buttons[0]);
      return;
    }
    buttons.forEach(button => { button.inert = false; });
    guide.textContent = "Select a reward to inspect it";
    announcement.textContent = items.map(item => rarityLabel[item.rarity] + " " + item.name).join(", ");
    setState("drops");
    if ([document.body,openBox,nextBox].includes(document.activeElement)) {
      nextBox.focus({preventScroll:true});
    }
  },resultsDelay);
}

openBox.addEventListener("click",startOpening);
nextBox.addEventListener("click",startOpening);

function modelHelp() {
  return soloOdds + "\n" + (targetZoom > 1 ? "Drag to rotate or pan vertically" : "Drag to rotate · Scroll or pinch to zoom");
}

function setZoom(value) {
  targetZoom = Math.min(3,Math.max(1,value));
  const level = byId("zoom-level");
  const amount = Number(targetZoom.toFixed(2));
  level.textContent = amount + "×";
  level.setAttribute("aria-valuenow",amount);
  level.setAttribute("aria-valuetext",amount + " times");
  const focused = document.activeElement;
  const out = byId("zoom-out"), into = byId("zoom-in");
  out.disabled = targetZoom === 1;
  into.disabled = targetZoom === 3;
  if ((focused === out || focused === into) && focused.disabled) {
    (focused === out ? into : out).focus({preventScroll:true});
  }
  vault.toggleAttribute("data-zoomed",targetZoom > 1);
  const help = byId("feature-help");
  if (help.textContent !== modelHelp()) help.textContent = modelHelp();
  requestFrame();
}

function resetView(immediate = false) {
  // Take the short way home even after several full turns.
  const delta = homeTurn - turn;
  targetTurn = turn + Math.atan2(Math.sin(delta),Math.cos(delta));
  if (immediate) {
    turn = targetTurn = homeTurn;
    magnification = 1;
    focusY = homeHeight;
  }
  setZoom(1);
}

function pan(delta) {
  if (targetZoom <= 1) return;
  focusY = Math.max(.05,Math.min(3.95,focusY + delta));
  requestFrame();
}

surface.addEventListener("pointerdown",event => {
  if (event.button !== 0 || pointers.size >= 2) return;
  surface.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId,event);
});
surface.addEventListener("pointermove",event => {
  const prior = pointers.get(event.pointerId);
  if (!prior) return;
  pointers.set(event.pointerId,event);
  if (pointers.size === 2) {
    const other = Array.from(pointers.values()).find(p => p.pointerId !== event.pointerId);
    const distance = p => Math.max(12,Math.hypot(p.clientX-other.clientX,p.clientY-other.clientY));
    setZoom(targetZoom * distance(event)/distance(prior));
    return;
  }
  targetTurn += (event.clientX-prior.clientX)*.018;
  pan((event.clientY-prior.clientY)*.011 / Math.max(1,targetZoom-1));
  requestFrame();
});
for (const type of ["pointerup","pointercancel","lostpointercapture"]) {
  surface.addEventListener(type,event => pointers.delete(event.pointerId));
}
surface.addEventListener("wheel",event => {
  // Leave browser zoom shortcuts and scroll at the limits alone.
  if (event.ctrlKey || event.metaKey || event.shiftKey || !event.deltaY) return;
  if (targetZoom === 1 && event.deltaY > 0 || targetZoom === 3 && event.deltaY < 0) return;
  event.preventDefault();
  const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? surface.clientHeight : 1);
  setZoom(targetZoom - Math.min(.5,Math.max(-.5,pixels*.0025)));
},{passive:false});

function rotate(step) {
  targetTurn += step * Math.PI / 4;
  requestFrame();
}
controls.addEventListener("click",event => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.turn) rotate(Number(button.dataset.turn));
  else if (button.id === "zoom-in") setZoom(targetZoom + .25);
  else if (button.id === "zoom-out") setZoom(targetZoom - .25);
  else if (button.id === "reset-view") resetView();
});
feature.addEventListener("keydown",event => {
  if (state !== "legendary" || controls.hidden || event.altKey || event.ctrlKey || event.metaKey) return;
  switch (event.key) {
    case "+": case "=": setZoom(targetZoom + .25); break;
    case "-": setZoom(targetZoom - .25); break;
    case "0": resetView(); break;
    case "ArrowLeft": rotate(-1); break;
    case "ArrowRight": rotate(1); break;
    case "ArrowUp": if (targetZoom === 1) return; pan(.25); break;
    case "ArrowDown": if (targetZoom === 1) return; pan(-.25); break;
    default: return;
  }
  event.preventDefault();
});
