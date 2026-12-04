"use strict";

const sprays = [
  ["reinhardt_cute", "Reinhardt", "Cute"], ["roadhog_cute", "Roadhog", "Cute"],
  ["wrecking_ball_cute", "Wrecking Ball", "Cute"], ["winston_cute", "Winston", "Cute"],
  ["torbjorn_pixel", "Torbjörn", "Pixel"], ["zenyatta_pixel", "Zenyatta", "Pixel"]
].map(([file, hero, spray]) => ({
  name: hero + " · " + spray, kind: "Spray", art: "/assets/loot/" + file + ".webp"
}));
const legendary = { name: "Beachhardt", kind: "Legendary Reinhardt skin · Borat swimsuit", art: null };

function randomBelow(limit) {
  // Reject the incomplete final bucket so every integer has equal odds.
  const ceiling = 0x100000000 - (0x100000000 % limit);
  const buffer = new Uint32Array(1);
  do { crypto.getRandomValues(buffer); } while (buffer[0] >= ceiling);
  return buffer[0] % limit;
}

function drawBox() {
  const hasSkin = randomBelow(10000) === 0;
  const pool = sprays.slice();
  const items = [];
  while (items.length < (hasSkin ? 3 : 4)) {
    items.push(pool.splice(randomBelow(pool.length), 1)[0]);
  }
  if (hasSkin) items.push(legendary);
  return items;
}

const byId = id => document.getElementById(id);
const openBox = byId("open-box");
const vault = byId("vault");
function inspect(item) {
  const image = byId("inspect-art");
  image.hidden = !item.art;
  if (item.art) image.src = item.art;
  else image.removeAttribute("src");
  byId("art-pending").hidden = Boolean(item.art);
  byId("inspect-art").parentElement.classList.toggle("gold", item === legendary);
  byId("inspect-name").textContent = item.name;
  byId("inspect-kind").textContent = item.kind;
  byId("inspect").setAttribute("aria-labelledby", "inspect-name");
  byId("inspect").showModal();
}

const film = byId("opening-film");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
film.pause();

function playOpening(signal) {
  if (reducedMotion.matches || film.error) return Promise.resolve();
  return new Promise(resolve => {
    // A stalled or unsupported video must never hold a rolled reward hostage.
    let finished = false;
    const timeout = setTimeout(finish, 5500);
    function finish() {
      if (finished) return;
      finished = true;
      signal.removeEventListener("abort", finish);
      clearTimeout(timeout);
      film.removeEventListener("ended", finish);
      film.removeEventListener("error", finish);
      film.pause();
      resolve();
    }
    signal.addEventListener("abort", finish, {once:true});
    film.addEventListener("ended", finish, {once:true});
    film.addEventListener("error", finish, {once:true});
    film.currentTime = Number.isFinite(film.duration) ? film.duration * 0.30 : 0;
    film.play().catch(finish);
  });
}

const viewer = byId("loot-viewer");
let opening;
viewer.addEventListener("close", () => {
  opening?.abort();
  film.pause();
  openBox.disabled = false;
  openBox.hidden = true;
  vault.dataset.state = "ready";
});

byId("loot-launcher").addEventListener("click", () => {
  viewer.showModal();
  revealBox();
});
openBox.addEventListener("click", revealBox);

async function revealBox() {
  if (openBox.disabled) return;
  openBox.disabled = true;
  openBox.hidden = true;
  opening = new AbortController();
  const {signal} = opening;
  const items = drawBox();
  const buttons = items.map((item, index) => {
    const button = document.createElement("button");
    button.className = item === legendary ? "drop legendary" : "drop";
    button.disabled = true;
    button.style.setProperty("--delay", index * 0.1 + "s");

    const art = item.art ? new Image() : document.createElement("span");
    if (item.art) {
      art.src = item.art;
      art.alt = "";
    } else {
      art.className = "legend-mark";
      art.textContent = "◆";
      art.setAttribute("aria-hidden", "true");
    }
    const name = document.createElement("strong");
    name.textContent = item.name;
    const type = document.createElement("small");
    type.textContent = item.kind;
    button.append(art, name, type);
    button.addEventListener("click", () => inspect(item));
    return button;
  });
  byId("drops").replaceChildren(...buttons);
  vault.dataset.state = "opening";
  byId("announcement").textContent = "Opening loot box.";
  await playOpening(signal);
  if (signal.aborted || !viewer.open) return;
  vault.dataset.state = "landing";
  setTimeout(() => {
    if (signal.aborted || !viewer.open) return;
    vault.dataset.state = "revealed";
    buttons.forEach(button => { button.disabled = false; });
    openBox.disabled = false;
    openBox.hidden = false;
    if (document.activeElement === document.body) buttons[0].focus({preventScroll: true});
    const skinIndex = items.indexOf(legendary);
    if (skinIndex >= 0) {
      buttons[skinIndex].focus({preventScroll: true});
      inspect(legendary);
    }
    byId("announcement").textContent = "Revealed " + items.map(item => item.name).join(", ") + ". Select an item to inspect it.";
  }, reducedMotion.matches ? 0 : 920);
}
