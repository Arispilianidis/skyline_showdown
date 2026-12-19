# NOTES: rulings, design and close-out for the Tokyo Bay edition

Every open case below was decided without asking the owner. Each row: the situation, the options, the choice, why. Change a ruling by editing the code named in the last column and its test.

## Sources and confidence

The rulebook PDF in the capture is the same file as the base game's, so it says nothing about Tokyo Bay. The rules come from the tutorial script (`source/tutorial-comments.json`, 65 steps), the lang file (card names and texts, monster powers), `gamedatas`, `Game.js`, the CSS and the pictures. The initial `gamedatas` never changes between steps. Live values exist only in the step HTML. Confidence is stated per item in INVENTORY.md (H = proven by the tutorial, M = text in the lang file, L = read from the art).

## Rulings

| # | Situation | Options | Choice and why | Where |
|---|---|---|---|---|
| 1 | Track length and start | 9 spaces or fewer | Each of Fame and Destruction is a line of positions -4..4 (water spaces), position 0 is the start tile, positives are seat 0's side. Matches the board art (4 spaces per side). | `tbPull` |
| 2 | Tile counts | unknown | 24 base Debris tiles (6 of each of the 4 types), 4 King tiles per King player. Counted from the sprite sheets. | `tbStartWith` |
| 3 | When tiles are placed | at setup / lazily | Lazily: a tile is drawn onto a water space the first time a marker enters it. Every tile the marker steps on gives its bonus to the puller (tutorial step text). The start space never holds a tile. | `tbPull` |
| 4 | Moving past the last space | nothing / capture | The puller captures a tile (3 captured tiles win). | `tbCapture` |
| 5 | "Both markers on your final space" | win or not | Win, at any moment. Taken from the tutorial's win list. | `tbCheck` |
| 6 | Two players win at once | tie / active player | The player whose turn it is wins. Both at 0 life is a tie (`G.over=2`, the end screen says so). | `tbCheck`, `endBox` |
| 7 | Support tokens | fixed per face / free | 6 per player, one per die face, chosen freely, single use. Taken after resolving, one per condition met: Fame or Destruction rolled 1-2 times, Special dice below the activation threshold, Hearts rolled at full life. Next turn each is a fixed extra die (`G.fx`), outside the 8-dice cap, not rerollable. | `TBS.sup`, `TBA.sup` |
| 8 | Pull order when both tracks move | Destruction first / Fame first | Fame, then Destruction. The base's win plan is not used. | `TBS.calc` |
| 9 | Cards that cost X (Super Counterattack) | printed X unknown | X is the number of tiles on the board, at least 1. | `tbCost` |
| 10 | Made in a Lab | full text unclear | Simplified: the first card bought each turn costs 1 less. | `TBS` / card table |
| 11 | Night Vision choice of tile | ask / auto | Picks the better tile automatically (no question) to keep online play simple. | `TBS` |
| 12 | Secret Weapon | cost to use | Pay 3 (or 8 for the stronger form). | card table |
| 13 | Colour of card names | `[rrggbb]` codes in the lang file | Stripped before matching names to art. | `tools/cut_tokyobay.py` |
| 14 | Ban phase before the match | include / leave out | Left out. The base game has no pick-and-ban either, and the capture shows only the tutorial. | n/a |
| 15 | Promo monsters | include / leave out | Left out (not in the capture). 12 monsters: 6 new, 6 from the base. | `TBM` |
| 16 | Pagura fishing symbol per card | print on art / table | A fixed table `FISH=i=>(i*5+2)%6` (the art does not show it). | `FISH` |
| 17 | Cyber Bunny tokens | counts | 8 tokens, 2 of each of 4 effects, dealt shuffled from the shared seed. | `TBBUN` |
| 18 | Kraken tokens | rule text thin | Implemented from the lang text, see INVENTORY.md monster table. | `TBACT` |
| 19 | Starting energy | 0/0 or 0/1 | 0 for the first player, 1 for the second, as in the base. | `tbStartWith` |
| 20 | Stickers (achievements) | include / leave out | Left out: they do not change play. Marked `missing` in INVENTORY.md. | n/a |
| 21 | Card name to picture mapping | n/a | Proven by the tutorial DOM for cells 3, 6, 34, 47 only. The rest is read from the art (confidence L): a wrong name on a picture is possible. Costs are likewise read from the art. | `CB` |
| 22 | Storage keys | rename to a new prefix / keep `ss_` | Keep `ss_`: the base tests pin `ss_match`. Only the edition key is new, `ss_edition`. Classic and Tokyo Bay matches share `ss_match` and `ss_hist` and are told apart by `G.ed` and the `e` field. | `setEd` |
| 23 | PeerJS ids | reuse `skyshow-` | New prefix `skybay-` (constant `BAYP`) so an old Classic page can never join a Tokyo Bay room by mistake. | `BAYP` |

## Editions: online design

- `ED` is the current edition. The host's edition goes in the start message (`e`) and is part of the hash input (`G.ed`). For Classic `G.ed` is absent, so Classic hashes and saved matches are unchanged.
- A guest never chooses: the edition box is locked and shows "The host chooses the edition". The host sends `{t:'ed'}` on connect and whenever it toggles (the picks are reset then).
- The toggle is disabled while a match runs. Rematch returns to the lobby, where it can change again.
- Reconnect and rejoin restore the edition from the saved match (`resumeMatch` reads `m.g.ed`). The host's repair of a mismatched guest copies `G` including `ed`.
- History rows record the edition (`e:'c'|'b'`).

## Hidden information

There is none beyond the shuffled deck, tile stack and Cyber Bunny tokens. Both windows hold the same seed and replay every action, as in the base. A window that reads the stack could see future tiles; this is accepted, as the base accepts it for the deck. Question texts never contain player names (placeholders `%0`/`%1` filled at render), because names differ per window and broke the hash once.

## Art and audio

- Art: BGA sprite sheets from the capture, copied as webp into `art/tokyobay/` and cut with CSS `background-position`. The 50 card pictures are built by `tools/cut_tokyobay.py` (Playwright canvas). The owner states the publisher open-sourced the art. No BGA logos or branding are used.
- Audio: none from the capture. `punch.ogg` is a BGA file and is NOT used. All sound is synthesized by the base code (`playRoll`, `playSlap`, `playEnd`, music loop). Tokyo Bay reuses those sounds, so no new audio sources exist.

## Tests

- `tests/bay.sim.test.js`: random full games between two people and against the computer, invariants after every action, disallowed actions change nothing, two-window equality with reloads, guest follows the host's edition, repair keeps the edition. `BAY=n` sets the game count.
- `tests/bay.rules.test.js`: one check per basic rule (setup, tracks, capture, wins, support tokens, edition hash).
- Classic baseline: `rules.test.js`, `sim.test.js`, `ui.test.js` unchanged. Result 125 of 125 before and after the changes.
- `tests/bay.tutorial.test.js`: the tutorial scenarios.
- `tests/e2e.py`: offline in both editions at 8 screen sizes, online with an edition check.

## Not done or not tested

- Tutorial replay: `tests/bay.tutorial.test.js` replays 9 situations the tutorial describes (steps 9-11, 14, 17-18, 25-26) and checks each claim. It does not click through the tutorial's 65 recorded screens, and the Uncertain Destiny and R.A.M.P.A.R.T. steps (21-24) have no scenario test.
- Per-card effect tests exist only for the cards listed above; the random games buy all 50 cards and check invariants, not each effect's value.
- Never tested on a real phone, tablet or a second real device. Only headless Chromium at the listed sizes.
- Card names and costs for the 46 cards not proven by the tutorial are derived from the art.
- Sound was never listened to.

## Inventory close-out

Every row of INVENTORY.md is either implemented, a ruling above, or marked missing: stickers, ban phase, promo monsters (all `missing`, left out on purpose); card name and cost for 46 cards, Pagura symbols, tile and token counts (`derived` or `ruling`); the rest implemented. No row is open.

## Final results (this build)

- `node --check` on the extracted inline script: passes.
- `node --test tests/`: 152 of 152 (Classic baseline 125, unchanged and unweakened; Tokyo Bay 27 new). A 900-game random run (`BAY=900`) also passes: 458/442 wins by seat, 50 of 50 cards bought, 12 of 12 monsters played.
- `tests/e2e.py offline`: 96 whole games (both editions x 8 screen sizes x 6 monsters) with no script errors, overflow or page scroll.
- `tests/e2e.py online`: both editions, two windows, including reloads of guest and host, a rematch, leaving, and a check that the guest follows the host's edition. All pass. Needed internet for the PeerJS broker.
- Bugs found by the long random runs and fixed: a card could appear twice after a deck refill during a buy; a win by a heal (Colossal) or by a card was not declared until the next step; the reconnecting guest still used the old `skyshow-` id prefix.
- Layout bugs found by e2e and fixed: on 360x640 the board covered the market buttons; on 844x390 a question with 7 answers went off screen.
