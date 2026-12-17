"use strict";
// Room networking for Gavel. Uses PeerJS (WebRTC data channels, MIT licence, vendored in peerjs.min.js) with the free
// PeerJS cloud server for matchmaking: phones connect to the host phone directly, no Gavel server needed.
// For local testing, add ?net=bc to the URL to use a BroadcastChannel stand-in between tabs of one browser.
(() => {
  class Emitter { constructor() { this.h = {}; } on(e, f) { (this.h[e] ||= []).push(f); return this; } emit(e, ...a) { (this.h[e] || []).forEach((f) => { try { f(...a); } catch (x) { console.error(x); } }); } }
  // ---- BroadcastChannel stand-in with the small slice of the PeerJS API that Gavel uses ----
  const bc = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("gavel-net") : null, live = {};
  class FakeConn extends Emitter { constructor(peer, cid, remote) { super(); this.peer = remote; this._p = peer; this.cid = cid; this.open = false; }
    send(d) { bc.postMessage({ k: "data", to: this.peer, from: this._p.id, cid: this.cid, d: JSON.parse(JSON.stringify(d)) }); }
    close() { if (!this.open) return; this.open = false; bc.postMessage({ k: "close", to: this.peer, from: this._p.id, cid: this.cid }); this.emit("close"); } }
  class FakePeer extends Emitter {
    constructor(id) { super(); this.id = id || "p" + Math.random().toString(36).slice(2, 10); this.conns = {}; this.destroyed = false;
      if (id && live[id]) { setTimeout(() => this.emit("error", { type: "unavailable-id" })); return; }
      live[this.id] = this; bc.postMessage({ k: "hello", id: this.id });
      addEventListener("pagehide", () => this.destroy());
      this._l = (ev) => this._msg(ev.data); bc.addEventListener("message", this._l); setTimeout(() => this.emit("open", this.id), 30); }
    _msg(m) {
      if (this.destroyed) return;
      if (m.k === "hello" && m.id === this.id) bc.postMessage({ k: "taken", id: this.id });
      if (m.k === "taken" && m.id === this.id && !this._ok) this.emit("error", { type: "unavailable-id" });
      if (m.to !== this.id) return;
      if (m.k === "connect") { const c = new FakeConn(this, m.cid, m.from); c.open = true; this.conns[m.cid] = c; bc.postMessage({ k: "accept", to: m.from, from: this.id, cid: m.cid }); this.emit("connection", c); setTimeout(() => c.emit("open"), 10); }
      else if (m.k === "accept") { const c = this.conns[m.cid]; if (c) { c.open = true; clearTimeout(c._t); c.emit("open"); } }
      else if (m.k === "data") { const c = this.conns[m.cid]; if (c && c.open) c.emit("data", m.d); }
      else if (m.k === "close") { const c = this.conns[m.cid]; if (c && c.open) { c.open = false; c.emit("close"); } } }
    connect(target) { const cid = Math.random().toString(36).slice(2), c = new FakeConn(this, cid, target); this.conns[cid] = c;
      bc.postMessage({ k: "connect", to: target, from: this.id, cid }); c._t = setTimeout(() => { if (!c.open) this.emit("error", { type: "peer-unavailable" }); }, 2500); return c; }
    destroy() { Object.values(this.conns).forEach((c) => c.close()); this.destroyed = true; delete live[this.id]; bc.removeEventListener("message", this._l); }
  }

  const useBC = /[?&]net=bc\b/.test(location.search) && bc;
  window.GavelNet = {
    makePeer(id) {
      if (useBC) { const p = new FakePeer(id); setTimeout(() => (p._ok = true), 400); return p; }
      if (!window.Peer) throw new Error("Peer library missing");
      return new window.Peer(id, { debug: 0 });
    },
    prefix: "gavel-party-room-v1-",
  };
})();
