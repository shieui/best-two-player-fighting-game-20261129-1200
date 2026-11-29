// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and match over.
//
// ?seed=N fixes the random seed. ?shot=cover|fight|special|ko (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot.
import { FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BLOCK, EVENT_FIGHT, EVENT_HIT, EVENT_JUMP, EVENT_KO, EVENT_SPECIAL } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { initAudio, playBlock, playHit, playJump, playKO, playSelect, playSpecial } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
// A handle for live play-testing from the console or automation.
window.__ember = { world, FIELD };

function fitCanvas() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  canvas.style.width = `${Math.floor(FIELD.width * scale)}px`;
  canvas.style.height = `${Math.floor(FIELD.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, world.state.phaseTime);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput();
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let elapsed = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    world.resetMatch();
    screen = SCREEN_PLAY;
    playSelect();
    announce('Round 1. Cinder versus Tide. Fight!');
  }

  function soundFor(events) {
    if (events & EVENT_KO) playKO();
    else if (events & EVENT_HIT) playHit(true);
    else if (events & EVENT_BLOCK) playBlock();
    else if (events & EVENT_SPECIAL) playSpecial();
    else if (events & EVENT_JUMP) playJump();
  }

  function frame(now) {
    const delta = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    elapsed += delta;
    const actions = input.takeActions();
    if (actions & ACTION_PAUSE && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
      screen = screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
      announce(screen === SCREEN_PAUSED ? 'Paused.' : 'Resumed.');
    }
    if (actions & ACTION_CONFIRM) {
      initAudio();
      if (screen === SCREEN_TITLE) startMatch();
      else if (screen === SCREEN_OVER) startMatch();
    }
    if (screen === SCREEN_PLAY || screen === SCREEN_OVER) {
      accumulator += delta;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        const events = world.step(STEP, input.read(0), input.read(1));
        soundFor(events);
        if (events & EVENT_FIGHT) announce('Fight!');
        if (events & EVENT_KO) {
          announce(world.state.roundEndReason === 'time' ? 'Time up.' : 'Knockout!');
        }
        // The match is over once the round-end pause has run out and the world says so.
        if (world.state.phase === 'matchEnd' && screen === SCREEN_PLAY) {
          screen = SCREEN_OVER;
          const w = world.state.matchWinner;
          announce(`${world.state.fighters[w].def.name} wins the match. Press Enter for a rematch.`);
        }
      }
    }
    renderer.draw(world.state, screen, elapsed);
    requestAnimationFrame(frame);
  }

  window.addEventListener('pointerdown', initAudio, { once: true });
  window.addEventListener('keydown', initAudio, { once: true });
  announce('Ember Clash. Press Enter to fight.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
