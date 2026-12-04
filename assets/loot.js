"use strict";

const sprays = [
  ["duck", "Payload Duck"], ["banana", "Peel for Support"],
  ["octopus", "Eight-Armed Carry"], ["cheese", "Cheese Strat"],
  ["ufo", "Space Created"], ["flamingo", "One-Legged Stand"]
].map(([id, name]) => ({ name, kind: "Spray", art: "/assets/loot/" + id + ".svg" }));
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

openBox.addEventListener("click", () => {
  openBox.disabled = true;
  const items = drawBox();
  const buttons = items.map((item, index) => {
    const button = document.createElement("button");
    button.className = item === legendary ? "drop legendary" : "drop";
    button.disabled = true;
    button.style.setProperty("--delay", index * 0.1 + "s");
    button.style.setProperty("--travel", (1.5 - index) * 100 + "%");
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
  setTimeout(() => {
    vault.dataset.state = "revealed";
    buttons.forEach(button => { button.disabled = false; });
    openBox.disabled = false;
    openBox.textContent = "Open another box";
    const skinIndex = items.indexOf(legendary);
    if (skinIndex >= 0) {
      buttons[skinIndex].focus({preventScroll: true});
      inspect(legendary);
    }
    byId("announcement").textContent = "Revealed " + items.map(item => item.name).join(", ") + ". Select an item to inspect it.";
  }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1850);
});
