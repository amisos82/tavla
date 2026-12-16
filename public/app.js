(() => {
  'use strict';

  // ---------- Yardımcılar ----------
  const $ = (id) => document.getElementById(id);
  const NS = 'http://www.w3.org/2000/svg';
  const store = {
    get(k, d = null) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  };
  const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const OPP = { w: 'b', b: 'w' };
  const COLOR_TR = { w: 'Beyaz', b: 'Siyah' };

  function el(tag, attrs = {}, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  function toast(text) {
    const t = $('toast');
    t.textContent = text;
    t.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.add('hidden'), 2600);
  }

  let playerId = store.get('tavla.pid');
  if (!playerId) {
    playerId = (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
    store.set('tavla.pid', playerId);
  }

  // ---------- Ses ----------
  let muted = store.get('tavla.muted') === '1';
  let actx = null;
  function ac() {
    if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
    if (actx.state === 'suspended') actx.resume();
    return actx;
  }
  function noiseBurst(ctx, t, dur, freq, gain) {
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.2;
    const g = ctx.createGain(); g.gain.value = gain;
    src.connect(f); f.connect(g); g.connect(ctx.destination);
    src.start(t);
  }
  function soundTock() {
    if (muted) return; const ctx = ac(); if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(110, t + 0.08);
    g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.13);
    noiseBurst(ctx, t, 0.04, 1800, 0.25);
  }
  function soundDice() {
    if (muted) return; const ctx = ac(); if (!ctx) return;
    const t = ctx.currentTime;
    for (let i = 0; i < 7; i++) noiseBurst(ctx, t + i * 0.055 + Math.random() * 0.02, 0.05, 2200 + Math.random() * 1500, 0.22);
  }
  function soundWin() {
    if (muted) return; const ctx = ac(); if (!ctx) return;
    const t = ctx.currentTime;
    [523, 659, 784, 1046].forEach((f, i) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + i * 0.12);
      g.gain.exponentialRampToValueAtTime(0.18, t + i * 0.12 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.12 + 0.4);
      o.connect(g); g.connect(ctx.destination); o.start(t + i * 0.12); o.stop(t + i * 0.12 + 0.45);
    });
  }

  // ---------- Masa / lobi ----------
  const params = new URLSearchParams(location.search);
  const roomCode = (params.get('masa') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);

  function makeCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = '';
    for (let i = 0; i < 5; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
  }

  if (!roomCode) {
    $('lobby').classList.remove('hidden');
    $('newTableBtn').onclick = () => { location.search = '?masa=' + makeCode(); };
    $('joinForm').onsubmit = (e) => {
      e.preventDefault();
      const c = $('joinCode').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (c) location.search = '?masa=' + c;
    };
    return;
  }

  $('game').classList.remove('hidden');
  $('tableCode').textContent = roomCode;
  document.title = `Tavla — Masa ${roomCode}`;

  const shareUrl = () => location.origin + location.pathname + '?masa=' + roomCode;
  async function copyLink() {
    try { await navigator.clipboard.writeText(shareUrl()); toast('Link kopyalandı, arkadaşına gönder!'); }
    catch { prompt('Bu linki kopyala:', shareUrl()); }
  }
  $('copyLinkBtn').onclick = copyLink;

  $('soundBtn').textContent = muted ? '🔇' : '🔊';
  $('soundBtn').onclick = () => {
    muted = !muted; store.set('tavla.muted', muted ? '1' : '0');
    $('soundBtn').textContent = muted ? '🔇' : '🔊';
    if (!muted) soundTock();
  };

  // ---------- İsim ----------
  let myName = store.get('tavla.name', '');
  function askName(cb) {
    $('nameModal').classList.remove('hidden');
    $('nameInput').value = myName;
    setTimeout(() => $('nameInput').focus(), 50);
    $('nameForm').onsubmit = (e) => {
      e.preventDefault();
      const n = $('nameInput').value.trim().slice(0, 20);
      if (!n) return;
      myName = n; store.set('tavla.name', n);
      $('nameModal').classList.add('hidden');
      cb();
    };
  }
  $('renameBtn').onclick = () => askName(() => send({ type: 'join', room: roomCode, playerId, name: myName }));

  // ---------- Bağlantı ----------
  let ws = null;
  let state = null;
  let prevState = null;
  let reconnectTimer = null;
  let pingTimer = null;

  function send(obj) {
    if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj));
  }

  function connect() {
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    ws = new WebSocket(`${proto}//${location.host}`);
    ws.onopen = () => {
      $('reconnect').classList.add('hidden');
      $('connBadge').className = 'conn ok';
      send({ type: 'join', room: roomCode, playerId, name: myName });
      clearInterval(pingTimer);
      pingTimer = setInterval(() => send({ type: 'ping' }), 25000);
    };
    ws.onmessage = (ev) => {
      let m; try { m = JSON.parse(ev.data); } catch { return; }
      if (m.type === 'state') onState(m);
      else if (m.type === 'error') toast(m.message);
      else if (m.type === 'chat') addChat(m.message, true);
      else if (m.type === 'chatHistory') { $('chatLog').innerHTML = ''; m.messages.forEach(x => addChat(x, false)); }
    };
    ws.onclose = () => {
      clearInterval(pingTimer);
      $('connBadge').className = 'conn bad';
      $('reconnect').classList.remove('hidden');
      clearTimeout(reconnectTimer);
      reconnectTimer = setTimeout(connect, 2000);
    };
    ws.onerror = () => { try { ws.close(); } catch {} };
  }

  // ---------- Tahta geometrisi ----------
  const W = 1060, H = 680;
  const LEFT_X = 30, BAR_X = 450, BAR_W = 60, RIGHT_X = 510, FIELD_END = 930;
  const TRAY_X = 950, TRAY_W = 80;
  const TOP = 30, BOTTOM = 650, PW = 70, TRI_H = 262, R = 29, STEP = 53;

  const bottomColor = () => (state && state.you === 'b' ? 'b' : 'w');
  const disp = (i) => (bottomColor() === 'w' ? i : 23 - i);
  const colOf = (di) => (di < 12 ? 11 - di : di - 12);
  const colX = (c) => (c < 6 ? LEFT_X + c * PW + PW / 2 : RIGHT_X + (c - 6) * PW + PW / 2);
  const isBottomRow = (di) => di < 12;

  function stackPos(i, k) {
    const di = disp(i);
    const x = colX(colOf(di));
    const kk = Math.min(k, 4);
    const y = isBottomRow(di) ? BOTTOM - R - 2 - kk * STEP : TOP + R + 2 + kk * STEP;
    return { x, y };
  }
  function barPos(color, k) {
    const x = BAR_X + BAR_W / 2;
    const kk = Math.min(k, 3);
    return color === bottomColor()
      ? { x, y: H / 2 + 62 + kk * 50 }
      : { x, y: H / 2 - 62 - kk * 50 };
  }
  function trayPos(color, k) {
    const x = TRAY_X + TRAY_W / 2;
    return color === bottomColor()
      ? { x, y: BOTTOM - 10 - k * 13 }
      : { x, y: TOP + 10 + k * 13 };
  }

  // ---------- Statik katman (ahşap, üçgenler, efektler) ----------
  const svg = $('board');

  function buildDefs() {
    const defs = el('defs', {}, svg);
    defs.innerHTML = `
      <linearGradient id="walnut" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#5b3219"/><stop offset=".5" stop-color="#3f2111"/><stop offset="1" stop-color="#2b160a"/>
      </linearGradient>
      <linearGradient id="maple" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#d9b07a"/><stop offset=".5" stop-color="#c99a5f"/><stop offset="1" stop-color="#b9874c"/>
      </linearGradient>
      <filter id="grainDark" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">
        <feTurbulence type="fractalNoise" baseFrequency="0.0025 0.075" numOctaves="4" seed="11"/>
        <feColorMatrix type="matrix" values="0 0 0 0 0.10  0 0 0 0 0.05  0 0 0 0 0.02  1.9 0 0 0 -0.72"/>
      </filter>
      <filter id="grainLight" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">
        <feTurbulence type="fractalNoise" baseFrequency="0.09 0.004" numOctaves="4" seed="3"/>
        <feColorMatrix type="matrix" values="0 0 0 0 0.35  0 0 0 0 0.18  0 0 0 0 0.06  1.5 0 0 0 -0.55"/>
      </filter>
      <filter id="shadow" x="-30%" y="-30%" width="160%" height="170%">
        <feDropShadow dx="0" dy="3" stdDeviation="2.6" flood-color="#000" flood-opacity=".5"/>
      </filter>
      <filter id="softShadow" x="-20%" y="-20%" width="140%" height="160%">
        <feDropShadow dx="0" dy="6" stdDeviation="5" flood-color="#000" flood-opacity=".45"/>
      </filter>
      <filter id="innerShade" x="0" y="0" width="100%" height="100%">
        <feFlood flood-color="#000" flood-opacity=".55" result="f"/>
        <feComposite in="f" in2="SourceAlpha" operator="out" result="o"/>
        <feGaussianBlur in="o" stdDeviation="9" result="b"/>
        <feComposite in="b" in2="SourceAlpha" operator="in"/>
      </filter>
      <linearGradient id="triDark" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#3a1c0f"/><stop offset="1" stop-color="#6a341a"/>
      </linearGradient>
      <linearGradient id="triLight" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#f6ecd6"/><stop offset="1" stop-color="#dcc69c"/>
      </linearGradient>
      <radialGradient id="chkW" cx=".38" cy=".32" r=".75">
        <stop offset="0" stop-color="#fffdf6"/><stop offset=".55" stop-color="#f0e5cc"/><stop offset="1" stop-color="#c7b18a"/>
      </radialGradient>
      <radialGradient id="chkB" cx=".38" cy=".32" r=".75">
        <stop offset="0" stop-color="#7a4b38"/><stop offset=".5" stop-color="#3a2219"/><stop offset="1" stop-color="#140a06"/>
      </radialGradient>
      <linearGradient id="slabW" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#cbb790"/>
      </linearGradient>
      <linearGradient id="slabB" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#6b4434"/><stop offset="1" stop-color="#1a0d08"/>
      </linearGradient>
      <linearGradient id="dieW" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#fffef9"/><stop offset="1" stop-color="#e6dac0"/>
      </linearGradient>
      <linearGradient id="dieB" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#5a3628"/><stop offset="1" stop-color="#1c0f0a"/>
      </linearGradient>
      <linearGradient id="brass" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#f7dc8f"/><stop offset=".5" stop-color="#c99a3a"/><stop offset="1" stop-color="#7d5a1a"/>
      </linearGradient>
      <radialGradient id="vignette" cx=".5" cy=".5" r=".75">
        <stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/>
      </radialGradient>
    `;
  }

  function buildStatic() {
    const g = el('g', { id: 'static' }, svg);
    // Dış çerçeve (ceviz)
    el('rect', { x: 0, y: 0, width: W, height: H, rx: 22, fill: 'url(#walnut)' }, g);
    el('rect', { x: 0, y: 0, width: W, height: H, rx: 22, filter: 'url(#grainDark)', fill: '#000' }, g);
    el('rect', { x: 3, y: 3, width: W - 6, height: H - 6, rx: 20, fill: 'none', stroke: 'rgba(255,220,170,.18)', 'stroke-width': 2 }, g);
    el('rect', { x: 10, y: 10, width: W - 20, height: H - 20, rx: 16, fill: 'none', stroke: 'rgba(0,0,0,.45)', 'stroke-width': 2 }, g);

    // Oyun alanları (akçaağaç) ve toplama yuvası
    const fields = [
      { x: LEFT_X, w: BAR_X - LEFT_X },
      { x: RIGHT_X, w: FIELD_END - RIGHT_X },
    ];
    for (const f of fields) {
      el('rect', { x: f.x, y: TOP, width: f.w, height: BOTTOM - TOP, fill: 'url(#maple)' }, g);
      el('rect', { x: f.x, y: TOP, width: f.w, height: BOTTOM - TOP, fill: '#000', filter: 'url(#grainLight)' }, g);
    }
    // Üçgenler
    for (let c = 0; c < 12; c++) {
      const x0 = c < 6 ? LEFT_X + c * PW : RIGHT_X + (c - 6) * PW;
      const inset = 3;
      // üst sıra
      el('path', {
        d: `M${x0 + inset},${TOP} L${x0 + PW - inset},${TOP} L${x0 + PW / 2},${TOP + TRI_H} Z`,
        fill: c % 2 === 0 ? 'url(#triDark)' : 'url(#triLight)', stroke: 'rgba(40,20,8,.35)', 'stroke-width': 1,
      }, g);
      // alt sıra (renkler çapraz)
      el('path', {
        d: `M${x0 + inset},${BOTTOM} L${x0 + PW - inset},${BOTTOM} L${x0 + PW / 2},${BOTTOM - TRI_H} Z`,
        fill: c % 2 === 0 ? 'url(#triLight)' : 'url(#triDark)', stroke: 'rgba(40,20,8,.35)', 'stroke-width': 1,
      }, g);
      // kakma süs: üçgen tabanında küçük baklava
      for (const yb of [TOP + 10, BOTTOM - 10]) {
        el('path', { d: `M${x0 + PW / 2},${yb - 5} l5,5 l-5,5 l-5,-5 Z`, fill: 'url(#brass)', opacity: .55 }, g);
      }
    }
    // İç gölge + vinyet
    for (const f of fields) {
      el('rect', { x: f.x, y: TOP, width: f.w, height: BOTTOM - TOP, fill: 'url(#vignette)' }, g);
      el('rect', { x: f.x, y: TOP, width: f.w, height: BOTTOM - TOP, fill: '#000', filter: 'url(#innerShade)' }, g);
      el('rect', { x: f.x - 1.5, y: TOP - 1.5, width: f.w + 3, height: BOTTOM - TOP + 3, fill: 'none', stroke: '#1b0d05', 'stroke-width': 3 }, g);
    }

    // Orta bar: menteşeler
    el('rect', { x: BAR_X + 4, y: TOP, width: BAR_W - 8, height: BOTTOM - TOP, rx: 6, fill: 'rgba(0,0,0,.18)' }, g);
    for (const hy of [TOP + 70, BOTTOM - 110]) {
      el('rect', { x: BAR_X + 14, y: hy, width: BAR_W - 28, height: 40, rx: 4, fill: 'url(#brass)', filter: 'url(#shadow)' }, g);
      for (const k of [0, 1, 2]) el('circle', { cx: BAR_X + BAR_W / 2, cy: hy + 8 + k * 12, r: 2.2, fill: '#6b4a14' }, g);
    }
    // Ortadaki madalyon
    el('circle', { cx: BAR_X + BAR_W / 2, cy: H / 2, r: 15, fill: 'url(#brass)', filter: 'url(#shadow)' }, g);
    el('circle', { cx: BAR_X + BAR_W / 2, cy: H / 2, r: 9, fill: 'none', stroke: '#6b4a14', 'stroke-width': 1.5 }, g);

    // Toplama yuvası
    el('rect', { x: TRAY_X, y: TOP, width: TRAY_W, height: BOTTOM - TOP, rx: 8, fill: '#1c0e06' }, g);
    el('rect', { x: TRAY_X, y: TOP, width: TRAY_W, height: BOTTOM - TOP, rx: 8, fill: '#000', filter: 'url(#innerShade)' }, g);
    el('rect', { x: TRAY_X + 6, y: H / 2 - 2, width: TRAY_W - 12, height: 4, rx: 2, fill: 'url(#brass)', opacity: .7 }, g);

    el('g', { id: 'labels' }, svg);
    el('g', { id: 'dynamic' }, svg);
    el('g', { id: 'fx' }, svg);
    el('g', { id: 'hits' }, svg);
  }

  buildDefs();
  buildStatic();

  // ---------- Çizim ----------
  function drawChecker(parent, x, y, color, opts = {}) {
    const g = el('g', { filter: 'url(#shadow)' }, parent);
    el('circle', { cx: x, cy: y, r: R, fill: color === 'w' ? 'url(#chkW)' : 'url(#chkB)', stroke: color === 'w' ? '#a8916a' : '#050201', 'stroke-width': 1.5 }, g);
    el('circle', { cx: x, cy: y, r: R * 0.72, fill: 'none', stroke: color === 'w' ? 'rgba(120,90,50,.35)' : 'rgba(255,210,170,.14)', 'stroke-width': 1.5 }, g);
    el('circle', { cx: x, cy: y, r: R * 0.42, fill: 'none', stroke: color === 'w' ? 'rgba(120,90,50,.25)' : 'rgba(255,210,170,.10)', 'stroke-width': 1.2 }, g);
    el('ellipse', { cx: x - R * 0.28, cy: y - R * 0.38, rx: R * 0.38, ry: R * 0.18, fill: '#fff', opacity: color === 'w' ? .55 : .12 }, g);
    if (opts.label) {
      el('circle', { cx: x, cy: y, r: 13, fill: color === 'w' ? '#3a1c0f' : '#f4ead4', opacity: .9 }, g);
      const t = el('text', { x, y: y + 5, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 700, 'font-family': 'Inter, sans-serif', fill: color === 'w' ? '#f4ead4' : '#3a1c0f' }, g);
      t.textContent = opts.label;
    }
    if (opts.selectable) {
      el('circle', { cx: x, cy: y, r: R + 3, fill: 'none', stroke: '#f5c542', 'stroke-width': opts.selected ? 5 : 3, class: 'sel-glow' }, g);
    }
    return g;
  }

  function drawDie(parent, cx, cy, value, color, used, rolling, size = 54) {
    const g = el('g', { class: 'die-g' + (rolling ? ' rolling' : ''), opacity: used ? .35 : 1 }, parent);
    const s = size, h = s / 2;
    el('rect', { x: cx - h, y: cy - h, width: s, height: s, rx: s * 0.2, fill: color === 'b' ? 'url(#dieB)' : 'url(#dieW)', stroke: color === 'b' ? '#0a0503' : '#b9a57c', 'stroke-width': 1.5, filter: 'url(#softShadow)' }, g);
    el('rect', { x: cx - h + 4, y: cy - h + 3, width: s - 8, height: s * 0.35, rx: s * 0.15, fill: '#fff', opacity: color === 'b' ? .06 : .35 }, g);
    const o = s * 0.27;
    const P = {
      1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]],
      4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
      6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
    };
    for (const [dx, dy] of P[value]) {
      el('circle', { cx: cx + dx * o, cy: cy + dy * o, r: s * 0.085, fill: color === 'b' ? '#f4ead4' : (value === 1 ? '#9e1b1b' : '#2a160b') }, g);
    }
    return g;
  }

  function pipCount(board, c) {
    let s = board.bar[c] * 25;
    for (let i = 0; i < 24; i++) {
      const v = board.points[i];
      if (c === 'w' && v > 0) s += v * (i + 1);
      if (c === 'b' && v < 0) s += -v * (24 - i);
    }
    return s;
  }

  let selected = null;
  let lastRollKey = '';
  let animating = null;
  let rollCounter = 0;
  let hitsBuiltFor = null;

  // Tıklama alanları yalnızca bakış yönü değişince yeniden kurulur (çift tıklama bozulmasın).
  function buildHits() {
    const bc = bottomColor();
    if (hitsBuiltFor === bc) return;
    hitsBuiltFor = bc;
    const hits = $('hits');
    hits.innerHTML = '';
    for (let i = 0; i < 24; i++) {
      const di = disp(i);
      const c = colOf(di);
      const x0 = c < 6 ? LEFT_X + c * PW : RIGHT_X + (c - 6) * PW;
      const y0 = isBottomRow(di) ? H / 2 : TOP;
      const r = el('rect', { x: x0, y: y0, width: PW, height: H / 2 - TOP, fill: 'transparent', class: 'hit-area' }, hits);
      r.addEventListener('click', () => onPoint(i));
      r.addEventListener('dblclick', (e) => { e.preventDefault(); onDouble(i); });
    }
    const barHit = el('rect', { x: BAR_X, y: TOP, width: BAR_W, height: BOTTOM - TOP, fill: 'transparent', class: 'hit-area' }, hits);
    barHit.addEventListener('click', () => onPoint('bar'));
    const trayHit = el('rect', { x: TRAY_X, y: TOP, width: TRAY_W, height: BOTTOM - TOP, fill: 'transparent', class: 'hit-area' }, hits);
    trayHit.addEventListener('click', () => onTray());
  }

  function legalList() { return (state && state.legal) || []; }
  function sources() { return new Set(legalList().map(m => String(m.from))); }
  function targetsFor(from) { return legalList().filter(m => String(m.from) === String(from)); }

  function render() {
    if (!state) return;
    const dyn = $('dynamic'), fx = $('fx'), labels = $('labels');
    dyn.innerHTML = ''; fx.innerHTML = ''; labels.innerHTML = '';
    const bd = state.board;
    const bc = bottomColor(), tc = OPP[bc];
    const srcs = sources();
    const targets = selected !== null ? targetsFor(selected) : [];

    // Nokta numaraları (alttaki oyuncunun bakışıyla)
    for (let di = 0; di < 24; di++) {
      const x = colX(colOf(di));
      const y = isBottomRow(di) ? BOTTOM + 20 : TOP - 9;
      const t = el('text', { x, y, 'text-anchor': 'middle', 'font-size': 12, 'font-family': 'Inter, sans-serif', fill: 'rgba(255,225,180,.45)', 'font-weight': 600 }, labels);
      t.textContent = di + 1;
    }

    // Noktalardaki pullar
    for (let i = 0; i < 24; i++) {
      const v = bd.points[i];
      if (v === 0) continue;
      const color = v > 0 ? 'w' : 'b';
      const n = Math.abs(v);
      const shown = Math.min(n, 5);
      for (let k = 0; k < shown; k++) {
        const p = stackPos(i, k);
        const isTop = k === shown - 1;
        const g = drawChecker(dyn, p.x, p.y, color, {
          label: isTop && n > 5 ? String(n) : null,
          selectable: isTop && srcs.has(String(i)),
          selected: isTop && String(selected) === String(i),
        });
        if (isTop) { g.dataset.pt = String(i); }
      }
    }

    // Bar
    for (const c of ['w', 'b']) {
      const n = bd.bar[c];
      for (let k = 0; k < Math.min(n, 4); k++) {
        const p = barPos(c, k);
        const isTop = k === Math.min(n, 4) - 1;
        const g = drawChecker(dyn, p.x, p.y, c, {
          label: isTop && n > 4 ? String(n) : null,
          selectable: isTop && c === state.you && srcs.has('bar'),
          selected: isTop && selected === 'bar',
        });
        if (isTop) g.dataset.pt = 'bar-' + c;
      }
    }

    // Toplanan pullar (yan görünüm)
    for (const c of ['w', 'b']) {
      for (let k = 0; k < bd.off[c]; k++) {
        const p = trayPos(c, k);
        const isBottomSide = c === bc;
        el('rect', {
          x: p.x - 30, y: isBottomSide ? p.y - 11 : p.y, width: 60, height: 11, rx: 3,
          fill: c === 'w' ? 'url(#slabW)' : 'url(#slabB)', stroke: c === 'w' ? '#a8916a' : '#050201', 'stroke-width': 1,
        }, dyn);
      }
      if (bd.off[c] > 0) {
        const p = trayPos(c, bd.off[c]);
        const t = el('text', { x: p.x, y: c === bc ? p.y - 6 : p.y + 16, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 700, 'font-family': 'Inter, sans-serif', fill: 'rgba(255,225,180,.7)' }, dyn);
        t.textContent = bd.off[c];
      }
    }

    // Hedef işaretleri
    for (const m of targets) {
      if (m.to === 'off') {
        el('rect', { x: TRAY_X + 3, y: H / 2 + 6, width: TRAY_W - 6, height: BOTTOM - H / 2 - 9, rx: 8, fill: 'rgba(245,197,66,.18)', stroke: '#f5c542', 'stroke-width': 3, class: 'target-mark' }, fx);
        continue;
      }
      const v = bd.points[m.to];
      const ownN = (state.you === 'w' && v > 0) || (state.you === 'b' && v < 0) ? Math.abs(v) : 0;
      const p = stackPos(m.to, ownN);
      el('circle', { cx: p.x, cy: p.y, r: R, fill: 'rgba(245,197,66,.28)', stroke: '#f5c542', 'stroke-width': 3, 'stroke-dasharray': '6 5', class: 'target-mark' }, fx);
      const t = el('text', { x: p.x, y: p.y + 6, 'text-anchor': 'middle', 'font-size': 17, 'font-weight': 800, 'font-family': 'Inter, sans-serif', fill: '#fff3c4', class: 'target-mark' }, fx);
      t.textContent = m.die;
    }

    // Zarlar
    drawDice(fx);

    buildHits();
    void tc;
  }

  function drawDice(parent) {
    const bc = bottomColor();
    const sideX = (color) => (color === bc ? (RIGHT_X + FIELD_END) / 2 : (LEFT_X + BAR_X) / 2);
    const cy = H / 2;

    if (state.phase === 'roll' && state.opening) {
      const key = 'open-' + state.opening.w + state.opening.b + state.turn;
      const rolling = key !== lastRollKey;
      if (rolling) { lastRollKey = key; soundDice(); }
      for (const c of ['w', 'b']) drawDie(parent, sideX(c), cy, state.opening[c], c, false, rolling);
      return;
    }
    if (state.phase !== 'move' || !state.rolled || state.rolled.length === 0) return;

    const key = 'roll-' + state._rollId;
    const rolling = state._freshRoll && key !== lastRollKey;
    if (rolling) { lastRollKey = key; soundDice(); }

    const [a, b] = state.rolled;
    const color = state.turn;
    const x = sideX(color);
    const remaining = state.dice.slice();
    if (a === b) {
      const usedN = 4 - remaining.length;
      const pos = [-87, -29, 29, 87];
      pos.forEach((dx, idx) => drawDie(parent, x + dx, cy, a, color, idx < usedN, rolling, 50));
    } else {
      const rem = remaining.slice();
      const used = (v) => { const k = rem.indexOf(v); if (k >= 0) { rem.splice(k, 1); return false; } return true; };
      drawDie(parent, x - 36, cy, a, color, used(a), rolling);
      drawDie(parent, x + 36, cy, b, color, used(b), rolling);
    }
  }

  // ---------- Etkileşim ----------
  function myTurnMove() { return state && state.phase === 'move' && state.turn === state.you; }

  function doMove(from, to) {
    const cands = legalList().filter(m => String(m.from) === String(from) && String(m.to) === String(to));
    if (!cands.length) return false;
    cands.sort((x, y) => x.die - y.die);
    const m = cands[0];
    send({ type: 'move', from: m.from, to: m.to, die: m.die });
    selected = null;
    return true;
  }

  function onPoint(i) {
    if (!myTurnMove()) return;
    if (selected !== null && i !== 'bar' && doMove(selected, i)) return;
    const key = String(i);
    if (sources().has(key)) {
      selected = String(selected) === key ? null : (i === 'bar' ? 'bar' : i);
    } else {
      selected = null;
    }
    render();
  }

  function onDouble(i) {
    if (!myTurnMove()) return;
    const opts = targetsFor(i);
    if (!opts.length) return;
    opts.sort((x, y) => y.die - x.die);
    send({ type: 'move', from: opts[0].from, to: opts[0].to, die: opts[0].die });
    selected = null;
  }

  function onTray() {
    if (!myTurnMove() || selected === null) return;
    doMove(selected, 'off');
  }

  $('mainBtn').onclick = () => {
    if (!state) return;
    ac();
    if (state.phase === 'roll' && state.turn === state.you) send({ type: 'roll' });
    else if (state.phase === 'move' && state.turn === state.you) send({ type: 'confirm' });
    else if (state.phase === 'gameover') send({ type: 'newGame' });
  };
  $('undoBtn').onclick = () => { selected = null; send({ type: 'undo' }); };

  document.addEventListener('keydown', (e) => {
    if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!$('mainBtn').disabled) $('mainBtn').click(); }
    if (e.key === 'Backspace' || (e.key === 'z' && (e.ctrlKey || e.metaKey))) { if (!$('undoBtn').disabled) $('undoBtn').click(); }
    if (e.key === 'Escape') { selected = null; render(); }
  });

  // ---------- Animasyon ----------
  function posForMove(board, color, where, isFrom) {
    if (where === 'bar') return barPos(color, Math.max(0, board.bar[color] - (isFrom ? 1 : 0)));
    if (where === 'off') return trayPos(color, board.off[color]);
    const n = Math.abs(board.points[where]);
    return stackPos(where, Math.max(0, Math.min(n - 1, 4)));
  }

  function animateMove(lm, oldBoard) {
    const from = posForMove(oldBoard, lm.color, lm.from, true);
    const to = lm.to === 'off'
      ? trayPos(lm.color, state.board.off[lm.color] - 1)
      : posForMove(state.board, lm.color, lm.to, false);
    // Hedefteki gerçek pulu geçici gizle
    const target = lm.to === 'off' ? null : $('dynamic').querySelector(`[data-pt="${lm.to}"]`);
    if (target) target.style.opacity = '0';
    const ghost = el('g', {}, $('fx'));
    drawChecker(ghost, 0, 0, lm.color);
    const t0 = performance.now(), dur = 300;
    const lift = 40;
    if (animating) cancelAnimationFrame(animating);
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur);
      const e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const x = from.x + (to.x - from.x) * e;
      const y = from.y + (to.y - from.y) * e - Math.sin(Math.PI * k) * lift;
      ghost.setAttribute('transform', `translate(${x},${y})`);
      if (k < 1) animating = requestAnimationFrame(step);
      else {
        animating = null;
        ghost.remove();
        if (target) target.style.opacity = '1';
        soundTock();
      }
    };
    animating = requestAnimationFrame(step);
  }

  // ---------- Durum işleme ----------
  function onState(s) {
    prevState = state;
    s._freshRoll = !!(prevState && s.phase === 'move' && s.rolled && s.rolled.length &&
      (prevState.phase !== 'move' || prevState.turn !== s.turn));
    if (!prevState && s.phase === 'move') s._freshRoll = false;
    if (s._freshRoll) rollCounter++;
    s._rollId = rollCounter;
    state = s;

    // Seçim geçerli değilse sıfırla
    if (selected !== null && !sources().has(String(selected))) selected = null;
    if (myTurnMove()) {
      const srcs = sources();
      if (srcs.size === 1 && srcs.has('bar')) selected = 'bar';
    }

    render();

    const lm = s.lastMove;
    if (prevState && lm && (!prevState.lastMove || prevState.lastMove.seq !== lm.seq)) {
      animateMove(lm, prevState.board);
    }
    if (prevState && prevState.phase !== 'gameover' && s.phase === 'gameover') soundWin();

    renderUI();
  }

  function playerStrip(color) {
    const p = state.players[color];
    const active = (state.phase === 'roll' || state.phase === 'move') && state.turn === color;
    const isYou = state.you === color;
    const score = state.score[color];
    let pips = '';
    for (let k = 0; k < state.matchTarget; k++) pips += `<span class="pip ${k < score ? 'full' : ''}"></span>`;
    const name = p ? esc(p.name) : '<span class="muted">Rakip bekleniyor…</span>';
    return {
      active,
      html: `
        <span class="chip ${color}"></span>
        <div>
          <div class="pname">${name}${isYou ? '<span class="you">(sen)</span>' : ''}</div>
          <div class="pmeta">
            ${p ? `<span><span class="dot ${p.online ? 'on' : 'off'}"></span> ${p.online ? 'çevrim içi' : 'ayrıldı'}</span>` : ''}
            <span>${COLOR_TR[color]}</span>
            <span class="pipcount">Pip: ${pipCount(state.board, color)}</span>
          </div>
        </div>
        <div class="pscore">
          ${active ? '<span class="turn-tag">Sırada</span>' : ''}
          <div class="pips">${pips}</div>
          <div class="bigscore">${score}</div>
        </div>`,
    };
  }

  function nameOf(c) { return state.players[c] ? state.players[c].name : COLOR_TR[c]; }

  function renderUI() {
    const bc = bottomColor(), tc = OPP[bc];
    const top = playerStrip(tc), bot = playerStrip(bc);
    $('playerTop').innerHTML = top.html; $('playerTop').classList.toggle('active', top.active);
    $('playerBottom').innerHTML = bot.html; $('playerBottom').classList.toggle('active', bot.active);

    // Durum metni + butonlar
    const mb = $('mainBtn'), ub = $('undoBtn');
    let status = '';
    mb.disabled = true; ub.disabled = true; mb.classList.remove('pulse');
    const legal = legalList();
    const turnName = state.turn ? esc(nameOf(state.turn)) : '';

    if (state.phase === 'waiting') {
      status = state.you ? 'Rakip bekleniyor. Linki arkadaşına gönder 👉' : 'Oyuncular bekleniyor.';
      mb.textContent = 'Zar At';
    } else if (state.phase === 'roll') {
      mb.textContent = 'Zar At 🎲';
      if (state.turn === state.you) {
        status = state.opening ? `${esc(state.lastMessage)} Zar atma sırası sende.` : 'Zar atma sırası sende.';
        mb.disabled = false; mb.classList.add('pulse');
      } else {
        status = state.opening ? esc(state.lastMessage) : `${turnName} zar atıyor…`;
      }
    } else if (state.phase === 'move') {
      if (state.turn === state.you) {
        ub.disabled = state.movesThisTurn === 0;
        if (legal.length === 0) {
          mb.textContent = state.movesThisTurn === 0 ? 'Pas Geç' : 'Onayla ✓';
          mb.disabled = false; mb.classList.add('pulse');
          status = state.movesThisTurn === 0 ? (state.lastMessage || 'Oynanacak hamle yok.') : 'Hamleni onayla ya da geri al.';
        } else {
          mb.textContent = 'Onayla ✓';
          status = selected !== null ? 'Altın işaretli yere tıkla.' : 'Oynamak istediğin pula tıkla (çift tıklama: büyük zarı oynar).';
        }
      } else {
        mb.textContent = 'Onayla ✓';
        status = `${turnName} oynuyor…`;
      }
    } else if (state.phase === 'gameover') {
      mb.textContent = state.matchWinner ? 'Yeni Maç' : 'Sonraki Oyun';
      mb.disabled = !state.you; if (state.you) mb.classList.add('pulse');
      status = state.matchWinner ? `🏆 ${esc(nameOf(state.matchWinner))} maçı kazandı!` : `${esc(nameOf(state.winner))} oyunu kazandı.`;
    }
    if (!state.you && state.phase !== 'waiting') status = '👀 İzleyicisin. ' + status;
    $('status').innerHTML = status;

    // Tahta üstü pencere
    const ov = $('overlay');
    if (state.phase === 'waiting' && state.you) {
      ov.classList.remove('hidden');
      ov.innerHTML = `<div class="overlay-card">
        <div class="title">Rakip Bekleniyor</div>
        <div class="sub">Bu linki arkadaşına gönder, girdiği anda oyun başlar.</div>
        <div class="share"><input readonly value="${esc(shareUrl())}"><button class="btn btn-gold" id="ovCopy">Kopyala</button></div>
      </div>`;
      $('ovCopy').onclick = copyLink;
    } else if (state.phase === 'gameover') {
      ov.classList.remove('hidden');
      const w = state.winner;
      ov.innerHTML = `<div class="overlay-card">
        <div class="title">${state.matchWinner ? '🏆 Maç Bitti' : 'Oyun Bitti'}</div>
        <div class="sub"><b>${esc(nameOf(w))}</b> ${state.matchWinner ? 'maçı kazandı!' : 'kazandı.'}<br>
          Skor: ${esc(nameOf('w'))} ${state.score.w} – ${state.score.b} ${esc(nameOf('b'))}
          ${state.mars ? '<br><span class="mars-tag">MARS</span>' : ''}</div>
        ${state.you ? `<button class="btn btn-gold btn-lg" id="ovNext">${state.matchWinner ? 'Yeni Maç' : 'Sonraki Oyun'}</button>` : '<div class="muted small">Oyuncular devam edecek…</div>'}
      </div>`;
      const nb = $('ovNext'); if (nb) nb.onclick = () => send({ type: 'newGame' });
    } else {
      ov.classList.add('hidden'); ov.innerHTML = '';
    }

    renderScoreboard();
    $('specCount').textContent = state.spectators ? `${state.spectators} izleyici` : '';
  }

  function renderScoreboard() {
    const nw = esc(nameOf('w')), nb = esc(nameOf('b'));
    const items = state.history.map((h, i) => `
      <li><span>Oyun ${i + 1}: <b>${esc(nameOf(h.winner))}</b></span>
      <span>${h.mars ? '<span class="badge mars">MARS +2</span>' : '<span class="badge">+1</span>'}</span></li>`).join('');
    $('scoreboard').innerHTML = `
      <div class="sb-match">
        <div><div class="sb-name"><span class="chip w" style="display:inline-block;width:12px;height:12px;vertical-align:middle;margin-right:5px"></span>${nw}</div><div class="sb-num">${state.score.w}</div></div>
        <div class="sb-vs">—</div>
        <div><div class="sb-name"><span class="chip b" style="display:inline-block;width:12px;height:12px;vertical-align:middle;margin-right:5px"></span>${nb}</div><div class="sb-num">${state.score.b}</div></div>
      </div>
      <div class="sb-target">Maç ${state.matchTarget} sayıya · Mars 2 sayı</div>
      <ul class="sb-list">${items || '<li class="muted">Henüz biten oyun yok.</li>'}</ul>
      <div class="sb-matches"><span>Kazanılan maçlar</span><span>${nw} <b>${state.matchesWon.w}</b> – <b>${state.matchesWon.b}</b> ${nb}</span></div>`;
  }

  // ---------- Sohbet ----------
  function addChat(m, live) {
    const log = $('chatLog');
    const div = document.createElement('div');
    const time = new Date(m.ts).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    if (m.system) {
      div.className = 'msg system';
      div.textContent = m.text;
    } else {
      div.className = 'msg';
      div.innerHTML = `<span class="who ${m.color || 's'}">${esc(m.name)}</span>${esc(m.text)}<span class="time">${time}</span>`;
      if (live && state && m.name !== myName) soundTock();
    }
    const atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 60;
    log.appendChild(div);
    if (atBottom || !live) log.scrollTop = log.scrollHeight;
  }

  $('chatForm').onsubmit = (e) => {
    e.preventDefault();
    const t = $('chatInput').value.trim();
    if (!t) return;
    send({ type: 'chat', text: t });
    $('chatInput').value = '';
  };
  document.querySelectorAll('.quick button').forEach(b => {
    b.onclick = () => send({ type: 'chat', text: b.dataset.q });
  });

  // ---------- Başlat ----------
  $('reconnect').classList.remove('hidden');
  if (myName) connect();
  else askName(connect);
})();
