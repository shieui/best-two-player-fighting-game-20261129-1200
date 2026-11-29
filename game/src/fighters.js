// The two fighters. Same frame data, different bodies: Cinder is tall and lean with a
// flame crest, Tide is shorter and broader with a wave hood, so each reads at a glance
// even shrunk to a contact sheet. Nothing here copies any existing game's characters.

export const FIGHTER_DEFS = [
  {
    id: 'cinder',
    name: 'CINDER',
    title: 'the Ember Brawler',
    body: '#e8590c',
    bodyDark: '#a83208',
    trim: '#ffd166',
    skin: '#f4a261',
    accent: '#ff6b35',
    height: 152,
    width: 56,
    crest: 'flame',
    specialLabel: 'Ember Bolt',
    projectileColor: '#ff7b24',
  },
  {
    id: 'tide',
    name: 'TIDE',
    title: 'the Wave Monk',
    body: '#0b7285',
    bodyDark: '#07505e',
    trim: '#90e0ef',
    skin: '#8ecae6',
    accent: '#15aabf',
    height: 142,
    width: 64,
    crest: 'hood',
    specialLabel: 'Tide Surge',
    projectileColor: '#48cae4',
  },
];

/** A live fighter: position, velocity, health, meter, and the state machine the world drives. */
export function createFighter(def, x, facing) {
  return {
    def,
    x,
    y: 0, // height above the ground (0 = standing on it)
    vx: 0,
    vy: 0,
    width: def.width,
    height: def.height,
    facing,
    hp: 100,
    hpGhost: 100, // the pale bar that drains after the red one, for the HUD
    meter: 0,
    roundsWon: 0,
    state: 'idle', // idle | walk | jump | attack | block | hitstun | blockstun | ko | win
    stateTime: 0, // seconds in the current state
    attack: null, // move id while attacking
    attackFrame: 0, // frames since the attack started
    attackHasHit: false,
    buffer: null, // an attack pressed while busy, fired when the fighter is free again
    walkCycle: 0, // radians, advances while walking, poses the legs
    onGround: true,
  };
}

/** Put a fighter back at a spawn point with full health, keeping the match score. */
export function resetFighter(fighter, x, facing) {
  fighter.x = x;
  fighter.y = 0;
  fighter.vx = 0;
  fighter.vy = 0;
  fighter.facing = facing;
  fighter.hp = 100;
  fighter.hpGhost = 100;
  fighter.meter = 0;
  fighter.state = 'idle';
  fighter.stateTime = 0;
  fighter.attack = null;
  fighter.attackFrame = 0;
  fighter.attackHasHit = false;
  fighter.buffer = null;
  fighter.walkCycle = 0;
  fighter.onGround = true;
}
