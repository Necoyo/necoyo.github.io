// Seconds from the start of the continuous opening recording.
export const impactAt = .19;
export const unlockAt = .98;
export const releaseAt = 2.05;
export const launchAt = index => releaseAt + .025 + .042*index;
export const landAt = (index,solo = false) => solo ? 3.75 : 2.80 + .15*index;
// The turntable settles over the last .60 s of the five-second reveal.
export const revealComplete = (count,solo) => solo ? 4.40 : landAt(count-1) + .18;
