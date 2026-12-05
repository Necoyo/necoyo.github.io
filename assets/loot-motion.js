export const releaseAt = .68;
export const launchAt = index => releaseAt + .018 + .032 * index;
// Markers measured against the continuous Legendary gameplay recording, in seconds.
export const beachhardtOpening = {release:1.13,landing:3.13,audioDuration:4.56};
export const landAt = (index,solo = false) => solo ? beachhardtOpening.landing : releaseAt + .76 + .085 * index;
export const revealComplete = (count,solo) => landAt(count - 1,solo) + .16;

export function beachhardtSceneTime(elapsed) {
  const {release,landing} = beachhardtOpening;
  if (elapsed < release) return elapsed*releaseAt/release;
  return releaseAt + (elapsed-release)*(landAt(0)-releaseAt)/(landing-release);
}
