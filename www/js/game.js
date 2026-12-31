/* ============================================================
   MORTAL ANIMAL — Fúria Selvagem
   Jogo de luta 2D (Canvas) inspirado nos clássicos arcades:
   lutadores animais humanizados, rounds, combos, especiais,
   finalização e modo escadinha (torre) contra o Chefe Sombrio.
   ============================================================ */
"use strict";

/* ---------- Dados dos lutadores ---------- */
const FIGHTERS = {
  leao: {
    id: "leao", name: "LEORION", animal: "Leão", title: "O Rei da Selva",
    desc: "Força bruta de rei. Socos devastadores e presença de arena.",
    specialName: "🔥 Rugido de Fogo",
    color: "#ff5533", projColor: "#ff7a2a",
    hp: 125, speed: 300, punchDmg: 7, kickDmg: 11, projDmg: 16,
    stats: { FOR: 8, VEL: 6, VID: 8 }, height: 408,
  },
  lobo: {
    id: "lobo", name: "LUPUS", animal: "Lobo", title: "Assassino da Noite",
    desc: "Garras afiadas e velocidade de sombra. Difícil de encurralar.",
    specialName: "🌙 Garras do Crepúsculo",
    color: "#5aa2ff", projColor: "#6ab0ff",
    hp: 108, speed: 365, punchDmg: 6, kickDmg: 9, projDmg: 14,
    stats: { FOR: 6, VEL: 8, VID: 6 }, height: 398,
  },
  tigresa: {
    id: "tigresa", name: "TIGRA", animal: "Tigresa", title: "A Ninja Listrada",
    desc: "A mais rápida da arena. Chutes giratórios e reflexos felinos.",
    specialName: "🐾 Dança das Garras",
    color: "#ffb13c", projColor: "#ffcf4d",
    hp: 102, speed: 395, punchDmg: 5, kickDmg: 10, projDmg: 15,
    stats: { FOR: 6, VEL: 10, VID: 5 }, height: 402,
  },
  gorila: {
    id: "gorila", name: "KONGOR", animal: "Gorila", title: "O Titã da Montanha",
    desc: "Quase indestrutível. Cada golpe dele parece um terremoto.",
    specialName: "💥 Terremoto Selvagem",
    color: "#c98a5a", projColor: "#ff9a3c",
    hp: 148, speed: 262, punchDmg: 9, kickDmg: 14, projDmg: 19,
    stats: { FOR: 10, VEL: 4, VID: 10 }, height: 418,
  },
};
const FIGHTER_ORDER = ["leao", "lobo", "tigresa", "gorila"];

/* ---------- Constantes de arena ---------- */
const W = 1280, H = 720;
const GROUND_Y = 648;
const GRAVITY = 2700;
const JUMP_V = -1180;
const FIELD_MIN = 95, FIELD_MAX = 1185;
const SPECIAL_COST = 50;

/* ---------- Elementos ---------- */
const $ = (id) => document.getElementById(id);
const canvas = $("game-canvas");
const ctx = canvas.getContext("2d");

/* ---------- Áudio sintetizado (WebAudio, sem arquivos) ---------- */
const Snd = {
  ctx: null, muted: localStorage.getItem("ma-muted") === "1",
  ensure() {
    if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* sem áudio */ } }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
  },
  tone(freq, dur, type, vol, slideTo) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type || "square"; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol || 0.15, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + dur);
  },
  noise(dur, vol, freq) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime, len = Math.max(1, (this.ctx.sampleRate * dur) | 0);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = freq || 900;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol || 0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(this.ctx.destination); src.start(t);
  },
  click() { this.ensure(); this.tone(700, 0.07, "square", 0.08, 400); },
  swing() { this.noise(0.09, 0.10, 2400); },
  punchHit() { this.noise(0.12, 0.30, 700); this.tone(150, 0.12, "square", 0.22, 60); },
  kickHit() { this.noise(0.16, 0.34, 500); this.tone(110, 0.18, "square", 0.26, 45); },
  block() { this.tone(900, 0.09, "square", 0.14, 500); this.noise(0.06, 0.12, 3000); },
  jump() { this.tone(280, 0.16, "sine", 0.10, 620); },
  specialCast() { this.tone(220, 0.35, "sawtooth", 0.16, 900); this.noise(0.3, 0.14, 1800); },
  projHit() { this.noise(0.22, 0.32, 900); this.tone(180, 0.25, "sawtooth", 0.2, 50); },
  roar() { this.tone(160, 0.7, "sawtooth", 0.28, 70); this.noise(0.65, 0.22, 600); this.tone(90, 0.7, "square", 0.18, 40); },
  ko() { this.tone(300, 0.9, "sawtooth", 0.22, 40); this.noise(0.5, 0.2, 400); },
  bell() { this.tone(1560, 0.5, "sine", 0.18); this.tone(2080, 0.4, "sine", 0.10); },
};
function updateSoundBtn() { $("btn-sound").textContent = Snd.muted ? "🔇 SOM: DESLIGADO" : "🔊 SOM: LIGADO"; }
updateSoundBtn();

/* ---------- Imagens ---------- */
const spriteImgs = {}, arenaImg = new Image();
arenaImg.src = "assets/img/arena.jpg";
for (const id of FIGHTER_ORDER) { const im = new Image(); im.src = `assets/img/${id}.png`; spriteImgs[id] = im; }

/* ---------- Estado global ---------- */
let screen = "menu";
let selectedId = null;
let ladder = [], ladderIndex = 0;
let player = null, enemy = null;
let projectiles = [], particles = [], floatTexts = [], rings = [];
let phase = "idle";           // intro | fightcall | fight | roundEnd | finishPrompt | finisher | matchEnd
let phaseT = 0, paused = false;
let roundNum = 1, roundsWon = null, matchTimer = 99;
let timeNow = 0, shake = 0, timeScale = 1, winnerSide = null;
let hitstop = 0, camZoom = 1;
let input = freshInput();
let keysDown = {};
let ai = { think: 0, intent: "approach" };
let combo = { count: 0, timer: 0, lastBy: null };
let matchStats = { hits: 0, maxCombo: 0 };

function freshInput() { return { left: false, right: false, block: false }; }
function showScreen(name) {
  for (const s of document.querySelectorAll(".screen")) s.classList.remove("active");
  $("screen-" + name).classList.remove("active");
  $("screen-" + name).classList.add("active");
  screen = name;
  if (name !== "fight") unlockLandscape();
  if (name === "fight") requestAnimationFrame(fitCanvas);
}

/* ---------- Seleção de lutador ---------- */
function buildSelectGrid() {
  const grid = $("fighter-grid");
  grid.innerHTML = "";
  for (const id of FIGHTER_ORDER) {
    const f = FIGHTERS[id];
    const card = document.createElement("div");
    card.className = "fighter-card"; card.dataset.id = id;
    const bars = Object.entries(f.stats).map(([k, v]) =>
      `<div class="stat-row"><span class="stat-label">${k}</span><div class="stat-bar"><div class="stat-fill" style="width:${v * 10}%"></div></div></div>`).join("");
    card.innerHTML = `
      <div class="card-art"><img src="assets/img/${id}.png" alt="${f.animal}"></div>
      <div class="card-body">
        <div class="fighter-name">${f.name}</div>
        <div class="fighter-title">${f.animal} • ${f.title}</div>
        ${bars}
        <div class="fighter-special">${f.specialName}</div>
        <div class="fighter-desc">${f.desc}</div>
      </div>`;
    card.addEventListener("click", () => selectFighter(id, card));
    grid.appendChild(card);
  }
}
function selectFighter(id, card) {
  Snd.click();
  selectedId = id;
  document.querySelectorAll(".fighter-card").forEach((c) => c.classList.toggle("selected", c === card));
  const f = FIGHTERS[id];
  $("selected-info").innerHTML = `⚔ <b>${f.name}</b> — ${f.animal} • ${f.title} &nbsp;|&nbsp; Especial: ${f.specialName}`;
  $("btn-fight").disabled = false;
}
function buildLadder(playerId) {
  const others = FIGHTER_ORDER.filter((i) => i !== playerId);
  const byPow = [...others].sort((a, b) => statPower(a) - statPower(b));
  return byPow.map((id) => ({ id, boss: false }))
    .concat([{ id: byPow[byPow.length - 1], boss: true }]);
}
function statPower(id) { const s = FIGHTERS[id].stats; return s.FOR + s.VEL + s.VID; }

/* ---------- Lutadores em combate ---------- */
function makeFighter(id, x, facing, boss, difficulty) {
  const base = FIGHTERS[id];
  const img = spriteImgs[id];
  const dispH = base.height * (boss ? 1.04 : 1);
  const aspect = img.complete && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 0.62;
  const hpMul = boss ? 1.28 : Math.min(1.18, 0.88 + difficulty * 0.10);
  return {
    id, name: boss ? base.name + " SOMBRIO" : base.name, boss,
    def: base, img, dispH, dispW: dispH * aspect,
    x, y: GROUND_Y, vy: 0, grounded: true, facing,
    hp: Math.round(base.hp * hpMul), maxHp: Math.round(base.hp * hpMul),
    energy: 20, state: "idle", stateT: 0, hitDone: false, spawned: false,
    blocking: false, flash: 0, phase: Math.random() * 6.28, deadRot: 0,
    dmgMul: boss ? 1.18 : (0.9 + difficulty * 0.07),
    look: LOOKS[id], walkPhase: Math.random() * 6, moving: false, _px: x,
  };
}
function stateDur(f) {
  switch (f.state) {
    case "punch": return 0.30;
    case "kick": return 0.48;
    case "special": return 0.55;
    case "hit": return 0.26;
    case "win": return 999;
    case "ko": return 999;
    default: return 0;
  }
}
function isBusy(f) { return ["punch", "kick", "special", "hit", "ko", "win"].includes(f.state); }

/* ---------- Ações ---------- */
function tryJump(f) {
  if (!f || isBusy(f) || !f.grounded || phase !== "fight") return false;
  f.vy = JUMP_V; f.grounded = false; f.state = "idle"; Snd.jump();
  spawnDust(f.x, GROUND_Y, 6);
  return true;
}
function tryAttack(f, kind) {
  if (!f || phase !== "fight" || isBusy(f) || f.state === "ko") return false;
  if (kind === "special") {
    if (f.energy < SPECIAL_COST) { if (f === player) denyFeedback(); return false; }
    f.energy -= SPECIAL_COST; f.state = "special"; f.stateT = 0; f.hitDone = false;
    Snd.specialCast(); return true;
  }
  f.state = kind; f.stateT = 0; f.hitDone = false; Snd.swing();
  return true;
}
function denyFeedback() {
  const b = $("btn-special");
  b.classList.remove("pressed"); void b.offsetWidth; b.classList.add("pressed");
  setTimeout(() => b.classList.remove("pressed"), 130);
  floatText(player.x, player.y - player.dispH - 24, "SEM ENERGIA!", "#ffd76a", 22);
}
function cancelToIdle(f) { if (!["ko", "win"].includes(f.state)) f.state = "idle"; }

/* ---------- Partículas / textos ---------- */
function sparks(x, y, color, n, speed) {
  for (let i = 0; i < (n || 12); i++) {
    const a = Math.random() * Math.PI * 2, s = (speed || 320) * (0.3 + Math.random() * 0.9);
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: 0.35 + Math.random() * 0.3, t: 0, color, size: 2 + Math.random() * 3, kind: "spark" });
  }
}
function spawnDust(x, y, n) {
  for (let i = 0; i < (n || 5); i++)
    particles.push({ x: x + (Math.random() - 0.5) * 70, y: y - Math.random() * 6, vx: (Math.random() - 0.5) * 90, vy: -30 - Math.random() * 60, life: 0.5, t: 0, color: "rgba(200,160,120,0.55)", size: 4 + Math.random() * 7, kind: "dust" });
}
function floatText(x, y, text, color, size) { floatTexts.push({ x, y, text, color: color || "#fff", size: size || 26, t: 0, life: 0.9 }); }
function shockRing(x, y, color) { rings.push({ x, y, r: 12, t: 0, life: 0.55, color }); }

/* ---------- Dano ---------- */
function applyHit(attacker, defender, rawDmg, kind) {
  const blocked = defender.blocking && defender.grounded;
  let dmg = rawDmg * (attacker.dmgMul || 1);
  if (blocked) dmg = Math.max(1, Math.round(dmg * 0.15));
  else dmg = Math.round(dmg);
  defender.hp = Math.max(0, defender.hp - dmg);
  defender.flash = 0.16;
  hitstop = blocked ? 0.015 : (kind === "special" ? 0.07 : kind === "kick" ? 0.055 : 0.04);
  attacker.energy = Math.min(100, attacker.energy + (kind === "kick" ? 10 : 7));
  defender.energy = Math.min(100, defender.energy + 5);

  const hx = defender.x - defender.facing * defender.dispW * 0.28;
  const hy = defender.y - defender.dispH * 0.62;
  if (blocked) {
    sparks(hx, hy, "#8fc4ff", 8, 240); Snd.block();
    floatText(defender.x, defender.y - defender.dispH - 16, "DEFESA!", "#8fc4ff", 22);
  } else {
    sparks(hx, hy, kind === "special" ? attacker.def.projColor : "#ffd76a", kind === "special" ? 22 : 13, kind === "kick" ? 420 : 320);
    if (kind === "punch") Snd.punchHit(); else if (kind === "kick") Snd.kickHit(); else Snd.projHit();
    defender.state = "hit"; defender.stateT = 0;
    shake = Math.max(shake, kind === "kick" ? 9 : 6);
    floatText(defender.x + (Math.random() - 0.5) * 30, defender.y - defender.dispH - 14, "-" + dmg, "#ff5a4d", kind === "special" ? 34 : 27);
    // Combo do atacante
    if (phase === "fight") {
      if (combo.lastBy === attacker && combo.timer > 0) combo.count++;
      else { combo.count = 1; combo.lastBy = attacker; }
      combo.timer = 1.4;
      if (attacker === player) {
        matchStats.hits++;
        if (combo.count >= 2) {
          matchStats.maxCombo = Math.max(matchStats.maxCombo, combo.count);
          showCombo();
          if (combo.count === 3) Snd.tone(880, 0.12, "square", 0.12, 1320);
        }
      }
    }
  }
  // Empurrão
  const push = blocked ? 46 : (kind === "kick" ? 78 : kind === "special" ? 90 : 52);
  defender.x += attacker.facing * push;
  clampFighter(defender);
}
function showCombo() {
  const el = $("combo");
  el.textContent = combo.count + " HITS!";
  el.style.opacity = "1";
  el.animate(
    [{ transform: "rotate(-6deg) scale(1.5)" }, { transform: "rotate(-6deg) scale(1)" }],
    { duration: 160, easing: "ease-out" });
}
function clampFighter(f) { f.x = Math.max(FIELD_MIN, Math.min(FIELD_MAX, f.x)); }

/* ---------- Projéteis ---------- */
function fireProjectile(f) {
  projectiles.push({
    x: f.x + f.facing * f.dispW * 0.42, y: f.y - f.dispH * 0.58,
    vx: f.facing * (f.id === "gorila" ? 460 : 590),
    owner: f, color: f.def.projColor, dmg: f.def.projDmg, r: f.id === "gorila" ? 26 : 20, t: 0,
  });
  Snd.tone(500, 0.25, "sawtooth", 0.14, 140);
}

/* ---------- IA ---------- */
function updateAI(dt) {
  const f = enemy, p = player;
  if (!f || isBusy(f) || f.state === "ko" || phase !== "fight") return;
  const diff = 0.72 + ladderIndex * 0.22 + (f.boss ? 0.35 : 0);
  const dist = Math.abs(p.x - f.x);
  const toward = Math.sign(p.x - f.x) || 1;

  // Reação a projétil: defender ou pular
  const danger = projectiles.find((pr) => pr.owner !== f && Math.abs(pr.x - f.x) < 210 && Math.sign(pr.vx) !== Math.sign(f.x - pr.x) * -1);
  if (danger && Math.random() < 0.5 + diff * 0.12) {
    if (Math.random() < 0.55) f.blocking = true; else tryJump(f);
    ai.think = Math.max(ai.think, 0.22);
    return;
  }

  ai.think -= dt;
  if (ai.think > 0) {
    // Mantém a intenção atual (andar na direção dela)
    if (ai.intent === "approach" && dist > 150) { f.x += toward * f.def.speed * dt; f.facing = toward; }
    else if (ai.intent === "retreat") { f.x -= toward * f.def.speed * 0.7 * dt; f.facing = toward; }
    return;
  }
  ai.think = (0.42 - diff * 0.07) * (0.7 + Math.random() * 0.7);
  const aggression = Math.min(0.85, 0.34 + diff * 0.16);
  const roll = Math.random();

  if (dist < 185) {
    if (roll < aggression * 0.55) tryAttack(f, Math.random() < 0.45 ? "punch" : "kick");
    else if (roll < aggression * 0.72) { f.blocking = true; ai.intent = "block"; }
    else if (roll < aggression * 0.85) tryJump(f);
    else ai.intent = "retreat";
  } else if (dist < 420) {
    if (roll < aggression * 0.4) tryAttack(f, Math.random() < 0.6 ? "punch" : "kick");
    else if (f.energy >= SPECIAL_COST && roll < aggression * 0.55) tryAttack(f, "special");
    else if (roll < 0.25) tryJump(f);
    else ai.intent = "approach";
  } else {
    if (f.energy >= SPECIAL_COST && roll < 0.4) tryAttack(f, "special");
    else if (roll < 0.14) tryJump(f);
    else ai.intent = "approach";
  }
  if (ai.intent !== "block") f.blocking = false;
}

/* ---------- Atualização dos lutadores ---------- */
function updateFighter(f, opp, dt) {
  if (f.flash > 0) f.flash -= dt;
  f.stateT += dt;
  // Caminhada: detecta deslocamento real p/ tocar o ciclo de passadas
  const dxPrev = f.x - (f._px !== undefined ? f._px : f.x);
  f._px = f.x;
  f.moving = f.grounded && Math.abs(dxPrev) > 1.2;
  if (f.moving) {
    f.walkPhase += dt * 11 * (f.def.speed / 320);
    if (Math.random() < dt * 6) spawnDust(f.x - f.facing * 24, GROUND_Y, 1);
  }

  // Física (pulo)
  if (!f.grounded) {
    f.vy += GRAVITY * dt; f.y += f.vy * dt;
    if (f.y >= GROUND_Y) { f.y = GROUND_Y; f.vy = 0; f.grounded = true; spawnDust(f.x, GROUND_Y, 7); }
  }

  const st = f.state;
  if (st === "ko") {
    f.deadRot = Math.min(1, f.deadRot + dt * 2.4);
    return;
  }
  if (st === "hit") {
    const hp2 = Math.min(1, f.stateT / stateDur(f));
    f.x -= f.facing * 210 * dt * (1 - hp2);
    clampFighter(f);
    if (f.stateT >= stateDur(f)) cancelToIdle(f);
    return;
  }

  // Ataques: resolve o golpe no meio da animação
  if (st === "punch" || st === "kick" || st === "special") {
    const dur = stateDur(f), p = f.stateT / dur;
    if (st === "special" && !f.spawned && p >= 0.52) { f.spawned = true; fireProjectile(f); }
    const stepSp = st === "punch" ? 250 : st === "kick" ? 185 : 70;
    f.x += f.facing * stepSp * dt * (p < 0.55 ? 1 : 0.25);
    clampFighter(f);
    if (!f.hitDone && (st === "punch" || st === "kick") && p >= 0.32 && p <= 0.8) {
      f.hitDone = true;
      const range = st === "punch"
        ? (f.dispW + opp.dispW) * 0.30 + 92
        : (f.dispW + opp.dispW) * 0.30 + 118;
      const reach = Math.abs(opp.x - f.x) <= range && Math.abs(opp.y - f.y) < 170;
      const facingOk = Math.sign(opp.x - f.x) === f.facing || Math.abs(opp.x - f.x) < 50;
      if (reach && facingOk && opp.state !== "ko") {
        applyHit(f, opp, st === "punch" ? f.def.punchDmg : f.def.kickDmg, st);
      }
    }
    if (f.stateT >= dur) { f.spawned = false; cancelToIdle(f); }
    return;
  }
  if (st === "win") return;

  // Idle / andar / bloquear (não ocupado)
  f.blocking = false;
  if (f === player && phase === "fight") {
    f.blocking = input.block && f.grounded;
    if (!f.blocking) {
      const sp = f.def.speed;
      if (input.left) { f.x -= sp * dt; f.facing = -1; }
      else if (input.right) { f.x += sp * dt; f.facing = 1; }
      else f.facing = Math.sign(opp.x - f.x) || f.facing;
    } else {
      f.facing = Math.sign(opp.x - f.x) || f.facing;
    }
    clampFighter(f);
  } else if (f === enemy) {
    if (!f.grounded) { /* no ar mantém direção */ }
    else if (!f.blocking) f.facing = Math.sign(opp.x - f.x) || f.facing;
  }
  if (f.grounded && (f === enemy && ai.intent === "approach" && phase === "fight" && !isBusy(f)) && Math.abs(opp.x - f.x) > 150) {
    // movimento contínuo da IA tratado em updateAI; aqui só garante clamp
    clampFighter(f);
  }
}

function separateFighters(a, b) {
  const min = 105, d = b.x - a.x;
  if (Math.abs(d) < min && a.grounded && b.grounded) {
    const push = (min - Math.abs(d)) / 2 * Math.sign(d || 1);
    a.x -= push; b.x += push; clampFighter(a); clampFighter(b);
  }
}

/* ---------- Projéteis / partículas ---------- */
function updateProjectiles(dt) {
  for (const pr of projectiles) {
    pr.t += dt; pr.x += pr.vx * dt;
    particles.push({ x: pr.x, y: pr.y + (Math.random() - 0.5) * 16, vx: -pr.vx * 0.12, vy: (Math.random() - 0.5) * 40, life: 0.3, t: 0, color: pr.color, size: 5 + Math.random() * 5, kind: "glow" });
    const target = pr.owner === player ? enemy : player;
    if (target && target.state !== "ko" &&
        Math.abs(target.x - pr.x) < target.dispW * 0.30 + pr.r &&
        Math.abs((target.y - target.dispH * 0.5) - pr.y) < target.dispH * 0.5) {
      applyHit(pr.owner, target, pr.dmg, "special");
      pr.dead = true;
      sparks(pr.x, pr.y, pr.color, 16, 360);
    }
    if (pr.x < -60 || pr.x > W + 60) pr.dead = true;
  }
  projectiles = projectiles.filter((p) => !p.dead);
}
function updateFx(dt) {
  for (const p of particles) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.kind === "spark") p.vy += 900 * dt; }
  particles = particles.filter((p) => p.t < p.life);
  for (const t of floatTexts) { t.t += dt; t.y -= 55 * dt; }
  floatTexts = floatTexts.filter((t) => t.t < t.life);
  for (const r of rings) { r.t += dt; r.r += 520 * dt; }
  rings = rings.filter((r) => r.t < r.life);
  if (combo.timer > 0) { combo.timer -= dt; if (combo.timer <= 0) { combo.count = 0; combo.lastBy = null; $("combo").style.opacity = "0"; } }
  if (shake > 0) shake = Math.max(0, shake - dt * 46);
}

/* ---------- Desenho ---------- */
/* ============================================================
   ANIMAÇÃO ARTICULADA DOS LUTADORES
   Os lutadores são desenhados com esqueleto (quadril, peito,
   cabeça, cotovelos, punhos, joelhos, pés) animado por poses
   e trilhas de movimento — soco estica o braço, chute estica
   a perna, caminhada tem ciclo de passadas, etc.
   ============================================================ */
const LOOKS = {
  leao: {
    head: "lion", headScale: 0.96, chestHalf: 52, pelvisHalf: 40, armW: 25, legW: 31,
    fur: "#d9a05a", furDark: "#b57f34", skin: "#d9a05a",
    torsoA: "#c12733", torsoB: "#7e1420", sleeve: "#a31f2b", bracer: "#8f1d24",
    pants: "#8f1d24", shin: "#a31f2b", trim: "#e8b34b", belt: "#5e1220", skirt: "#7e1420",
    claws: 1, stripes: false, bare: false, pauldron: 1.0, sash: "#5e1220",
  },
  lobo: {
    head: "wolf", headScale: 1.0, chestHalf: 45, pelvisHalf: 35, armW: 21, legW: 26,
    fur: "#8d97a9", furDark: "#5d6678", skin: "#9aa3b5",
    torsoA: "#2e4f9e", torsoB: "#1a2f63", sleeve: "#2e4f9e", bracer: "wrap",
    pants: "#6b7587", shin: "#2e4f9e", trim: "#c7d2e8", belt: "#1c2340", skirt: "#22335e",
    claws: 2, stripes: false, bare: false, pauldron: 0.85, sash: "#1c2340",
  },
  tigresa: {
    head: "tiger", headScale: 1.0, chestHalf: 43, pelvisHalf: 34, armW: 21, legW: 26,
    fur: "#e08a2e", furDark: "#b96a1e", skin: "#e08a2e",
    torsoA: "#3e6b34", torsoB: "#24401f", sleeve: "#3e6b34", bracer: "wrapDark",
    pants: "#dd862c", shin: "#2b2e33", trim: "#d8c27a", belt: "#15181d", skirt: "#2c4c26",
    claws: 3, stripes: true, bare: false, pauldron: 0.7, sash: "#15181d",
    tail: "tiger", scarf: "#3e6b34",
  },
  gorila: {
    head: "gorilla", headScale: 1.06, chestHalf: 66, pelvisHalf: 52, armW: 33, legW: 38,
    fur: "#453831", furDark: "#2e2622", skin: "#4a3a32",
    torsoA: "#7d624e", torsoB: "#544033", sleeve: "#4a3a32", bracer: "#7a4a28",
    pants: "#3a2f2a", shin: "#6e4525", trim: "#b9c0c9", belt: "#5d3a20", skirt: "#6e4525",
    claws: 0, stripes: false, bare: true, pauldron: 0.9, sash: "#3f2812",
  },
};

/* Poses-base (coordenadas locais: origem no chão entre os pés, +x = frente, -y = cima) */
const POSES = {
  guard: { pelvisX: 0, pelvisY: -188, chestX: 8, chestY: -300, headX: 20, headY: -354, headRot: 0,
    elF_x: 78, elF_y: -278, haF_x: 60, haF_y: -326, elB_x: -52, elB_y: -276, haB_x: -20, haB_y: -328,
    knF_x: 52, knF_y: -96, ftF_x: 68, ftF_y: 0, knB_x: -48, knB_y: -98, ftB_x: -66, ftB_y: 0 },
  punch: { pelvisX: 14, pelvisY: -190, chestX: 30, chestY: -302, headX: 48, headY: -356, headRot: 0.06,
    elF_x: 114, elF_y: -310, haF_x: 178, haF_y: -306, elB_x: -48, elB_y: -282, haB_x: -24, haB_y: -330,
    knF_x: 62, knF_y: -100, ftF_x: 92, ftF_y: 0, knB_x: -52, knB_y: -96, ftB_x: -84, ftB_y: 0 },
  chamber: { pelvisX: -2, pelvisY: -186, chestX: 2, chestY: -296, headX: 14, headY: -350, headRot: -0.05,
    elF_x: 74, elF_y: -272, haF_x: 56, haF_y: -316, elB_x: -52, elB_y: -268, haB_x: -18, haB_y: -326,
    knF_x: 74, knF_y: -156, ftF_x: 36, ftF_y: -108, knB_x: -40, knB_y: -100, ftB_x: -60, ftB_y: 0 },
  kick: { pelvisX: -6, pelvisY: -194, chestX: -20, chestY: -292, headX: -8, headY: -348, headRot: -0.12,
    elF_x: 44, elF_y: -256, haF_x: 70, haF_y: -268, elB_x: -70, elB_y: -262, haB_x: -88, haB_y: -300,
    knF_x: 84, knF_y: -214, ftF_x: 176, ftF_y: -216, knB_x: -34, knB_y: -104, ftB_x: -48, ftB_y: 0 },
  charge: { pelvisX: -4, pelvisY: -168, chestX: -10, chestY: -278, headX: 0, headY: -330, headRot: 0.15,
    elF_x: 36, elF_y: -238, haF_x: -6, haF_y: -206, elB_x: -58, elB_y: -232, haB_x: -52, haB_y: -200,
    knF_x: 58, knF_y: -92, ftF_x: 76, ftF_y: 0, knB_x: -56, knB_y: -90, ftB_x: -80, ftB_y: 0 },
  thrust: { pelvisX: 16, pelvisY: -190, chestX: 32, chestY: -300, headX: 52, headY: -352, headRot: 0.08,
    elF_x: 102, elF_y: -302, haF_x: 168, haF_y: -296, elB_x: 84, elB_y: -322, haB_x: 150, haB_y: -330,
    knF_x: 64, knF_y: -102, ftF_x: 94, ftF_y: 0, knB_x: -54, knB_y: -98, ftB_x: -86, ftB_y: 0 },
  block: { pelvisX: 2, pelvisY: -176, chestX: 14, chestY: -288, headX: 24, headY: -340, headRot: 0.18,
    elF_x: 70, elF_y: -262, haF_x: 72, haF_y: -324, elB_x: 48, elB_y: -252, haB_x: 60, haB_y: -306,
    knF_x: 52, knF_y: -94, ftF_x: 72, ftF_y: 0, knB_x: -38, knB_y: -96, ftB_x: -58, ftB_y: 0 },
  hit: { pelvisX: -8, pelvisY: -182, chestX: -22, chestY: -294, headX: -38, headY: -346, headRot: -0.28,
    elF_x: 52, elF_y: -246, haF_x: 66, haF_y: -282, elB_x: -66, elB_y: -248, haB_x: -82, haB_y: -282,
    knF_x: 38, knF_y: -96, ftF_x: 54, ftF_y: 0, knB_x: -52, knB_y: -98, ftB_x: -78, ftB_y: 0 },
  jump: { pelvisX: 2, pelvisY: -190, chestX: 14, chestY: -302, headX: 26, headY: -354, headRot: 0.02,
    elF_x: 66, elF_y: -330, haF_x: 88, haF_y: -378, elB_x: -56, elB_y: -316, haB_x: -76, haB_y: -356,
    knF_x: 58, knF_y: -128, ftF_x: 36, ftF_y: -58, knB_x: -34, knB_y: -118, ftB_x: -64, ftB_y: -70 },
  win: { pelvisX: 0, pelvisY: -190, chestX: 6, chestY: -306, headX: 14, headY: -364, headRot: -0.3,
    elF_x: 58, elF_y: -340, haF_x: 74, haF_y: -404, elB_x: -52, elB_y: -332, haB_x: -68, haB_y: -396,
    knF_x: 44, knF_y: -100, ftF_x: 64, ftF_y: 0, knB_x: -42, knB_y: -102, ftB_x: -62, ftB_y: 0 },
  ko: { pelvisX: 0, pelvisY: -186, chestX: -6, chestY: -296, headX: -12, headY: -350, headRot: -0.15,
    elF_x: 60, elF_y: -280, haF_x: 90, haF_y: -240, elB_x: -62, elB_y: -282, haB_x: -96, haB_y: -256,
    knF_x: 70, knF_y: -80, ftF_x: 96, ftF_y: -6, knB_x: -66, knB_y: -84, ftB_x: -92, ftB_y: -4 },
};
const POSE_KEYS = Object.keys(POSES.guard);
const TRACKS = {
  punch: [[0, "guard"], [0.28, "punch"], [0.52, "punch"], [1, "guard"]],
  kick: [[0, "guard"], [0.24, "chamber"], [0.48, "kick"], [0.68, "kick"], [1, "guard"]],
  special: [[0, "guard"], [0.38, "charge"], [0.58, "thrust"], [0.8, "thrust"], [1, "guard"]],
  hit: [[0, "hit"], [0.35, "hit"], [1, "guard"]],
};
function lerp(a, b, t) { return a + (b - a) * t; }
function clamp01(v) { return Math.max(0, Math.min(1, v)); }
function sampleTrack(track, p) {
  p = clamp01(p);
  for (let i = 0; i < track.length - 1; i++) {
    const [t0, n0] = track[i], [t1, n1] = track[i + 1];
    if (p <= t1 || i === track.length - 2) {
      const lt = clamp01((p - t0) / Math.max(0.0001, t1 - t0));
      const e = lt * lt * (3 - 2 * lt);
      const A = POSES[n0], B = POSES[n1], out = {};
      for (const k of POSE_KEYS) out[k] = lerp(A[k], B[k], e);
      return out;
    }
  }
  return { ...POSES.guard };
}
function walkPose(f) {
  const p = { ...POSES.guard };
  const w = f.walkPhase, s = Math.sin(w), c = Math.cos(w);
  const liftF = Math.max(0, c) * 30, liftB = Math.max(0, -c) * 30;
  p.ftF_x = 68 + s * 38; p.ftF_y = -liftF; p.knF_x = 52 + s * 30; p.knF_y = -96 - liftF * 0.45;
  p.ftB_x = -66 - s * 38; p.ftB_y = -liftB; p.knB_x = -48 - s * 30; p.knB_y = -98 - liftB * 0.45;
  p.haF_x = 60 - s * 14; p.haF_y = -326 + Math.abs(s) * 4;
  p.haB_x = -20 + s * 14; p.haB_y = -328;
  p.pelvisY = -188 + Math.sin(2 * w) * 3;
  p.chestY = -300 + Math.sin(2 * w) * 2;
  p.headY = -354 + Math.sin(2 * w) * 2;
  return p;
}
function getPose(f) {
  const st = f.state;
  if (st === "punch" || st === "kick" || st === "special" || st === "hit") {
    return sampleTrack(TRACKS[st], f.stateT / stateDur(f));
  }
  if (st === "ko") return { ...POSES.ko };
  if (st === "win") {
    const p = { ...POSES.win };
    const b = Math.abs(Math.sin(timeNow * 5 + f.phase));
    p.pelvisY -= b * 10; p.chestY -= b * 12; p.headY -= b * 12;
    p.haF_y -= b * 8; p.haB_y -= b * 8;
    return p;
  }
  if (!f.grounded) {
    const p = { ...POSES.jump };
    const fall = clamp01(f.vy / 1000);
    p.ftF_y = lerp(-58, -14, fall); p.ftB_y = lerp(-70, -20, fall);
    p.knF_y = lerp(-128, -104, fall); p.knB_y = lerp(-118, -102, fall);
    return p;
  }
  if (f.blocking) {
    const p = { ...POSES.block };
    const pulse = Math.sin(timeNow * 10 + f.phase) * 2;
    p.haF_y += pulse; p.haB_y += pulse;
    return p;
  }
  if (f.moving) return walkPose(f);
  const p = { ...POSES.guard };
  const br = Math.sin(timeNow * 2.3 + f.phase);
  p.chestY += br * 3; p.headY += br * 2.5;
  p.haF_y += Math.sin(timeNow * 4.4 + f.phase) * 4;
  p.haB_y -= Math.sin(timeNow * 4.4 + f.phase) * 4;
  p.pelvisX += Math.sin(timeNow * 1.2 + f.phase) * 2.5;
  return p;
}

/* ---------- Helpers de desenho ---------- */
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  return `rgb(${r},${g},${b})`;
}
function lerpPt(a, b, t) { return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) }; }
function drawSeg(x1, y1, x2, y2, w, color) {
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(16,6,3,0.9)"; ctx.lineWidth = w + 5;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.strokeStyle = color; ctx.lineWidth = w;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
function drawBand(cx, cy, dx, dy, len, color, lw) {
  const l = Math.hypot(dx, dy) || 1, px = -dy / l, py = dx / l;
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - px * len / 2, cy - py * len / 2);
  ctx.lineTo(cx + px * len / 2, cy + py * len / 2);
  ctx.stroke();
}
function polyPath(pts, fill, strokeWidth) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (strokeWidth !== 0) { ctx.strokeStyle = "rgba(18,6,2,0.55)"; ctx.lineWidth = strokeWidth || 3; ctx.stroke(); }
}
function ell(x, y, rx, ry, fill, rot) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  ctx.strokeStyle = "rgba(18,6,2,0.55)"; ctx.lineWidth = 3; ctx.stroke();
}
function linePath(pts, color, lw) {
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
}
function computeJoints(pose, L) {
  const pelvis = { x: pose.pelvisX, y: pose.pelvisY };
  const chest = { x: pose.chestX, y: pose.chestY };
  let dir = { x: chest.x - pelvis.x, y: chest.y - pelvis.y };
  const dl = Math.hypot(dir.x, dir.y) || 1;
  dir = { x: dir.x / dl, y: dir.y / dl };
  const perp = { x: -dir.y, y: dir.x };
  const top = { x: chest.x + dir.x * 12, y: chest.y + dir.y * 12 };
  const off = (c, pv, dv, pvAmt, dvAmt) => ({ x: c.x + pv.x * pvAmt + dir.x * dvAmt, y: c.y + pv.y * pvAmt + dir.y * dvAmt });
  return {
    pelvis, chest, dir, perp, top,
    head: { x: pose.headX, y: pose.headY },
    shF: off(top, perp, dir, L.chestHalf * 0.80, 0), shB: off(top, perp, dir, -L.chestHalf * 0.76, 0),
    hipF: off(pelvis, perp, dir, L.pelvisHalf * 0.42, 4), hipB: off(pelvis, perp, dir, -L.pelvisHalf * 0.42, 4),
    elF: { x: pose.elF_x, y: pose.elF_y }, haF: { x: pose.haF_x, y: pose.haF_y },
    elB: { x: pose.elB_x, y: pose.elB_y }, haB: { x: pose.haB_x, y: pose.haB_y },
    knF: { x: pose.knF_x, y: pose.knF_y }, ftF: { x: pose.ftF_x, y: pose.ftF_y },
    knB: { x: pose.knB_x, y: pose.knB_y }, ftB: { x: pose.ftB_x, y: pose.ftB_y },
  };
}
function drawArm(j, front, L, ghost) {
  const sh = front ? j.shF : j.shB, el = front ? j.elF : j.elB, ha = front ? j.haF : j.haB;
  const dk = front ? 1 : 0.66, armW = L.armW * (front ? 1 : 0.92);
  const col = (c) => (ghost ? "#ffffff" : shade(c, dk));
  const mid = lerpPt(sh, el, 0.55);
  drawSeg(sh.x, sh.y, mid.x, mid.y, armW, col(L.sleeve));
  if (!ghost) drawBand(mid.x, mid.y, el.x - sh.x, el.y - sh.y, armW * 1.08, shade(L.trim, dk), 5);
  drawSeg(mid.x, mid.y, el.x, el.y, armW * 0.82, col(L.skin));
  if (L.stripes && !ghost) drawBand(lerpPt(mid, el, 0.4).x, lerpPt(mid, el, 0.4).y, el.x - mid.x, el.y - mid.y, armW * 0.95, "#2a1a0e", 6);
  if (L.bracer === "wrap" || L.bracer === "wrapDark") {
    drawSeg(el.x, el.y, ha.x, ha.y, armW * 0.8, col(L.skin));
    if (!ghost) {
      const wc = L.bracer === "wrap" ? shade("#2b3446", dk) : shade("#191c20", dk);
      for (const t of [0.3, 0.55, 0.8]) {
        const bp = lerpPt(el, ha, t);
        drawBand(bp.x, bp.y, ha.x - el.x, ha.y - el.y, armW * 0.98, wc, 6);
      }
    }
  } else {
    drawSeg(el.x, el.y, ha.x, ha.y, armW * 0.88, col(L.bracer));
    if (!ghost) {
      const bp = lerpPt(el, ha, 0.25);
      drawBand(bp.x, bp.y, ha.x - el.x, ha.y - el.y, armW * 1.02, shade(L.trim, dk), 5);
    }
  }
  // Punho (pata)
  const r = armW * 0.62;
  ctx.beginPath(); ctx.arc(ha.x, ha.y, r, 0, Math.PI * 2);
  ctx.fillStyle = col(L.skin); ctx.fill();
  ctx.strokeStyle = ghost ? "#fff" : "rgba(16,6,3,0.85)"; ctx.lineWidth = 3; ctx.stroke();
  if (!ghost) {
    for (const [ox, oy] of [[0.55, -0.32], [0.78, 0], [0.55, 0.32]]) {
      ctx.beginPath(); ctx.arc(ha.x + ox * r, ha.y + oy * r, r * 0.42, 0, Math.PI * 2);
      ctx.fillStyle = shade(L.skin, dk); ctx.fill();
      ctx.strokeStyle = "rgba(16,6,3,0.6)"; ctx.lineWidth = 2; ctx.stroke();
    }
    if (front && L.claws) {
      ctx.fillStyle = "#e8e2d4";
      for (let i = -1; i <= 1; i++) {
        const bx = ha.x + r * 0.8, by = ha.y + i * r * 0.45;
        ctx.beginPath();
        ctx.moveTo(bx, by - 3); ctx.lineTo(bx + 10 + L.claws * 6, by + i * 1.5); ctx.lineTo(bx, by + 3);
        ctx.closePath(); ctx.fill();
      }
    }
  }
}
function drawLeg(j, front, L, ghost) {
  const hip = front ? j.hipF : j.hipB, knee = front ? j.knF : j.knB, foot = front ? j.ftF : j.ftB;
  const dk = front ? 1 : 0.66, legW = L.legW * (front ? 1 : 0.92);
  const col = (c) => (ghost ? "#ffffff" : shade(c, dk));
  drawSeg(hip.x, hip.y, knee.x, knee.y, legW, col(L.pants));
  if (L.stripes && !ghost) {
    for (const t of [0.35, 0.62]) {
      const bp = lerpPt(hip, knee, t);
      drawBand(bp.x, bp.y, knee.x - hip.x, knee.y - hip.y, legW * 1.1, "#2a1a0e", 7);
    }
  }
  drawSeg(knee.x, knee.y, foot.x, foot.y, legW * 0.84, col(L.skin));
  const g1 = lerpPt(knee, foot, 0.15), g2 = lerpPt(knee, foot, 0.85);
  drawSeg(g1.x, g1.y, g2.x, g2.y, legW * 0.92, col(L.shin));
  if (!ghost) drawBand(g1.x, g1.y, foot.x - knee.x, foot.y - knee.y, legW * 1.0, shade(L.trim, dk), 4);
  // Pé (pata)
  ctx.beginPath(); ctx.ellipse(foot.x + 9, foot.y - 5, 18, 9.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = col(L.skin); ctx.fill();
  ctx.strokeStyle = ghost ? "#fff" : "rgba(16,6,3,0.85)"; ctx.lineWidth = 3; ctx.stroke();
  if (!ghost) {
    for (const [ox, oy] of [[22, -10], [26, -4], [22, 1]]) {
      ctx.beginPath(); ctx.arc(foot.x + ox, foot.y + oy, 4.6, 0, Math.PI * 2);
      ctx.fillStyle = shade(L.skin, dk); ctx.fill();
      ctx.strokeStyle = "rgba(16,6,3,0.6)"; ctx.lineWidth = 2; ctx.stroke();
    }
    if (front && L.claws) {
      ctx.fillStyle = "#d9d2c2";
      for (const oy of [-11, -5, 0]) {
        ctx.beginPath();
        ctx.moveTo(foot.x + 25, foot.y + oy - 2.5);
        ctx.lineTo(foot.x + 33 + L.claws * 2, foot.y + oy + 1);
        ctx.lineTo(foot.x + 25, foot.y + oy + 2.5);
        ctx.closePath(); ctx.fill();
      }
    }
  }
}

function drawTailAndScarf(j, L, f) {
  if (L.tail === "tiger") {
    const sway = Math.sin(timeNow * 3.2 + f.phase) * 16;
    const base = { x: j.pelvis.x - j.perp.x * L.pelvisHalf * 0.8, y: j.pelvis.y + 14 };
    const tip = { x: base.x - 78, y: base.y - 74 + sway };
    const ctrl = { x: base.x - 52, y: base.y - 26 + sway * 0.4 };
    for (let i = 0; i <= 10; i++) {
      const t = i / 10, mt = 1 - t;
      const x = mt * mt * base.x + 2 * mt * t * ctrl.x + t * t * tip.x;
      const y = mt * mt * base.y + 2 * mt * t * ctrl.y + t * t * tip.y;
      const r = 12 * (1 - t * 0.55);
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = i % 3 === 2 ? "#2a1a0e" : shade(L.fur, 0.95); ctx.fill();
      ctx.strokeStyle = "rgba(16,6,3,0.5)"; ctx.lineWidth = 2; ctx.stroke();
    }
  }
  if (L.scarf) {
    const neck = { x: j.top.x - j.perp.x * 16, y: j.top.y + 16 };
    ctx.fillStyle = shade(L.scarf, 0.9);
    ctx.strokeStyle = "rgba(16,6,3,0.55)"; ctx.lineWidth = 3;
    for (const off of [0, 14]) {
      const wv = Math.sin(timeNow * 7 + f.phase + off) * 9;
      ctx.beginPath();
      ctx.moveTo(neck.x, neck.y + off * 0.5);
      ctx.quadraticCurveTo(neck.x - 46, neck.y + 12 + wv, neck.x - 88, neck.y + 30 + wv * 1.4 + off);
      ctx.quadraticCurveTo(neck.x - 44, neck.y + 22 + wv + off, neck.x, neck.y + 14 + off * 0.5);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
}
function drawTorso(j, L) {
  const { pelvis, chest, dir, perp } = j;
  const pw = L.pelvisHalf, cw = L.chestHalf, ww = (pw + cw) / 2 * 0.74;
  const waist = lerpPt(pelvis, chest, 0.45);
  const P = (c, pvAmt, dvAmt) => ({ x: c.x + perp.x * pvAmt + dir.x * dvAmt, y: c.y + perp.y * pvAmt + dir.y * dvAmt });
  const grad = ctx.createLinearGradient(pelvis.x, pelvis.y, chest.x, chest.y);
  grad.addColorStop(0, shade(L.torsoB, 1));
  grad.addColorStop(1, shade(L.torsoA, 1));
  ctx.beginPath();
  const p0 = P(pelvis, -pw, 0);
  ctx.moveTo(p0.x, p0.y);
  ctx.quadraticCurveTo(P(waist, -ww - 4, 0).x, P(waist, -ww - 4, 0).y, P(chest, -cw * 0.9, 10).x, P(chest, -cw * 0.9, 10).y);
  ctx.lineTo(P(chest, cw * 0.9, 10).x, P(chest, cw * 0.9, 10).y);
  ctx.quadraticCurveTo(P(waist, ww + 4, 0).x, P(waist, ww + 4, 0).y, P(pelvis, pw, 0).x, P(pelvis, pw, 0).y);
  ctx.closePath();
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = "rgba(16,6,3,0.7)"; ctx.lineWidth = 3.5; ctx.stroke();
  // Peitorais
  for (const sgn of [-1, 1]) {
    const pc = P(chest, sgn * cw * 0.42, 16);
    ctx.save(); ctx.translate(pc.x, pc.y); ctx.rotate(Math.atan2(perp.y, perp.x));
    ctx.beginPath(); ctx.ellipse(0, 0, cw * 0.38, 15, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.10)"; ctx.fill();
    ctx.strokeStyle = "rgba(10,4,2,0.5)"; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
  }
  if (L.bare) {
    // Correias de couro cruzadas (gorila)
    drawSeg(P(chest, cw * 0.72, 4).x, P(chest, cw * 0.72, 4).y, P(pelvis, -pw * 0.4, 20).x, P(pelvis, -pw * 0.4, 20).y, 13, shade(L.sash, 1));
    drawSeg(P(chest, -cw * 0.72, 4).x, P(chest, -cw * 0.72, 4).y, P(pelvis, pw * 0.4, 20).x, P(pelvis, pw * 0.4, 20).y, 13, shade(L.sash, 0.85));
  } else {
    const ec = P(chest, 0, 22);
    ctx.beginPath(); ctx.arc(ec.x, ec.y, 10, 0, Math.PI * 2);
    ctx.fillStyle = shade(L.trim, 1); ctx.fill();
    ctx.strokeStyle = "rgba(16,6,3,0.7)"; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.beginPath(); ctx.arc(ec.x, ec.y, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = shade(L.torsoB, 1); ctx.fill();
  }
}
function drawBeltSkirt(j, L) {
  const { pelvis, dir } = j;
  const pw = L.pelvisHalf;
  ctx.save();
  ctx.translate(pelvis.x, pelvis.y);
  ctx.rotate(Math.atan2(dir.x, -dir.y));
  // Painel traseiro
  polyPath([{ x: -pw + 2, y: 4 }, { x: -8, y: 4 }, { x: -16, y: 46 }, { x: -pw + 10, y: 40 }], shade(L.skirt, 0.7));
  // Painel frontal
  polyPath([{ x: 10, y: 4 }, { x: pw - 2, y: 4 }, { x: pw - 12, y: 48 }, { x: 20, y: 42 }], shade(L.skirt, 0.92));
  // Aba central
  polyPath([{ x: -13, y: 5 }, { x: 15, y: 5 }, { x: 9, y: 54 }, { x: 0, y: 66 }, { x: -10, y: 54 }], shade(L.skirt, 1.08));
  ctx.strokeStyle = shade(L.trim, 0.95); ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-11, 56); ctx.lineTo(0, 63); ctx.lineTo(9, 56); ctx.stroke();
  // Cinto
  ctx.fillStyle = shade(L.belt, 1);
  ctx.fillRect(-pw - 4, -12, (pw + 4) * 2, 20);
  ctx.strokeStyle = "rgba(16,6,3,0.75)"; ctx.lineWidth = 3; ctx.strokeRect(-pw - 4, -12, (pw + 4) * 2, 20);
  ctx.beginPath(); ctx.arc(0, -2, 9.5, 0, Math.PI * 2);
  ctx.fillStyle = shade(L.trim, 1); ctx.fill();
  ctx.strokeStyle = "rgba(16,6,3,0.75)"; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -2, 4, 0, Math.PI * 2);
  ctx.fillStyle = shade(L.belt, 1); ctx.fill();
  ctx.restore();
}
function drawPauldron(j, L, front) {
  const sh = front ? j.shF : j.shB;
  const dk = front ? 1 : 0.62;
  const r = L.armW * 1.0 * (L.pauldron || 1) * (front ? 1 : 0.8);
  ctx.beginPath(); ctx.arc(sh.x, sh.y - r * 0.38, r, 0, Math.PI * 2);
  ctx.fillStyle = shade(L.sleeve, dk); ctx.fill();
  ctx.strokeStyle = "rgba(16,6,3,0.75)"; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.arc(sh.x, sh.y - r * 0.38, r * 0.72, Math.PI * 1.05, Math.PI * 1.95);
  ctx.strokeStyle = shade(L.trim, dk); ctx.lineWidth = 4; ctx.stroke();
}
function drawHead(j, L, pose) {
  const hs = L.headScale || 1;
  ctx.save();
  ctx.translate(j.head.x, j.head.y);
  ctx.rotate(pose.headRot);
  ctx.scale(hs, hs);
  if (L.head === "lion") {
    // Juba em camadas
    for (const [rad, col, cx] of [[68, "#8a5a22", -6], [56, "#b57f34", -2]]) {
      ctx.beginPath();
      for (let i = 0; i <= 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        const rr = rad * (i % 2 === 0 ? 1 : 0.82);
        const x = cx + Math.cos(a) * rr, y = 2 + Math.sin(a) * rr * 0.96;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath(); ctx.fillStyle = col; ctx.fill();
      ctx.strokeStyle = "rgba(40,20,2,0.6)"; ctx.lineWidth = 3; ctx.stroke();
    }
    ell(12, -4, 40, 42, L.skin);
    ell(-36, -25, 10, 10, L.furDark);
    ell(39, 13, 30, 21, "#eccc8f");
    ell(58, 4, 11, 8, "#6e3428");
    linePath([{ x: 6, y: -30 }, { x: 40, y: -21 }], "#5f3d14", 7);
    ell(27, -13, 8, 5.5, "#1c0f04");
    ctx.beginPath(); ctx.arc(30, -15, 2, 0, Math.PI * 2); ctx.fillStyle = "#fff"; ctx.fill();
    linePath([{ x: 24, y: 23 }, { x: 55, y: 15 }], "#4a2c10", 3.5);
    polyPath([{ x: 42, y: 16 }, { x: 51, y: 15 }, { x: 46, y: 28 }], "#f5eedd", 2);
    for (const [x, y] of [[46, 8], [53, 11], [48, 14]]) {
      ctx.beginPath(); ctx.arc(x, y, 1.7, 0, Math.PI * 2); ctx.fillStyle = "rgba(74,44,16,0.7)"; ctx.fill();
    }
  } else if (L.head === "wolf") {
    polyPath([{ x: -26, y: -24 }, { x: -30, y: -56 }, { x: -8, y: -36 }], shade(L.fur, 0.8));
    polyPath([{ x: -2, y: -32 }, { x: 5, y: -66 }, { x: 23, y: -34 }], L.fur);
    polyPath([{ x: 3, y: -38 }, { x: 7, y: -56 }, { x: 17, y: -37 }], "#c8cfdd", 0);
    polyPath([{ x: -28, y: 6 }, { x: -46, y: 15 }, { x: -30, y: 19 }, { x: -44, y: 28 }, { x: -22, y: 27 }], shade(L.fur, 0.85));
    polyPath([
      { x: -30, y: -28 }, { x: -2, y: -40 }, { x: 28, y: -30 }, { x: 58, y: -8 },
      { x: 55, y: 4 }, { x: 38, y: 10 }, { x: 44, y: 21 }, { x: 16, y: 23 },
      { x: -8, y: 28 }, { x: -26, y: 16 }, { x: -36, y: 0 },
    ], L.fur);
    polyPath([{ x: 14, y: 20 }, { x: 42, y: 19 }, { x: 52, y: 6 }, { x: 28, y: 3 }], shade(L.fur, 1.3), 0);
    linePath([{ x: 1, y: -27 }, { x: 29, y: -20 }], shade(L.fur, 0.6), 6);
    ell(16, -16, 8, 5, "#f2b33d");
    ell(19, -16, 3.2, 3.6, "#14100a", 0);
    ell(57, -4, 10, 8, "#101216");
    ctx.beginPath(); ctx.arc(60, -7, 2.2, 0, Math.PI * 2); ctx.fillStyle = "#9fb2cc"; ctx.fill();
    linePath([{ x: 14, y: 14 }, { x: 50, y: 6 }], "#20242e", 3.5);
    polyPath([{ x: 36, y: 9 }, { x: 45, y: 7 }, { x: 40, y: 21 }], "#f5eedd", 2);
    linePath([{ x: 56, y: 3 }, { x: 52, y: 10 }], "#20242e", 2.5);
  } else if (L.head === "tiger") {
    ell(-22, -32, 13, 13, shade(L.fur, 0.85));
    ell(-22, -32, 7, 7, "#2a1a0e");
    ell(16, -40, 12, 12, L.fur);
    ell(16, -40, 6.5, 6.5, "#2a1a0e");
    ctx.beginPath(); ctx.arc(19, -43, 2.4, 0, Math.PI * 2); ctx.fillStyle = "#fff2da"; ctx.fill();
    ell(2, -4, 44, 42, L.fur);
    ell(28, 10, 32, 25, "#f3e2c8");
    for (const [x1, y1, x2, y2] of [[-6, -40, -2, -24], [8, -44, 12, -28], [22, -40, 24, -26], [34, -16, 28, -3], [42, -9, 35, 3], [-34, -16, -20, -10], [-36, 2, -22, 4]]) {
      linePath([{ x: x1, y: y1 }, { x: x2, y: y2 }], "#33200f", 5.5);
    }
    linePath([{ x: 6, y: -24 }, { x: 32, y: -19 }], "#33200f", 6);
    ell(20, -12, 8, 5.5, "#d98a1f");
    ell(21, -12, 2.4, 4.2, "#14100a", 0);
    ctx.beginPath(); ctx.arc(23, -14, 1.8, 0, Math.PI * 2); ctx.fillStyle = "#fff"; ctx.fill();
    ell(56, 0, 11, 8, "#b0524f");
    linePath([{ x: 55, y: 8 }, { x: 53, y: 16 }], "#7a3b2e", 3);
    linePath([{ x: 30, y: 21 }, { x: 54, y: 16 }], "#7a3b2e", 3.5);
    polyPath([{ x: 42, y: 17 }, { x: 50, y: 16 }, { x: 45, y: 28 }], "#f5eedd", 2);
    ctx.strokeStyle = "rgba(255,255,255,0.8)"; ctx.lineWidth = 2;
    for (const [x1, y1, x2, y2] of [[48, 8, 76, -3], [50, 12, 78, 10], [48, 16, 74, 21]]) {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
  } else { // gorila
    ell(0, 0, 48, 50, "#3a2f2b");
    ell(-15, -4, 11, 12, "#463631");
    ell(-15, -4, 6, 6.5, "#2b211c");
    ell(16, 4, 36, 40, "#7a5f4e");
    ell(24, -16, 32, 12, "#2b211c", -0.1);
    ell(12, -4, 5, 4, "#0d0906", 0);
    ell(32, -6, 7, 5, "#0d0906", 0);
    ctx.beginPath(); ctx.arc(34, -8, 1.8, 0, Math.PI * 2); ctx.fillStyle = "#e8dcc8"; ctx.fill();
    polyPath([{ x: 34, y: -12 }, { x: 48, y: 2 }, { x: 50, y: 12 }, { x: 40, y: 14 }, { x: 36, y: 2 }], "#4c3a31");
    ell(46, 13, 6, 4, "#17100c", 0);
    ell(36, 15, 5, 3.5, "#17100c", 0);
    ell(24, 24, 32, 20, "#6b5244");
    ell(16, 33, 24, 12, "#5f473a");
    linePath([{ x: 2, y: 28 }, { x: 43, y: 24 }], "#17100c", 4);
    polyPath([{ x: 30, y: 25 }, { x: 40, y: 24 }, { x: 40, y: 29 }, { x: 31, y: 30 }], "#d8cdbd", 1.5);
    ctx.strokeStyle = "rgba(20,12,8,0.7)"; ctx.lineWidth = 3.5; ctx.lineCap = "round";
    for (const [x1, y1, x2, y2] of [[-28, -34, -14, -44], [-2, -44, 12, -50], [22, -42, 34, -46]]) {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
  }
  ctx.restore();
}
function drawFighterBody(f, pose) {
  const L = f.look;
  const j = computeJoints(pose, L);
  // Rastro fantasma do golpe (sensação de velocidade)
  if ((f.state === "punch" || f.state === "kick" || f.state === "special") && f.stateT > 0) {
    const dur = stateDur(f), p = f.stateT / dur;
    if (p > 0.16 && p < 0.82) {
      const gj = computeJoints(sampleTrack(TRACKS[f.state], Math.max(0, p - 0.17)), L);
      ctx.save(); ctx.globalAlpha = 0.16;
      if (f.state === "kick") drawLeg(gj, true, L, true);
      else drawArm(gj, true, L, true);
      ctx.restore();
    }
  }
  drawTailAndScarf(j, L, f);
  drawLeg(j, false, L, false);          // perna de trás
  drawArm(j, false, L, false);          // braço de trás
  drawTorso(j, L);
  drawPauldron(j, L, false);
  drawPauldron(j, L, true);
  drawLeg(j, true, L, false);           // perna da frente
  drawBeltSkirt(j, L);
  // Pescoço
  const neckPt = { x: j.head.x - j.dir.x * 23, y: j.head.y - j.dir.y * 23 };
  drawSeg(j.top.x, j.top.y, neckPt.x, neckPt.y, 27 * (L.head === "gorilla" ? 1.35 : 1), shade(L.furDark, 0.95));
  drawHead(j, L, pose);
  drawArm(j, true, L, false);           // braço da frente (por cima da ombreira)
}
function drawFighter(f) {
  const w = f.dispW, h = f.dispH;
  // Sombra no chão
  const airH = Math.max(0, GROUND_Y - f.y);
  const shScale = Math.max(0.45, 1 - airH / 520);
  ctx.save();
  ctx.globalAlpha = 0.45 * shScale;
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.ellipse(f.x, GROUND_Y + 14, w * 0.36 * shScale, 13 * shScale, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.restore();

  ctx.save();
  ctx.translate(f.x, f.y);
  if (f.state === "ko") {
    const k = f.deadRot * f.deadRot;
    ctx.rotate(-f.facing * k * 1.42);
    ctx.translate(0, -k * 8);
  }
  const filter = [];
  if (f.flash > 0.02) filter.push("brightness(2.2) saturate(0.4)");
  if (f.boss) filter.push("hue-rotate(255deg) saturate(0.95) brightness(0.85) contrast(1.15)");
  if (f.blocking && f.state !== "ko") filter.push("brightness(1.12)");
  if (filter.length) ctx.filter = filter.join(" ");
  const s = f.dispH / 400;
  ctx.scale(f.facing * s, s);
  // Pequeno avanço do corpo no golpe (espaço local: frente = +x)
  let lx = 0;
  if (f.state === "punch" || f.state === "kick" || f.state === "special") {
    const p = Math.min(1, f.stateT / stateDur(f));
    lx = Math.sin(p * Math.PI) * (f.state === "kick" ? 9 : 12);
  }
  ctx.translate(lx, 0);
  drawFighterBody(f, getPose(f));
  ctx.restore();

  // Escudo de defesa
  if (f.blocking && f.state !== "ko") {
    ctx.save();
    ctx.strokeStyle = "rgba(130,190,255,0.85)"; ctx.lineWidth = 5;
    ctx.shadowColor = "#6ab0ff"; ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(f.x + f.facing * w * 0.30, f.y - h * 0.62, h * 0.38, f.facing > 0 ? -1.25 : Math.PI - 1.25, f.facing > 0 ? 1.25 : Math.PI + 1.25);
    ctx.stroke(); ctx.restore();
  }
  // Brilho do especial pronto (jogador)
  if (f === player && f.energy >= SPECIAL_COST && phase === "fight") {
    ctx.save();
    ctx.globalAlpha = 0.35 + Math.sin(timeNow * 9) * 0.2;
    ctx.fillStyle = "#ffd76a";
    ctx.beginPath(); ctx.ellipse(f.x, f.y + 8, w * 0.42, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function draw() {
  ctx.save();
  if (shake > 0) ctx.translate((Math.random() - 0.5) * shake * 2, (Math.random() - 0.5) * shake * 2);
  if (player && enemy) {
    const midX = (player.x + enemy.x) / 2;
    const panX = Math.max(-70, Math.min(70, (midX - W / 2) * 0.25));
    ctx.translate(W / 2, H / 2); ctx.scale(camZoom, camZoom); ctx.translate(-W / 2 - panX, -H / 2);
  }
  // Cenário
  if (arenaImg.complete && arenaImg.naturalWidth) ctx.drawImage(arenaImg, 0, 0, W, H);
  else { ctx.fillStyle = "#1a0a0c"; ctx.fillRect(0, 0, W, H); }
  // Vinheta + escurecimento inferior (dá contraste à luta)
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "rgba(0,0,0,0.28)"); grad.addColorStop(0.55, "rgba(0,0,0,0)"); grad.addColorStop(1, "rgba(0,0,0,0.38)");
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);

  if (player && enemy) { drawFighter(player); drawFighter(enemy); }

  // Projéteis
  for (const pr of projectiles) {
    ctx.save();
    ctx.shadowColor = pr.color; ctx.shadowBlur = 26;
    const g = ctx.createRadialGradient(pr.x, pr.y, 2, pr.x, pr.y, pr.r);
    g.addColorStop(0, "#ffffff"); g.addColorStop(0.35, pr.color); g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r * (1 + Math.sin(pr.t * 22) * 0.15), 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // Anéis de choque
  for (const r of rings) {
    ctx.save(); ctx.globalAlpha = 1 - r.t / r.life;
    ctx.strokeStyle = r.color; ctx.lineWidth = 7 * (1 - r.t / r.life) + 1;
    ctx.shadowColor = r.color; ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }
  // Partículas
  for (const p of particles) {
    ctx.save(); ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    if (p.kind === "spark") {
      ctx.strokeStyle = p.color; ctx.lineWidth = p.size * 0.7;
      ctx.shadowColor = p.color; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); ctx.stroke();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  // Textos flutuantes
  ctx.textAlign = "center";
  for (const t of floatTexts) {
    ctx.save(); ctx.globalAlpha = Math.max(0, 1 - t.t / t.life);
    ctx.font = `italic ${t.size}px "Arial Black", Arial, sans-serif`;
    ctx.lineWidth = 5; ctx.strokeStyle = "#000"; ctx.strokeText(t.text, t.x, t.y);
    ctx.fillStyle = t.color; ctx.fillText(t.text, t.x, t.y);
    ctx.restore();
  }
  ctx.restore();
}

/* ---------- HUD ---------- */
function updateHUD() {
  if (!player || !enemy) return;
  const pp = (player.hp / player.maxHp) * 100, pe = (enemy.hp / enemy.maxHp) * 100;
  $("hp-p").style.width = pp + "%"; $("hp-e").style.width = pe + "%";
  $("ghost-p").style.width = pp + "%"; $("ghost-e").style.width = pe + "%";
  $("hp-p").classList.toggle("low", pp < 28); $("hp-e").classList.toggle("low", pe < 28);
  $("en-p").style.width = player.energy + "%"; $("en-e").style.width = enemy.energy + "%";
  $("en-p").classList.toggle("ready", player.energy >= SPECIAL_COST);
  $("en-e").classList.toggle("ready", enemy.energy >= SPECIAL_COST);
  $("btn-special").classList.toggle("ready", player.energy >= SPECIAL_COST);
  $("special-ready").style.display = (player.energy >= SPECIAL_COST && phase === "fight") ? "block" : "none";
  const t = Math.max(0, Math.ceil(matchTimer));
  $("timer").textContent = t;
  $("timer").classList.toggle("danger", t <= 10);
  setPips("pips-p", roundsWon.p); setPips("pips-e", roundsWon.e);
}
function setPips(id, won) {
  const kids = $(id).children;
  for (let i = 0; i < kids.length; i++) kids[i].classList.toggle("won", i < won);
}
function announce(text, dur) {
  const el = $("announcer");
  el.textContent = text; el.style.opacity = "1";
  el.getAnimations().forEach((a) => a.cancel());
  el.animate(
    [{ transform: "scale(2.4)", opacity: 0 }, { transform: "scale(1)", opacity: 1, offset: 0.35 }, { transform: "scale(0.96)", opacity: 1, offset: 0.8 }, { transform: "scale(0.96)", opacity: 0 }],
    { duration: (dur || 1) * 1000, easing: "ease-out", fill: "forwards" });
}

/* ---------- Fluxo da luta ---------- */
function startMatch() {
  ladder = buildLadder(selectedId);
  ladderIndex = 0;
  matchStats = { hits: 0, maxCombo: 0 };
  startFight();
}
function startFight() {
  const entry = ladder[ladderIndex];
  const diff = ladderIndex;
  player = makeFighter(selectedId, 330, 1, false, 0);
  enemy = makeFighter(entry.id, 950, -1, entry.boss, diff);
  $("name-p").textContent = player.name;
  $("name-e").textContent = enemy.name + (entry.boss ? " 👑" : "");
  roundsWon = { p: 0, e: 0 };
  roundNum = 1;
  beginRound();
  lockLandscape();
  showScreen("fight");
  hidePause();
}
function beginRound() {
  for (const f of [player, enemy]) {
    f.hp = f.maxHp; f.energy = roundNum === 1 ? 20 : Math.max(20, f.energy);
    f.state = "idle"; f.stateT = 0; f.deadRot = 0; f.vy = 0; f.grounded = true; f.blocking = false;
  }
  player.x = 330; player.facing = 1; player.y = GROUND_Y;
  enemy.x = 950; enemy.facing = -1; enemy.y = GROUND_Y;
  projectiles = []; particles = []; floatTexts = []; rings = [];
  combo = { count: 0, timer: 0, lastBy: null };
  $("combo").style.opacity = "0";
  matchTimer = 99; timeScale = 1; shake = 0; winnerSide = null;
  ai = { think: 0.5, intent: "approach" };
  phase = "intro"; phaseT = 1.35;
  announce("ROUND " + roundNum, 1.25);
  Snd.bell();
}
function endRound(winner) {
  winnerSide = winner;
  phase = "roundEnd"; phaseT = 2.3; timeScale = 0.3;
  const loser = winner === "p" ? enemy : player;
  const winF = winner === "p" ? player : enemy;
  loser.state = "ko"; loser.stateT = 0; loser.blocking = false;
  if (winF.state !== "ko") { winF.state = "win"; winF.stateT = 0; }
  announce("K.O.!", 1.5);
  Snd.ko(); Snd.roar();
  shake = 14;
  shockRing(loser.x, loser.y - loser.dispH * 0.5, "#ffd76a");
  if (winner === "p") roundsWon.p++; else roundsWon.e++;
  updateHUD();
}
function doFinisher() {
  if (!player || player.state === "ko") return;
  phase = "finisher"; phaseT = 2.1;
  $("btn-fatality").classList.add("hidden");
  player.state = "special"; player.stateT = 0; player.spawned = true;
  enemy.vy = -760; enemy.grounded = false;
  announce("ANIMALITY!", 1.9);
  Snd.roar(); Snd.specialCast();
  shake = 16;
  shockRing(enemy.x, enemy.y - 160, "#ff5533");
  shockRing(player.x, player.y - 200, "#ffb347");
  sparks(enemy.x, enemy.y - 200, "#ff7a2a", 30, 520);
  floatText(enemy.x, enemy.y - enemy.dispH - 40, "💥 FINAL SELVAGEM!", "#ffd76a", 34);
}
function afterRound() {
  $("btn-fatality").classList.add("hidden");
  timeScale = 1;
  if (roundsWon.p >= 2) { advanceLadder(); return; }
  if (roundsWon.e >= 2) { gameOver(false); return; }
  roundNum++;
  beginRound();
}
function advanceLadder() {
  const wasBoss = ladder[ladderIndex].boss;
  if (wasBoss) { champion(); return; }
  ladderIndex++;
  const next = ladder[ladderIndex];
  player.energy = 40;
  startFightKeepPlayer();
  announce(next.boss ? "👑 CHEFE FINAL!" : "PRÓXIMO RIVAL!", 1.4);
}
function startFightKeepPlayer() {
  // Nova luta da escadinha mantendo a energia acumulada do jogador
  const keepEnergy = player.energy;
  startFight();
  player.energy = Math.max(keepEnergy, 40);
}
function champion() {
  phase = "matchEnd";
  const f = FIGHTERS[selectedId];
  localStorage.setItem("ma-champion", selectedId);
  refreshChampionBadge();
  $("end-emoji").textContent = "🏆";
  $("end-title").textContent = "CAMPEÃO DA SELVA!";
  $("end-text").innerHTML =
    `<b>${f.name}</b>, o ${f.animal} ${f.title}, dominou a arena e derrotou até o Chefe Sombrio!<br>` +
    `Golpes conectados: <b>${matchStats.hits}</b> • Maior combo: <b>${matchStats.maxCombo} hits</b>`;
  setTimeout(() => showScreen("end"), 1400);
}
function gameOver(wasChampionPath) {
  phase = "matchEnd";
  $("end-emoji").textContent = "💀";
  $("end-title").textContent = "DERROTA...";
  $("end-text").innerHTML =
    `${enemy.name} venceu a luta.<br>A selva não perdoa os fracos — treine, guarde energia para o especial e tente de novo!`;
  setTimeout(() => showScreen("end"), 1400);
}
function refreshChampionBadge() {
  const champ = localStorage.getItem("ma-champion");
  const badge = $("champion-badge");
  if (champ && FIGHTERS[champ]) { badge.querySelector("span").textContent = FIGHTERS[champ].name; badge.classList.remove("hidden"); }
  else badge.classList.add("hidden");
}

/* ---------- Loop principal ---------- */
let lastTs = 0;
function loop(ts) {
  requestAnimationFrame(loop);
  if (screen !== "fight" || !player || !enemy) return;
  const rawDt = Math.min(0.033, lastTs ? (ts - lastTs) / 1000 : 0.016);
  lastTs = ts;
  if (screen === "fight" && phase === "fight" && !paused && window.innerHeight > window.innerWidth + 40) togglePause(true);
  if (paused) { draw(); return; }
  let dt = rawDt * timeScale;
  if (hitstop > 0) { hitstop -= rawDt; dt = 0; }
  timeNow += dt;

  // Cronômetro e fases
  if (phase === "intro") {
    phaseT -= rawDt;
    // lutadores "entram" andando para o centro
    player.x += (560 - player.x) * rawDt * 2.2;
    enemy.x += (720 - enemy.x) * rawDt * 2.2;
    if (phaseT <= 0) { phase = "fightcall"; phaseT = 0.75; announce("FIGHT!", 0.7); Snd.roar(); }
  } else if (phase === "fightcall") {
    phaseT -= rawDt;
    if (phaseT <= 0) phase = "fight";
  } else if (phase === "fight") {
    matchTimer -= rawDt;
    if (matchTimer <= 0) {
      matchTimer = 0;
      const pp = player.hp / player.maxHp, pe = enemy.hp / enemy.maxHp;
      endRound(pp === pe ? "p" : pp > pe ? "p" : "e");
    } else if (player.hp <= 0 || enemy.hp <= 0) {
      endRound(enemy.hp <= 0 ? "p" : "e");
    }
  } else if (phase === "roundEnd") {
    phaseT -= rawDt;
    timeScale = Math.min(1, timeScale + rawDt * 0.5);
    if (phaseT <= 0) {
      if (winnerSide === "p") {
        // Round vencido pelo jogador: oferece a finalização (toque ou aguarde)
        phase = "finishPrompt"; phaseT = 5;
        $("btn-fatality").classList.remove("hidden");
      } else {
        afterRound();
      }
    }
  } else if (phase === "finishPrompt") {
    phaseT -= rawDt;
    if (phaseT <= 0) afterRound();
  } else if (phase === "finisher") {
    phaseT -= rawDt;
    if (phaseT <= 0) afterRound();
  }

  { // Câmera: aproxima quando os lutadores se aproximam
    const distC = Math.abs(player.x - enemy.x);
    const targetZ = 1 + clamp01((560 - distC) / 560) * 0.08 + (phase === "finishPrompt" || phase === "finisher" ? 0.04 : 0);
    camZoom += (targetZ - camZoom) * Math.min(1, rawDt * 4);
  }
  // IA + lutadores (não atualiza IA fora da fase de luta)
  if (phase === "fight") updateAI(dt);
  else enemy.blocking = false;
  updateFighter(player, enemy, dt);
  updateFighter(enemy, player, dt);
  separateFighters(player, enemy);
  if (phase === "fight") updateProjectiles(dt);
  else if (phase === "finisher") { /* projéteis congelam na finalização */ }
  updateFx(dt);
  updateHUD();
  draw();
}

/* ---------- Travar tela DEITADA (paisagem) ---------- */
function lockLandscape() {
  try {
    const SO = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.ScreenOrientation;
    if (SO && SO.lock) { const r = SO.lock({ orientation: "landscape" }); if (r && r.catch) r.catch(() => {}); }
  } catch (e) { /* sem plugin (navegador) */ }
  try {
    const so = window.screen && window.screen.orientation;
    if (document.documentElement.requestFullscreen && so && so.lock) {
      const thenLock = () => { const lp = so.lock("landscape"); if (lp && lp.catch) lp.catch(() => {}); };
      const p = document.documentElement.requestFullscreen();
      if (p && p.then) p.then(thenLock).catch(() => {}); else thenLock();
    }
  } catch (e) { /* navegador não permite */ }
}
function unlockLandscape() {
  try {
    const SO = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.ScreenOrientation;
    if (SO && SO.unlock) { const r = SO.unlock(); if (r && r.catch) r.catch(() => {}); }
  } catch (e) { /* */ }
  try {
    if (document.fullscreenElement && document.exitFullscreen) {
      const p = document.exitFullscreen(); if (p && p.catch) p.catch(() => {});
    }
  } catch (e) { /* */ }
}

/* ---------- Canvas responsivo ---------- */
function fitCanvas() {
  const stage = $("stage");
  const availW = stage.clientWidth, availH = stage.clientHeight;
  if (!availW || !availH) return;
  const scale = Math.min(availW / W, availH / H);
  const cw = Math.floor(W * scale), ch = Math.floor(H * scale);
  canvas.style.width = cw + "px";
  canvas.style.height = ch + "px";
  // HUD e avisos acompanham o tamanho do canvas
  const hud = $("hud");
  hud.style.width = cw + "px"; hud.style.left = "auto";
  hud.style.right = "auto"; hud.style.marginLeft = "0";
  hud.style.position = "absolute";
  hud.style.left = ((availW - cw) / 2) + "px";
  hud.style.top = "8px";
}
window.addEventListener("resize", fitCanvas);
window.addEventListener("orientationchange", () => setTimeout(fitCanvas, 120));

/* ---------- Entradas: teclado ---------- */
window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
  if (keysDown[k]) return;
  keysDown[k] = true;
  Snd.ensure();
  if (screen !== "fight") return;
  if (k === "p" || k === "escape") { togglePause(); return; }
  if (paused) return;
  if (k === "a" || k === "arrowleft") input.left = true;
  if (k === "d" || k === "arrowright") input.right = true;
  if (k === "s" || k === "arrowdown") input.block = true;
  if (k === "w" || k === "arrowup" || k === " ") tryJump(player);
  if (k === "j") tryAttack(player, "punch");
  if (k === "k") tryAttack(player, "kick");
  if (k === "l") tryAttack(player, "special");
});
window.addEventListener("keyup", (e) => {
  const k = e.key.toLowerCase();
  keysDown[k] = false;
  if (k === "a" || k === "arrowleft") input.left = false;
  if (k === "d" || k === "arrowright") input.right = false;
  if (k === "s" || k === "arrowdown") input.block = false;
});

/* ---------- Entradas: botões touch ---------- */
function bindHold(id, onDown, onUp) {
  const el = $(id);
  const down = (e) => { e.preventDefault(); Snd.ensure(); el.classList.add("pressed"); onDown && onDown(); };
  const up = (e) => { e.preventDefault(); el.classList.remove("pressed"); onUp && onUp(); };
  el.addEventListener("pointerdown", down);
  el.addEventListener("pointerup", up);
  el.addEventListener("pointerleave", up);
  el.addEventListener("pointercancel", up);
  el.addEventListener("contextmenu", (e) => e.preventDefault());
}
bindHold("btn-left", () => { input.left = true; }, () => { input.left = false; });
bindHold("btn-right", () => { input.right = true; }, () => { input.right = false; });
bindHold("btn-block", () => { input.block = true; }, () => { input.block = false; });
bindHold("btn-jump", () => { if (!paused) tryJump(player); });
bindHold("btn-punch", () => { if (!paused) tryAttack(player, "punch"); });
bindHold("btn-kick", () => { if (!paused) tryAttack(player, "kick"); });
bindHold("btn-special", () => { if (!paused) tryAttack(player, "special"); });

/* ---------- Pausa ---------- */
function togglePause(force) {
  if (screen !== "fight") return;
  paused = typeof force === "boolean" ? force : !paused;
  $("pause-overlay").classList.toggle("hidden", !paused);
  if (paused) { input = freshInput(); enemy.blocking = false; }
}
function hidePause() { paused = false; $("pause-overlay").classList.add("hidden"); }

/* ---------- Botões de UI ---------- */
$("btn-play").addEventListener("click", () => { Snd.ensure(); Snd.click(); buildSelectGrid(); showScreen("select"); });
$("btn-howto").addEventListener("click", () => { Snd.click(); showScreen("howto"); });
$("btn-howto-back").addEventListener("click", () => { Snd.click(); showScreen("menu"); });
$("btn-select-back").addEventListener("click", () => { Snd.click(); showScreen("menu"); });
$("btn-sound").addEventListener("click", () => {
  Snd.muted = !Snd.muted;
  localStorage.setItem("ma-muted", Snd.muted ? "1" : "0");
  updateSoundBtn(); if (!Snd.muted) Snd.click();
});
$("btn-fight").addEventListener("click", () => {
  Snd.ensure(); Snd.click();
  if (!selectedId) return;
  startMatch();
});
$("btn-pause").addEventListener("click", () => { Snd.click(); togglePause(); });
$("btn-resume").addEventListener("click", () => { Snd.click(); togglePause(false); });
$("btn-restart").addEventListener("click", () => { Snd.click(); hidePause(); startFightKeepPlayer(); });
$("btn-quit").addEventListener("click", () => { Snd.click(); hidePause(); phase = "idle"; showScreen("menu"); });
$("btn-fatality").addEventListener("click", () => { if (phase === "finishPrompt") doFinisher(); });
$("btn-again").addEventListener("click", () => { Snd.click(); startMatch(); });
$("btn-change").addEventListener("click", () => { Snd.click(); buildSelectGrid(); showScreen("select"); });
$("btn-end-menu").addEventListener("click", () => { Snd.click(); showScreen("menu"); });
document.addEventListener("pointerdown", () => Snd.ensure(), { once: true });
canvas.addEventListener("contextmenu", (e) => e.preventDefault());

/* ---------- Início ---------- */
buildSelectGrid();
refreshChampionBadge();
requestAnimationFrame(loop);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => fitCanvas());
