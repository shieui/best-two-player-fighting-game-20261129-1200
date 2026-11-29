// The screenshot scenes behind ?shot=cover|fight|special|ko. Each one plays the real
// rules forward from a fresh world for a fixed scripted sequence, so the frame is what a
// short game really looks like and the same seed always gives the same frame.

import { STEP } from './config.js';
import { EVENT_HIT, EVENT_KO } from './world.js';
import { blankInput } from './input.js';
import { SCREEN_PLAY } from './render.js';

function blankPair() {
  return [blankInput(), blankInput()];
}

/** Step the world while `script` returns inputs; stop when it returns null. */
function runScript(world, script, maxSteps) {
  let events = 0;
  for (let step = 0; step < maxSteps; step += 1) {
    const inputs = script(world.state, step);
    if (inputs === null) break;
    events |= world.step(STEP, inputs[0], inputs[1]);
    if (events & EVENT_KO) break;
  }
  return events;
}

function gap(state) {
  return Math.abs(state.fighters[0].x - state.fighters[1].x);
}

/** Walk P1 toward P2 until the gap closes to `target`, then return true. */
function approach(state, target) {
  const [a, b] = state.fighters;
  if (gap(state) > target) {
    const in0 = blankInput();
    in0.move = a.x < b.x ? 1 : -1;
    return [in0, blankInput()];
  }
  return null;
}

/**
 * Set `world` to the named scene (cover, fight, special or ko; any other name is cover)
 * and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.resetMatch();
  const state = world.state;

  if (name === 'fight') {
    let jabbed = false;
    let kicked = false;
    runScript(world, (s, step) => {
      const [a, b] = s.fighters;
      if (s.phase !== 'fight') return blankPair();
      // Stop on the frame the kick connects: the spark is still live.
      if (kicked && b.state === 'hitstun') return null;
      if (a.state === 'attack') return blankPair();
      if (!jabbed && gap(s) <= 120) {
        jabbed = true;
        const in0 = blankInput();
        in0.jab = true;
        return [in0, blankInput()];
      }
      if (jabbed && !kicked && gap(s) <= 120) {
        kicked = true;
        const in0 = blankInput();
        in0.kick = true;
        return [in0, blankInput()];
      }
      return approach(s, 120) ?? blankPair();
    }, 60 * 12);
    // The script stopped on the kick's connect (or the step cap): the spark is still live.
    return { screen: SCREEN_PLAY };
  }

  if (name === 'special') {
    state.fighters[0].meter = 100;
    let fired = false;
    let sawBolt = false;
    runScript(world, (s) => {
      const [a, b] = s.fighters;
      if (s.phase !== 'fight') return blankPair();
      const in1 = blankInput();
      in1.block = true; // Tide holds a block while the bolt flies.
      if (!fired) {
        if (gap(s) > 240) {
          const in0 = blankInput();
          in0.move = a.x < b.x ? 1 : -1;
          return [in0, in1];
        }
        fired = true;
        const in0 = blankInput();
        in0.special = true;
        return [in0, in1];
      }
      const p = s.projectiles[0];
      if (p) sawBolt = true;
      if (sawBolt && !p) return null; // the bolt already landed on the block
      if (p && Math.abs(p.x - b.x) < 150) return null; // bolt close in, block up
      return [blankInput(), in1];
    }, 60 * 12);
    return { screen: SCREEN_PLAY };
  }

  if (name === 'ko') {
    // Cinder fights a passive Tide until the round ends on a KO, then the banner settles.
    let strikes = 0;
    runScript(world, (s) => {
      const [a] = s.fighters;
      if (s.phase === 'roundEnd') return null;
      if (s.phase !== 'fight') return blankPair();
      if (a.state === 'attack') return blankPair();
      if (gap(s) <= 120) {
        strikes += 1;
        const in0 = blankInput();
        if (strikes % 3 === 0) in0.kick = true; // every third strike is the longer kick
        else in0.jab = true;
        return [in0, blankInput()];
      }
      return approach(s, 120) ?? blankPair();
    }, 60 * 40);
    // Let the K.O. banner and the winner's pose settle for a second.
    runScript(world, () => blankPair(), 60);
    return { screen: SCREEN_PLAY };
  }

  // Cover: both fighters facing off at full health under the ROUND 1 banner.
  runScript(world, () => blankPair(), 30);
  return { screen: SCREEN_PLAY };
}
