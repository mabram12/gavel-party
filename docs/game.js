"use strict";
// Gavel for the web: settle a group decision. Pass one phone around, or play on up to 5 phones with a room code.
const DECKS = [
  ["🍔", "Where to eat", "Where should we eat?", ["Pizza", "Sushi", "Burgers", "Tacos", "Thai", "Indian"]],
  ["🍿", "Movie night", "What should we watch?", ["Comedy", "Horror", "Action", "Rom-com", "Documentary", "Animated"]],
  ["💘", "Date night", "What's the date tonight?", ["Cook together", "Fancy dinner", "Mini golf", "Cinema", "Picnic", "Arcade", "Karaoke"]],
  ["🗺️", "Weekend plans", "What are we doing this weekend?", ["Beach day", "Hike", "Theme park", "Museum", "House party", "Road trip", "Lazy day in"]],
  ["🥡", "Takeout", "What are we ordering?", ["Chinese", "Pizza", "Korean BBQ", "Fried chicken", "Mexican", "Mediterranean", "Ramen", "Poke"]],
  ["🎲", "Game night", "What are we playing?", ["Board game", "Video games", "Cards", "Charades", "Trivia", "Mafia"]],
  ["✈️", "Group trip", "Where's the group trip?", ["City break", "Beach resort", "Ski trip", "Camping", "Festival", "Cruise"]],
];
const BONUS = 2, MAX_FINALISTS = 3, ROOM_MAX = 5, LOCAL_MAX = 10;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const buzz = (p) => navigator.vibrate && navigator.vibrate(p);
const $ = document.getElementById("app");
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const shuffle = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function toast(m) { let t = document.querySelector(".toast"); if (!t) { t = document.createElement("div"); t.className = "toast"; document.body.appendChild(t); } t.textContent = m; t.classList.add("on"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("on"), 2200); }

// ---------- mini-game timers (cleared whenever the screen changes) ----------
let MG = null;
function stopMini() { if (MG) { MG.stop.forEach((f) => { try { f(); } catch {} }); MG = null; } }
function newMG(key) { stopMini(); MG = { key, stop: [], done: false }; const me = MG;
  me.after = (f, ms) => { const h = setTimeout(() => MG === me && f(), ms); me.stop.push(() => clearTimeout(h)); };
  me.every = (f, ms) => { const h = setInterval(() => MG === me && f(), ms); me.stop.push(() => clearInterval(h)); };
  me.frame = (f) => { let h, run = (t) => { if (MG !== me) return; if (f(t) !== false) h = requestAnimationFrame(run); }; h = requestAnimationFrame(run); me.stop.push(() => cancelAnimationFrame(h)); };
  return me; }
let AC = null; const audio = () => { try { AC ||= new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === "suspended") AC.resume(); } catch {} return AC; };
function blip(freq, dur = 0.12, type = "triangle", vol = 0.18) { const a = audio(); if (!a) return; const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(vol, a.currentTime); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + dur); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + dur); }

// ---------- the mini-games ----------
// Each play(el, r, done) draws into el, uses r() (same seed for every player in a round, so it's fair) and calls done(score) once.
const MINIS = {
  tap: { title: "Tap Frenzy", emoji: "👆", blurb: "Tap as fast as you can for 5 seconds.", play(el, r, done) {
    let n = 0, t0 = 0, on = false;
    el.innerHTML = `<div class="pad" id="pad">Tap to start</div><p class="center"><b id="tl">5.0s</b></p>`;
    const pad = el.querySelector("#pad"), tl = el.querySelector("#tl");
    pad.onpointerdown = (e) => { e.preventDefault(); if (MG.done) return;
      if (!on) { on = true; t0 = performance.now(); pad.style.background = "var(--pink)"; pad.textContent = "0";
        MG.every(() => { const l = 5 - (performance.now() - t0) / 1000; if (l <= 0) { MG.done = true; buzz(80); pad.textContent = `${n} taps!`; tl.textContent = "Time!"; done(n * 10); } else tl.textContent = l.toFixed(1) + "s"; }, 50); }
      else { n++; buzz(4); pad.textContent = n; } };
  } },
  reflex: { title: "Quick Draw", emoji: "⚡️", blurb: "Wait for green, then tap. Jump early and you score nothing.", play(el, r, done) {
    let ph = "ready", t0 = 0;
    el.innerHTML = `<div class="pad" id="pad">Tap to start</div>`; const pad = el.querySelector("#pad");
    pad.onpointerdown = (e) => { e.preventDefault(); if (MG.done) return;
      if (ph === "ready") { ph = "wait"; pad.style.background = "#bf2640"; pad.textContent = "Wait for green…"; MG.after(() => { ph = "go"; t0 = performance.now(); pad.style.background = "#4de673"; pad.style.color = "#032"; pad.textContent = "TAP!"; buzz(30); }, 1500 + r() * 3000); }
      else if (ph === "wait") { MG.done = true; stopTimersOnly(); pad.style.background = "var(--card)"; pad.textContent = "Too early!"; buzz([40, 40, 40]); done(0); }
      else if (ph === "go") { MG.done = true; const ms = Math.round(performance.now() - t0); pad.textContent = `${ms} ms`; done(Math.max(0, 1000 - ms)); } };
  } },
  hold: { title: "Hold Your Nerve", emoji: "⏱️", blurb: "Hold the button for exactly 3 seconds. The timer vanishes after 1.", play(el, r, done) {
    let t0 = 0, held = false;
    el.innerHTML = `<div class="pad" id="pad">Press and hold</div>`; const pad = el.querySelector("#pad");
    pad.onpointerdown = (e) => { e.preventDefault(); if (MG.done || held) return; held = true; t0 = performance.now(); pad.setPointerCapture?.(e.pointerId);
      pad.style.background = "var(--cyan)"; pad.style.color = "#032"; buzz(10);
      MG.every(() => { if (!MG.done) { const s = (performance.now() - t0) / 1000; pad.textContent = s < 1 ? s.toFixed(1) : "?"; } }, 50); };
    const up = () => { if (!held || MG.done) return; MG.done = true; const h = (performance.now() - t0) / 1000; pad.style.background = "var(--card)"; pad.style.color = "#fff";
      pad.textContent = `${h.toFixed(2)}s${Math.abs(h - 3) < 0.05 ? " 🎯" : ""}`; buzz(20); done(Math.max(0, Math.round(1000 - (Math.abs(h - 3) / 1.5) * 1000))); };
    pad.onpointerup = pad.onpointercancel = up; addEventListener("pointerup", up); MG.stop.push(() => removeEventListener("pointerup", up));
  } },
  trivia: { title: "Trivia Blitz", emoji: "🧠", blurb: "5 questions, 8 seconds each. Right and fast scores most.", play(el, r, done) {
    const qs = shuffle(window.TRIVIA || [], r).slice(0, 5).map((q) => ({ q: q[1], right: q[2][0], opts: shuffle(q[2], r) }));
    let i = -1, score = 0, t0 = 0, locked = false;
    const next = () => { i++; if (i >= qs.length) { MG.done = true; el.innerHTML = `<div class="pad">${score} pts</div>`; return done(score); }
      const q = qs[i]; locked = false; t0 = performance.now();
      el.innerHTML = `<p class="muted center">Question ${i + 1} of ${qs.length} · ${score} pts</p><div class="bar"><div id="qt" style="width:100%"></div></div><h2 class="center" style="min-height:3.6em">${esc(q.q)}</h2>
        ${q.opts.map((o, k) => `<button class="wide ans" data-k="${k}" style="margin:5px 0">${esc(o)}</button>`).join("")}`;
      el.querySelectorAll(".ans").forEach((b) => (b.onclick = () => answer(+b.dataset.k))); };
    const answer = (k) => { if (locked) return; locked = true; const q = qs[i], left = Math.max(0, 8 - (performance.now() - t0) / 1000), ok = k >= 0 && q.opts[k] === q.right;
      if (ok) score += 100 + Math.round((left / 8) * 100);
      el.querySelectorAll(".ans").forEach((b) => { const o = q.opts[+b.dataset.k]; if (o === q.right) b.classList.add("right"); else if (+b.dataset.k === k) b.classList.add("wrong"); });
      buzz(ok ? 15 : [40, 30, 40]); MG.after(next, 900); };
    MG.every(() => { if (i < 0 || i >= qs.length || locked) return; const l = 8 - (performance.now() - t0) / 1000, b = document.getElementById("qt"); if (b) b.style.width = Math.max(0, (l / 8) * 100) + "%"; if (l <= 0) answer(-1); }, 50);
    next();
  } },
  numbers: { title: "Number Rush", emoji: "🔢", blurb: "Tap 1 to 16 in order, fast. A wrong tap costs a second.", play(el, r, done) {
    const grid = shuffle([...Array(16)].map((_, i) => i + 1), r); let want = 1, t0 = 0, pen = 0, started = false;
    el.innerHTML = `<p class="center"><b id="nt">Tap 1 to start the clock</b></p><div class="grid16">${grid.map((n) => `<button data-n="${n}">${n}</button>`).join("")}</div>`;
    const nt = el.querySelector("#nt"), finish = (complete) => { MG.done = true; const t = (performance.now() - t0) / 1000 + pen;
      const s = complete ? Math.max(100, Math.round(1200 - t * 45)) : (want - 1) * 25; nt.textContent = complete ? `${t.toFixed(2)}s` : `Time! Reached ${want - 1}`; done(s); };
    el.querySelectorAll("[data-n]").forEach((b) => (b.onpointerdown = (e) => { e.preventDefault(); if (MG.done) return; const n = +b.dataset.n;
      if (n === want) { if (!started) { started = true; t0 = performance.now(); MG.every(() => { if (MG.done) return; const t = (performance.now() - t0) / 1000 + pen; nt.textContent = t.toFixed(1) + "s"; if (t >= 30) finish(false); }, 50); }
        b.classList.add("hit"); want++; buzz(5); blip(300 + want * 30, 0.06); if (want > 16) finish(true); }
      else if (started) { pen += 1; b.classList.add("shake"); setTimeout(() => b.classList.remove("shake"), 300); buzz([30, 20, 30]); } }));
  } },
  colors: { title: "Colour Clash", emoji: "🎨", blurb: "Tap the colour of the ink, not the word. 20 seconds.", play(el, r, done) {
    const C = [["RED", "#ff4d5e"], ["BLUE", "#4da3ff"], ["GREEN", "#45d483"], ["YELLOW", "#ffd23d"]]; let pts = 0, t0 = 0, on = false, cur;
    el.innerHTML = `<p class="center"><b id="ct">20.0s</b> · <span id="cp">0</span> pts</p><div class="pad" id="word" style="font-size:52px">Tap a colour to start</div>
      <div class="grid2">${C.map((c, k) => `<button data-k="${k}" style="background:${c[1]};color:#111">${c[0]}</button>`).join("")}</div>`;
    const W = el.querySelector("#word"), next = () => { const w = Math.floor(r() * 4); let ink = Math.floor(r() * 4); if (r() < 0.75 && ink === w) ink = (ink + 1 + Math.floor(r() * 3)) % 4; cur = ink; W.textContent = C[w][0]; W.style.color = C[ink][1]; };
    el.querySelectorAll("[data-k]").forEach((b) => (b.onpointerdown = (e) => { e.preventDefault(); if (MG.done) return;
      if (!on) { on = true; t0 = performance.now(); MG.every(() => { const l = 20 - (performance.now() - t0) / 1000; el.querySelector("#ct").textContent = Math.max(0, l).toFixed(1) + "s"; if (l <= 0 && !MG.done) { MG.done = true; W.textContent = `${pts} right`; W.style.color = "#fff"; done(pts * 50); } }, 50); next(); return; }
      if (+b.dataset.k === cur) { pts++; buzz(5); blip(660, 0.05); } else { pts = Math.max(0, pts - 1); buzz([30, 20, 30]); W.classList.add("shake"); setTimeout(() => W.classList.remove("shake"), 300); }
      el.querySelector("#cp").textContent = pts; next(); }));
  } },
  beat: { title: "Beat Drop", emoji: "🥁", blurb: "Tap each lane as the notes hit the line. Sound on!", play(el, r, done) {
    const LANES = 3, BPM = 120, beat = 60 / BPM, lead = 2, fall = 1.4, notes = [];
    for (let t = 0; t < 28; t++) if (r() < 0.55 || t % 4 === 0) notes.push({ t: lead + t * beat / 2, lane: Math.floor(r() * LANES), hit: null });
    const end = lead + 14 * beat + 1.2;
    el.innerHTML = `<p class="center"><b id="bs">0</b> pts · <span id="bj"></span></p><canvas id="cv" class="beatcv"></canvas><p class="muted center" id="bh">Tap to start</p>`;
    const cv = el.querySelector("#cv"), ctx = cv.getContext("2d"), dpr = devicePixelRatio || 1; let W, H, t0 = null, score = 0, beatN = -1, judge = "", jt = 0;
    const size = () => { W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }; size();
    const now = () => (performance.now() - t0) / 1000, hitY = () => H * 0.82, col = ["#ff5c8c", "#ffc43d", "#59dbff"], notesF = [523, 659, 784];
    cv.onpointerdown = (e) => { e.preventDefault(); if (MG.done) return; audio();
      if (t0 == null) { t0 = performance.now(); el.querySelector("#bh").textContent = "Tap the lane when a note reaches the line"; return; }
      const rect = cv.getBoundingClientRect(), lane = Math.min(LANES - 1, Math.floor(((e.clientX - rect.left) / rect.width) * LANES)), t = now();
      let best = null; for (const n of notes) if (n.hit == null && n.lane === lane && Math.abs(n.t - t) < 0.2 && (!best || Math.abs(n.t - t) < Math.abs(best.t - t))) best = n;
      if (best) { const d = Math.abs(best.t - t), pts = d < 0.07 ? 100 : d < 0.14 ? 50 : 20; best.hit = pts; score += pts; judge = pts === 100 ? "Perfect!" : pts === 50 ? "Good" : "Late"; jt = t; blip(notesF[lane], 0.15); buzz(6); el.querySelector("#bs").textContent = score; } };
    MG.frame(() => { ctx.clearRect(0, 0, W, H); const lw = W / LANES;
      for (let l = 0; l < LANES; l++) { ctx.fillStyle = l % 2 ? "rgba(255,255,255,.05)" : "rgba(255,255,255,.09)"; ctx.fillRect(l * lw, 0, lw, H); }
      ctx.fillStyle = "rgba(255,255,255,.6)"; ctx.fillRect(0, hitY() - 2, W, 4);
      if (t0 == null) return;
      const t = now(), b = Math.floor((t - lead) / beat); if (b !== beatN && t >= lead - 0.01 && t < end - 1) { beatN = b; blip(110, 0.08, "sine", 0.25); }
      for (const n of notes) { if (n.hit == null && t - n.t > 0.2) { n.hit = 0; judge = "Miss"; jt = t; }
        if (n.hit) continue; const y = hitY() - ((n.t - t) / fall) * hitY(); if (y < -30 || y > H + 30) continue;
        ctx.fillStyle = col[n.lane]; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(n.lane * lw + 10, y - 12, lw - 20, 24, 12) : ctx.rect(n.lane * lw + 10, y - 12, lw - 20, 24); ctx.fill(); }
      el.querySelector("#bj").textContent = t - jt < 0.5 ? judge : "";
      if (t > end && !MG.done) { MG.done = true; el.querySelector("#bh").textContent = `${notes.filter((n) => n.hit === 100).length} perfect of ${notes.length}`; done(score); return false; } });
  } },
  boss: { title: "Boss Blitz", emoji: "👹", blurb: "Smash the glowing weak spot for 15 seconds. Hands off during the red blast!", play(el, r, done) {
    el.innerHTML = `<p class="center"><b id="bd">0</b> damage · <span id="bt">15.0s</span></p><canvas id="cv" class="bosscv"></canvas><p class="muted center" id="bm">Tap the boss to start</p>`;
    const cv = el.querySelector("#cv"), ctx = cv.getContext("2d"), dpr = devicePixelRatio || 1, HP = 600; let W, H, t0 = null, dmg = 0, fx = [], warnAt = 0, blastAt = 0, nextAtk = 0, msg = "", mt = 0;
    const size = () => { W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }; size();
    const now = () => (performance.now() - t0) / 1000, phase = (t) => (t >= warnAt && t < blastAt ? "warn" : t >= blastAt && t < blastAt + 0.6 ? "blast" : "calm");
    const boss = (t) => ({ x: W / 2 + Math.sin(t * 1.3) * W * 0.22, y: H * 0.45 + Math.sin(t * 2.1) * H * 0.08, R: Math.min(W, H) * 0.24 });
    const weak = (t, b) => ({ x: b.x + Math.cos(t * 2.6) * b.R * 0.75, y: b.y + Math.sin(t * 2.6) * b.R * 0.75, R: 26 });
    const schedule = (t) => { warnAt = t + 1.6 + r() * 1.6; blastAt = warnAt + 0.75; nextAtk = blastAt + 0.6; };
    cv.onpointerdown = (e) => { e.preventDefault(); if (MG.done) return; audio(); const rect = cv.getBoundingClientRect(), x = e.clientX - rect.left, y = e.clientY - rect.top;
      if (t0 == null) { t0 = performance.now(); schedule(0); el.querySelector("#bm").textContent = "Hit the orb! Don't touch during the blast."; return; }
      const t = now(), b = boss(t), w = weak(t, b);
      if (phase(t) === "blast") { dmg = Math.max(0, dmg - 25); msg = "OUCH −25"; mt = t; buzz([60, 30, 60]); blip(90, 0.25, "sawtooth", 0.2); }
      else if (Math.hypot(x - w.x, y - w.y) < w.R + 14) { dmg += 12; fx.push({ x, y, t, s: "12", c: "#ffc43d" }); blip(880, 0.06, "square", 0.08); buzz(8); }
      else if (Math.hypot(x - b.x, y - b.y) < b.R) { dmg += 2; fx.push({ x, y, t, s: "2", c: "#fff" }); blip(220, 0.04, "square", 0.05); }
      el.querySelector("#bd").textContent = dmg;
      if (dmg >= HP) { MG.done = true; const bonus = Math.round((15 - t) * 20); el.querySelector("#bm").textContent = `Boss down! +${bonus} speed bonus`; done(dmg + bonus); } };
    MG.frame(() => { ctx.clearRect(0, 0, W, H); const t = t0 == null ? 0 : now(), b = boss(t), w = weak(t, b), ph = t0 == null ? "calm" : phase(t);
      if (t0 != null && t >= nextAtk) schedule(t);
      if (ph === "blast") { ctx.fillStyle = `rgba(255,60,60,${0.35 + 0.2 * Math.sin(t * 40)})`; ctx.fillRect(0, 0, W, H); }
      ctx.fillStyle = "rgba(255,255,255,.12)"; ctx.fillRect(16, 10, W - 32, 10); ctx.fillStyle = "#ff5c8c"; ctx.fillRect(16, 10, (W - 32) * Math.max(0, 1 - dmg / HP), 10);
      ctx.fillStyle = ph === "warn" ? (Math.floor(t * 12) % 2 ? "#ff3b4e" : "#8a1c2a") : "#6b3fa0"; ctx.beginPath(); ctx.arc(b.x, b.y, b.R, 0, 7); ctx.fill();
      ctx.fillStyle = "#fff"; [-1, 1].forEach((s) => { ctx.beginPath(); ctx.arc(b.x + s * b.R * 0.35, b.y - b.R * 0.15, b.R * 0.14, 0, 7); ctx.fill(); });
      ctx.fillStyle = "#1a0b2e"; [-1, 1].forEach((s) => { ctx.beginPath(); ctx.arc(b.x + s * b.R * 0.35, b.y - b.R * 0.12, b.R * 0.07, 0, 7); ctx.fill(); });
      ctx.fillRect(b.x - b.R * 0.35, b.y + b.R * 0.3, b.R * 0.7, b.R * 0.1);
      if (ph !== "blast") { const g = ctx.createRadialGradient(w.x, w.y, 2, w.x, w.y, w.R); g.addColorStop(0, "#fff7c2"); g.addColorStop(1, "#ffb300"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(w.x, w.y, w.R * (1 + 0.12 * Math.sin(t * 10)), 0, 7); ctx.fill(); }
      if (ph === "warn") { ctx.fillStyle = "#fff"; ctx.font = "bold 30px -apple-system,sans-serif"; ctx.textAlign = "center"; ctx.fillText("⚠️ BLAST INCOMING", W / 2, H - 20); }
      if (ph === "blast") { ctx.fillStyle = "#fff"; ctx.font = "bold 34px -apple-system,sans-serif"; ctx.textAlign = "center"; ctx.fillText("HANDS OFF!", W / 2, H - 20); }
      ctx.textAlign = "center"; ctx.font = "bold 18px -apple-system,sans-serif"; fx = fx.filter((f) => t - f.t < 0.6); fx.forEach((f) => { ctx.globalAlpha = 1 - (t - f.t) / 0.6; ctx.fillStyle = f.c; ctx.fillText(f.s, f.x, f.y - (t - f.t) * 60); }); ctx.globalAlpha = 1;
      if (t - mt < 0.8 && msg) { ctx.fillStyle = "#ff8a95"; ctx.font = "bold 26px -apple-system,sans-serif"; ctx.fillText(msg, W / 2, 50); }
      if (t0 != null) { const l = 15 - t; el.querySelector("#bt").textContent = Math.max(0, l).toFixed(1) + "s"; if (l <= 0 && !MG.done) { MG.done = true; el.querySelector("#bm").textContent = "Time!"; done(dmg); return false; } }
      return !MG.done; });
  } },
};
function stopTimersOnly() { if (MG) { const keep = MG; keep.stop.forEach((f) => { try { f(); } catch {} }); keep.stop = []; } }

// ---------- state ----------
const saved = (() => { try { return JSON.parse(localStorage.getItem("gavel.setup")) || {}; } catch { return {}; } })();
const S = { mode: "local", question: saved.question || DECKS[0][2], options: saved.options || DECKS[0][3].slice(), players: saved.players || ["", ""],
  pool: saved.pool || Object.keys(MINIS), nRounds: saved.nRounds ?? 3, poolRandom: !!saved.poolRandom, mix: [], name: saved.name || "", rounds: [], seeds: [], stage: "home", ballots: [], scores: [], done: [], who: 0, round: 0, next: null };
const persist = () => { try { localStorage.setItem("gavel.setup", JSON.stringify({ question: S.question, options: S.options, players: S.players, pool: S.pool, nRounds: S.nRounds, poolRandom: S.poolRandom, name: S.name })); } catch {} };
const NET = { peer: null, code: null, lobby: [], conns: [], host: null, me: null, view: null, status: "" };

// ---------- scoring (same rules as GameEngine.swift) ----------
const vetoCount = (i) => S.ballots.filter((b) => b && b.veto === i).length;
function survivors() { const all = S.options.map((_, i) => i), clean = all.filter((i) => vetoCount(i) === 0); return clean.length >= 2 ? clean : all.slice().sort((a, b) => vetoCount(a) - vetoCount(b) || a - b).slice(0, 2); }
function baseScore(i) { const alive = survivors(); let t = 0; for (const b of S.ballots) { if (!b) continue; const order = b.ranking.filter((x) => alive.includes(x)), k = order.indexOf(i); if (k >= 0) t += alive.length - 1 - k; } return t; }
const finalists = () => survivors().map((i, k) => [i, k]).sort((a, b) => baseScore(b[0]) - baseScore(a[0]) || a[1] - b[1]).map((x) => x[0]).slice(0, MAX_FINALISTS);
function champion(p) { const f = finalists(), pick = ((S.ballots[p] || {}).ranking || []).find((x) => f.includes(x)); return pick != null ? pick : f[0]; }
function norm(r, p) { const best = Math.max(0, ...S.scores[r]); return best > 0 ? Math.max(0, S.scores[r][p]) / best : 0; }
function bonus(i) { let t = 0; S.scores.forEach((_, r) => S.players.forEach((_, p) => { if (champion(p) === i) t += norm(r, p) * BONUS; })); return t; }
const total = (i) => baseScore(i) + bonus(i);
const finalRanking = () => finalists().map((i, k) => [i, k]).sort((a, b) => total(b[0]) - total(a[0]) || a[1] - b[1]).map((x) => x[0]);
function raceLabel() { const sc = finalists().map(baseScore); if (sc.length < 2) return "It's a walkover."; const gap = sc[0] - sc[1], swing = S.players.length * S.rounds.length * BONUS;
  return gap === 0 ? "Dead heat at the top. The showdown decides everything." : gap <= swing ? "Close race. The showdown can still flip it." : "Someone's out in front… but anything can happen."; }

// What every screen draws from. Guests get this from the host; it never includes anyone's ballot.
function buildView() {
  const v = { stage: S.stage, mode: S.mode, question: S.question, options: S.options, players: S.players, rounds: S.rounds, round: S.round, seed: S.seeds[S.round], nRounds: S.nRounds, pool: S.pool, poolRandom: S.poolRandom, mix: S.mix,
    done: S.done.slice(), online: NET.lobby.map((l) => l.online), lobby: NET.lobby.map((l) => l.name), code: NET.code };
  if (["standings", "miniIntro", "mini", "miniResults", "reveal"].includes(S.stage)) Object.assign(v, { finalists: finalists(), base: S.options.map((_, i) => baseScore(i)), survivors: survivors(), race: raceLabel(), champion: S.players.map((_, p) => champion(p)) });
  if (S.stage === "miniResults") v.res = S.players.map((_, p) => [S.scores[S.round][p], norm(S.round, p) * BONUS]);
  if (S.stage === "reveal") v.final = finalRanking().map((i) => [i, total(i), baseScore(i), bonus(i)]);
  return v;
}
const V = () => (S.mode === "guest" ? NET.view : buildView());
const myIndex = () => (S.mode === "guest" ? NET.me : S.mode === "host" ? 0 : S.who);
const isHost = () => S.mode !== "guest";

// ---------- flow ----------
function go(stage, extra = {}) { Object.assign(S, extra, { stage }); share(); render(); window.scrollTo(0, 0); }
function share() { if (S.mode !== "host") return; const v = buildView(); NET.lobby.forEach((l, i) => { if (l.conn && l.conn.open) try { l.conn.send({ t: "view", v, me: S.stage === "setup" ? null : i }); } catch {} }); }
function render() {
  const v = V(); if (!v) return;
  const key = `${v.stage}|${v.round}`; if (MG && MG.key !== key) stopMini();
  if (v.stage === "mini" && MG && MG.key === key && (S.mode !== "local")) { updateWaiting(v); return; }
  ({ home, join, setup, handoff, ballot, standings, miniIntro, mini, miniResults, reveal, gone })[v.stage](v);
  roomBar(v);
}
function roomBar(v) { if (S.mode === "local" || !NET.code || ["home", "join", "gone"].includes(v.stage)) return;
  const n = (v.lobby || []).length; $.insertAdjacentHTML("afterbegin", `<div class="roombar"><span>Room <b>${esc(NET.code)}</b> · ${n}/${ROOM_MAX} players</span><button class="mini-btn" onclick="leaveRoom()">Leave</button></div>`); }

function home() {
  $.innerHTML = `<h1>🔨 Gavel</h1><p class="muted">Can't decide? Everyone secretly ranks the options and gets one veto, then a mini-game showdown settles it.</p>
    <div class="big" style="gap:12px;justify-content:center">
      <button class="gold wide" onclick="S.mode='local';go('setup')">📱 Pass one phone</button>
      <h3 style="align-self:flex-start;margin-bottom:0">Playing on several phones?</h3><input id="hn" maxlength="20" placeholder="Your name" value="${esc(S.name)}" oninput="S.name=this.value.trim().slice(0,20);persist()">
      <button class="wide pink" onclick="hostRoom()">📡 Host a room</button>
      <button class="wide" onclick="go('join')">🔑 Join with a code</button>
      <p class="muted center">Rooms are for up to ${ROOM_MAX} phones. Everyone plays on their own phone, at the same time.</p></div>`;
}
function setup(v) {
  if (S.mode === "guest") return lobbyGuest(v);
  const host = S.mode === "host", players = host ? NET.lobby.map((l) => l.name) : S.players;
  const canStart = (host ? players.length >= 2 : players.filter((p) => p.trim()).length >= 2) && S.options.length >= 2;
  $.innerHTML = `<h1>🔨 Gavel</h1>
    ${host ? `<div class="card center"><div class="muted">Room code</div><div class="code">${esc(NET.code || "····")}</div><div class="muted">${esc(NET.status || "Friends open Gavel, tap Join and enter this code.")}</div>
      <button class="mini-btn" style="margin-top:8px" onclick="shareCode()">Share invite</button></div>` : `<p class="muted">Pass one phone around. Everyone votes in secret.</p>`}
    <h3>Quick decks</h3><div class="chips">${DECKS.map((d, i) => `<span class="chip" onclick="useDeck(${i})">${d[0]} ${d[1]}</span>`).join("")}</div>
    <h3>The question</h3><input value="${esc(S.question)}" oninput="S.question=this.value;persist();shareSoon()" maxlength="80">
    <h3>Options (${S.options.length}/10)</h3><div class="chips">${S.options.map((o, i) => `<span class="chip">${esc(o)}<span class="x" onclick="S.options.splice(${i},1);persist();share();render()">✕</span></span>`).join("")}</div>
    <div class="row" style="margin-top:8px"><input class="grow" id="newopt" placeholder="Add an option" maxlength="40" onkeydown="if(event.key==='Enter')addOpt()"><button onclick="addOpt()">Add</button></div>
    <h3>Players (${players.length}${host ? `/${ROOM_MAX}` : ""})</h3>
    ${host ? NET.lobby.map((l, i) => `<div class="opt" style="font-size:16px"><span class="rank">${i + 1}</span><span class="grow">${esc(l.name)}${i === 0 ? " (you, host)" : ""}${l.online ? "" : " <span class='muted'>· offline</span>"}</span>${i ? `<button class="veto" onclick="kick(${i})">Remove</button>` : ""}</div>`).join("")
        + (NET.lobby.length < 2 ? `<p class="muted">Waiting for friends to join…</p>` : "")
      : players.map((p, i) => `<div class="row" style="margin:6px 0"><input class="grow" value="${esc(p)}" placeholder="Player ${i + 1}" maxlength="20" oninput="S.players[${i}]=this.value;persist();document.getElementById('startb').disabled=!(S.players.filter(p=>p.trim()).length>=2&&S.options.length>=2)">
        ${players.length > 2 ? `<button onclick="S.players.splice(${i},1);persist();render()">✕</button>` : ""}</div>`).join("") + (players.length < LOCAL_MAX ? `<button class="wide" onclick="S.players.push('');render()">＋ Add player</button>` : "")}
    <h3>Showdown rounds</h3><div class="seg">${[0, 1, 2, 3, 4, 5, "?"].map((n) => `<button class="${S.nRounds === n ? "on" : ""}" onclick="S.nRounds=${JSON.stringify(n).replace(/"/g, "'")};persist();share();render()">${n === "?" ? "🎲" : n}</button>`).join("")}</div>
    <p class="muted">${S.nRounds ? `${S.nRounds === "?" ? "A surprise number of rounds (1 to 5)" : `${S.nRounds} round${S.nRounds > 1 ? "s" : ""}`}, each a random game from ${S.poolRandom ? "a surprise mix" : "the mix below"}. Each round can swing up to ${BONUS} points per player toward their favourite.` : "No showdown: the secret vote decides."}</p>
    ${S.nRounds ? `<h3>Games in the mix</h3><div class="chips"><span class="chip ${S.poolRandom ? "on" : ""}" onclick="S.poolRandom=!S.poolRandom;persist();share();render()">🎲 Surprise mix</span></div>
      ${S.poolRandom ? `<p class="muted">A random set of 2 to ${Object.keys(MINIS).length} games is picked when you start, and revealed in the showdown.</p>` : `<div class="chips" style="margin-top:8px">${Object.entries(MINIS).map(([k, m]) => `<span class="chip ${S.pool.includes(k) ? "on" : ""}" onclick="togglePool('${k}')">${m.emoji} ${m.title}</span>`).join("")}</div>`}` : ""}
    <div style="flex:1;min-height:16px"></div><button class="gold wide" id="startb" onclick="start()" ${canStart ? "" : "disabled"}>Start</button>
    ${host ? "" : `<button class="wide" style="margin-top:8px" onclick="go('home')">‹ Back</button>`}`;
}
let shareT; function shareSoon() { clearTimeout(shareT); shareT = setTimeout(share, 400); }
function useDeck(i) { S.question = DECKS[i][2]; S.options = DECKS[i][3].slice(); persist(); share(); render(); }
function addOpt() { const el = document.getElementById("newopt"), t = el.value.trim(); if (t && S.options.length < 10 && !S.options.some((o) => o.toLowerCase() === t.toLowerCase())) { S.options.push(t); persist(); share(); render(); setTimeout(() => document.getElementById("newopt")?.focus(), 0); } }
function togglePool(k) { const on = S.pool.includes(k); if (on && S.pool.length === 1) return toast("Keep at least one game in the mix"); S.pool = on ? S.pool.filter((x) => x !== k) : [...S.pool, k]; persist(); share(); render(); }
function start() {
  if (S.mode === "host") { NET.lobby = NET.lobby.filter((l, i) => i === 0 || l.online); S.players = NET.lobby.map((l) => l.name); }
  else S.players = S.players.map((p) => p.trim()).filter(Boolean);
  if (S.players.length < 2) return toast("You need at least 2 players");
  persist();
  const r = rng(Date.now() ^ Math.floor(Math.random() * 1e9)); let bag = [];
  const all = Object.keys(MINIS), n = S.nRounds === "?" ? 1 + Math.floor(r() * 5) : S.nRounds;
  S.mix = S.poolRandom ? shuffle(all, r).slice(0, 2 + Math.floor(r() * (all.length - 1))) : S.pool.filter((k) => MINIS[k]);
  if (!S.mix.length) S.mix = all;
  S.rounds = []; for (let k = 0; k < n; k++) { if (!bag.length) bag = shuffle(S.mix, r).filter((g) => g !== S.rounds[k - 1] || S.mix.length === 1); S.rounds.push(bag.shift()); }
  S.seeds = S.rounds.map(() => Math.floor(r() * 2 ** 31));
  S.ballots = S.players.map(() => null); S.scores = S.rounds.map(() => S.players.map(() => 0)); S.done = S.players.map(() => false); draft = null;
  if (S.mode === "local") go("handoff", { who: 0, next: "ballot" }); else go("ballot", { round: 0 });
}
function handoff(v) {
  $.innerHTML = `<div class="big"><div style="font-size:64px">📱</div><p class="muted">Pass the phone to</p><h1>${esc(S.players[S.who])}</h1>
    <p class="muted">${S.next === "ballot" ? "No peeking, everyone else. Your vote is secret." : `Round ${S.round + 1}: ${MINIS[S.rounds[S.round]].title}. You're powering up ${esc(S.options[champion(S.who)])}.`}</p></div>
    <button class="gold wide" onclick="go(S.next==='ballot'?'ballot':'mini')">I'm ${esc(S.players[S.who])}, ready</button>`;
}
function waitingFor(v) { const left = v.players.map((p, i) => [p, i]).filter(([, i]) => !v.done[i]);
  return `<div class="big"><div style="font-size:56px">⏳</div><h2>Locked in!</h2><p class="muted">Waiting for ${left.map(([p, i]) => esc(p) + (v.online && v.online[i] === false ? " (offline)" : "")).join(", ") || "everyone"}…</p>
    ${S.mode === "host" ? `<button class="mini-btn" onclick="forceOn()">Carry on without them</button>` : ""}</div>`; }
function updateWaiting(v) { const w = document.getElementById("waitbox"); if (w && MG && MG.done) w.innerHTML = waitingFor(v); }
let draft = null, draftKey = null;
function ballot(v) {
  const me = myIndex(); if (S.mode !== "local" && v.done[me]) return ($.innerHTML = waitingFor(v));
  const k = `${S.mode}|${me}|${v.question}|${v.options.join("|")}`; if (!draft || draftKey !== k) { draft = { ranking: [], veto: null }; draftKey = k; }
  const all = v.options.map((_, i) => i), done = draft.ranking.length === all.length;
  $.innerHTML = `<p class="muted">${esc(v.players[me])}'s secret ballot</p><h2>${esc(v.question)}</h2>
    <p class="muted">Tap options from favourite to least favourite. Optionally veto one you really don't want.</p>
    ${all.map((i) => { const r = draft.ranking.indexOf(i); return `<div class="opt ${r >= 0 ? "ranked" : ""} ${draft.veto === i ? "vetoed" : ""}">
      <span class="rank" onclick="rank(${i})">${r >= 0 ? r + 1 : ""}</span><span class="grow" onclick="rank(${i})">${esc(v.options[i])}</span>
      <button class="veto ${draft.veto === i ? "on" : ""}" onclick="veto(${i})">🚫 Veto</button></div>`; }).join("")}
    <div class="row"><button class="grow" onclick="draft.ranking=[];render()">Reset</button><button class="gold grow" ${done ? "" : "disabled"} onclick="submitBallot()">Lock it in</button></div>`;
}
function rank(i) { const k = draft.ranking.indexOf(i); if (k >= 0) draft.ranking = draft.ranking.slice(0, k); else draft.ranking.push(i); buzz(6); render(); }
function veto(i) { draft.veto = draft.veto === i ? null : i; buzz(10); render(); }
function submitBallot() { const b = draft; draft = null; buzz(20);
  if (S.mode === "guest") { NET.view.done[NET.me] = true; send({ t: "ballot", b }); render(); } else applyBallot(myIndex(), b); }
function applyBallot(p, b) {
  if (S.stage !== "ballot" || S.done[p]) return; S.ballots[p] = { ranking: (b.ranking || []).filter((x) => x >= 0 && x < S.options.length), veto: b.veto ?? null }; S.done[p] = true;
  if (S.mode === "local") return S.who + 1 < S.players.length ? go("handoff", { who: S.who + 1, next: "ballot" }) : go("standings");
  if (S.done.every(Boolean)) go("standings"); else { share(); render(); }
}
function forceOn() {
  if (S.stage === "ballot") { S.players.forEach((_, p) => { if (!S.done[p]) { S.ballots[p] = { ranking: [], veto: null }; S.done[p] = true; } }); go("standings"); }
  else if (S.stage === "mini") { S.done = S.done.map(() => true); go("miniResults"); }
}
const hostWait = (v) => `<p class="muted center">Waiting for ${esc(v.lobby?.[0] || v.players[0])} (the host) to carry on…</p>`;
function standings(v) {
  const f = v.finalists, out = v.options.map((_, i) => i).filter((i) => !v.survivors.includes(i)), max = Math.max(1, ...f.map((i) => v.base[i])), go2 = v.rounds.length && f.length >= 2;
  $.innerHTML = `<h2>The votes are in</h2><p class="muted">${esc(v.question)}</p>
    <div class="card"><h3 style="margin-top:0">Finalists</h3>${f.map((i, k) => `<div style="margin:10px 0"><div class="row"><b class="grow">${["🥇", "🥈", "🥉"][k]} ${esc(v.options[i])}</b><span>${v.base[i]} pts</span></div>
      <div class="bar"><div style="width:${v.base[i] / max * 100}%"></div></div></div>`).join("")}</div>
    ${out.length ? `<div class="card"><h3 style="margin-top:0">Vetoed</h3>${out.map((i) => `<span class="chip" style="display:inline-flex;margin:3px;text-decoration:line-through">🚫 ${esc(v.options[i])}</span>`).join("")}</div>` : ""}
    ${S.mode !== "local" && go2 ? `<p class="muted center">You're powering up <b>${esc(v.options[v.champion[myIndex()]])}</b> in the showdown.</p>` : ""}
    ${go2 && (v.poolRandom || v.nRounds === "?") ? `<div class="card center"><div class="muted">🎲 Surprise showdown</div><b>${v.rounds.length} round${v.rounds.length > 1 ? "s" : ""}</b> from ${v.mix.map((k) => MINIS[k].emoji).join(" ")}</div>` : ""}
    <p class="center"><b>${v.race}</b></p><div style="flex:1"></div>
    ${isHost() ? `<button class="gold wide" onclick="${go2 ? "go('miniIntro',{round:0})" : "go('reveal')"}">${go2 ? `On to the showdown (${v.rounds.length} round${v.rounds.length > 1 ? "s" : ""})` : "Reveal the winner"}</button>` : hostWait(v)}`;
}
const rolled = {};
function miniIntro(v) {
  const kind = v.rounds[v.round], m = MINIS[kind], key = `${v.seed}`;
  $.innerHTML = `<div class="big"><p class="muted">Showdown · Round ${v.round + 1} of ${v.rounds.length}</p><div style="font-size:72px" id="re">${m.emoji}</div><h1 id="rt">${m.title}</h1><p id="rb">${m.blurb}</p>
    <p class="muted">Everyone powers up their favourite finalist. The best score in the round sends +${BONUS} points.</p></div>
    ${isHost() ? `<button class="gold wide" id="gob" onclick="${S.mode === "local" ? "S.done=S.players.map(()=>false);go('handoff',{who:0,next:'mini'})" : "S.done=S.players.map(()=>false);go('mini')"}">Let's go</button>` : hostWait(v)}`;
  if (!rolled[key]) { rolled[key] = 1; const ks = Object.keys(MINIS), els = ["re", "rt", "rb"].map((id) => document.getElementById(id)), b = document.getElementById("gob"); if (b) b.disabled = true; let n = 0;
    els[2].style.visibility = "hidden"; const iv = setInterval(() => { const x = MINIS[ks[n++ % ks.length]]; if (!els[0].isConnected) return clearInterval(iv); els[0].textContent = x.emoji; els[1].textContent = x.title; blip(400 + (n % 5) * 80, 0.04);
      if (n > 14) { clearInterval(iv); els[0].textContent = m.emoji; els[1].textContent = m.title; els[2].style.visibility = ""; blip(880, 0.2); buzz(30); if (b) b.disabled = false; } }, 80); }
}
function mini(v) {
  const me = myIndex(), kind = v.rounds[v.round], m = MINIS[kind];
  if (S.mode !== "local" && v.done[me]) { $.innerHTML = waitingFor(v); return; }
  const g = newMG(`${v.stage}|${v.round}`);
  $.innerHTML = `<h2 class="center">${m.emoji} ${m.title}</h2><p class="center muted">${esc(v.players[me])} · powering up ${esc(v.options[v.champion[me]])}</p><div id="mg"></div><div id="waitbox"></div>`;
  m.play(document.getElementById("mg"), rng(v.seed), (score) => {
    g.done = true; score = Math.max(0, Math.round(score));
    document.getElementById("waitbox").innerHTML = `<p class="center">Score: <b>${score}</b></p><button class="gold wide" id="lockb">Lock it in</button>`;
    document.getElementById("lockb").onclick = () => submitScore(score);
  });
}
function submitScore(score) {
  if (S.mode === "guest") { send({ t: "score", round: NET.view.round, score }); NET.view.done[NET.me] = true; stopMini(); render(); return; }
  stopMini(); applyScore(myIndex(), S.round, score);
}
function applyScore(p, r, score) {
  if (S.stage !== "mini" || r !== S.round || S.done[p]) return; S.scores[r][p] = Math.max(0, +score || 0); S.done[p] = true;
  if (S.mode === "local") return S.who + 1 < S.players.length ? go("handoff", { who: S.who + 1, next: "mini" }) : go("miniResults");
  if (S.done.every(Boolean)) go("miniResults"); else { share(); render(); }
}
function miniResults(v) {
  const r = v.round, order = v.players.map((_, p) => p).sort((a, b) => v.res[b][0] - v.res[a][0]), m = MINIS[v.rounds[r]], last = r + 1 >= v.rounds.length;
  $.innerHTML = `<h2>${m.emoji} ${m.title} results</h2>
    ${order.map((p, k) => `<div class="opt"><span class="rank">${k + 1}</span><span class="grow">${esc(v.players[p])}<br><span class="muted">for ${esc(v.options[v.champion[p]])}</span></span><span>${Math.round(v.res[p][0])}<br><span class="muted">+${v.res[p][1].toFixed(1)}</span></span></div>`).join("")}
    <div style="flex:1"></div>${isHost() ? `<button class="gold wide" onclick="${last ? "go('reveal')" : "go('miniIntro',{round:S.round+1})"}">${last ? "Reveal the winner" : "Next round"}</button>` : hostWait(v)}`;
}
function reveal(v) {
  const rk = v.final, w = rk[0][0];
  $.innerHTML = `<div class="big"><p class="muted">${esc(v.question)}</p><p class="podium">🏆</p><h1>${esc(v.options[w])}</h1><p class="muted">The gavel has spoken.</p>
    <div class="card" style="width:100%;text-align:left">${rk.map(([i, t, b, x], k) => `<div class="row" style="margin:8px 0"><b class="grow">${["🥇", "🥈", "🥉"][k]} ${esc(v.options[i])}</b>
      <span>${t.toFixed(1)} <span class="muted">(${b} vote${x ? ` + ${x.toFixed(1)} showdown` : ""})</span></span></div>`).join("")}</div></div>
    ${isHost() ? `<div class="row"><button class="grow" onclick="go('setup')">New decision</button><button class="gold grow" onclick="start()">Rematch</button></div>` : hostWait(v)}`;
  if (rolled["rev" + v.seed + w]) return; rolled["rev" + v.seed + w] = 1;
  const c = document.createElement("div"); c.className = "confetti";
  for (let i = 0; i < 60; i++) { const p = document.createElement("i"); p.style.left = Math.random() * 100 + "vw"; p.style.background = ["#ffc43d", "#ff5c8c", "#59dbff", "#fff"][i % 4]; p.style.animationDuration = 2 + Math.random() * 2 + "s"; p.style.animationDelay = Math.random() * 0.8 + "s"; c.appendChild(p); }
  document.body.appendChild(c); setTimeout(() => c.remove(), 5000); buzz([30, 60, 30, 60, 120]);
}
function gone(v) { $.innerHTML = `<div class="big"><div style="font-size:56px">📴</div><h2>${esc(NET.status || "Disconnected")}</h2></div><button class="gold wide" onclick="resetNet();S.mode='local';go('home')">Back to start</button>`; }

// ---------- rooms ----------
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const newCode = () => [...Array(4)].map(() => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join("");
function askName() { const t = (S.name || "").trim(); if (!t) { toast("Type your name first"); document.getElementById("hn")?.focus(); return null; } return t; }
function resetNet() { try { NET.peer && NET.peer.destroy(); } catch {} Object.assign(NET, { peer: null, code: null, lobby: [], host: null, me: null, view: null, status: "" }); }
function hostRoom(tries = 0) {
  const name = tries ? S.name : askName(); if (!name) return;
  resetNet(); S.mode = "host"; NET.code = newCode(); NET.status = "Opening room…"; NET.lobby = [{ name, conn: null, online: true }];
  go("setup");
  let peer; try { peer = GavelNet.makePeer(GavelNet.prefix + NET.code); } catch { NET.status = "Rooms need an internet connection."; return render(); }
  NET.peer = peer;
  peer.on("open", () => { NET.status = "Friends open Gavel, tap Join and enter this code."; render(); });
  peer.on("error", (e) => { if (e.type === "unavailable-id" && tries < 5) { try { peer.destroy(); } catch {} return hostRoom(tries + 1); }
    if (e.type === "network" || e.type === "server-error" || e.type === "socket-error" || e.type === "browser-incompatible") { NET.status = "Couldn't reach the room server. Check your connection."; render(); } });
  peer.on("connection", (conn) => {
    conn.on("data", (m) => onHostData(conn, m));
    conn.on("close", () => { const i = NET.lobby.findIndex((l) => l.conn === conn); if (i > 0) { NET.lobby[i].online = false; NET.lobby[i].conn = null; if (S.stage === "setup") NET.lobby.splice(i, 1); toast(`${NET.lobby[i]?.name || "A player"} left`); share(); render(); } });
  });
}
function onHostData(conn, m) {
  if (!m || typeof m !== "object") return;
  if (m.t === "hello") {
    const name = String(m.name || "Player").trim().slice(0, 20) || "Player";
    if (S.stage === "setup") {
      const back = NET.lobby.findIndex((l, i) => i > 0 && !l.online && l.name === name);
      if (back < 0 && NET.lobby.length >= ROOM_MAX) { conn.send({ t: "nope", why: `That room is full (${ROOM_MAX} players).` }); return setTimeout(() => conn.close(), 300); }
      let nm = name, n = 2; while (NET.lobby.some((l, i) => i !== back && l.name.toLowerCase() === nm.toLowerCase())) nm = `${name} ${n++}`;
      if (back >= 0) Object.assign(NET.lobby[back], { conn, online: true }); else NET.lobby.push({ name: nm, conn, online: true });
      toast(`${nm} joined`); buzz(20); share(); render(); return;
    }
    // Rejoining mid-game (e.g. after a refresh): take back the seat with the same name, even if the old link hasn't dropped yet.
    const slot = NET.lobby.findIndex((l, i) => i > 0 && l.name.toLowerCase() === name.toLowerCase());
    if (slot >= 0 && NET.lobby[slot].conn && NET.lobby[slot].conn !== conn) { const old = NET.lobby[slot].conn; NET.lobby[slot].conn = null; try { old.close(); } catch {} }
    if (slot < 0) { conn.send({ t: "nope", why: "That game has already started. Ask the host to start a new decision." }); return setTimeout(() => conn.close(), 300); }
    Object.assign(NET.lobby[slot], { conn, online: true }); toast(`${name} is back`); share(); render(); return;
  }
  const p = NET.lobby.findIndex((l) => l.conn === conn); if (p <= 0) return;
  if (m.t === "ballot") applyBallot(p, m.b || {});
  else if (m.t === "score") applyScore(p, m.round, m.score);
}
function kick(i) { const l = NET.lobby[i]; if (!l) return; try { l.conn && l.conn.send({ t: "nope", why: "The host removed you from the room." }); } catch {} setTimeout(() => { try { l.conn && l.conn.close(); } catch {} }, 200); NET.lobby.splice(i, 1); share(); render(); }
function shareCode() { const url = `${location.origin}${location.pathname}?room=${NET.code}`, text = `Join my Gavel room: code ${NET.code}`;
  if (navigator.share) navigator.share({ title: "Gavel", text, url }).catch(() => {}); else navigator.clipboard?.writeText(`${text} ${url}`).then(() => toast("Invite copied")); }
function join() {
  const code = new URLSearchParams(location.search).get("room") || sessionStorage.getItem("gavel.code") || "";
  $.innerHTML = `<h1>🔑 Join a room</h1><p class="muted">Ask the host for the 4-letter code on their screen.</p>
    <h3>Room code</h3><input id="jc" class="codein" maxlength="4" autocapitalize="characters" autocomplete="off" value="${esc(code.toUpperCase())}" placeholder="ABCD">
    <h3>Your name</h3><input id="jn" maxlength="20" value="${esc(S.name)}" placeholder="Name">
    <p class="muted" id="js">${esc(NET.status || "")}</p><div style="flex:1"></div>
    <button class="gold wide" onclick="joinRoom()">Join</button><button class="wide" style="margin-top:8px" onclick="resetNet();go('home')">‹ Back</button>`;
}
function joinRoom() {
  const code = document.getElementById("jc").value.trim().toUpperCase(), name = document.getElementById("jn").value.trim().slice(0, 20);
  if (!/^[A-Z]{4}$/.test(code)) return toast("Enter the 4-letter code"); if (!name) return toast("Enter your name");
  S.name = name; persist(); sessionStorage.setItem("gavel.code", code); resetNet(); NET.code = code; NET.status = "Connecting…"; document.getElementById("js").textContent = NET.status;
  let peer; try { peer = GavelNet.makePeer(); } catch { NET.status = "Rooms need an internet connection."; return render(); }
  NET.peer = peer; let opened = false;
  peer.on("open", () => { const c = peer.connect(GavelNet.prefix + code, { reliable: true }); NET.host = c;
    c.on("open", () => { opened = true; S.mode = "guest"; c.send({ t: "hello", name }); });
    c.on("data", (m) => onGuestData(m));
    c.on("close", () => { if (S.mode === "guest" && NET.view?.stage !== "gone") { NET.status = NET.status.startsWith("The host") || NET.status.startsWith("That") ? NET.status : "The host closed the room."; NET.view = { ...(NET.view || {}), stage: "gone" }; render(); } }); });
  peer.on("error", (e) => { NET.status = e.type === "peer-unavailable" ? "No room with that code. Check the letters with the host." : "Couldn't connect. Check your internet and try again.";
    if (!opened) { const js = document.getElementById("js"); if (js) js.textContent = NET.status; } });
}
function onGuestData(m) {
  if (!m) return;
  if (m.t === "nope") { NET.status = m.why; NET.view = { stage: "gone" }; render(); return; }
  if (m.t === "view") { const prevStage = NET.view && NET.view.stage; NET.view = m.v; if (m.me != null) NET.me = m.me; else NET.me = (m.v.lobby || []).indexOf(S.name);
    if (prevStage === "mini" && m.v.stage === "mini" && MG) { updateWaiting(m.v); return; } render(); if (prevStage !== m.v.stage) scrollTo(0, 0); }
}
function lobbyGuest(v) {
  $.innerHTML = `<h1>🔨 Gavel</h1><div class="card center"><div class="muted">You're in room</div><div class="code">${esc(NET.code)}</div><div class="muted">Waiting for ${esc(v.lobby[0] || "the host")} to start…</div></div>
    <h3>The question</h3><div class="card"><b>${esc(v.question)}</b><div class="chips" style="margin-top:8px">${v.options.map((o) => `<span class="chip">${esc(o)}</span>`).join("")}</div></div>
    <h3>Players (${v.lobby.length}/${ROOM_MAX})</h3>${v.lobby.map((n, i) => `<div class="opt" style="font-size:16px"><span class="rank">${i + 1}</span><span class="grow">${esc(n)}${i === 0 ? " (host)" : ""}${n === S.name ? " · you" : ""}</span></div>`).join("")}
    <p class="muted">${v.nRounds ? `${v.nRounds === "?" ? "A surprise number of" : v.nRounds} showdown round${v.nRounds !== 1 ? "s" : ""} from ${v.poolRandom ? "a surprise mix of games" : v.pool.map((k) => MINIS[k].emoji).join(" ")}` : "No showdown this time."}</p>`;
}
const send = (m) => { try { NET.host && NET.host.open && NET.host.send(m); } catch {} };
function leaveRoom() { if (!confirm(S.mode === "host" ? "Close the room for everyone?" : "Leave this room?")) return; resetNet(); S.mode = "local"; go("home"); }
addEventListener("beforeunload", (e) => { if (S.mode === "host" && NET.lobby.length > 1 && S.stage !== "setup") { e.preventDefault(); e.returnValue = ""; } });

if (new URLSearchParams(location.search).get("room")) S.stage = "join";
render();
