// Seconds from the start of the synthesized opening.
export const impactAt = .16;
export const unlockAt = .98;
export const releaseAt = 2.05;
export const launchAt = index => releaseAt + .066 + .033*index;
export const landAt = (index,solo = false) => solo ? 3.75 : 3.12 + .14*index;
export const revealComplete = (count,solo) => solo ? 4.40 : landAt(count-1) + .18;
