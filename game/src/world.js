// The fight itself: fixed-step simulation of two fighters, their moves, blocking, meter,
// projectiles, hit-stop, rounds and the match. Pure logic, no drawing and no DOM, so the
// screenshot scenes can run it forward deterministically from a fixed seed.

import { FIELD, FIGHTER, HITSTOP, ROUND, STEP } from './config.js';
import { attackBox, MOVES, moveLength } from './moves.js';
import { createFighter, FIGHTER_DEFS, resetFighter } from './fighters.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_KO = 4;
export const EVENT_FIGHT = 8;
export const EVENT_JUMP = 16;
export const EVENT_SPECIAL = 32;

const SPAWN_GAP = 300;
const PROJECTILE_SPEED = 540;
const PROJECTILE_Y = 96; // height above the ground the bolt travels at

function bodyBox(fighter) {
  return {
    x: fighter.x - fighter.width / 2,
    y: FIELD.groundY - fighter.y - fighter.height,
    width: fighter.width,
    height: fighter.height,
  };
}

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

/** The fighter at `index` faces the other one (only while free to turn). */
function faceOpponent(state, index) {
  const me = state.fighters[index];
  const foe = state.fighters[1 - index];
  if (me.state === 'attack' || me.state === 'hitstun' || me.state === 'blockstun' || me.state === 'ko') return;
  me.facing = foe.x >= me.x ? 1 : -1;
}

export function createWorld(rng) {
  const state = {
    fighters: [
      createFighter(FIGHTER_DEFS[0], FIELD.width / 2 - SPAWN_GAP, 1),
      createFighter(FIGHTER_DEFS[1], FIELD.width / 2 + SPAWN_GAP, -1),
    ],
    phase: 'intro', // intro | fight | roundEnd | matchEnd
    round: 1,
    timer: ROUND.time,
    phaseTime: 0,
    roundWinner: -1,
    matchWinner: -1,
    hitstop: 0,
    projectiles: [],
    particles: [],
    texts: [],
    rng,
  };

  function resetRound() {
    resetFighter(state.fighters[0], FIELD.width / 2 - SPAWN_GAP, 1);
    resetFighter(state.fighters[1], FIELD.width / 2 + SPAWN_GAP, -1);
    state.projectiles.length = 0;
    state.particles.length = 0;
    state.texts.length = 0;
    state.timer = ROUND.time;
    state.phase = 'intro';
    state.phaseTime = 0;
    state.roundWinner = -1;
    state.hitstop = 0;
  }

  /** Start a whole new match (both fighters' round wins cleared). */
  function resetMatch() {
    state.fighters[0].roundsWon = 0;
    state.fighters[1].roundsWon = 0;
    state.round = 1;
    state.matchWinner = -1;
    resetRound();
  }

  function burst(x, y, count, color, speed, big) {
    for (let i = 0; i < count; i += 1) {
      const angle = rng.range(0, Math.PI * 2);
      const v = rng.range(speed * 0.4, speed);
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 60,
        life: rng.range(0.18, 0.32),
        maxLife: 0.32,
        size: big ? rng.range(3, 6) : rng.range(2, 4),
        color,
        kind: 'spark',
      });
    }
  }

  function floatText(x, y, text, color) {
    state.texts.push({ x, y, text, color, life: 0.7, maxLife: 0.7 });
  }

  function endRound(winnerIndex, reason) {
    const loser = state.fighters[1 - winnerIndex];
    const winner = state.fighters[winnerIndex];
    loser.state = 'ko';
    loser.stateTime = 0;
    loser.vx = 0;
    winner.state = 'win';
    winner.stateTime = 0;
    winner.vx = 0;
    winner.roundsWon += 1;
    if (winner.roundsWon >= ROUND.winsToTake) state.matchWinner = winnerIndex;
    state.roundWinner = winnerIndex;
    state.phase = 'roundEnd';
    state.phaseTime = 0;
    state.hitstop = 0;
    state.projectiles.length = 0;
    state.roundEndReason = reason; // 'ko' | 'time'
    return EVENT_KO;
  }

  function endRoundDraw() {
    for (const f of state.fighters) {
      f.state = 'idle';
      f.stateTime = 0;
      f.vx = 0;
    }
    state.roundWinner = -1;
    state.phase = 'roundEnd';
    state.phaseTime = 0;
    state.roundEndReason = 'draw';
    return EVENT_KO;
  }

  /** Land an attack (or projectile) on `defender`: block, chip, or a clean hit. */
  function resolveHit(attacker, defender, move, atX, atY) {
    const facingAttacker = defender.facing === Math.sign(attacker.x - defender.x || 1);
    const blocking = defender.state === 'block' && defender.onGround && facingAttacker;
    const away = defender.x >= attacker.x ? 1 : -1;
    if (blocking) {
      const chip = Math.max(1, Math.round(move.damage * 0.1));
      defender.hp = Math.max(0, defender.hp - chip);
      defender.state = 'blockstun';
      defender.stateTime = 0;
      defender.stun = move.blockstun / 60;
      defender.vx = away * move.pushback * 0.55;
      defender.meter = Math.min(FIGHTER.maxMeter, defender.meter + 4);
      burst(atX, atY, 8, '#9db4ff', 260, false);
      floatText(defender.x, FIELD.groundY - defender.height - 26, `-${chip}`, '#9db4ff');
      state.hitstop = 2;
      if (defender.hp <= 0) return EVENT_BLOCK | endRound(attacker === state.fighters[0] ? 0 : 1, 'ko');
      return EVENT_BLOCK;
    }
    defender.hp = Math.max(0, defender.hp - move.damage);
    defender.state = 'hitstun';
    defender.stateTime = 0;
    defender.stun = move.hitstun / 60;
    defender.vx = away * move.pushback;
    defender.meter = Math.min(FIGHTER.maxMeter, defender.meter + move.damage * 0.5);
    attacker.meter = Math.min(FIGHTER.maxMeter, attacker.meter + move.meterGain);
    burst(atX, atY, move.spark === 'big' ? 16 : 10, '#ffe66d', move.spark === 'big' ? 520 : 380, move.spark === 'big');
    burst(atX, atY, 5, '#ffffff', 300, false);
    floatText(defender.x, FIELD.groundY - defender.height - 26, `-${move.damage}`, '#ffffff');
    state.hitstop = move.hitstop;
    if (defender.hp <= 0) return EVENT_HIT | endRound(attacker === state.fighters[0] ? 0 : 1, 'ko');
    return EVENT_HIT;
  }

  /** One fighter's step: read input, advance its state, move it. Returns events. */
  function stepFighter(index, input, dt) {
    const f = state.fighters[index];
    const foe = state.fighters[1 - index];
    let events = 0;
    f.stateTime += dt;

    if (f.state === 'ko' || f.state === 'win') return 0;

    // A buffered attack ages out after 20 frames, so a stale press never fires late.
    if (f.buffer) {
      f.buffer.ttl -= 1;
      if (f.buffer.ttl <= 0) f.buffer = null;
    }

    if (f.state === 'hitstun' || f.state === 'blockstun') {
      bufferPress(f, input);
      f.vx -= f.vx * 8 * dt;
      f.x += f.vx * dt;
      if (f.stateTime >= (f.stun ?? 0.2)) {
        f.state = 'idle';
        f.stateTime = 0;
        f.vx = 0;
        const buffered = takeBuffered(f);
        if (buffered) return startAttack(f, buffered);
      }
      return 0;
    }

    if (f.state === 'attack') {
      bufferPress(f, input);
      const move = MOVES[f.attack];
      f.attackFrame += 1;
      // The special throws its bolt the moment the wind-up ends.
      if (move.projectile && f.attackFrame === move.startup + 1) {
        const px = f.x + f.facing * (f.width / 2 + 20);
        state.projectiles.push({
          x: px,
          y: FIELD.groundY - PROJECTILE_Y,
          vx: f.facing * PROJECTILE_SPEED,
          owner: index,
          move,
          color: f.def.projectileColor,
          radius: 16,
          hasHit: false,
        });
        events |= EVENT_SPECIAL;
      }
      // During the active frames the hit box is out: one connect per swing.
      if (!move.projectile && !f.attackHasHit && f.attackFrame > move.startup && f.attackFrame <= move.startup + move.active) {
        const box = attackBox(move, f, FIELD.groundY);
        if (overlaps(box, bodyBox(foe))) {
          f.attackHasHit = true;
          const atX = f.facing > 0 ? box.x + box.width : box.x;
          events |= resolveHit(f, foe, move, atX, box.y + box.height / 2);
        }
      }
      if (f.attackFrame >= moveLength(move)) {
        f.state = 'idle';
        f.stateTime = 0;
        f.attack = null;
        const buffered = takeBuffered(f);
        if (buffered) return startAttack(f, buffered);
      }
      return events;
    }

    if (f.state === 'block') {
      // Attacking out of a block is allowed: the block drops and the swing starts.
      if (input.jab && f.onGround) return startAttack(f, 'jab');
      if (input.kick && f.onGround) return startAttack(f, 'kick');
      if (input.special && f.onGround) {
        if (f.meter >= FIGHTER.specialCost) {
          f.meter -= FIGHTER.specialCost;
          return startAttack(f, 'special');
        }
        return 0;
      }
      if (!input.block || !f.onGround) {
        f.state = 'idle';
        f.stateTime = 0;
      }
      return 0;
    }

    // Idle, walk or jump: free to act.
    if (input.block && f.onGround) {
      f.state = 'block';
      f.stateTime = 0;
      f.vx = 0;
      return 0;
    }
    if (input.jab && f.onGround) return startAttack(f, 'jab');
    if (input.kick && f.onGround) return startAttack(f, 'kick');
    if (input.special && f.onGround) {
      if (f.meter >= FIGHTER.specialCost) {
        f.meter -= FIGHTER.specialCost;
        return startAttack(f, 'special');
      }
      return 0; // not enough meter: the press fizzles, no penalty
    }
    // A buffered attack fires before the next jump or step, so a press made a moment
    // too early still comes out when the fighter is free.
    if (f.onGround) {
      const buffered = takeBuffered(f);
      if (buffered) return startAttack(f, buffered);
    }
    if (input.jump && f.onGround) {
      f.state = 'jump';
      f.stateTime = 0;
      f.vy = FIGHTER.jumpSpeed;
      f.onGround = false;
      return EVENT_JUMP;
    }

    // Steering: full speed on the ground, lighter in the air. The jump pose is kept
    // while airborne: only a grounded fighter is idle or walking.
    const speed = f.onGround ? FIGHTER.walkSpeed : FIGHTER.walkSpeed * 0.7;
    f.vx = input.move * speed;
    if (f.onGround) {
      f.state = input.move !== 0 ? 'walk' : 'idle';
      if (f.state === 'walk') f.walkCycle += dt * 11;
    }
    return events;
  }

  function startAttack(f, moveId) {
    f.state = 'attack';
    f.stateTime = 0;
    f.attack = moveId;
    f.attackFrame = 0;
    f.attackHasHit = false;
    f.vx = 0;
    return 0;
  }

  /**
   * Remember an attack pressed while the fighter is busy (stunned or mid-swing) so it
   * fires when the fighter is free again, up to 20 frames later — long enough to cover
   * the longest hitstun. A press made while free is never buffered: it acts at once.
   */
  function bufferPress(f, input) {
    if (f.buffer) return;
    const move = input.jab ? 'jab' : input.kick ? 'kick' : input.special ? 'special' : null;
    if (move) f.buffer = { move, ttl: 20 };
  }

  /** Take the buffered attack, if any (a special without the meter fizzles). */
  function takeBuffered(f) {
    if (!f.buffer) return null;
    const move = f.buffer.move;
    f.buffer = null;
    if (move === 'special') {
      if (f.meter < FIGHTER.specialCost) return null;
      f.meter -= FIGHTER.specialCost;
    }
    return move;
  }

  function stepPhysics(f, dt) {
    if (!f.onGround) {
      f.vy -= FIGHTER.gravity * dt;
      f.y += f.vy * dt;
      if (f.y <= 0) {
        f.y = 0;
        f.vy = 0;
        f.onGround = true;
        if (f.state === 'jump') {
          f.state = 'idle';
          f.stateTime = 0;
        }
      }
    }
    f.x += f.vx * dt;
    if (f.x < 40) f.x = 40;
    if (f.x > FIELD.width - 40) f.x = FIELD.width - 40;
  }

  function stepProjectiles(dt) {
    let events = 0;
    for (const p of state.projectiles) {
      p.x += p.vx * dt;
      // A drifting ember trail so the bolt reads at a glance.
      state.particles.push({
        x: p.x - Math.sign(p.vx) * 14, y: p.y + rng.range(-8, 8),
        vx: -Math.sign(p.vx) * 40, vy: rng.range(-20, 20),
        life: 0.25, maxLife: 0.25, size: rng.range(2, 4), color: p.color, kind: 'ember',
      });
      const foe = state.fighters[1 - p.owner];
      const attacker = state.fighters[p.owner];
      if (!p.hasHit && overlaps(
        { x: p.x - p.radius, y: p.y - p.radius, width: p.radius * 2, height: p.radius * 2 },
        bodyBox(foe),
      )) {
        p.hasHit = true;
        events |= resolveHit(attacker, foe, p.move, p.x, p.y);
      }
      if (p.x < 10 || p.x > FIELD.width - 10) p.hasHit = true;
    }
    state.projectiles = state.projectiles.filter((p) => !p.hasHit);
    return events;
  }

  function stepParticles(dt) {
    for (const p of state.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 500 * dt;
    }
    state.particles = state.particles.filter((p) => p.life > 0);
    for (const t of state.texts) {
      t.life -= dt;
      t.y -= 46 * dt;
    }
    state.texts = state.texts.filter((t) => t.life > 0);
  }

  function step(dt, input0, input1) {
    let events = 0;
    state.phaseTime += dt;

    if (state.phase === 'intro' && state.phaseTime >= ROUND.introSeconds) {
      state.phase = 'fight';
      state.phaseTime = 0;
      events |= EVENT_FIGHT;
    } else if (state.phase === 'roundEnd' && state.phaseTime >= ROUND.endSeconds) {
      if (state.matchWinner >= 0) {
        state.phase = 'matchEnd';
        state.phaseTime = 0;
      } else {
        state.round += 1;
        resetRound();
      }
    }

    if (state.phase === 'fight') {
      state.timer -= dt;
      if (state.timer <= 0) {
        state.timer = 0;
        const [a, b] = state.fighters;
        if (a.hp === b.hp) events |= endRoundDraw();
        else events |= endRound(a.hp > b.hp ? 0 : 1, 'time');
      }
    }

    // Hit-stop freezes the fighters (the sparks still fly) so a connect reads. A press
    // made during the freeze is buffered, not lost.
    if (state.hitstop > 0) {
      state.hitstop -= 1;
      bufferPress(state.fighters[0], input0);
      bufferPress(state.fighters[1], input1);
      stepParticles(dt);
      return events;
    }

    if (state.phase === 'fight' || state.phase === 'intro') {
      events |= stepFighter(0, input0, dt);
      events |= stepFighter(1, input1, dt);
      faceOpponent(state, 0);
      faceOpponent(state, 1);
      stepPhysics(state.fighters[0], dt);
      stepPhysics(state.fighters[1], dt);
      // Bodies cannot pass through each other.
      const [a, b] = state.fighters;
      const gap = Math.abs(a.x - b.x);
      if (a.onGround && b.onGround && gap < FIGHTER.minGap && gap > 0.01) {
        const push = (FIGHTER.minGap - gap) / 2;
        const dir = a.x < b.x ? -1 : 1;
        a.x = Math.max(40, a.x + dir * push);
        b.x = Math.min(FIELD.width - 40, b.x - dir * push);
      }
      events |= stepProjectiles(dt);
    }
    // The ghost health bar drains toward the real one.
    for (const f of state.fighters) {
      if (f.hpGhost > f.hp) f.hpGhost = Math.max(f.hp, f.hpGhost - 26 * dt);
    }
    stepParticles(dt);
    return events;
  }

  return { state, step, resetRound, resetMatch };
}
