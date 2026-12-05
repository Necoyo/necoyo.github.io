import { GLTFLoader } from "./loot-gltf.js";
import { fitRewardModel } from "./fit-model.js";

export async function loadBeachhardt(THREE) {
  const assetDirectory = new URL("./",import.meta.url);
  const parts = Array.from({length:7},(_,index) => {
    const number = String(index+1).padStart(2,"0");
    return new URL("beachhardt-summer-"+number+".bin",assetDirectory);
  });
  const buffers = await Promise.all(parts.map(async url => {
    const response = await fetch(url);
    if (!response.ok) throw new Error("Could not load a part of the Beachhardt model.");
    return response.arrayBuffer();
  }));
  const glb = await new Blob(buffers).arrayBuffer();
  const {scene} = await new GLTFLoader().parseAsync(glb,assetDirectory.href);
  return fitRewardModel(THREE,scene,-1.0);
}
