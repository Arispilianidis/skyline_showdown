// Screen behaviour that does not need a real browser. Run: node --test tests/
const test = require('node:test'), assert = require('node:assert');
const { page, game } = require('./harness.js');

// The harness clock stands still until a timer runs: this moves it forward.
const wait = (p, ms) => { p.run(`setTimeout(()=>{},${ms})`); p.flush() };

test('one click buys, a quick second click does not buy the card that slid in', () => {
  const p = game({ en: [20, 0], ph: 'buy', mkt: ['Snack Time', 'Too Cute', 'Photoshoot'] });
  p.run('draw_()'); wait(p, 1000);
  p.run('shopClick(1)');
  const en = p.G.en[0];
  assert.strictEqual(en, 17);
  p.run('shopClick(1)');
  assert.strictEqual(p.G.en[0], en);
});

test('on a touch screen a tap only enlarges; tapping the big card buys', () => {
  const p = game({ en: [20, 0], ph: 'buy', mkt: ['Snack Time', 'Too Cute', 'Photoshoot'] });
  p.run('draw_()'); wait(p, 1000);
  p.run("LPT='touch';shopClick(1)");
  assert.strictEqual(p.G.en[0], 20);
  p.run('shopClick(1,true)');
  assert.strictEqual(p.G.en[0], 17);
});

test('Made in a Lab shows the shop in colour before the first roll', () => {
  const p = game({ keep: [['Made in a Lab'], []], en: [20, 0] });
  p.run('beginTurn()');
  assert.match(p.html, /class="mkt live"/);
});

test('Alien Metabolism asks in the action box before discarding', () => {
  const p = game({ keep: [['Alien Metabolism'], []], ph: 'buy', mkt: ['Snack Time', 'Too Cute', 'Photoshoot'] });
  p.run("draw_();chs('am1')");
  assert.match(p.html, /Discard Too Cute from the shop\?/);
  assert.strictEqual(p.run('C[G.mkt[1]][0]'), 'Too Cute');
  p.run('amDrop(1)');
  assert.match(p.G.log[0], /discards? Too Cute/);
});

test('the host cannot start until the other player is ready, and a new monster clears it', () => {
  const p = page();
  p.run("NET={send(){},close(){}};LB={host:true,code:'ABCD',loc:0,p:[-1,-1],started:false};hostClaim(0,0);hostClaim(1,1)");
  p.run('startOnline()');
  assert.strictEqual(p.run('LB.started'), false);
  p.run("onRemote({t:'ready',r:true})");
  assert.strictEqual(p.run('LB.ready'), true);
  p.run('hostClaim(1,2)');
  assert.strictEqual(p.run('LB.ready'), false);
  p.run("onRemote({t:'ready',r:true});startOnline()");
  assert.strictEqual(p.run('LB.started'), true);
});

test('the phone Cards sheet lists both players\' cards, tapping its tab again closes it, the menu resets it', () => {
  const p = game({ keep: [['Alien Metabolism'], ['Snack Time']], ph: 'buy', mkt: ['Too Cute', 'Photoshoot', 'Made in a Lab'] });
  p.run("draw_();msh('cards')");
  assert.match(p.html, /class="arena" data-sh="cards"/);
  assert.match(p.html, /<div class="msh">.*Alien Metabolism.*Snack Time/s);
  p.run("msh('cards')");
  assert.doesNotMatch(p.html, /class="msh"/);
  p.run("msh('log');menu()");
  assert.strictEqual(p.run('MSH'), '');
});
