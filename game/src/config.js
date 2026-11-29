// Every tuning number and colour for Ember Clash in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size.

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const FIELD = { width: 1280, height: 720, groundY: 640 };

export const FIGHTER = {
  width: 56,
  height: 152,
  walkSpeed: 270,
  jumpSpeed: 820,
  gravity: 2500,
  maxHp: 100,
  maxMeter: 100,
  specialCost: 50,
  // How close the two bodies may stand (their hit boxes push apart to this gap).
  minGap: 58,
};

export const ROUND = {
  time: 60,
  winsToTake: 2,
  introSeconds: 1.4,
  endSeconds: 2.8,
};

export const HITSTOP = { light: 3, medium: 5, heavy: 7 };

export const PALETTE = {
  skyTop: '#2b1a4e',
  skyMid: '#7a2d5e',
  skyLow: '#e2603a',
  sun: '#ffd166',
  mountainFar: '#4a2560',
  mountainNear: '#33204d',
  ground: '#3a2b3f',
  groundLine: '#57406b',
  torchGlow: '#ff9f1c',
  hudBack: '#14101c',
  hudFrame: '#f5f0e6',
  hpHigh: '#7ee081',
  hpMid: '#ffd166',
  hpLow: '#ef476f',
  hpGhost: '#f5f0e6',
  meter: '#4cc9f0',
  meterReady: '#ffd166',
  banner: '#ffd166',
  bannerSub: '#f5f0e6',
  spark: '#ffe66d',
  sparkCore: '#ffffff',
  damageText: '#ffffff',
  chipText: '#9db4ff',
};
