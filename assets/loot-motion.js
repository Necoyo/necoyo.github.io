export const releaseAt = .68;
export const launchAt = index => releaseAt + .018 + .032 * index;
export const landAt = index => releaseAt + .76 + .085 * index;
export const revealComplete = count => landAt(count - 1) + .16;
