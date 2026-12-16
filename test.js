// Kural testleri: node test.js
const assert = require('assert');
const { Game, legalMoves, newBoard, maxUsable } = require('./game');

const empty = () => ({ points: new Array(24).fill(0), bar: { w: 0, b: 0 }, off: { w: 0, b: 0 } });
let passed = 0;
const t = (name, fn) => { fn(); passed++; console.log('✓', name); };

t('başlangıç dizilişi 15+15 pul', () => {
  const b = newBoard();
  assert.strictEqual(b.points.filter(v => v > 0).reduce((a, v) => a + v, 0), 15);
  assert.strictEqual(-b.points.filter(v => v < 0).reduce((a, v) => a + v, 0), 15);
});

t('kırık pul önce bardan girmeli', () => {
  const b = newBoard(); b.points[5] = 4; b.bar.w = 1;
  const m = legalMoves(b, 'w', [3, 5]);
  assert(m.length > 0 && m.every(x => x.from === 'bar'));
});

t('kapalı kapıya giriş yok', () => {
  const b = empty(); b.bar.w = 1; b.points[0] = 1;
  for (let i = 18; i < 24; i++) b.points[i] = -2;
  assert.strictEqual(legalMoves(b, 'w', [3, 5]).length, 0);
});

t('açık pul vurulur', () => {
  const g = new Game(); g.board = empty();
  g.board.points[10] = 1; g.board.points[7] = -1; g.board.points[0] = 14;
  g.phase = 'move'; g.turn = 'w'; g.dice = [3, 1];
  assert.strictEqual(g.move('w', { from: 10, to: 7, die: 3 }), null);
  assert.strictEqual(g.board.bar.b, 1);
  assert.strictEqual(g.board.points[7], 1);
});

t('mümkünse iki zar da oynanmalı', () => {
  // Beyaz 8'de tek pul: 6 önce oynanırsa 2 oynanamıyor olsun.
  const b = empty(); b.points[8] = 1; b.points[0] = 14;
  b.points[6] = -2; // 8-2=6 kapalı
  // 6 ile 8->2, sonra 2 ile 2->0 mümkün; 2 ile 8->6 kapalı. Sadece 6 başlangıç olmalı.
  const m = legalMoves(b, 'w', [6, 2]);
  assert(m.length > 0);
  assert(m.every(x => !(x.from === 8 && x.die === 2)));
  assert.strictEqual(maxUsable(b, 'w', [6, 2]), 2);
});

t('tek zar oynanabiliyorsa büyük zar oynanmalı', () => {
  const b = empty(); b.points[20] = 1;           // beyaz tek pul
  b.points[15] = -2; b.points[14] = -2;          // 20-5=15 ve 20-6=14? -> 6 açık olsun
  b.points[14] = 0;
  b.points[9] = -2;                              // 14-5=9 kapalı, 15-6=9 kapalı → toplam tek zar
  b.points[0] = 14;
  // 6: 20->14 açık, sonra 5: 14->9 kapalı. 5: 20->15 kapalı. → yalnız 6.
  const m = legalMoves(b, 'w', [5, 6]);
  assert.deepStrictEqual(m.map(x => x.die), [6]);
});

t('çift zarda 4 hamle', () => {
  const g = new Game(); g.board = newBoard(); g.phase = 'move'; g.turn = 'w'; g.dice = [1, 1, 1, 1];
  for (let k = 0; k < 4; k++) {
    const m = g.legal('w')[0];
    assert(m, 'hamle olmalı');
    assert.strictEqual(g.move('w', m), null);
  }
  assert.strictEqual(g.legal('w').length, 0);
});

t('toplama: hepsi evdeyken ve büyük zar', () => {
  const b = empty(); b.points[2] = 1; b.points[0] = 14;
  const m = legalMoves(b, 'w', [6, 1]);
  assert(m.some(x => x.from === 2 && x.to === 'off' && x.die === 6));
});

t('toplama: geride pul varken büyük zarla toplanmaz', () => {
  const b = empty(); b.points[4] = 1; b.points[1] = 14;
  const m = legalMoves(b, 'w', [6, 6, 6, 6]);
  assert(m.every(x => x.from === 4));
});

t('ev dışında pul varken toplama yok', () => {
  const b = empty(); b.points[7] = 1; b.points[0] = 14;
  const m = legalMoves(b, 'w', [1, 2]);
  assert(m.every(x => x.to !== 'off'));
});

t('siyah için toplama', () => {
  const b = empty(); b.points[23] = -15;
  const m = legalMoves(b, 'b', [1, 3]);
  assert(m.some(x => x.to === 'off'));
});

t('mars ve maç sonu', () => {
  const g = new Game();
  for (let n = 0; n < 2; n++) {
    g.reset(); g.board = empty(); g.board.points[0] = 1; g.board.off.w = 14; g.board.points[23] = -15;
    g.phase = 'move'; g.turn = 'w'; g.dice = [1, 2];
    assert.strictEqual(g.move('w', { from: 0, to: 'off', die: 2 }), null); // tek zar oynanabiliyor → büyük zar
    assert.strictEqual(g.phase, 'gameover');
    assert.strictEqual(g.mars, true);
  }
  assert.strictEqual(g.score.w, 4);
  assert.strictEqual(g.matchWinner, 'w');
  assert.strictEqual(g.matchesWon.w, 1);
  g.newMatch();
  assert.deepStrictEqual(g.score, { w: 0, b: 0 });
  assert.strictEqual(g.matchesWon.w, 1);
});

t('geri alma tur başına döner', () => {
  const g = new Game(); g.start(); const c = g.turn;
  g.roll(c);
  const before = JSON.stringify(g.board);
  const m = g.legal(c)[0];
  if (m) { g.move(c, m); g.undo(c); }
  assert.strictEqual(JSON.stringify(g.board), before);
});

t('rastgele 300 oyun hatasız biter', () => {
  for (let n = 0; n < 300; n++) {
    const g = new Game(); g.start();
    let guard = 0;
    while (g.phase !== 'gameover' && guard++ < 5000) {
      const c = g.turn;
      if (g.phase === 'roll') { assert.strictEqual(g.roll(c), null); continue; }
      const L = g.legal(c);
      if (L.length === 0) { assert.strictEqual(g.confirm(c), null); continue; }
      assert.strictEqual(g.move(c, L[Math.floor(Math.random() * L.length)]), null);
      // pul sayısı korunmalı
      const bd = g.board;
      const w = bd.points.filter(v => v > 0).reduce((a, v) => a + v, 0) + bd.bar.w + bd.off.w;
      const b = -bd.points.filter(v => v < 0).reduce((a, v) => a + v, 0) + bd.bar.b + bd.off.b;
      assert.strictEqual(w, 15); assert.strictEqual(b, 15);
    }
    assert.strictEqual(g.phase, 'gameover');
  }
});

console.log(`\n${passed} test geçti.`);
