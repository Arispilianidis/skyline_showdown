// Runs the real game script from index.html inside Node, with a minimal fake page, so rules can be tested without a browser.
const fs = require('fs'), path = require('path'), vm = require('vm');
const FILE = process.env.GAME_HTML || path.join(__dirname, '..', 'index.html');
const html = fs.readFileSync(FILE, 'utf8');
const src = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
const script = new vm.Script(src, { filename: 'index.html' });

const compiled = new Map();

function store() { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) } }
function el() { return { innerHTML: '', style: {}, dataset: {}, value: '', className: '', remove() {}, appendChild() {}, addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 }) } }

// One browser window. `run(code)` evaluates code inside it, `flush()` runs its pending timers in time order.
function page() {
  const app = el(), timers = []; let id = 0, now = 0;
  const c = {
    console, performance: { now: () => now }, localStorage: store(), sessionStorage: store(), innerWidth: 1366, innerHeight: 768,
    document: { getElementById: i => i === 'app' ? app : null, querySelector: () => null, querySelectorAll: () => [], createElement: el, addEventListener() {}, body: el() },
    addEventListener() {}, confirm: () => true, setInterval: () => 0, clearInterval() {},
    setTimeout: (f, ms = 0) => { timers.push({ id: ++id, f, at: now + ms }); return id },
    clearTimeout: i => { const k = timers.findIndex(t => t.id === i); if (k >= 0) timers.splice(k, 1) }
  };
  c.window = c; vm.createContext(c); script.runInContext(c);
  const run = code => { let s = compiled.get(code); if (!s) { s = new vm.Script(code); if (compiled.size < 5e4) compiled.set(code, s) } return s.runInContext(c) };
  const p = {
    c, run, app, timers,
    step() { if (!timers.length) return false; timers.sort((a, b) => a.at - b.at || a.id - b.id); const t = timers.shift(); now = Math.max(now, t.at); t.f(); return true },
    flush(max = 1e5) { let n = 0; while (n++ < max && p.step()); return n },
    get G() { return run('G') }, get html() { return app.innerHTML },
    act(name, ...a) { return c[name](...a) }
  };
  return p;
}

// A game set up for one rule check: seat 0 is the human and to move, seat 1 is the rival. Nothing happens by itself.
// opt: t (titans), hp, en, dt, keep, g/h (marker positions, positive is seat 0's side), dice, mkt (card names), cur, ph, rolls, first
const FACE = { s: 0, h: 1, e: 2, f: 3, d: 4, x: 5 }; // smash heal energy fame destruction special
const dice = s => [...s].map(x => FACE[x]);
function game(opt = {}) {
  if (opt.ed === 'b') return tbgame(opt);
  const p = page();
  p.run('autoRoll=()=>{};ai=()=>{};RS=12345;');
  const t = opt.t || [1, 1];
  p.run(`startWith(${t[0]},${t[1]});RS=12345;`);
  if (p.G.cur !== 0) p.run('G.cur=0;G.snap=null;G.en=[0,1];');
  p.G.first = false;
  p.run('beginTurn()');
  const G = p.G;
  G.log.length = 0; G.en = [0, 0];
  for (const k of ['hp', 'en', 'dt', 'mx']) if (opt[k]) G[k] = [...opt[k]];
  p.id = n => { const i = p.run('C').findIndex(c => c[0] === n); if (i < 0) throw new Error('no card ' + n); return i };
  if (opt.keep) { G.keep = opt.keep.map(a => [...a]); const used = G.keep.flat().map(p.id); G.deck = G.deck.filter(i => !used.includes(i)); G.mkt = G.mkt.map(i => used.includes(i) ? G.deck.pop() : i) }
  p.token = (id, m, s, f) => p.run(`setTok({id:${JSON.stringify(id)}},${JSON.stringify(m)},${s},${!!f})`);
  for (const a of opt.tokens || []) p.token(...a);
  if (opt.g) G.pos.g = opt.g; if (opt.h) G.pos.h = opt.h;
  if (opt.mkt) { G.mkt = opt.mkt.map(p.id); G.deck = G.deck.filter(i => !G.mkt.includes(i)) }
  if (opt.first) G.first = true;
  if (opt.cur) { G.cur = opt.cur; G.snap = null }
  if (opt.begin) p.run('beginTurn()');
  if (opt.dice) { G.dice = dice(opt.dice); G.hold = G.dice.map(() => false); G.rolls = opt.rolls || 3; G.ph = 'roll' }
  if (opt.ph) G.ph = opt.ph;
  // Buy a card as seat 0: puts it in the rightmost space with enough energy, then answers the Buzz token placement by skipping to `at`.
  p.buy = (n, at) => {
    G.ph = 'buy'; const i = p.id(n); G.mkt = [G.mkt[0], G.mkt[1], i].map((x, k) => k < 2 && x === i ? G.deck.find(d => d !== i && !G.mkt.includes(d)) : x);
    G.deck = G.deck.filter(d => !G.mkt.includes(d)); if (!opt.en) G.en[0] = 20;
    const before = G.en[0]; p.act('buy', 2);
    if (G.place) { const l = p.run('spots(G.place)'), q = at || l.find(q => Math.abs(q.s) === 7) || l[0]; p.act('put', q.m, q.s, q.f) }
    return before;
  };
  // Ends the current player's turn, from any phase.
  p.end = () => { const G = p.G; G.ph = 'buy'; G.place = null; p.run('end()') };
  p.resolve = s => { if (s) { G.dice = dice(s); G.hold = G.dice.map(() => false) } G.rolls = G.rolls || 3; G.ph = 'roll'; p.act('resolve') };
  p.cell = m => p.run(`cellAt('${m}',G.pos['${m}'])`);
  return p;
}

// A Tokyo Bay position for one rule check (opt.ed 'b' in game()). Seat 0 is to move, nothing happens by itself.
// opt: t (monsters, indexes into TBM), hp, en, dt, keep, cap (captured tile types per seat), pos {g,h}, tl {g:{pos:type},h:{...}}, dice, rolls, mkt (card names), cur, ph, ds (stack, last is drawn first), sup
function tbgame(opt = {}) {
  const p = page();
  p.run('autoRoll=()=>{};ai=()=>{};tbAi=()=>{};tbShop=()=>{};tbAiAns=()=>{};ED=EDT.b;RS=12345;');
  const t = opt.t || [0, 1];
  p.run(`startWith(${t[0]},${t[1]},'b');RS=12345;`);
  if (p.G.cur !== 0) p.run('G.cur=0;G.snap=null;G.en=[0,1];');
  p.G.first = false; p.run('tbBegin()');
  const G = p.G; G.log.length = 0; G.en = [0, 0];
  for (const k of ['hp', 'en', 'dt', 'mx', 'sup']) if (opt[k]) G[k] = opt[k].map(x => Array.isArray(x) ? [...x] : x);
  p.id = n => { const i = p.run('CB').findIndex(c => c[0] === n); if (i < 0) throw new Error('no card ' + n); return i };
  if (opt.keep) { G.keep = opt.keep.map(a => [...a]); const used = G.keep.flat().map(p.id); G.deck = G.deck.filter(i => !used.includes(i)); G.mkt = G.mkt.map(i => used.includes(i) ? G.deck.pop() : i) }
  if (opt.cap) G.cap = opt.cap.map(a => [...a]);
  if (opt.pos) Object.assign(G.pos, opt.pos);
  if (opt.tl) for (const m of ['g', 'h']) Object.assign(G.tl[m], opt.tl[m] || {});
  if (opt.ds) G.ds = [...opt.ds];
  if (opt.mkt) { G.mkt = opt.mkt.map(p.id); G.deck = G.deck.filter(i => !G.mkt.includes(i)) }
  if (opt.cur) { G.cur = opt.cur; G.snap = null }
  if (opt.dice) { G.dice = dice(opt.dice); G.hold = G.dice.map(() => false); G.rolls = opt.rolls || 3; G.ph = 'roll' }
  if (opt.ph) G.ph = opt.ph;
  // Answers every open question the cheap way (no support token, first option), or with the given choices in order.
  p.pass = (...c) => { let n = 0; while (p.G.q && n++ < 40) { const q = p.G.q, i = c.length ? c.shift() : q.k === 'sup' ? q.o.length - 1 : 0; p.run('ME=' + q.p); p.act('tbAns', i); p.run('ME=0') } };
  p.buy = (n, ...c) => { G.ph = 'buy'; const i = p.id(n); G.mkt = [G.mkt[0], G.mkt[1], i].map((x, k) => k < 2 && x === i ? G.deck.find(d => d !== i && !G.mkt.includes(d)) : x); G.deck = G.deck.filter(d => !G.mkt.includes(d)); if (!opt.en) G.en[0] = 30; const b = G.en[0]; p.act('buy', 2); p.pass(...c); return b };
  p.resolve = (s, ...c) => { if (s) { G.dice = dice(s); G.hold = G.dice.map(() => false) } G.rolls = G.rolls || 3; G.ph = 'roll'; p.act('resolve'); p.pass(...c) };
  p.end = () => { p.G.q = null; p.G.ph = 'buy'; p.run('tbEnd()') };
  return p;
}
module.exports = { page, game, tbgame, dice, FACE, html, src };
