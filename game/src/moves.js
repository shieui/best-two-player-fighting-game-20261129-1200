// The move table: every attack's timing, reach and damage. Times are in frames at 60 fps.
// A move's life is startup (wind-up, can be interrupted by nothing), active (the hit box is
// out) and recovery (open to punishment). Distinct reach and speed is what makes the
// match-up readable: jab is fast and short, kick is slower and longer, the special is a
// slow wind-up that throws a projectile across the stage.

export const MOVES = {
  jab: {
    id: 'jab',
    label: 'Jab',
    startup: 4,
    active: 3,
    recovery: 8,
    range: 74,
    height: 46,
    damage: 5,
    hitstun: 11,
    blockstun: 7,
    pushback: 60,
    meterGain: 7,
    hitstop: 3,
    spark: 'small',
  },
  kick: {
    id: 'kick',
    label: 'Roundhouse',
    startup: 9,
    active: 4,
    recovery: 15,
    range: 116,
    height: 52,
    damage: 9,
    hitstun: 15,
    blockstun: 10,
    pushback: 130,
    meterGain: 10,
    hitstop: 5,
    spark: 'big',
  },
  special: {
    id: 'special',
    label: 'Ember Wave',
    startup: 20,
    active: 1,
    recovery: 22,
    range: 0,
    height: 0,
    damage: 14,
    hitstun: 18,
    blockstun: 12,
    pushback: 170,
    meterGain: 0,
    meterCost: 50,
    hitstop: 7,
    spark: 'big',
    projectile: true,
  },
};

/** Total frames a move lasts, startup + active + recovery. */
export function moveLength(move) {
  return move.startup + move.active + move.recovery;
}

/**
 * The attack's hit box while it is active, in world coordinates. The box reaches forward
 * from the attacker's front edge by the move's range, at chest height.
 */
export function attackBox(move, fighter, groundY) {
  const front = fighter.facing > 0 ? fighter.x + fighter.width / 2 : fighter.x - fighter.width / 2;
  const x0 = fighter.facing > 0 ? front : front - move.range;
  return {
    x: x0,
    y: groundY - fighter.height + 34,
    width: move.range,
    height: move.height,
  };
}
