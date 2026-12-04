export const releaseAt = 1.94;
export const crateOpenBy = 2.67;
export const launchAt = index => releaseAt + .055 * index;
export const landAt = index => 4.18 + .23 * index;
export const revealComplete = landAt(3) + .27;
