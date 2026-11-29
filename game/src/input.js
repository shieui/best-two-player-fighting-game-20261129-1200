// Keyboard input for both players on one keyboard, plus the shared confirm/pause keys.
// Held keys steer and block; attack and jump presses are queued as one-shot edges and
// taken once by the loop, so a press between two frames is never lost or counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

// Player 1: A/D move, W jump, S block, F jab, G kick, H special.
const P1 = {
  left: new Set(['KeyA']),
  right: new Set(['KeyD']),
  jump: new Set(['KeyW']),
  block: new Set(['KeyS']),
  jab: new Set(['KeyF']),
  kick: new Set(['KeyG']),
  special: new Set(['KeyH']),
};

// Player 2: arrows move/jump/block, J jab, K kick, L special.
const P2 = {
  left: new Set(['ArrowLeft']),
  right: new Set(['ArrowRight']),
  jump: new Set(['ArrowUp']),
  block: new Set(['ArrowDown']),
  jab: new Set(['KeyJ']),
  kick: new Set(['KeyK']),
  special: new Set(['KeyL']),
};

const CONFIRM = new Set(['Enter', 'Space']);
const PAUSE = new Set(['KeyP', 'Escape']);

/** A blank input frame: -1/0/1 steering, held block, and one-shot presses. */
export function blankInput() {
  return { move: 0, jump: false, block: false, jab: false, kick: false, special: false };
}

function bindPlayer(bindings, keys) {
  return {
    bindings,
    keys,
    // True while the key is held, so steering and blocking read live.
    get move() {
      return (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
    },
    get block() {
      return this.keys.block;
    },
  };
}

export function createInput() {
  const players = [P1, P2].map((bindings) =>
    bindPlayer(bindings, { left: false, right: false, jump: false, block: false }),
  );
  // One-shot presses, per player, consumed by the loop's next step.
  const pressed = [
    { jump: false, jab: false, kick: false, special: false },
    { jump: false, jab: false, kick: false, special: false },
  ];
  let actions = 0;

  function notePress(playerIndex, field) {
    pressed[playerIndex][field] = true;
  }

  window.addEventListener('keydown', (event) => {
    for (let i = 0; i < 2; i += 1) {
      const b = players[i].bindings;
      const k = players[i].keys;
      if (b.left.has(event.code)) k.left = true;
      else if (b.right.has(event.code)) k.right = true;
      else if (b.jump.has(event.code)) {
        if (!event.repeat) notePress(i, 'jump');
      } else if (b.block.has(event.code)) k.block = true;
      else if (b.jab.has(event.code)) {
        if (!event.repeat) notePress(i, 'jab');
      } else if (b.kick.has(event.code)) {
        if (!event.repeat) notePress(i, 'kick');
      } else if (b.special.has(event.code)) {
        if (!event.repeat) notePress(i, 'special');
      } else continue;
      event.preventDefault();
      return;
    }
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    for (let i = 0; i < 2; i += 1) {
      const b = players[i].bindings;
      const k = players[i].keys;
      if (b.left.has(event.code)) k.left = false;
      else if (b.right.has(event.code)) k.right = false;
      else if (b.block.has(event.code)) k.block = false;
    }
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    for (const p of players) {
      p.keys.left = false;
      p.keys.right = false;
      p.keys.block = false;
    }
  });

  return {
    /** This step's input for player `index` (0 or 1); presses are consumed by the call. */
    read(index) {
      const p = players[index];
      const pr = pressed[index];
      const frame = {
        move: p.move,
        jump: pr.jump,
        block: p.block,
        jab: pr.jab,
        kick: pr.kick,
        special: pr.special,
      };
      pr.jump = false;
      pr.jab = false;
      pr.kick = false;
      pr.special = false;
      return frame;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
