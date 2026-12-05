export const releaseAt = 1.94;
export const launchAt = index => releaseAt + .022 + .036 * index;
export const landAt = index => 3.67 + .17 * index;
export const revealComplete = landAt(3) + .22;
