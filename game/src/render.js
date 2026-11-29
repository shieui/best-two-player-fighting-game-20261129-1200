// Everything on screen: the dusk arena, the two fighters drawn as posed figures, sparks
// and projectiles, and the HUD (health, timer, meter, round banners). The canvas is a
// fixed 1280x720 logical area scaled to the window, so the layout never depends on the
// screen size.

import { FIELD, PALETTE, ROUND } from './config.js';
import { MOVES } from './moves.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The banner the middle of the screen shows for this world state, or null. */
function bannerFor(state) {
  if (state.phase === 'intro') {
    return state.phaseTime < 0.9
      ? { main: `ROUND ${state.round}`, sub: `${state.fighters[0].def.name}  vs  ${state.fighters[1].def.name}`, small: true }
      : { main: 'FIGHT!', sub: '', small: false };
  }
  if (state.phase === 'roundEnd') {
    if (state.roundEndReason === 'draw') return { main: 'DRAW', sub: 'The round is fought again', small: false };
    const winner = state.fighters[state.roundWinner];
    const main = state.roundEndReason === 'time' ? 'TIME UP!' : 'K.O.!';
    return { main, sub: `${winner.def.name} takes the round`, small: false };
  }
  if (state.phase === 'matchEnd') {
    const winner = state.fighters[state.matchWinner];
    return { main: `${winner.def.name} WINS!`, sub: 'Press ENTER for a rematch', small: false };
  }
  return null;
}

function limb(ctx, x1, y1, x2, y2, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function dot(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawStage(time) {
    // Dusk sky, low sun, two ridges of mountains.
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.groundY);
    const sunGlow = ctx.createRadialGradient(640, 300, 10, 640, 300, 190);
    sunGlow.addColorStop(0, 'rgba(255, 209, 102, 0.9)');
    sunGlow.addColorStop(1, 'rgba(255, 209, 102, 0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(420, 80, 440, 440);
    dot(ctx, 640, 300, 52, PALETTE.sun);
    ctx.fillStyle = PALETTE.mountainFar;
    ctx.beginPath();
    ctx.moveTo(0, 520);
    ctx.lineTo(180, 380); ctx.lineTo(360, 500); ctx.lineTo(560, 360); ctx.lineTo(760, 510);
    ctx.lineTo(980, 390); ctx.lineTo(1150, 500); ctx.lineTo(1280, 430); ctx.lineTo(1280, 640); ctx.lineTo(0, 640);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.mountainNear;
    ctx.beginPath();
    ctx.moveTo(0, 580);
    ctx.lineTo(220, 470); ctx.lineTo(430, 570); ctx.lineTo(700, 460); ctx.lineTo(940, 570);
    ctx.lineTo(1120, 480); ctx.lineTo(1280, 560); ctx.lineTo(1280, 640); ctx.lineTo(0, 640);
    ctx.closePath(); ctx.fill();
    // Stone floor.
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = PALETTE.groundLine;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 4);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.lineWidth = 2;
    for (let x = 60; x < FIELD.width; x += 120) {
      ctx.beginPath(); ctx.moveTo(x, FIELD.groundY + 4); ctx.lineTo(x - 18, FIELD.height); ctx.stroke();
    }
    // Torches at the arena's edges, flames flickering with the clock.
    for (const tx of [70, 1210]) {
      const flick = Math.sin(time * 9 + tx) * 3;
      const glow = ctx.createRadialGradient(tx, FIELD.groundY - 52, 4, tx, FIELD.groundY - 52, 46);
      glow.addColorStop(0, 'rgba(255, 159, 28, 0.55)');
      glow.addColorStop(1, 'rgba(255, 159, 28, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(tx - 46, FIELD.groundY - 98, 92, 92);
      ctx.fillStyle = '#5c3a21';
      ctx.fillRect(tx - 4, FIELD.groundY - 52, 8, 52);
      ctx.fillStyle = PALETTE.torchGlow;
      ctx.beginPath();
      ctx.moveTo(tx - 9, FIELD.groundY - 50);
      ctx.quadraticCurveTo(tx + flick, FIELD.groundY - 84, tx, FIELD.groundY - 96 + flick);
      ctx.quadraticCurveTo(tx - flick, FIELD.groundY - 84, tx + 9, FIELD.groundY - 50);
      ctx.closePath(); ctx.fill();
    }
  }

  function drawFighter(f, time) {
    const def = f.def;
    const s = f.height / 152;
    const ground = FIELD.groundY;
    const feetY = ground - f.y;
    const dir = f.facing;

    // Soft shadow, shrinking as the fighter rises.
    const shadowScale = Math.max(0.45, 1 - f.y / 420);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(f.x, ground + 10, 52 * s * shadowScale, 9 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    if (f.state === 'ko') {
      // Flat on the ground, head away from the winner.
      const down = f.facing;
      limb(ctx, f.x - down * 52 * s, ground - 12, f.x + down * 46 * s, ground - 12, def.body, 30 * s);
      dot(ctx, f.x + down * 62 * s, ground - 16, 15 * s, def.skin);
      limb(ctx, f.x - down * 20 * s, ground - 12, f.x - down * 44 * s, ground - 34, def.bodyDark, 11 * s);
      limb(ctx, f.x + down * 6 * s, ground - 12, f.x + down * 30 * s, ground - 30, def.bodyDark, 11 * s);
      return;
    }

    const hip = { x: f.x, y: feetY - 76 * s };
    const shoulder = { x: f.x + dir * 4 * s, y: feetY - 122 * s };
    const head = { x: f.x + dir * 6 * s, y: feetY - 142 * s };
    const attackMove = f.state === 'attack' ? MOVES[f.attack] : null;
    const active = attackMove !== null && f.attackFrame > attackMove.startup && f.attackFrame <= attackMove.startup + attackMove.active;
    const winding = attackMove !== null && f.attackFrame <= attackMove.startup;

    // Legs.
    let frontFoot;
    let backFoot;
    if (f.state === 'jump') {
      frontFoot = { x: f.x + dir * 12 * s, y: feetY - 26 * s };
      backFoot = { x: f.x - dir * 14 * s, y: feetY - 16 * s };
    } else if (attackMove && attackMove.id === 'kick' && active) {
      frontFoot = { x: f.x + dir * 64 * s, y: feetY - 56 * s };
      backFoot = { x: f.x - dir * 16 * s, y: feetY };
    } else if (f.state === 'walk') {
      const swing = Math.sin(f.walkCycle) * 15 * s;
      frontFoot = { x: f.x + dir * 16 * s + swing, y: feetY - Math.max(0, Math.cos(f.walkCycle)) * 7 * s };
      backFoot = { x: f.x - dir * 14 * s - swing, y: feetY - Math.max(0, -Math.cos(f.walkCycle)) * 7 * s };
    } else {
      frontFoot = { x: f.x + dir * 16 * s, y: feetY };
      backFoot = { x: f.x - dir * 14 * s, y: feetY };
    }
    limb(ctx, hip.x, hip.y, backFoot.x, backFoot.y, def.bodyDark, 13 * s);
    limb(ctx, hip.x, hip.y, frontFoot.x, frontFoot.y, def.body, 13 * s);
    // Torso and sash.
    limb(ctx, hip.x, hip.y, shoulder.x, shoulder.y, def.body, 27 * s);
    limb(ctx, hip.x - 13 * s, hip.y + 2, hip.x + 15 * s, hip.y + 2, def.trim, 7 * s);

    // Arms: shoulder -> elbow -> hand, posed by the state.
    const armSwing = f.state === 'walk' ? Math.sin(f.walkCycle) * 9 : 0;
    let frontHand;
    let frontElbow;
    let backHand;
    let backElbow;
    if (f.state === 'block' || f.state === 'blockstun') {
      frontElbow = { x: shoulder.x + dir * 18 * s, y: shoulder.y + 10 };
      frontHand = { x: shoulder.x + dir * 21 * s, y: shoulder.y - 24 * s };
      backElbow = { x: shoulder.x + dir * 8 * s, y: shoulder.y + 12 };
      backHand = { x: shoulder.x + dir * 12 * s, y: shoulder.y - 20 * s };
    } else if (attackMove && attackMove.id === 'jab' && active) {
      frontElbow = { x: shoulder.x + dir * 34 * s, y: shoulder.y - 2 };
      frontHand = { x: shoulder.x + dir * 60 * s, y: shoulder.y - 4 * s };
      backElbow = { x: shoulder.x - dir * 12 * s, y: shoulder.y + 12 };
      backHand = { x: shoulder.x - dir * 22 * s, y: shoulder.y + 24 * s };
    } else if (attackMove && attackMove.id === 'kick' && active) {
      frontElbow = { x: shoulder.x - dir * 14 * s, y: shoulder.y + 10 };
      frontHand = { x: shoulder.x - dir * 26 * s, y: shoulder.y + 26 * s };
      backElbow = { x: shoulder.x - dir * 6 * s, y: shoulder.y + 14 };
      backHand = { x: shoulder.x - dir * 16 * s, y: shoulder.y + 30 * s };
    } else if (attackMove && attackMove.id === 'special' && winding) {
      frontElbow = { x: shoulder.x + dir * 10 * s, y: shoulder.y - 20 * s };
      frontHand = { x: shoulder.x + dir * 14 * s, y: shoulder.y - 42 * s };
      backElbow = { x: shoulder.x - dir * 8 * s, y: shoulder.y - 20 * s };
      backHand = { x: shoulder.x - dir * 12 * s, y: shoulder.y - 42 * s };
    } else if (attackMove && attackMove.id === 'special') {
      frontElbow = { x: shoulder.x + dir * 26 * s, y: shoulder.y - 6 };
      frontHand = { x: shoulder.x + dir * 48 * s, y: shoulder.y - 8 * s };
      backElbow = { x: shoulder.x + dir * 20 * s, y: shoulder.y + 8 };
      backHand = { x: shoulder.x + dir * 38 * s, y: shoulder.y + 4 };
    } else if (f.state === 'hitstun') {
      frontElbow = { x: shoulder.x - dir * 14 * s, y: shoulder.y - 18 * s };
      frontHand = { x: shoulder.x - dir * 24 * s, y: shoulder.y - 34 * s };
      backElbow = { x: shoulder.x + dir * 4 * s, y: shoulder.y - 20 * s };
      backHand = { x: shoulder.x + dir * 10 * s, y: shoulder.y - 38 * s };
    } else if (f.state === 'win') {
      frontElbow = { x: shoulder.x + dir * 10 * s, y: shoulder.y - 24 * s };
      frontHand = { x: shoulder.x + dir * 16 * s, y: shoulder.y - 54 * s };
      backElbow = { x: shoulder.x - dir * 10 * s, y: shoulder.y + 12 };
      backHand = { x: shoulder.x - dir * 20 * s, y: shoulder.y + 26 * s };
    } else {
      frontElbow = { x: shoulder.x + dir * 16 * s + armSwing, y: shoulder.y + 14 };
      frontHand = { x: shoulder.x + dir * 26 * s + armSwing, y: shoulder.y + 32 };
      backElbow = { x: shoulder.x - dir * 12 * s - armSwing, y: shoulder.y + 14 };
      backHand = { x: shoulder.x - dir * 20 * s - armSwing, y: shoulder.y + 30 };
    }
    limb(ctx, shoulder.x, shoulder.y, backElbow.x, backElbow.y, def.bodyDark, 11 * s);
    limb(ctx, backElbow.x, backElbow.y, backHand.x, backHand.y, def.bodyDark, 10 * s);
    limb(ctx, shoulder.x, shoulder.y, frontElbow.x, frontElbow.y, def.body, 11 * s);
    limb(ctx, frontElbow.x, frontElbow.y, frontHand.x, frontHand.y, def.body, 10 * s);
    dot(ctx, backHand.x, backHand.y, 6.5 * s, def.skin);
    dot(ctx, frontHand.x, frontHand.y, 6.5 * s, def.skin);

    // Head: skin, then the crest that makes the silhouette — flame for Cinder, hood for Tide.
    dot(ctx, head.x, head.y, 15 * s, def.skin);
    if (def.crest === 'flame') {
      ctx.fillStyle = def.accent;
      ctx.beginPath();
      ctx.moveTo(head.x - 12 * s, head.y - 8 * s);
      ctx.quadraticCurveTo(head.x - 16 * s, head.y - 30 * s, head.x - 2 * s, head.y - 26 * s);
      ctx.quadraticCurveTo(head.x - 2 * s, head.y - 40 * s, head.x + 8 * s, head.y - 24 * s);
      ctx.quadraticCurveTo(head.x + 16 * s, head.y - 26 * s, head.x + 12 * s, head.y - 8 * s);
      ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = def.bodyDark;
      ctx.beginPath();
      ctx.arc(head.x, head.y - 3 * s, 17 * s, Math.PI * 0.95, Math.PI * 2.05);
      ctx.closePath(); ctx.fill();
      limb(ctx, head.x - 14 * s, head.y + 6, head.x - 20 * s, head.y + 22 * s, def.bodyDark, 9 * s);
    }
    // Eye, always looking toward the opponent.
    dot(ctx, head.x + dir * 6 * s, head.y - 2, 2.5 * s, '#14101c');
    // Special-ready glow: a fighter with a full meter burns a little brighter.
    if (f.meter >= 50 && f.state !== 'ko') {
      const glow = ctx.createRadialGradient(f.x, feetY - 80 * s, 10, f.x, feetY - 80 * s, 110);
      glow.addColorStop(0, 'rgba(255, 209, 102, 0.16)');
      glow.addColorStop(1, 'rgba(255, 209, 102, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(f.x - 110, feetY - 190 * s, 220, 220);
    }
  }

  function drawHealthBar(x, y, width, fighter, flip) {
    const frac = Math.max(0, fighter.hp / 100);
    const ghostFrac = Math.max(0, fighter.hpGhost / 100);
    ctx.fillStyle = PALETTE.hudBack;
    ctx.beginPath();
    ctx.moveTo(x + (flip ? 14 : 0), y);
    ctx.lineTo(x + width - (flip ? 0 : 14), y);
    ctx.lineTo(x + width - (flip ? 14 : 0), y + 26);
    ctx.lineTo(x + (flip ? 0 : 14), y + 26);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = PALETTE.hudFrame;
    ctx.lineWidth = 3;
    ctx.stroke();
    const inner = (fx) => {
      const ix = flip ? x + width - fx * (width - 10) - 5 : x + 5;
      return { x: ix, w: fx * (width - 10) };
    };
    const ghost = inner(ghostFrac);
    ctx.fillStyle = PALETTE.hpGhost;
    ctx.fillRect(ghost.x, y + 5, ghost.w, 16);
    const hp = inner(frac);
    ctx.fillStyle = frac > 0.5 ? PALETTE.hpHigh : frac > 0.25 ? PALETTE.hpMid : PALETTE.hpLow;
    ctx.fillRect(hp.x, y + 5, hp.w, 16);
  }

  function drawHud(state, time) {
    const [a, b] = state.fighters;
    ctx.textBaseline = 'alphabetic';
    // Names and round pips above the bars (measure each name in its own font first).
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = a.def.trim;
    ctx.fillText(a.def.name, 44, 22);
    const aNameW = ctx.measureText(a.def.name).width;
    ctx.fillStyle = PALETTE.bannerSub;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(a.def.title, 44 + aNameW + 12, 22);
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = b.def.trim;
    ctx.fillText(b.def.name, 1236, 22);
    const bNameW = ctx.measureText(b.def.name).width;
    ctx.fillStyle = PALETTE.bannerSub;
    ctx.font = '16px system-ui, sans-serif';
    const bTitleW = ctx.measureText(b.def.title).width;
    ctx.fillText(b.def.title, 1236 - bNameW - 12 - bTitleW, 22);
    for (let i = 0; i < ROUND.winsToTake; i += 1) {
      dot(ctx, 52 + i * 26, 70, 9, i < a.roundsWon ? PALETTE.banner : 'rgba(245, 240, 230, 0.25)');
      dot(ctx, 1228 - i * 26, 70, 9, i < b.roundsWon ? PALETTE.banner : 'rgba(245, 240, 230, 0.25)');
    }
    drawHealthBar(40, 32, 460, a, false);
    drawHealthBar(780, 32, 460, b, true);
    // Timer in the middle.
    ctx.fillStyle = PALETTE.hudBack;
    ctx.beginPath(); ctx.arc(640, 45, 30, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PALETTE.hudFrame; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = PALETTE.bannerSub;
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(Math.ceil(state.timer)), 640, 47);
    // Meter bars at the bottom corners.
    for (const [fighter, mx, align] of [[a, 40, 'left'], [b, 940, 'right']]) {
      const frac = fighter.meter / 100;
      ctx.fillStyle = 'rgba(20, 16, 28, 0.8)';
      ctx.fillRect(mx, 692, 300, 12);
      ctx.fillStyle = frac >= 0.5 ? PALETTE.meterReady : PALETTE.meter;
      const w = frac * 300;
      ctx.fillRect(align === 'left' ? mx : mx + 300 - w, 692, w, 12);
      ctx.strokeStyle = PALETTE.hudFrame; ctx.lineWidth = 2;
      ctx.strokeRect(mx, 692, 300, 12);
      ctx.fillStyle = PALETTE.bannerSub;
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = align;
      ctx.fillText(fighter.meter >= 50 ? `METER READY — ${fighter.def.specialLabel.toUpperCase()}` : 'METER', align === 'left' ? mx : mx + 300, 686);
    }
    // Controls reminder, faint, at the very bottom centre.
    ctx.fillStyle = 'rgba(245, 240, 230, 0.55)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('P1  A/D move · W jump · S block · F jab · G kick · H special      P2  ←/→ · ↑ · ↓ · J/K/L', 640, 668);
  }

  function drawBanner(banner, time) {
    if (!banner) return;
    const pop = banner.small ? 1 : 1 + Math.max(0, 0.12 - (time % 1) * 0.12);
    ctx.save();
    ctx.translate(640, 330);
    ctx.scale(pop, pop);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 92px system-ui, sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(20, 16, 28, 0.85)';
    ctx.strokeText(banner.main, 0, 0);
    ctx.fillStyle = PALETTE.banner;
    ctx.fillText(banner.main, 0, 0);
    if (banner.sub) {
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeText(banner.sub, 0, 66);
      ctx.fillStyle = PALETTE.bannerSub;
      ctx.fillText(banner.sub, 0, 66);
    }
    ctx.restore();
  }

  function drawTitle(state, time) {
    ctx.fillStyle = 'rgba(20, 16, 28, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.banner;
    ctx.font = 'bold 96px system-ui, sans-serif';
    ctx.fillText('EMBER CLASH', 640, 190);
    ctx.fillStyle = PALETTE.bannerSub;
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillText('Two fighters. One arena. Best of three rounds.', 640, 258);
    const bob = Math.sin(time * 2) * 6;
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.fillText('— PRESS ENTER TO FIGHT —', 640, 330 + bob);
    // The match-up, in words.
    ctx.font = '20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    const rows = [
      ['CINDER — the Ember Brawler', 'A/D move · W jump · S block · F jab · G kick · H special'],
      ['TIDE — the Wave Monk', '←/→ move · ↑ jump · ↓ block · J jab · K kick · L special'],
      ['Special', 'Costs half a meter. Meter grows when you hit, get hit, or block.'],
      ['Rounds', 'First to two round wins takes the match. 60 seconds a round.'],
    ];
    let y = 420;
    for (const [left, right] of rows) {
      ctx.fillStyle = '#ffd166';
      ctx.fillText(left, 300, y);
      ctx.fillStyle = PALETTE.bannerSub;
      ctx.fillText(right, 640, y);
      y += 40;
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(245, 240, 230, 0.6)';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('Block to cut damage to a chip. Jump to clear a special. Read your opponent.', 640, 620);
  }

  function draw(state, screen, time) {
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    drawStage(time);
    // Projectiles fly under the fighters' arms but over the floor.
    for (const p of state.projectiles) {
      const glow = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 34);
      glow.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
      glow.addColorStop(0.4, p.color);
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(p.x, p.y, 34, 0, Math.PI * 2); ctx.fill();
      dot(ctx, p.x, p.y, p.radius - 4, '#ffffff');
    }
    // The higher (more airborne) fighter draws second so it reads in front.
    const ordered = [...state.fighters].sort((a, b) => a.y - b.y);
    for (const f of ordered) drawFighter(f, time);
    // Sparks and embers.
    for (const p of state.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      if (p.kind === 'spark') {
        limb(ctx, p.x, p.y, p.x - p.vx * 0.05, p.y - p.vy * 0.05, p.color, p.size);
      } else {
        dot(ctx, p.x, p.y, p.size, p.color);
      }
      ctx.globalAlpha = 1;
    }
    // Floating damage numbers.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of state.texts) {
      ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
      ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(20, 16, 28, 0.8)';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      ctx.globalAlpha = 1;
    }
    if (screen !== SCREEN_TITLE) {
      drawHud(state, time);
      drawBanner(bannerFor(state), state.phaseTime);
    } else {
      drawTitle(state, time);
    }
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(20, 16, 28, 0.6)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.fillStyle = PALETTE.banner;
      ctx.font = 'bold 72px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('PAUSED', 640, 340);
      ctx.fillStyle = PALETTE.bannerSub;
      ctx.font = '24px system-ui, sans-serif';
      ctx.fillText('Press P to resume', 640, 400);
    }
  }

  return { draw };
}
