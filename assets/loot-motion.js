export const releaseAt = 1.94;
export const launchAt = index => releaseAt + .022 + .036 * index;
export const landAt = index => 4.18 + .23 * index;
export const revealComplete = landAt(3) + .27;
