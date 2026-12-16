const http = require('http');
const path = require('path');
const express = require('express');
const { WebSocketServer } = require('ws');
const { Game } = require('./game');

const app = express();
app.use(express.static(path.join(__dirname, 'public')));
app.get('/health', (_req, res) => res.send('ok'));

const server = http.createServer(app);
const wss = new WebSocketServer({ server, maxPayload: 16 * 1024 });

// masa kodu -> { game, seats, sockets, chat, emptySince }
const rooms = new Map();
const COLOR_TR = { w: 'Beyaz', b: 'Siyah' };

function getRoom(code) {
  if (!rooms.has(code)) {
    rooms.set(code, {
      game: new Game(), seats: { w: null, b: null },
      sockets: new Set(), chat: [], emptySince: null,
    });
  }
  return rooms.get(code);
}

function seatOf(room, playerId) {
  if (room.seats.w && room.seats.w.id === playerId) return 'w';
  if (room.seats.b && room.seats.b.id === playerId) return 'b';
  return null;
}

function online(room, color) {
  const seat = room.seats[color];
  if (!seat) return false;
  for (const ws of room.sockets) if (ws.playerId === seat.id && ws.readyState === 1) return true;
  return false;
}

const nameOf = (room, c) => (room.seats[c] ? room.seats[c].name : COLOR_TR[c]);

function addChat(room, entry) {
  const msg = { ...entry, ts: Date.now() };
  room.chat.push(msg);
  if (room.chat.length > 100) room.chat.shift();
  for (const ws of room.sockets) {
    if (ws.readyState === 1) ws.send(JSON.stringify({ type: 'chat', message: msg }));
  }
}

const system = (room, text) => addChat(room, { system: true, text });

function broadcast(room) {
  const base = room.game.publicState();
  const players = {
    w: room.seats.w ? { name: room.seats.w.name, online: online(room, 'w') } : null,
    b: room.seats.b ? { name: room.seats.b.name, online: online(room, 'b') } : null,
  };
  const spectators = [...room.sockets].filter(ws => ws.readyState === 1 && !seatOf(room, ws.playerId)).length;
  for (const ws of room.sockets) {
    if (ws.readyState !== 1) continue;
    const you = seatOf(room, ws.playerId);
    ws.send(JSON.stringify({
      type: 'state', ...base, players, you, spectators,
      legal: you ? room.game.legal(you) : [],
    }));
  }
}

function sendError(ws, msg) {
  if (ws.readyState === 1) ws.send(JSON.stringify({ type: 'error', message: msg }));
}

const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.lastChat = 0;
  ws.on('pong', () => { ws.isAlive = true; });

  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'ping') return;

    if (msg.type === 'join') {
      const code = clean(msg.room, 12).toUpperCase().replace(/[^A-Z0-9]/g, '');
      const playerId = clean(msg.playerId, 40);
      const name = clean(msg.name, 20) || 'Oyuncu';
      if (!code || !playerId) return sendError(ws, 'Geçersiz masa.');
      const room = getRoom(code);
      ws.room = room; ws.playerId = playerId; ws.name = name;
      room.sockets.add(ws);
      room.emptySince = null;

      let seat = seatOf(room, playerId);
      const isNew = !seat;
      if (!seat) {
        if (!room.seats.w) { room.seats.w = { id: playerId, name }; seat = 'w'; }
        else if (!room.seats.b) { room.seats.b = { id: playerId, name }; seat = 'b'; }
      } else {
        room.seats[seat].name = name;
      }
      ws.send(JSON.stringify({ type: 'chatHistory', messages: room.chat }));
      if (isNew) system(room, seat ? `${name} masaya oturdu (${COLOR_TR[seat]}).` : `${name} izlemeye geldi.`);
      if (room.seats.w && room.seats.b && room.game.phase === 'waiting') {
        room.game.start();
        system(room, room.game.lastMessage);
      }
      return broadcast(room);
    }

    const room = ws.room;
    if (!room) return;

    if (msg.type === 'chat') {
      const text = clean(msg.text, 300);
      if (!text) return;
      const now = Date.now();
      if (now - ws.lastChat < 400) return; // basit spam koruması
      ws.lastChat = now;
      const c = seatOf(room, ws.playerId);
      return addChat(room, { name: c ? nameOf(room, c) : ws.name, color: c, text });
    }

    const c = seatOf(room, ws.playerId);
    if (!c) return sendError(ws, 'İzleyicisin, hamle yapamazsın.');
    const g = room.game;
    let err = null;

    switch (msg.type) {
      case 'roll': err = g.roll(c); break;
      case 'move': {
        const from = msg.from === 'bar' ? 'bar' : Number(msg.from);
        const to = msg.to === 'off' ? 'off' : Number(msg.to);
        err = g.move(c, { from, to, die: Number(msg.die) });
        if (!err && g.phase === 'gameover') {
          const last = g.history[g.history.length - 1];
          system(room, `${nameOf(room, c)} oyunu kazandı${last.mars ? ' — MARS! (+2)' : ' (+1)'}. Skor: ${g.score.w}-${g.score.b}`);
          if (g.matchWinner) system(room, `🏆 ${nameOf(room, c)} maçı kazandı!`);
        }
        break;
      }
      case 'undo': err = g.undo(c); break;
      case 'confirm': err = g.confirm(c); break;
      case 'newGame':
        if (g.phase !== 'gameover') { err = 'Oyun henüz bitmedi.'; break; }
        if (g.matchWinner) { g.newMatch(); system(room, 'Yeni maç başladı.'); }
        else g.reset();
        if (room.seats.w && room.seats.b) { g.start(); system(room, g.lastMessage); }
        break;
      default: return;
    }
    if (err) sendError(ws, err);
    broadcast(room);
  });

  ws.on('close', () => {
    const room = ws.room;
    if (!room) return;
    room.sockets.delete(ws);
    if (room.sockets.size === 0) room.emptySince = Date.now();
    broadcast(room);
  });
});

// Ölü bağlantıları temizle, boş masaları 2 saat sonra sil.
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) { ws.terminate(); continue; }
    ws.isAlive = false;
    ws.ping();
  }
  const now = Date.now();
  for (const [code, room] of rooms) {
    if (room.emptySince && now - room.emptySince > 2 * 60 * 60 * 1000) rooms.delete(code);
  }
}, 30000);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Tavla sunucusu ${PORT} portunda çalışıyor`));
