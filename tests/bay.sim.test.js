// Tokyo Bay: random whole games (offline, against the computer, two windows online). BAY=1500 for a longer run.
const { test } = require('node:test'), A = require('node:assert/strict');
const { page, tbgame } = require('./harness.js');
const N = +process.env.BAY || 150, M = Math.ceil(N / 3);
const rng = s => n => { s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 13), 3266489917) >>> 0; return ((t ^ (t >>> 16)) >>> 0) % n };

// Every action the seat `me` may take now, the same ones the page offers as buttons.
function moves(p, me) {
  const G = p.G, m = []; if (G.over != null) return m;
  if (G.q) return G.q.p === me ? G.q.o.map((_, i) => ['tbAns', i]) : [];
  if (G.cur !== me) return m;
  if (G.ph === 'roll') {
    if (!G.rolls) { m.push(['roll'], ['roll']); if (p.run('tbCanSdt(G.cur)')) m.push(['sdt']) }
    else { G.dice.forEach((_, i) => { if (p.run(`canTog(${i})`)) m.push(['tog', i]) }); if (p.run('tbCanRoll(G.cur)')) m.push(['roll'], ['roll'], ['roll']); m.push(['resolve'], ['resolve']) }
  }
  if (G.ph === 'buy') {
    for (const i of [0, 1, 2]) { if (p.run(`canBuy(${i})`)) m.push(['buy', i], ['buy', i], ['buy', i]); if (G.keep[me].includes('Alien Metabolism') && !G.amU[me]) m.push(['tbAm', i]) }
    G.bh[me].forEach((_, i) => m.push(['tbBun', i])); m.push(['end'], ['end']); if (G.en[me] >= 2) m.push(['refresh']);
  }
  return m;
}
function legal(p, why) {
  const G = p.G, f = (c, m) => { if (!c) A.fail(m + ' after ' + why + ' ' + JSON.stringify({ hp: G.hp, mx: G.mx, w: p.run('tbWinners()'), ph: G.ph, cur: G.cur, cap: G.cap, en: G.en, keep: G.keep, log: G.log.slice(0, 5).map(l => l.replace(/<[^>]+>/g, '·')) })) }, CB = p.run('CB'), int = Number.isInteger;
  const lists = new Set(), walk = o => { for (const v of Object.values(o)) if (v && typeof v === 'object') { A.ok(!lists.has(v), 'shared list in the state after ' + why); lists.add(v); walk(v) } }; walk({ ...p.G, log: 0 });
  for (const s of [0, 1]) {
    f(int(G.hp[s]) && G.hp[s] >= 0 && G.hp[s] <= G.mx[s], `life ${G.hp} of ${G.mx}`); f(int(G.en[s]) && G.en[s] >= 0, `energy ${G.en}`); f(int(G.dt[s]) && G.dt[s] >= 0 && G.dt[s] <= 2, `dice tokens ${G.dt}`);
    f(G.keep[s].every(n => 'KR'.includes(CB.find(c => c[0] === n)?.[1] || '-')), 'only Keep cards are kept ' + G.keep[s]); f(G.sh[s] >= 0 && G.sh[s] <= 4, 'shields'); f(G.sup[s].length + G.sa[s].length <= 6, 'support tokens');
    f(G.cap[s].length <= 3, 'captured'); f(G.dmgT[s] >= 0, 'damage taken');
  }
  const names = [...G.keep[0], ...G.keep[1], ...G.mkt.map(i => CB[i][0]), ...G.deck.map(i => CB[i][0])]; f(G.mkt.length === 3 && names.every(x => x), 'market ' + G.mkt); f(new Set(names).size === names.length, 'every card exists once: ' + names.filter((c, i) => names.indexOf(c) !== i)); f(names.length <= 50, 'cards');
  f(G.dice.length <= 12 && G.dice.length === G.hold.length && G.dice.every(d => d >= 0 && d < 6), 'dice ' + G.dice); f(G.rolls <= 8, 'rolls ' + G.rolls); f(['roll', 'res', 'buy'].includes(G.ph), 'phase ' + G.ph);
  const board = [], seen = {};
  for (const m of ['g', 'h']) { f(G.pos[m] >= -4 && G.pos[m] <= 4, 'marker on the track'); f(G.pos[m] === 0 || G.tl[m][G.pos[m]], 'marker on a tile'); for (const k of Object.keys(G.tl[m])) { f(+k >= -4 && +k <= 4 && +k !== 0, 'tile position ' + k); board.push(G.tl[m][k]) } }
  for (const t of [...G.ds, ...board, ...G.cap[0], ...G.cap[1], ...G.kt[0], ...G.kt[1]]) seen[t] = (seen[t] || 0) + 1;
  for (const t of [1, 2, 3, 4]) f(seen[t] === 6, `tiles of type ${t}: ${seen[t]}`); for (const t of [101, 102, 103, 104]) f((seen[t] || 0) <= 2, 'king tiles');
  const win = p.run('tbWinners()'), tie = G.hp[0] <= 0 && G.hp[1] <= 0;
  if (G.over == null) f(!win.length && !tie, 'the game should have ended'); else if (G.over === 2) f(tie, 'tie without reason'); else f(win.some(w => w[0] === G.over), `seat ${G.over} won without a reason`);
  if (G.q) f(G.q.p === 0 || G.q.p === 1, 'question seat'), f(G.q.o.length > 0, 'question without answers');
  f(!/undefined|NaN|\[object|null/.test(G.log.slice(0, 6).join(' ')), 'log: ' + G.log.slice(0, 6)); f(!/You (goes|skips|takes|gains)\b/.test(G.log[0] || ''), 'grammar: ' + G.log[0]);
}
const quick = (p, g) => { if (g % 6) p.run('draw_=()=>{}') };
function play(p, pick, seats, hook) {
  let n = 0; const used = {};
  while (p.G.over == null && n++ < 5000) { const me = seats(p), l = moves(p, me); A.ok(l.length, `stuck: phase ${p.G.ph}, player ${me}, cur ${p.G.cur}, q ${JSON.stringify(p.G.q)}`); const a = l[pick(l.length)]; used[a[0]] = 1 + (used[a[0]] || 0); hook(a, me) }
  A.ok(p.G.over != null, 'the game never ends'); return { n, used };
}
const seat = p => p.G.q ? p.G.q.p : p.G.cur;
const START = (g, pick) => `autoRoll=()=>{};NET={send(){},close(){}};ED=EDT.b;RS=${g * 7919 + 1};startWith(${g % 12},${(g % 12 + 1 + pick(11)) % 12},'b')`;

test(`${N} random Tokyo Bay games between two people: every position is legal`, () => {
  const used = {}, bought = new Set(), how = {}, wins = [0, 0, 0], mons = new Set();
  for (let g = 0; g < N; g++) {
    const p = page(), pick = rng(g + 1); p.run(START(g, pick)); quick(p, g); if (g % 3 === 0) p.G.en = [25, 25];
    const r = play(p, pick, seat, (a, me) => {
      p.run(`ME=LOC=${me}`); const b = p.G; p.act(...a); if (a[0] === 'buy') { const l = b.log.find(l => l.includes(' bought ')); if (l) bought.add(l.match(/bought (.*) \(/)[1]) }
      legal(p, `${JSON.stringify(a)} in game ${g}`); A.ok(!/undefined|NaN/.test(p.html.replace(/data:[^"]+/g, '')), 'page text after ' + a);
    });
    for (const k in r.used) used[k] = (used[k] || 0) + r.used[k]; wins[p.G.over]++; how[p.G.why] = (how[p.G.why] || 0) + 1; mons.add(p.G.t[0]).add(p.G.t[1]);
  }
  console.log('bay wins', wins, how, 'cards bought', bought.size, 'monsters', mons.size, 'actions', JSON.stringify(used));
  if (N >= 150) { A.equal(mons.size, 12, 'every monster played'); for (const k of ['life', 'tiles', 'tracks', 'card']) A.ok(how[k], 'no win by ' + k); A.ok(bought.size >= 40, 'cards bought ' + bought.size); for (const a of ['tbAns', 'tbAm', 'tbBun', 'refresh', 'sdt']) A.ok(used[a], a + ' never used') }
});

test(`${M} Tokyo Bay games against the computer: it always finishes its turn`, () => {
  const wins = [0, 0, 0];
  for (let g = 0; g < M; g++) {
    const p = page(), pick = rng(g + 5000); p.run(`Math.random=(()=>{let s=${g + 1};return()=>(s=(s*16807)%2147483647)/2147483647})();autoRoll=()=>{};ED=EDT.b;start(${g % 12})`); quick(p, g); let n = 0;
    A.equal(p.G.ed, 'b'); while (p.G.over == null && n++ < 6000) {
      const l = moves(p, 0); if (l.length) { const a = l[pick(l.length)]; p.act(...a); legal(p, a + ' in game ' + g) } else { A.ok(p.step(), `the computer stopped in game ${g}: phase ${p.G.ph}, ${JSON.stringify(p.G.q)}`); legal(p, 'a computer step in game ' + g) }
    }
    A.ok(p.G.over != null, 'no end in game ' + g); wins[p.G.over]++;
  }
  console.log('bay random player vs computer', wins); A.ok(wins[1] >= wins[0], 'the computer holds its own against random play');
});

test('Tokyo Bay: actions that are not allowed change nothing', () => {
  for (let g = 0; g < Math.ceil(N / 8); g++) {
    const p = page(), pick = rng(g + 900); p.run(START(g, pick) + ';G.en=[12,12]'); quick(p, g);
    const any = [...p.run('ACTS'), ...p.run('ACTS_B')], snap = () => p.run('hashG()');
    play(p, pick, seat, (a, me) => {
      p.run(`ME=LOC=${me}`); const ok = new Set(moves(p, me).map(x => x[0]));
      for (let k = 0; k < 4; k++) { const n = any[pick(any.length)]; if (ok.has(n)) continue; const args = n === 'put' || n === 'kpick' ? ['g', pick(15) - 7] : n === 'tbAns' ? [pick(5)] : n === 'tbAm' || n === 'tbBun' || n === 'tog' || n === 'buy' ? [pick(3)] : ['shRoll', 'reb', 'hibDiscard', 'hibSleep'].includes(n) ? [me] : n === 'swp' ? [me, pick(3)] : n === 'tdlPick' ? ['g'] : [pick(3)]; if (['resolve', 'end', 'refresh', 'roll', 'sdt', 'back'].includes(n)) args.length = 0; const b = snap(); p.act(n, ...args); A.equal(snap(), b, `${n}(${args}) should do nothing in phase ${p.G.ph} of game ${g}`) }
      p.act(...a); legal(p, a);
    });
  }
});

// Two windows joined by a fake connection that delivers every message as a copy, late and in order.
function pair(seed, t0, t1, ed) {
  const A_ = page(), B = page(), q = [[], []], w = [A_, B], say = [];
  w.forEach((p, i) => { p.c.__send = m => { say.push(m.t); q[1 - i].push(JSON.stringify(m)) }; p.run(`autoRoll=()=>{};LB={host:${!i},code:'TEST',loc:${i},p:[${t0},${t1}],started:true};NET={send:__send,close(){}};NETCONN={};startNet(${seed},${t0},${t1},${i},${JSON.stringify(ed)})`) });
  const pump = () => { while (q[0].length || q[1].length) w.forEach((p, i) => { if (q[i].length) { p.c.__m = JSON.parse(q[i].shift()); p.run('onRemote(__m)') } }) };
  return { w, q, pump, say };
}
test('Tokyo Bay online: both windows stay equal through whole games, with reloads in between', () => {
  for (let g = 0; g < Math.ceil(N / 5); g++) {
    const o = pair(g * 101 + 3, g % 12, (g + 1 + g % 11) % 12, 'b'), pick = rng(g + 70), [a, b] = o.w; let n = 0; quick(a, g); quick(b, g);
    A.equal(b.G.ed, 'b'); A.equal(b.run('ED.id'), 'b');
    while (a.G.over == null && n++ < 5000) {
      const me = seat(a), l = moves(o.w[me], me), x = l[pick(l.length)];
      o.w[me].act(...x); o.pump(); A.equal(b.run('hashG()'), a.run('hashG()'), `${JSON.stringify(x)} in game ${g}`);
      if (a.G.over == null && pick(60) === 0) { const r = o.w[pick(2)], m = JSON.parse(r.c.localStorage.getItem('ss_match')); A.equal(m.seq, r.run('SEQ')); A.equal(m.g.ed, 'b'); r.c.__m = m; r.run('G=__m.g;RS=__m.rs;SEQ=__m.seq'); A.equal(a.run('hashG()'), b.run('hashG()'), 'after a reload') }
    }
    A.ok(a.G.over != null); A.ok(!o.say.includes('sync'), 'no repair was needed'); A.equal(a.c.localStorage.getItem('ss_match'), null);
  }
});
test('the guest follows the host\'s edition, and a window of the other edition is overruled', () => {
  const h = page(), gst = page(); h.run("ED=EDT.b"); gst.run("ED=EDT.c;NET={send(){},close(){}};LB={host:false,code:'T',loc:1,p:[-1,-1],started:false}");
  gst.run("onRemote({t:'ed',e:'b'})"); A.equal(gst.run('ED.id'), 'b'); A.equal(gst.c.localStorage.getItem('ss_edition'), null, 'a guest does not keep the host\'s edition');
  gst.run("onRemote({t:'start',seed:5,t0:0,t1:1,e:'c'})"); A.equal(gst.G.ed, undefined); gst.run("onRemote({t:'start',seed:5,t0:0,t1:1,e:'b'});G.over=0;onRemote({t:'start',seed:5,t0:0,t1:1,e:'b'})"); A.equal(gst.G.ed, 'b');
});
test('a repair from the host keeps the edition', () => {
  const o = pair(77, 0, 1, 'b'), [a, b] = o.w; b.G.en[0] += 5; const cur = a.G.cur; o.w[cur].act('roll'); o.pump(); A.equal(a.run('hashG()'), b.run('hashG()')); A.equal(b.G.ed, 'b');
});
