# Skyline Showdown: Tokyo Bay, project handover

The base game plus a second edition in one page. Play offline against the computer or online with a friend.

## Repo layout

| Path | What it is |
| --- | --- |
| `index.html` | The whole game: markup, CSS, one inline `<script>` |
| `ice.js` | WebRTC STUN/TURN servers, copied from the base and gitignored. Never print or document its contents |
| `art/` | Base art. `art/tokyobay/` holds the Tokyo Bay sheets and `cards/<slug>.jpg` (50) |
| `tools/cut_tokyobay.py` | Copies the sheets from the capture bundle and builds the 50 card pictures from `CB` |
| `tests/` | `harness.js`, Classic suites, `bay.*.test.js`, `e2e.py` |
| `INVENTORY.md`, `NOTES.md` | Sources and rulings |

No build step. Check the script: extract the text between `<script>` and `</script>`, run `node --check`.

## How to work on it

1. Edit `index.html`.
2. `node --check` on the extracted script.
3. `node --test tests/` (set `BAY=1500` for a long random run).
4. `/home/dev/.venvs/pw/bin/python tests/e2e.py offline` and `online` (online needs internet for the PeerJS broker).
5. Commit from the host (`.git` is read-only in the sandbox).

## Code map

The base code map applies to Classic. Tokyo Bay lives in one block, `/* ====== TOKYO BAY EDITION */`, before `// ---- Online play`:

- Data: `EDT`, `TBM` (12 monsters), `CB` (50 cards), `TBB` (board geometry), `FISH`, `BAYP`.
- Rules: a step queue `G.rq` run by `tbRun()`, handlers `TBS`. A choice is a question `G.q={p,k,t,o,c}` answered by act `tbAns(i)` through `TBA`. Phases `roll`, `res`, `buy`.
- Tracks: `G.pos{g,h}` -4..4, `G.tl` tiles by position, `tbPull`, `tbBonus`, `tbCapture`, `tbCheck` (wins).
- AI: `TBAI`, `tbAiAns`. Screens: `drawTB`, `tbBoard`, `rulesTB`.
- New actions are in `ACTS_B` (`tbAns`, `tbAm`, `tbBun`).

## Editions

- `ED` holds the current edition (`EDT.c` Classic, `EDT.b` Tokyo Bay): id, name, title, monster list (`ED.mon()`).
- Classic code is untouched except one-line dispatchers: `function roll(){if(G.ed)return tbRoll();...}`. `G.ed='b'` marks a Tokyo Bay game; Classic has no `G.ed`, so its state and hash are unchanged.
- Shared action names dispatch on `G.ed`. After the `RAW` fill, Classic-only actions are no-ops in a Tokyo Bay game and `ACTS_B` are no-ops in Classic.
- The toggle (`edBox`, `setEd`) is stored in `ss_edition`, default Classic, locked while a match runs. The host sends the edition in the start message and `{t:'ed'}`; it is part of the hash. A guest follows. Reconnect restores it from the saved match. PeerJS ids use the prefix `skybay-`.
- History rows carry `e`.

### Adding one more edition

1. Add `EDT.x={id:'x',name,title,mon:()=>...}` and its tables (monsters, cards).
2. Pick a `G.ed` letter, set it in its start function and add it to `startWith`.
3. Add one-line dispatchers to the shared actions (`roll`, `tog`, `resolve`, `buy`, `refresh`, `end`, `sdt`, `preRoll`, `draw_`) and a guard for its own actions.
4. Add it to the `['c','b']` list in `edBox`, to `recMatch` and `winWhy`.
5. Add tests like `bay.sim.test.js` (harness: copy `tbgame`) and run `e2e.py` with the new edition.

## Online play

As in the base: lockstep over PeerJS, `{t:'act',n,a,h}` with a state hash, repair from the host on mismatch. Differences: the edition rules above, and question text with `%seat` placeholders (names must never be stored in `G`).

## Not tested

Real phones and tablets, a real two-device online match, sound, and Safari/Firefox. Only headless Chromium was used. Card names and costs derived from art may be wrong (see NOTES.md #21).

## Known gaps

Stickers, ban phase, promo monsters (left out on purpose); Tokyo Bay has no tutorial mode.
