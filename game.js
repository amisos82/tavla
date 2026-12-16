// Tavla (backgammon) kuralları — sunucu tarafında yetkili oyun mantığı.
// Tahta: points[0..23]. Pozitif = beyaz (w), negatif = siyah (b).
// Beyaz 23 -> 0 yönünde oynar, evi 0-5. Siyah 0 -> 23 yönünde oynar, evi 18-23.

const OPP = { w: 'b', b: 'w' };

function initialPoints() {
  const p = new Array(24).fill(0);
  p[23] = 2; p[12] = 5; p[7] = 3; p[5] = 5;      // beyaz
  p[0] = -2; p[11] = -5; p[16] = -3; p[18] = -5; // siyah
  return p;
}

function newBoard() {
  return { points: initialPoints(), bar: { w: 0, b: 0 }, off: { w: 0, b: 0 } };
}

function cloneBoard(bd) {
  return { points: bd.points.slice(), bar: { ...bd.bar }, off: { ...bd.off } };
}

const own = (bd, i, c) => (c === 'w' ? bd.points[i] > 0 : bd.points[i] < 0);
const count = (bd, i) => Math.abs(bd.points[i]);
// Rakibin 2+ pulu yoksa nokta açıktır.
const isOpen = (bd, i, c) => !(count(bd, i) >= 2 && !own(bd, i, c) && bd.points[i] !== 0);

function allHome(bd, c) {
  if (bd.bar[c] > 0) return false;
  for (let i = 0; i < 24; i++) {
    if (own(bd, i, c) && bd.points[i] !== 0) {
      if (c === 'w' && i > 5) return false;
      if (c === 'b' && i < 18) return false;
    }
  }
  return true;
}

// Tek bir zarla yapılabilecek hamleler.
function singleMoves(bd, c, d) {
  const moves = [];
  if (bd.bar[c] > 0) {
    const to = c === 'w' ? 24 - d : d - 1;
    if (isOpen(bd, to, c)) moves.push({ from: 'bar', to, die: d });
    return moves;
  }
  const home = allHome(bd, c);
  for (let i = 0; i < 24; i++) {
    if (bd.points[i] === 0 || !own(bd, i, c)) continue;
    const to = c === 'w' ? i - d : i + d;
    if (to >= 0 && to <= 23) {
      if (isOpen(bd, to, c)) moves.push({ from: i, to, die: d });
    } else if (home) {
      const exact = c === 'w' ? to === -1 : to === 24;
      if (exact) {
        moves.push({ from: i, to: 'off', die: d });
      } else {
        // Zar fazla geliyorsa: daha geride pul yoksa toplanabilir.
        let behind = false;
        if (c === 'w') { for (let j = i + 1; j <= 5; j++) if (bd.points[j] > 0) behind = true; }
        else { for (let j = 18; j < i; j++) if (bd.points[j] < 0) behind = true; }
        if (!behind) moves.push({ from: i, to: 'off', die: d });
      }
    }
  }
  return moves;
}

function applyMove(bd, c, m) {
  const nb = cloneBoard(bd);
  const s = c === 'w' ? 1 : -1;
  if (m.from === 'bar') nb.bar[c]--; else nb.points[m.from] -= s;
  if (m.to === 'off') {
    nb.off[c]++;
  } else {
    // Tek rakip pulu (açık pul) vurulur.
    if (nb.points[m.to] === -s) { nb.points[m.to] = 0; nb.bar[OPP[c]]++; }
    nb.points[m.to] += s;
  }
  return nb;
}

function removeOne(arr, v) {
  const i = arr.indexOf(v);
  const r = arr.slice();
  r.splice(i, 1);
  return r;
}

// Kalan zarlarla en fazla kaç zar oynanabilir.
function maxUsable(bd, c, dice) {
  if (dice.length === 0) return 0;
  let best = 0;
  for (const d of [...new Set(dice)]) {
    for (const m of singleMoves(bd, c, d)) {
      const v = 1 + maxUsable(applyMove(bd, c, m), c, removeOne(dice, d));
      if (v > best) best = v;
      if (best === dice.length) return best;
    }
  }
  return best;
}

// Kurallara uygun bir sonraki adımlar (en çok zarı kullanma + büyük zar kuralı).
function legalMoves(bd, c, dice) {
  if (dice.length === 0) return [];
  const best = maxUsable(bd, c, dice);
  if (best === 0) return [];
  let res = [];
  for (const d of [...new Set(dice)]) {
    for (const m of singleMoves(bd, c, d)) {
      if (1 + maxUsable(applyMove(bd, c, m), c, removeOne(dice, d)) === best) res.push(m);
    }
  }
  if (best === 1 && dice.length === 2 && dice[0] !== dice[1]) {
    const hi = Math.max(dice[0], dice[1]);
    if (res.some(m => m.die === hi)) res = res.filter(m => m.die === hi);
  }
  return res;
}

const rollDie = () => 1 + Math.floor(Math.random() * 6);

const MATCH_TARGET = 3;

class Game {
  constructor() {
    this.score = { w: 0, b: 0 };      // içinde bulunulan maçın skoru
    this.matchesWon = { w: 0, b: 0 }; // masada kazanılan maçlar
    this.history = [];                // bu maçtaki oyunlar
    this.matchWinner = null;
    this.moveSeq = 0;
    this.lastMove = null;
    this.reset();
  }

  newMatch() {
    this.score = { w: 0, b: 0 };
    this.history = [];
    this.matchWinner = null;
    this.reset();
  }

  reset() {
    this.board = newBoard();
    this.phase = 'waiting'; // waiting | roll | move | gameover
    this.turn = null;
    this.dice = [];        // kalan zarlar
    this.rolled = [];      // atılan zarlar (gösterim için)
    this.turnStart = null; // geri alma için tur başı durumu
    this.movesThisTurn = 0;
    this.winner = null;
    this.mars = false;
    this.opening = null;   // { w, b } açılış zarları
    this.lastMessage = '';
    this.lastMove = null;
  }

  start() {
    // Açılış: herkes bir zar atar, büyük atan başlar ve yeniden zar atar.
    let w, b;
    do { w = rollDie(); b = rollDie(); } while (w === b);
    this.opening = { w, b };
    this.turn = w > b ? 'w' : 'b';
    this.phase = 'roll';
    this.lastMessage = `Açılış zarları: Beyaz ${w}, Siyah ${b}. ${this.turn === 'w' ? 'Beyaz' : 'Siyah'} başlıyor.`;
  }

  roll(c) {
    if (this.phase !== 'roll' || this.turn !== c) return 'Sıra sende değil.';
    const a = rollDie(), b2 = rollDie();
    this.rolled = [a, b2];
    this.dice = a === b2 ? [a, a, a, a] : [a, b2];
    this.turnStart = { board: cloneBoard(this.board), dice: this.dice.slice() };
    this.movesThisTurn = 0;
    this.phase = 'move';
    this.opening = null;
    if (legalMoves(this.board, c, this.dice).length === 0) {
      this.lastMessage = `${a}-${b2} geldi, oynanacak hamle yok.`;
    } else {
      this.lastMessage = '';
    }
    return null;
  }

  legal(c) {
    if (this.phase !== 'move' || this.turn !== c) return [];
    return legalMoves(this.board, c, this.dice);
  }

  move(c, m) {
    if (this.phase !== 'move' || this.turn !== c) return 'Sıra sende değil.';
    const ok = this.legal(c).find(x => x.from === m.from && x.to === m.to && x.die === m.die);
    if (!ok) return 'Bu hamle kurallara uygun değil.';
    const hit = ok.to !== 'off' && this.board.points[ok.to] === (c === 'w' ? -1 : 1);
    this.board = applyMove(this.board, c, ok);
    this.dice = removeOne(this.dice, ok.die);
    this.movesThisTurn++;
    this.lastMove = { seq: ++this.moveSeq, color: c, from: ok.from, to: ok.to, hit };
    if (this.board.off[c] === 15) this.finish(c);
    return null;
  }

  undo(c) {
    if (this.phase !== 'move' || this.turn !== c || !this.turnStart) return 'Geri alınacak hamle yok.';
    this.board = cloneBoard(this.turnStart.board);
    this.dice = this.turnStart.dice.slice();
    this.movesThisTurn = 0;
    this.lastMove = null;
    return null;
  }

  confirm(c) {
    if (this.phase !== 'move' || this.turn !== c) return 'Sıra sende değil.';
    if (this.legal(c).length > 0) return 'Oynaman gereken zar var.';
    this.turn = OPP[c];
    this.phase = 'roll';
    this.dice = [];
    this.rolled = [];
    this.turnStart = null;
    this.movesThisTurn = 0;
    this.lastMessage = '';
    return null;
  }

  finish(c) {
    this.phase = 'gameover';
    this.winner = c;
    this.mars = this.board.off[OPP[c]] === 0;
    const pts = this.mars ? 2 : 1;
    this.score[c] += pts;
    this.history.push({ winner: c, mars: this.mars, points: pts });
    this.dice = [];
    if (this.score[c] >= MATCH_TARGET) {
      this.matchWinner = c;
      this.matchesWon[c]++;
    }
  }

  publicState() {
    return {
      board: this.board, phase: this.phase, turn: this.turn,
      dice: this.dice, rolled: this.rolled, movesThisTurn: this.movesThisTurn,
      winner: this.winner, mars: this.mars, score: this.score,
      opening: this.opening, lastMessage: this.lastMessage,
      matchTarget: MATCH_TARGET, matchWinner: this.matchWinner,
      matchesWon: this.matchesWon, history: this.history, lastMove: this.lastMove,
    };
  }
}

module.exports = { Game, MATCH_TARGET, legalMoves, singleMoves, applyMove, newBoard, maxUsable };
