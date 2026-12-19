// Seconds from the click. Keep the renderer, DOM and licensed mix in sync.
export const releaseAt = 1.18;
export const beachhardtOpening = {release:1.56,landing:3.75,reveal:4.40};
export const launchAt = (index,solo = false) => (solo ? beachhardtOpening.release : releaseAt) + .025 + .042*index;
export const landAt = (index,solo = false) => solo ? beachhardtOpening.landing : 2.31 + .17*index;
// The existing turntable settles over the last .60 s of the five-second reveal.
export const revealComplete = (count,solo) => solo ? beachhardtOpening.reveal : landAt(count-1) + .18;
