import { displayArt } from "./reward-display.js?v=24";
import { landAt, releaseAt, revealComplete } from "./loot-motion.js?v=23";
import { playLootAudio, setLootAudio } from "./loot-sound.js?v=22";
import { rewardPools } from "./loot-catalog.js";

const legendary = { name:"Beachhardt",kind:"Fan-made skin",rarity:"legendary" };
const rarityLabel = {common:"Common",rare:"Rare",epic:"Epic",legendary:"Legendary"};
// Separate, non-overlapping ranges on a single 10,000-ticket draw.
const soloTickets = 500;
const otherLegendaryTickets = 509;
const beachhardtOdds = `${soloTickets/100}% drop chance`;

function randomBelow(limit) {
  const capacity = 0x100000000;
  const ceiling = capacity - capacity % limit;
  const buffer = new Uint32Array(1);
  do { crypto.getRandomValues(buffer); } while (buffer[0] >= ceiling);
  return buffer[0] % limit;
}

export function drawBox(roll = randomBelow) {
  const legendaryTicket = roll(10000);
  if (legendaryTicket < soloTickets) return [legendary];
  const hasEpic = roll(10000) < 2193;
  const common = rewardPools.common.slice();
  const takeCommon = () => common.splice(roll(common.length),1)[0];
  const pick = tier => rewardPools[tier][roll(rewardPools[tier].length)];
  const last = pick(legendaryTicket < soloTickets + otherLegendaryTickets ? "legendary" : "rare");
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
let turn = 0, targetTurn = 0;
let drag;
let frame = 0;
let inView = true;
let legendaryModelReady;
let activeDrop;
let boxNumber = 0;
let landingPoints = [];

function render(time) {
  frame = 0;
  if (!scene) return;
  turn += (targetTurn - turn) * (reduced.matches ? 1 : .22);
  const elapsed = (time - stateStart) / 1000;
  const firstFrame = vault.dataset.render === "loading";
  try {
    scene.render({
      state, elapsed, time:time/1000, turn,
      legendary:items.some(item => item.rarity === "legendary"), tiers:items.map(item => item.rarity), motion:!reduced.matches, settling:!!vault.dataset.revealing, landingPoints
    });
  } catch (error) {
    if (!firstFrame) throw error;
    useFallback(error);
    return;
  }
  if (firstFrame) enableBox("3d");
  if (!reduced.matches && (state === "opening" || (state === "drops" && vault.dataset.revealing && elapsed<.65) ||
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
}

function useFallback(error) {
  scene = undefined;
  enableBox("fallback");
  console.info("The 3D loot stage is unavailable.",error.message);
}

import("./loot-scene.js?v=24").then(({createScene}) => {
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
  const gold = item === legendary;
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
  help.textContent = gold ? `${beachhardtOdds} · Drag or use the arrows to rotate` : item.hero;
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
  boxNumber++;
  feature.hidden = true;
  rewardList.replaceChildren();
  items = drawBox();
  const gotBeachhardt = items.includes(legendary);
  delete vault.dataset.revealing;
  const gotGold = items.some(item => item.rarity === "legendary");
  vault.dataset.rarity = gotGold ? "legendary" : items.some(item => item.rarity === "epic") ? "epic" : "rare";
  vault.dataset.solo = String(gotBeachhardt);
  vault.style.setProperty("--loot-release",`${releaseAt}s`);
  const buttons = items.map(buildDrop);
  drops.replaceChildren(...buttons);
  drops.hidden = false;
  if (scene && gotBeachhardt) legendaryModelReady ||= scene.prepareKnight().catch(() => false);
  guide.textContent = "Opening…";
  announcement.textContent = "Opening loot box.";
  setState("opening");
  measureLandings();

  const resultsDelay = instant ? 0 : revealComplete(items.length,gotBeachhardt)*1000;

  buttons.forEach((button,index) => {
    const arrive = () => {
      if (!instant) vault.dataset.revealing = "true";
      button.dataset.arrived = "true";
    };
    if (instant) arrive();
    else setTimeout(arrive,landAt(index,gotBeachhardt)*1000);
  });

  setTimeout(() => {
    const opened = boxNumber;
    setTimeout(() => {
      if (opened === boxNumber) delete vault.dataset.revealing;
    },650);
    nextBox.hidden = false;
    nextBox.disabled = false;
    if (gotBeachhardt) {
      showFeature(legendary,buttons[0]);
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