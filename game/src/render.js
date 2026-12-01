// Cinderwood — everything the player sees, drawn on one canvas.
// The scene is drawn in a fixed 1280x720 logical space and scaled to the window.
import { FIELD, PALETTE, FONT, PLAYER, RECIPES } from './config.js';
import { timeOfDay, phaseOf, lightLevel, isNight, objectiveOf, SCREEN_TITLE, SCREEN_OVER, POND } from './world.js';
import { createRandom } from './random.js';

let lightCanvas = null;
let stars = null;

function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
  const g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
  const bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
  return `rgb(${r},${g},${bl})`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, back) {
  ctx.fillStyle = back;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = fill;
    roundRect(ctx, x, y, Math.max(h, w * frac), h, h / 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.stroke();
}

/** A small drawn heart (no emoji font needed in a headless browser). */
function drawHeart(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.2, y, x - s * 0.5, y - s, x, y - s * 0.35);
  ctx.bezierCurveTo(x + s * 0.5, y - s, x + s * 1.2, y, x, y + s * 0.9);
  ctx.fill();
}

/** A small drawn drumstick for the hunger bar. */
function drawDrumstick(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, s, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f2efe4';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + s * 0.6, y + s * 0.6);
  ctx.lineTo(x + s * 1.3, y + s * 1.3);
  ctx.stroke();
  ctx.fillStyle = '#f2efe4';
  ctx.beginPath();
  ctx.arc(x + s * 1.35, y + s * 1.35, s * 0.32, 0, Math.PI * 2);
  ctx.fill();
}

function drawTree(ctx, node, light) {
  const x = node.x;
  const y = node.y;
  if (node.hits <= 0) {
    ctx.fillStyle = mix(PALETTE.treeTrunk, '#0e1a12', 1 - light);
    ctx.fillRect(x - 7, y - 12, 14, 12);
    ctx.fillStyle = mix('#9a7b52', '#0e1a12', 1 - light);
    ctx.beginPath();
    ctx.ellipse(x, y - 10, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const sway = Math.sin(node.sway + node.x * 0.01) * 2;
  ctx.fillStyle = mix(PALETTE.treeTrunk, '#0e1a12', 1 - light);
  ctx.fillRect(x - 5, y - 14, 10, 16);
  const greens = [PALETTE.treePineDark, PALETTE.treePine, PALETTE.treeCanopy];
  for (let i = 0; i < 3; i += 1) {
    const w = 44 - i * 11;
    const top = y - 16 - i * 20;
    ctx.fillStyle = mix(greens[i], '#0e1a12', 1 - light);
    ctx.beginPath();
    ctx.moveTo(x + sway * (i + 1) * 0.3 - w / 2, top + 22);
    ctx.lineTo(x + sway * (i + 1) * 0.3, top - 6);
    ctx.lineTo(x + sway * (i + 1) * 0.3 + w / 2, top + 22);
    ctx.closePath();
    ctx.fill();
  }
}

function drawRock(ctx, node, light) {
  const x = node.x;
  const y = node.y;
  if (node.hits <= 0) {
    ctx.fillStyle = mix(PALETTE.rockDark, '#0e1a12', 1 - light);
    ctx.beginPath();
    ctx.ellipse(x, y, 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.fillStyle = mix(PALETTE.rock, '#0e1a12', 1 - light);
  ctx.beginPath();
  ctx.moveTo(x - 18, y + 4);
  ctx.lineTo(x - 12, y - 14);
  ctx.lineTo(x + 4, y - 18);
  ctx.lineTo(x + 18, y - 6);
  ctx.lineTo(x + 14, y + 6);
  ctx.lineTo(x - 10, y + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = mix(PALETTE.rockDark, '#0e1a12', 1 - light);
  ctx.beginPath();
  ctx.moveTo(x - 12, y - 14);
  ctx.lineTo(x + 4, y - 18);
  ctx.lineTo(x + 10, y - 8);
  ctx.lineTo(x - 6, y - 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.moveTo(x - 18, y + 4);
  ctx.lineTo(x - 12, y - 14);
  ctx.lineTo(x - 2, y - 8);
  ctx.lineTo(x - 8, y + 6);
  ctx.closePath();
  ctx.fill();
}

function drawBush(ctx, node, light) {
  const x = node.x;
  const y = node.y;
  ctx.fillStyle = mix(PALETTE.bush, '#0e1a12', 1 - light);
  ctx.beginPath();
  ctx.ellipse(x - 10, y - 4, 14, 10, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 10, y - 4, 14, 10, 0, 0, Math.PI * 2);
  ctx.ellipse(x, y - 12, 15, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  if (node.hits > 0) {
    ctx.fillStyle = mix(PALETTE.berry, '#3a0e14', 1 - light);
    const spots = [[-12, -10], [2, -16], [12, -8], [-2, -4], [8, -14]];
    for (let i = 0; i < Math.min(node.hits, 3) + 2; i += 1) {
      const s = spots[i % spots.length];
      ctx.beginPath();
      ctx.arc(x + s[0], y + s[1], 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawGrassTuft(ctx, node, light) {
  const x = node.x;
  const y = node.y;
  ctx.strokeStyle = mix(node.hits > 0 ? PALETTE.grassTuft : '#5a6b4a', '#0e1a12', 1 - light);
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = -2; i <= 2; i += 1) {
    ctx.moveTo(x + i * 4, y);
    ctx.quadraticCurveTo(x + i * 5, y - 10, x + i * 7, y - 14 - Math.abs(i));
  }
  ctx.stroke();
}

function drawCampfire(ctx, s, time, light) {
  const flick = Math.sin(time * 9 + s.x) * 0.5 + Math.sin(time * 13.7 + s.y) * 0.5;
  ctx.fillStyle = mix(PALETTE.rockDark, '#0e1a12', 1 - light);
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(s.x + Math.cos(a) * 20, s.y + Math.sin(a) * 8, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = mix('#5a3a22', '#0e1a12', 1 - light);
  ctx.fillRect(s.x - 12, s.y - 4, 24, 5);
  ctx.fillRect(s.x - 12, s.y + 2, 24, 4);
  const h = 26 + flick * 5;
  ctx.fillStyle = PALETTE.fire;
  ctx.beginPath();
  ctx.moveTo(s.x - 11, s.y - 2);
  ctx.quadraticCurveTo(s.x - 8, s.y - h, s.x, s.y - h - 8);
  ctx.quadraticCurveTo(s.x + 8, s.y - h, s.x + 11, s.y - 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.fireCore;
  ctx.beginPath();
  ctx.moveTo(s.x - 6, s.y - 2);
  ctx.quadraticCurveTo(s.x - 4, s.y - h * 0.55, s.x, s.y - h * 0.7);
  ctx.quadraticCurveTo(s.x + 4, s.y - h * 0.55, s.x + 6, s.y - 2);
  ctx.closePath();
  ctx.fill();
}

function drawShelter(ctx, s, light) {
  ctx.fillStyle = mix(PALETTE.shelterDark, '#0e1a12', 1 - light);
  ctx.beginPath();
  ctx.moveTo(s.x - 34, s.y + 8);
  ctx.lineTo(s.x, s.y - 34);
  ctx.lineTo(s.x + 34, s.y + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = mix(PALETTE.shelter, '#0e1a12', 1 - light);
  ctx.beginPath();
  ctx.moveTo(s.x - 26, s.y + 8);
  ctx.lineTo(s.x, s.y - 26);
  ctx.lineTo(s.x + 26, s.y + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = mix('#2c2016', '#0e1a12', 1 - light);
  ctx.beginPath();
  ctx.moveTo(s.x - 10, s.y + 8);
  ctx.lineTo(s.x, s.y - 12);
  ctx.lineTo(s.x + 10, s.y + 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = mix(PALETTE.treeTrunk, '#0e1a12', 1 - light);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(s.x - 40, s.y + 8);
  ctx.lineTo(s.x + 40, s.y + 8);
  ctx.stroke();
}

function drawWolf(ctx, w, time, light) {
  const bob = Math.sin(time * 10 + w.x * 0.05) * (w.state === 'hunt' ? 2 : 1);
  const dir = w.x < 640 ? 1 : -1;
  ctx.fillStyle = mix(PALETTE.wolfDark, '#0e1a12', 1 - light);
  ctx.beginPath();
  ctx.moveTo(w.x - dir * 16, w.y - 4 + bob);
  ctx.lineTo(w.x - dir * 30, w.y - 12 + bob);
  ctx.lineTo(w.x - dir * 28, w.y - 2 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = mix(PALETTE.wolf, '#0e1a12', 1 - light);
  ctx.beginPath();
  ctx.ellipse(w.x, w.y - 8 + bob, 20, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(w.x + dir * 18, w.y - 14 + bob, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w.x + dir * 12, w.y - 20 + bob);
  ctx.lineTo(w.x + dir * 15, w.y - 28 + bob);
  ctx.lineTo(w.x + dir * 19, w.y - 20 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w.x + dir * 20, w.y - 20 + bob);
  ctx.lineTo(w.x + dir * 23, w.y - 28 + bob);
  ctx.lineTo(w.x + dir * 26, w.y - 20 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = w.hurtT > 0 ? '#ff5a4e' : '#ff2e2e';
  ctx.beginPath();
  ctx.arc(w.x + dir * 21, w.y - 15 + bob, 1.8, 0, Math.PI * 2);
  ctx.fill();
  // Health ticks above a hurt wolf.
  if (w.hp < 40) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(w.x - 16, w.y - 36 + bob, 32, 4);
    ctx.fillStyle = '#ff5a4e';
    ctx.fillRect(w.x - 16, w.y - 36 + bob, 32 * (w.hp / 40), 4);
  }
  if (w.state === 'hunt') {
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 16px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('!', w.x, w.y - 42 + bob);
  }
}

function drawPlayer(ctx, state, time) {
  const p = state.player;
  const bob = p.moving ? Math.sin(time * 12) * 2 : Math.sin(time * 2) * 0.8;
  const blink = p.hurtT > 0 && Math.floor(time * 14) % 2 === 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 12, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = blink ? '#e86a5a' : mix(PALETTE.playerCloak, '#0e1a12', 1 - lightLevel(state));
  ctx.beginPath();
  ctx.moveTo(p.x - 13, p.y + 12);
  ctx.quadraticCurveTo(p.x - 15, p.y - 8, p.x, p.y - 12);
  ctx.quadraticCurveTo(p.x + 15, p.y - 8, p.x + 13, p.y + 12);
  ctx.closePath();
  ctx.fill();
  // Hooded head.
  ctx.fillStyle = blink ? '#e86a5a' : mix(PALETTE.player, '#0e1a12', 1 - lightLevel(state));
  ctx.beginPath();
  ctx.arc(p.x, p.y - 16 + bob * 0.4, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = mix('#3a2c1c', '#0e1a12', 1 - lightLevel(state));
  ctx.beginPath();
  ctx.arc(p.x + p.face * 3, p.y - 16 + bob * 0.4, 5.5, 0, Math.PI * 2);
  ctx.fill();
  // Spear in hand, when crafted.
  if (state.crafted.spear) {
    ctx.strokeStyle = mix('#8a6b46', '#0e1a12', 1 - lightLevel(state));
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x + p.face * 12, p.y + 10);
    ctx.lineTo(p.x + p.face * 20, p.y - 26);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath();
    ctx.moveTo(p.x + p.face * 20, p.y - 26);
    ctx.lineTo(p.x + p.face * 26, p.y - 16);
    ctx.lineTo(p.x + p.face * 16, p.y - 18);
    ctx.closePath();
    ctx.fill();
  }
  // Torch flame in hand, when lit.
  if (state.torchLit) {
    ctx.fillStyle = PALETTE.fire;
    ctx.beginPath();
    ctx.arc(p.x - p.face * 14, p.y - 20 + Math.sin(time * 11) * 2, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.fireCore;
    ctx.beginPath();
    ctx.arc(p.x - p.face * 14, p.y - 20 + Math.sin(time * 11) * 2, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Gather progress ring.
  if (p.gatherTarget && p.gatherT > 0) {
    ctx.strokeStyle = 'rgba(255,233,168,0.9)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 8, 22, -Math.PI / 2, -Math.PI / 2 + (p.gatherT / 0.6) * Math.PI * 2);
    ctx.stroke();
  }
  // Spear swing arc.
  if (p.attackT > 0) {
    const a = 1 - p.attackT / 0.25;
    ctx.strokeStyle = `rgba(255,255,255,${0.8 * (1 - a)})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 60, p.face > 0 ? -0.9 + a * 1.8 : Math.PI - 0.9 + a * 1.8, p.face > 0 ? -0.9 + a * 1.8 + 0.5 : Math.PI - 0.9 + a * 1.8 + 0.5);
    ctx.stroke();
  }
}

function drawHUD(ctx, state) {
  const p = state.player;
  const t = timeOfDay(state);
  const phase = phaseOf(state);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // Top-left status panel.
  ctx.fillStyle = 'rgba(10,14,10,0.72)';
  roundRect(ctx, 14, 12, 300, 92, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1;
  roundRect(ctx, 14, 12, 300, 92, 10);
  ctx.stroke();
  ctx.fillStyle = '#f2efe4';
  ctx.font = 'bold 19px ' + FONT;
  ctx.fillText(`DAY ${state.day}`, 28, 38);
  ctx.font = '13px ' + FONT;
  ctx.fillStyle = '#b9bfae';
  const phaseName = { day: 'Daylight', dusk: 'Dusk', night: 'Night', dawn: 'Dawn' }[phase];
  ctx.fillText(phaseName, 96, 38);
  // Time dial: sun/moon travels an arc.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(258, 44, 22, Math.PI, 0);
  ctx.stroke();
  const ang = Math.PI + t * Math.PI;
  const dx = 258 + Math.cos(ang) * 22;
  const dotY = 44 + Math.sin(ang) * 22;
  ctx.fillStyle = phase === 'night' ? '#e8e4c8' : '#ffd23e';
  ctx.beginPath();
  ctx.arc(dx, dotY, 7, 0, Math.PI * 2);
  ctx.fill();

  // Health bar.
  drawHeart(ctx, 36, 58, 7, '#ff5a4e');
  bar(ctx, 48, 54, 150, 14, p.hp / 100, p.hp < 30 ? '#ff5a4e' : '#e5534b', 'rgba(0,0,0,0.55)');
  ctx.fillStyle = '#f2efe4';
  ctx.font = '12px ' + FONT;
  ctx.fillText(`${Math.ceil(p.hp)}`, 206, 66);
  // Hunger bar.
  drawDrumstick(ctx, 36, 84, 7, '#f2a541');
  bar(ctx, 48, 80, 150, 14, p.hunger / 100, p.hunger < 30 ? '#ff9d2e' : '#f2a541', 'rgba(0,0,0,0.55)');
  ctx.fillStyle = '#f2efe4';
  ctx.font = '12px ' + FONT;
  ctx.fillText(`${Math.ceil(p.hunger)}`, 206, 92);

  // Top-right inventory.
  const items = [
    { key: 'wood', label: 'Wood', color: '#a9805a' },
    { key: 'stone', label: 'Stone', color: '#9aa0a8' },
    { key: 'berry', label: 'Berry', color: '#d84a5a' },
    { key: 'fiber', label: 'Fiber', color: '#7fb069' },
  ];
  ctx.fillStyle = 'rgba(10,14,10,0.72)';
  roundRect(ctx, FIELD.width - 14 - 4 * 74, 12, 4 * 74, 74, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, FIELD.width - 14 - 4 * 74, 12, 4 * 74, 74, 10);
  ctx.stroke();
  items.forEach((item, i) => {
    const x = FIELD.width - 14 - 4 * 74 + i * 74 + 8;
    ctx.fillStyle = item.color;
    roundRect(ctx, x + 14, 22, 26, 26, 6);
    ctx.fill();
    ctx.fillStyle = '#f2efe4';
    ctx.font = 'bold 17px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(String(state.inv[item.key]), x + 27, 64);
    ctx.fillStyle = '#b9bfae';
    ctx.font = '11px ' + FONT;
    ctx.fillText(item.label, x + 27, 80);
    ctx.textAlign = 'left';
  });

  // Objective line.
  ctx.font = '15px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10,14,10,0.66)';
  const obj = objectiveOf(state);
  const ow = ctx.measureText(obj).width + 28;
  roundRect(ctx, FIELD.width / 2 - ow / 2, 112, ow, 28, 14);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(obj, FIELD.width / 2, 131);
  ctx.textAlign = 'left';

  // Toast messages.
  ctx.font = '14px ' + FONT;
  ctx.textAlign = 'center';
  state.messages.forEach((m, i) => {
    ctx.globalAlpha = Math.min(1, m.life);
    ctx.fillStyle = 'rgba(10,14,10,0.66)';
    const w = ctx.measureText(m.text).width + 24;
    roundRect(ctx, FIELD.width / 2 - w / 2, 148 + i * 30, w, 24, 12);
    ctx.fill();
    ctx.fillStyle = '#f2efe4';
    ctx.fillText(m.text, FIELD.width / 2, 165 + i * 30);
    ctx.globalAlpha = 1;
  });
  ctx.textAlign = 'left';

  // Bottom build bar.
  const bw = 4 * 168 + 30;
  const bx = FIELD.width / 2 - bw / 2;
  ctx.fillStyle = 'rgba(10,14,10,0.72)';
  roundRect(ctx, bx, FIELD.height - 66, bw, 54, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, bx, FIELD.height - 66, bw, 54, 10);
  ctx.stroke();
  RECIPES.forEach((recipe, i) => {
    const x = bx + 15 + i * 168;
    const selected = state.selected === i;
    const afford = Object.entries(recipe.cost).every(([k, need]) => (state.inv[k] ?? 0) >= need);
    if (selected) {
      ctx.fillStyle = 'rgba(255,210,62,0.22)';
      roundRect(ctx, x - 6, FIELD.height - 60, 158, 42, 8);
      ctx.fill();
      ctx.strokeStyle = '#ffd23e';
      roundRect(ctx, x - 6, FIELD.height - 60, 158, 42, 8);
      ctx.stroke();
    }
    ctx.fillStyle = afford ? '#f2efe4' : '#8b93a3';
    ctx.font = 'bold 13px ' + FONT;
    ctx.fillText(`[${i + 1}] ${recipe.name}`, x, FIELD.height - 42);
    ctx.font = '12px ' + FONT;
    ctx.fillStyle = afford ? '#b9bfae' : '#6e737a';
    const cost = Object.entries(recipe.cost).map(([k, n]) => `${n} ${k}`).join(' + ');
    ctx.fillText(cost, x, FIELD.height - 24);
    if (recipe.key === 'torch' && state.crafted.torch) {
      ctx.fillStyle = '#7ddc7d';
      ctx.fillText('✓ lit', x + 118, FIELD.height - 42);
    }
    if (recipe.key === 'spear' && state.crafted.spear) {
      ctx.fillStyle = '#7ddc7d';
      ctx.fillText('✓ made', x + 118, FIELD.height - 42);
    }
  });
  ctx.fillStyle = '#b9bfae';
  ctx.font = '12px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('WASD move · E gather · F build · Q eat berry · Space attack · P pause', FIELD.width / 2, FIELD.height - 72 - 4);
  ctx.textAlign = 'left';
  ctx.restore();
}

function drawTitle(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,12,10,0.78)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 84px ' + FONT;
  ctx.fillText('CINDERWOOD', FIELD.width / 2, 190);
  ctx.fillStyle = '#f2efe4';
  ctx.font = '26px ' + FONT;
  ctx.fillText('Survive the long night', FIELD.width / 2, 236);
  ctx.fillStyle = '#b9bfae';
  ctx.font = '17px ' + FONT;
  const lines = [
    'Gather wood, stone, berries and fiber. Build a campfire and a shelter.',
    'Eat when you are hungry. When night falls, the wolves come out —',
    'stay in the light, or fight back with a spear.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, 296 + i * 28));
  ctx.fillStyle = '#f2efe4';
  ctx.font = 'bold 19px ' + FONT;
  ctx.fillText('WASD move · E gather · 1-4 choose build · F build · Q eat · Space attack', FIELD.width / 2, 420);
  const pulse = 0.6 + Math.sin(state.time * 3) * 0.4;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 24px ' + FONT;
  ctx.fillText('Press Enter or click to start', FIELD.width / 2, 486);
  ctx.globalAlpha = 1;
  if (state.best > 0) {
    ctx.fillStyle = '#b9bfae';
    ctx.font = '16px ' + FONT;
    ctx.fillText(`Best run: survived to day ${state.best}`, FIELD.width / 2, 530);
  }
  ctx.restore();
}

function drawGameOver(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,6,6,0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5a4e';
  ctx.font = 'bold 56px ' + FONT;
  ctx.fillText('You did not survive', FIELD.width / 2, 220);
  ctx.fillStyle = '#f2efe4';
  ctx.font = '24px ' + FONT;
  ctx.fillText(`The woods claimed you on day ${state.day}.`, FIELD.width / 2, 272);
  ctx.fillStyle = '#b9bfae';
  ctx.font = '18px ' + FONT;
  ctx.fillText(
    `Gathered ${state.stats.gathered} · built ${state.stats.built} · wolves slain ${state.stats.wolvesSlain} · berries eaten ${state.stats.eaten}`,
    FIELD.width / 2, 322,
  );
  const pulse = 0.6 + Math.sin(state.time * 3) * 0.4;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 22px ' + FONT;
  ctx.fillText('Press R to try again', FIELD.width / 2, 392);
  ctx.globalAlpha = 1;
  ctx.restore();
}

/** Draw the whole scene into the logical 1280x720 space. */
export function draw(ctx, state, view) {
  const light = lightLevel(state);
  const night = isNight(state);
  ctx.save();
  ctx.clearRect(0, 0, view.w, view.h);
  ctx.translate(view.ox, view.oy);
  ctx.scale(view.scale, view.scale);

  // Ground.
  ctx.fillStyle = mix(PALETTE.grassDay, PALETTE.grassNight, 1 - light);
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Speckles for texture.
  if (!stars) {
    const rnd = createRandom(state.seed + 7);
    stars = [];
    for (let i = 0; i < 130; i += 1) stars.push({ x: rnd() * FIELD.width, y: rnd() * FIELD.height, r: rnd() * 1.6 + 0.5, a: 0.25 + rnd() * 0.6 });
  }
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let i = 0; i < 130; i += 1) {
    const s = stars[i];
    ctx.fillRect(s.x, s.y, 3, 3);
  }
  // Pond.
  ctx.fillStyle = mix(PALETTE.pond, PALETTE.pondNight, 1 - light);
  ctx.beginPath();
  ctx.ellipse(POND.x, POND.y, POND.rx, POND.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(POND.x, POND.y, POND.rx - 6, POND.ry - 6, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Flowers.
  for (const f of state.flowers) {
    ctx.fillStyle = mix(f.color, '#0e1a12', 1 - light);
    ctx.beginPath();
    ctx.arc(f.x, f.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Entities, sorted by height so nearer things overlap farther ones.
  const drawables = [];
  for (const node of state.nodes) drawables.push({ y: node.y, kind: 'node', node });
  for (const s of state.structures) drawables.push({ y: s.y, kind: 'structure', s });
  for (const w of state.wolves) drawables.push({ y: w.y, kind: 'wolf', w });
  drawables.push({ y: state.player.y, kind: 'player' });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) {
    if (d.kind === 'node') {
      if (d.node.kind === 'tree') drawTree(ctx, d.node, light);
      else if (d.node.kind === 'rock') drawRock(ctx, d.node, light);
      else if (d.node.kind === 'bush') drawBush(ctx, d.node, light);
      else drawGrassTuft(ctx, d.node, light);
    } else if (d.kind === 'structure') {
      if (d.s.kind === 'campfire') drawCampfire(ctx, d.s, state.time, light);
      else drawShelter(ctx, d.s, light);
    } else if (d.kind === 'wolf') {
      drawWolf(ctx, d.w, state.time, light);
    } else {
      drawPlayer(ctx, state, state.time);
    }
  }

  // Particles.
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
  // Floating texts.
  ctx.font = 'bold 14px ' + FONT;
  ctx.textAlign = 'center';
  for (const f of state.floats) {
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';

  // Night darkness with pools of light, punched through an offscreen layer.
  if (light < 0.98) {
    if (!lightCanvas) {
      lightCanvas = document.createElement('canvas');
      lightCanvas.width = FIELD.width;
      lightCanvas.height = FIELD.height;
    }
    const lctx = lightCanvas.getContext('2d');
    lctx.clearRect(0, 0, FIELD.width, FIELD.height);
    lctx.globalCompositeOperation = 'source-over';
    lctx.fillStyle = `rgba(6, 10, 26, ${(1 - light) * 0.82})`;
    lctx.fillRect(0, 0, FIELD.width, FIELD.height);
    lctx.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, strength) => {
      const g = lctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(x, y, r, 0, Math.PI * 2);
      lctx.fill();
    };
    hole(state.player.x, state.player.y, state.torchLit ? 190 : 120, 0.85);
    for (const s of state.structures) {
      if (s.kind === 'campfire') hole(s.x, s.y - 8, 230, 0.95);
    }
    ctx.drawImage(lightCanvas, 0, 0);
    // Stars above the dark.
    if (night) {
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 130; i += 1) {
        const s = stars[i];
        ctx.globalAlpha = s.a * (1 - light);
        ctx.fillRect(s.x, s.y, s.r, s.r);
      }
      ctx.globalAlpha = 1;
    }
  }

  // HUD and screens sit above the world.
  if (state.screen !== SCREEN_TITLE) drawHUD(ctx, state);
  if (state.screen === SCREEN_TITLE) drawTitle(ctx, state);
  if (state.screen === SCREEN_OVER) drawGameOver(ctx, state);
  if (state.paused && state.screen !== SCREEN_TITLE) {
    ctx.fillStyle = 'rgba(8,12,10,0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = '#f2efe4';
    ctx.font = 'bold 40px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('Paused', FIELD.width / 2, FIELD.height / 2);
    ctx.font = '18px ' + FONT;
    ctx.fillText('Press P to resume', FIELD.width / 2, FIELD.height / 2 + 36);
    ctx.textAlign = 'left';
  }
  ctx.restore();
}
