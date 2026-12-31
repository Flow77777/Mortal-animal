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
  if (st === "hit") { if (f.stateT >= stateDur(f)) cancelToIdle(f); return; }

  // Ataques: resolve o golpe no meio da animação
  if (st === "punch" || st === "kick" || st === "special") {
    const dur = stateDur(f), p = f.stateT / dur;
    if (st === "special" && !f.spawned && p >= 0.45) { f.spawned = true; fireProjectile(f); }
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
function drawFighter(f) {
  const img = f.img;
  const ready = img.complete && img.naturalWidth > 0;
  const w = f.dispW, h = f.dispH;
  const bob = f.state === "idle" && f.grounded ? Math.sin(timeNow * 4.2 + f.phase) * 5 : 0;
  const airBob = !f.grounded ? 0 : bob;

  // Sombra
  const airH = Math.max(0, GROUND_Y - f.y);
  const shScale = Math.max(0.45, 1 - airH / 520);
  ctx.save();
  ctx.globalAlpha = 0.45 * shScale;
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.ellipse(f.x, GROUND_Y + 14, w * 0.36 * shScale, 13 * shScale, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.restore();

  ctx.save();
  ctx.translate(f.x, f.y - airBob);

  // Animações por estado
  let rot = 0, lunge = 0, sx = 1, sy = 1;
  if (f.state === "ko") {
    const k = f.deadRot * f.deadRot;
    rot = -f.facing * k * 1.42;
    ctx.translate(0, -k * 10);
  } else if (f.state === "punch") {
    const p = Math.min(1, f.stateT / 0.30);
    lunge = Math.sin(p * Math.PI) * 42; rot = f.facing * Math.sin(p * Math.PI) * 0.07; sx = 1 + Math.sin(p * Math.PI) * 0.05;
  } else if (f.state === "kick") {
    const p = Math.min(1, f.stateT / 0.48);
    lunge = Math.sin(p * Math.PI) * 34; rot = -f.facing * Math.sin(p * Math.PI) * 0.10; sy = 1 - Math.sin(p * Math.PI) * 0.04;
  } else if (f.state === "special") {
    const p = Math.min(1, f.stateT / 0.55);
    lunge = p < 0.45 ? -Math.sin(p / 0.45 * Math.PI * 0.5) * 20 : Math.sin((p - 0.45) / 0.55 * Math.PI) * 34;
    rot = f.facing * (p < 0.45 ? -0.06 : 0.09);
  } else if (f.state === "hit") {
    const p = Math.min(1, f.stateT / 0.26);
    lunge = -Math.sin(p * Math.PI) * 18; rot = -f.facing * Math.sin(p * Math.PI) * 0.09;
  } else if (f.state === "win") {
    sy = 1 + Math.abs(Math.sin(timeNow * 6 + f.phase)) * 0.045;
  } else if (f.blocking) {
    rot = f.facing * 0.05;
  } else if (!f.grounded) {
    rot = f.facing * 0.10;
  }

  ctx.rotate(rot);
  ctx.translate(lunge, 0);
  ctx.scale(f.facing * sx, sy);

  const filter = [];
  if (f.flash > 0.02) filter.push("brightness(2.2) saturate(0.4)");
  if (f.boss) filter.push("hue-rotate(125deg) contrast(1.12) brightness(0.92)");
  if (f.blocking) filter.push("brightness(1.15)");
  if (filter.length) ctx.filter = filter.join(" ");

  if (ready) {
    ctx.drawImage(img, -w / 2, -h, w, h);
  } else {
    ctx.fillStyle = f.def.color; ctx.fillRect(-w / 2, -h, w, h);
  }
  ctx.filter = "none";
  ctx.restore();

  // Escudo de defesa
  if (f.blocking && f.state !== "ko") {
    ctx.save();
    ctx.strokeStyle = "rgba(130,190,255,0.85)"; ctx.lineWidth = 5;
    ctx.shadowColor = "#6ab0ff"; ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(f.x + f.facing * w * 0.30, f.y - h * 0.52, h * 0.36, f.facing > 0 ? -1.25 : Math.PI - 1.25, f.facing > 0 ? 1.25 : Math.PI + 1.25);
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
  if (paused) { draw(); return; }
  const dt = rawDt * timeScale;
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
