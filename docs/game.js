"use strict";
// Gavel for the web: pass one phone around to settle a group decision.
const DECKS = [
  ["🍔", "Where to eat", "Where should we eat?", ["Pizza", "Sushi", "Burgers", "Tacos", "Thai", "Indian"]],
  ["🍿", "Movie night", "What should we watch?", ["Comedy", "Horror", "Action", "Rom-com", "Documentary", "Animated"]],
  ["💘", "Date night", "What's the date tonight?", ["Cook together", "Fancy dinner", "Mini golf", "Cinema", "Picnic", "Arcade", "Karaoke"]],
  ["🗺️", "Weekend plans", "What are we doing this weekend?", ["Beach day", "Hike", "Theme park", "Museum", "House party", "Road trip", "Lazy day in"]],
  ["🥡", "Takeout", "What are we ordering?", ["Chinese", "Pizza", "Korean BBQ", "Fried chicken", "Mexican", "Mediterranean", "Ramen", "Poke"]],
  ["🎲", "Game night", "What are we playing?", ["Board game", "Video games", "Cards", "Charades", "Trivia", "Mafia"]],
  ["✈️", "Group trip", "Where's the group trip?", ["City break", "Beach resort", "Ski trip", "Camping", "Festival", "Cruise"]],
];
const MINIS = {
  tap: { title: "Tap Frenzy", emoji: "👆", blurb: "Tap as fast as you can for 5 seconds." },
  reflex: { title: "Quick Draw", emoji: "⚡️", blurb: "Wait for green, then tap. Jump early and you score nothing." },
  hold: { title: "Hold Your Nerve", emoji: "⏱️", blurb: "Hold the button for exactly 3 seconds. The timer vanishes after 1." },
};
const BONUS = 2, MAX_FINALISTS = 3;
const saved = (() => { try { return JSON.parse(localStorage.getItem("gavel.setup")) || {}; } catch { return {}; } })();
const S = { question: saved.question || DECKS[0][2], options: saved.options || DECKS[0][3].slice(), players: saved.players || ["", ""], rounds: saved.rounds || ["tap"],
  stage: "setup", ballots: [], scores: [], who: 0, round: 0 };
const persist = () => { try { localStorage.setItem("gavel.setup", JSON.stringify({ question: S.question, options: S.options, players: S.players, rounds: S.rounds })); } catch {} };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const buzz = (p) => navigator.vibrate && navigator.vibrate(p);
const $ = document.getElementById("app");

// ---------- scoring (same rules as GameEngine.swift) ----------
const vetoCount = (i) => S.ballots.filter((b) => b.veto === i).length;
function survivors() {
  const all = S.options.map((_, i) => i), clean = all.filter((i) => vetoCount(i) === 0);
  if (clean.length >= 2) return clean;
  return all.slice().sort((a, b) => vetoCount(a) - vetoCount(b) || a - b).slice(0, 2);
}
function baseScore(i) {
  const alive = survivors(); let t = 0;
  for (const b of S.ballots) { const order = b.ranking.filter((x) => alive.includes(x)), k = order.indexOf(i); if (k >= 0) t += alive.length - 1 - k; }
  return t;
}
const finalists = () => survivors().map((i, k) => [i, k]).sort((a, b) => baseScore(b[0]) - baseScore(a[0]) || a[1] - b[1]).map((x) => x[0]).slice(0, MAX_FINALISTS);
function champion(p) { const f = finalists(), pick = (S.ballots[p] || { ranking: [] }).ranking.find((x) => f.includes(x)); return pick != null ? pick : f[0]; }
function norm(r, p) { const best = Math.max(0, ...S.scores[r]); return best > 0 ? S.scores[r][p] / best : 0; }
function bonus(i) { let t = 0; S.scores.forEach((_, r) => S.players.forEach((_, p) => { if (champion(p) === i) t += norm(r, p) * BONUS; })); return t; }
const total = (i) => baseScore(i) + bonus(i);
const finalRanking = () => finalists().map((i, k) => [i, k]).sort((a, b) => total(b[0]) - total(a[0]) || a[1] - b[1]).map((x) => x[0]);
function raceLabel() {
  const sc = finalists().map(baseScore); if (sc.length < 2) return "It's a walkover.";
  const gap = sc[0] - sc[1], swing = S.players.length * S.rounds.length * BONUS;
  return gap === 0 ? "Dead heat at the top. The showdown decides everything." : gap <= swing ? "Close race. The showdown can still flip it." : "Someone's out in front… but anything can happen.";
}

// ---------- screens ----------
function go(stage, extra = {}) { Object.assign(S, extra, { stage }); render(); window.scrollTo(0, 0); }
function render() { ({ setup, handoff, ballot, standings, miniIntro, miniPlay, miniResults, reveal })[S.stage](); }

function setup() {
  const players = S.players, canStart = players.filter((p) => p.trim()).length >= 2 && S.options.length >= 2;
  $.innerHTML = `<h1>🔨 Gavel</h1><p class="muted">Can't decide? Pass the phone. Everyone secretly ranks the options and gets one veto, then a mini-game showdown settles it.</p>
    <h3>Quick decks</h3><div class="chips">${DECKS.map((d, i) => `<span class="chip" onclick="useDeck(${i})">${d[0]} ${d[1]}</span>`).join("")}</div>
    <h3>The question</h3><input value="${esc(S.question)}" oninput="S.question=this.value;persist()" maxlength="80">
    <h3>Options (${S.options.length}/10)</h3><div class="chips">${S.options.map((o, i) => `<span class="chip">${esc(o)}<span class="x" onclick="S.options.splice(${i},1);persist();render()">✕</span></span>`).join("")}</div>
    <div class="row" style="margin-top:8px"><input class="grow" id="newopt" placeholder="Add an option" maxlength="40" onkeydown="if(event.key==='Enter')addOpt()"><button onclick="addOpt()">Add</button></div>
    <h3>Players (${players.length})</h3>${players.map((p, i) => `<div class="row" style="margin:6px 0"><input class="grow" value="${esc(p)}" placeholder="Player ${i + 1}" maxlength="20" oninput="S.players[${i}]=this.value;persist();document.getElementById('startb').disabled=!(S.players.filter(p=>p.trim()).length>=2&&S.options.length>=2)">
      ${players.length > 2 ? `<button onclick="S.players.splice(${i},1);persist();render()">✕</button>` : ""}</div>`).join("")}
    ${players.length < 10 ? `<button class="wide" onclick="S.players.push('');render()">＋ Add player</button>` : ""}
    <h3>Showdown rounds</h3><div class="chips">${Object.entries(MINIS).map(([k, m]) => `<span class="chip ${S.rounds.includes(k) ? "on" : ""}" onclick="toggleRound('${k}')">${m.emoji} ${m.title}</span>`).join("")}</div>
    <p class="muted">${S.rounds.length ? `${S.rounds.length} round${S.rounds.length > 1 ? "s" : ""}. Each round can swing up to ${BONUS} points per player.` : "No showdown: the secret vote decides."}</p>
    <div style="flex:1"></div><button class="gold wide" id="startb" onclick="start()" ${canStart ? "" : "disabled"}>Start</button>`;
}
function useDeck(i) { S.question = DECKS[i][2]; S.options = DECKS[i][3].slice(); persist(); render(); }
function addOpt() { const el = document.getElementById("newopt"), t = el.value.trim(); if (t && S.options.length < 10 && !S.options.some((o) => o.toLowerCase() === t.toLowerCase())) { S.options.push(t); persist(); render(); setTimeout(() => document.getElementById("newopt").focus(), 0); } }
function toggleRound(k) { S.rounds = S.rounds.includes(k) ? S.rounds.filter((x) => x !== k) : [...S.rounds, k]; persist(); render(); }
function start() {
  S.players = S.players.map((p) => p.trim()).filter(Boolean); persist();
  S.ballots = S.players.map(() => ({ ranking: [], veto: null })); S.scores = S.rounds.map(() => S.players.map(() => 0));
  go("handoff", { who: 0, next: "ballot" });
}
function handoff() {
  $.innerHTML = `<div class="big"><div style="font-size:64px">📱</div><p class="muted">Pass the phone to</p><h1>${esc(S.players[S.who])}</h1>
    <p class="muted">${S.next === "ballot" ? "No peeking, everyone else. Your vote is secret." : `Round ${S.round + 1}: ${MINIS[S.rounds[S.round]].title}. You're powering up ${esc(S.options[champion(S.who)])}.`}</p></div>
    <button class="gold wide" onclick="go(S.next==='ballot'?'ballot':'miniPlay')">I'm ${esc(S.players[S.who])}, ready</button>`;
}
let draft = null;
function ballot() {
  if (!draft) draft = { ranking: [], veto: null };
  const all = S.options.map((_, i) => i), done = draft.ranking.length === all.length;
  $.innerHTML = `<p class="muted">${esc(S.players[S.who])}'s secret ballot</p><h2>${esc(S.question)}</h2>
    <p class="muted">Tap options from favourite to least favourite. Optionally veto one you really don't want.</p>
    ${all.map((i) => { const r = draft.ranking.indexOf(i); return `<div class="opt ${r >= 0 ? "ranked" : ""} ${draft.veto === i ? "vetoed" : ""}">
      <span class="rank" onclick="rank(${i})">${r >= 0 ? r + 1 : ""}</span><span class="grow" onclick="rank(${i})">${esc(S.options[i])}</span>
      <button class="veto ${draft.veto === i ? "on" : ""}" onclick="veto(${i})">🚫 Veto</button></div>`; }).join("")}
    <div class="row"><button class="grow" onclick="draft.ranking=[];render()">Reset</button><button class="gold grow" ${done ? "" : "disabled"} onclick="submitBallot()">Lock it in</button></div>`;
}
function rank(i) { const k = draft.ranking.indexOf(i); if (k >= 0) draft.ranking = draft.ranking.slice(0, k); else draft.ranking.push(i); buzz(6); render(); }
function veto(i) { draft.veto = draft.veto === i ? null : i; buzz(10); render(); }
function submitBallot() {
  S.ballots[S.who] = draft; draft = null; buzz(20);
  if (S.who + 1 < S.players.length) go("handoff", { who: S.who + 1, next: "ballot" }); else go("standings");
}
function standings() {
  const f = finalists(), out = S.options.map((_, i) => i).filter((i) => !survivors().includes(i));
  const max = Math.max(1, ...f.map(baseScore));
  $.innerHTML = `<h2>The votes are in</h2><p class="muted">${esc(S.question)}</p>
    <div class="card"><h3 style="margin-top:0">Finalists</h3>${f.map((i, k) => `<div style="margin:10px 0"><div class="row"><b class="grow">${["🥇", "🥈", "🥉"][k]} ${esc(S.options[i])}</b><span>${baseScore(i)} pts</span></div>
      <div class="bar"><div style="width:${baseScore(i) / max * 100}%"></div></div></div>`).join("")}</div>
    ${out.length ? `<div class="card"><h3 style="margin-top:0">Vetoed</h3>${out.map((i) => `<span class="chip" style="display:inline-flex;margin:3px;text-decoration:line-through">🚫 ${esc(S.options[i])}</span>`).join("")}</div>` : ""}
    <p class="center"><b>${raceLabel()}</b></p><div style="flex:1"></div>
    <button class="gold wide" onclick="S.rounds.length&&finalists().length>=2?go('miniIntro',{round:0}):go('reveal')">${S.rounds.length && f.length >= 2 ? "On to the showdown" : "Reveal the winner"}</button>`;
}
function miniIntro() {
  const m = MINIS[S.rounds[S.round]];
  $.innerHTML = `<div class="big"><p class="muted">Showdown · Round ${S.round + 1} of ${S.rounds.length}</p><div style="font-size:72px">${m.emoji}</div><h1>${m.title}</h1><p>${m.blurb}</p>
    <p class="muted">Each player secretly powers up their favourite finalist. Best score in the round sends +${BONUS} points.</p></div>
    <button class="gold wide" onclick="go('handoff',{who:0,next:'mini'})">Let's go</button>`;
}
let mg = null;
function miniPlay() {
  const kind = S.rounds[S.round];
  if (!mg) mg = { kind, phase: "ready", taps: 0, t0: 0, ms: null, held: null };
  const lock = (score) => { S.scores[S.round][S.who] = score; mg = null; if (S.who + 1 < S.players.length) go("handoff", { who: S.who + 1, next: "mini" }); else go("miniResults"); };
  window._lock = lock;
  if (kind === "tap") {
    const left = mg.phase === "go" ? Math.max(0, 5 - (performance.now() - mg.t0) / 1000) : 5;
    $.innerHTML = `<h2 class="center">👆 Tap Frenzy</h2><p class="center muted">${esc(S.players[S.who])}</p>
      <div class="pad" id="pad" style="background:${mg.phase === "go" ? "var(--pink)" : "var(--card)"}">${mg.phase === "ready" ? "Tap to start" : mg.phase === "go" ? mg.taps : `${mg.taps} taps!`}</div>
      <p class="center"><b id="tl">${mg.phase === "done" ? "Time!" : left.toFixed(1) + "s"}</b></p>
      ${mg.phase === "done" ? `<button class="gold wide" onclick="_lock(${mg.taps})">Lock it in</button>` : ""}`;
    document.getElementById("pad").onpointerdown = (e) => {
      e.preventDefault();
      if (mg.phase === "ready") { mg.phase = "go"; mg.t0 = performance.now(); mg.taps = 0; render();
        const iv = setInterval(() => { if (!mg || mg.phase !== "go") return clearInterval(iv); const l = 5 - (performance.now() - mg.t0) / 1000; if (l <= 0) { clearInterval(iv); mg.phase = "done"; buzz(80); render(); } else { const tl = document.getElementById("tl"); if (tl) tl.textContent = l.toFixed(1) + "s"; } }, 50); }
      else if (mg.phase === "go") { mg.taps++; buzz(5); e.currentTarget.textContent = mg.taps; }
    };
  } else if (kind === "reflex") {
    const col = { ready: "var(--card)", waiting: "#bf2640", go: "#4de673", result: "var(--card)" }[mg.phase];
    const txt = { ready: "Tap to start", waiting: "Wait for green…", go: "TAP!", result: mg.ms == null ? "Too early! 0 points" : `${mg.ms} ms` }[mg.phase];
    $.innerHTML = `<h2 class="center">⚡️ Quick Draw</h2><p class="center muted">${esc(S.players[S.who])}</p><div class="pad" id="pad" style="background:${col}">${txt}</div>
      ${mg.phase === "result" ? `<p class="center">Score: <b>${mg.ms == null ? 0 : Math.max(0, 1000 - mg.ms)}</b></p><button class="gold wide" onclick="_lock(${mg.ms == null ? 0 : Math.max(0, 1000 - mg.ms)})">Lock it in</button>` : ""}`;
    document.getElementById("pad").onpointerdown = (e) => {
      e.preventDefault();
      if (mg.phase === "ready") { mg.phase = "waiting"; render(); const me = mg; me.timer = setTimeout(() => { if (mg === me && me.phase === "waiting") { me.phase = "go"; me.t0 = performance.now(); buzz(30); render(); } }, 1500 + Math.random() * 3000); }
      else if (mg.phase === "waiting") { clearTimeout(mg.timer); mg.phase = "result"; mg.ms = null; buzz([40, 40, 40]); render(); }
      else if (mg.phase === "go") { mg.ms = Math.round(performance.now() - mg.t0); mg.phase = "result"; render(); }
    };
  } else {
    const score = (h) => Math.max(0, Math.round(1000 - Math.abs(h - 3) / 1.5 * 1000));
    $.innerHTML = `<h2 class="center">⏱️ Hold Your Nerve</h2><p class="center muted">${esc(S.players[S.who])}: hold for exactly 3.00 seconds</p>
      <div class="pad" id="pad" style="background:${mg.phase === "holding" ? "var(--cyan)" : "var(--card)"};color:${mg.phase === "holding" ? "#032" : "#fff"}">${mg.phase === "result" ? `${mg.held.toFixed(2)}s` : mg.phase === "holding" ? "<span id='hv'>0.0</span>" : "Press and hold"}</div>
      ${mg.phase === "result" ? `<p class="center">${Math.abs(mg.held - 3) < 0.05 ? "Bang on! " : ""}Score: <b>${score(mg.held)}</b></p><button class="gold wide" onclick="_lock(${score(mg.held)})">Lock it in</button>` : ""}`;
    const pad = document.getElementById("pad");
    pad.onpointerdown = (e) => {
      e.preventDefault(); if (mg.phase !== "ready") return; pad.setPointerCapture(e.pointerId);
      mg.phase = "holding"; mg.t0 = performance.now(); render(); buzz(10);
      const iv = setInterval(() => { const el = document.getElementById("hv"); if (!mg || mg.phase !== "holding" || !el) return clearInterval(iv); const s = (performance.now() - mg.t0) / 1000; el.textContent = s < 1 ? s.toFixed(1) : "?"; }, 50);
      const p2 = document.getElementById("pad"); p2.setPointerCapture && p2.setPointerCapture(e.pointerId);
      const up = () => { if (mg.phase !== "holding") return; mg.held = (performance.now() - mg.t0) / 1000; mg.phase = "result"; buzz(20); render(); };
      p2.onpointerup = p2.onpointercancel = up; window.addEventListener("pointerup", up, { once: true });
    };
  }
}
function miniResults() {
  const r = S.round, order = S.players.map((_, p) => p).sort((a, b) => S.scores[r][b] - S.scores[r][a]);
  $.innerHTML = `<h2>${MINIS[S.rounds[r]].emoji} ${MINIS[S.rounds[r]].title} results</h2>
    ${order.map((p, k) => `<div class="opt"><span class="rank">${k + 1}</span><span class="grow">${esc(S.players[p])}<br><span class="muted">for ${esc(S.options[champion(p)])}</span></span><span>${Math.round(S.scores[r][p])}<br><span class="muted">+${(norm(r, p) * BONUS).toFixed(1)}</span></span></div>`).join("")}
    <div style="flex:1"></div><button class="gold wide" onclick="S.round+1<S.rounds.length?go('miniIntro',{round:S.round+1}):go('reveal')">${S.round + 1 < S.rounds.length ? "Next round" : "Reveal the winner"}</button>`;
}
function reveal() {
  const rk = finalRanking(), w = rk[0];
  $.innerHTML = `<div class="big"><p class="muted">${esc(S.question)}</p><p class="podium">🏆</p><h1>${esc(S.options[w])}</h1><p class="muted">The gavel has spoken.</p>
    <div class="card" style="width:100%;text-align:left">${rk.map((i, k) => `<div class="row" style="margin:8px 0"><b class="grow">${["🥇", "🥈", "🥉"][k]} ${esc(S.options[i])}</b>
      <span>${total(i).toFixed(1)} <span class="muted">(${baseScore(i)} vote${bonus(i) ? ` + ${bonus(i).toFixed(1)} showdown` : ""})</span></span></div>`).join("")}</div></div>
    <div class="row"><button class="grow" onclick="go('setup')">New decision</button><button class="gold grow" onclick="start()">Rematch</button></div>`;
  const c = document.createElement("div"); c.className = "confetti";
  for (let i = 0; i < 60; i++) { const p = document.createElement("i"); p.style.left = Math.random() * 100 + "vw"; p.style.background = ["#ffc43d", "#ff5c8c", "#59dbff", "#fff"][i % 4]; p.style.animationDuration = 2 + Math.random() * 2 + "s"; p.style.animationDelay = Math.random() * 0.8 + "s"; c.appendChild(p); }
  document.body.appendChild(c); setTimeout(() => c.remove(), 5000); buzz([30, 60, 30, 60, 120]);
}
render();
