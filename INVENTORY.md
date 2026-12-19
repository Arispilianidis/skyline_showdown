# INVENTORY: King of Tokyo Duel: Tokyo Bay (`kingoftokyodueltokyobay`) vs the base project

Status words: `found` (read in a source), `derived` (worked out from a source, reason given), `missing` (no source; a ruling in NOTES.md decides it). Confidence: H / M / L.

## Thin or absent sources (read first)

- **Rulebook** (`rules/en.pdf`): byte-identical to the base rulebook (0 of 308 lines differ). It says nothing about Tokyo Bay. All new rules come from the tutorial script, the lang file, `gamedatas`, `Game.js`, the CSS and the pictures.
- **Power-card text per card picture**: the 50-cell sheet `power-cards.webp` has art and cost only. Names and texts are in the lang file in a different order, and no source maps a name to a cell. Only 4 cells are proven by the tutorial DOM (`data-index`): cell 3 = Master of Ruin, 6 = Overload, 34 = Uncertain Destiny, 47 = Risky Lift. The other 46 are **derived from the art and the cost printed in the cell, confidence L**. Cost per card follows the cell it was given. See "Card table".
- **Debris tiles, support-token rules, track length, stack size**: there is no table in `gamedatas` (`debrisTiles: []`). Read from art, CSS, `Game.js` and the tutorial; counts are decided in NOTES.md.
- **Cards used in the deck beyond the 46 new names**: 4 base cards are in the deck (the `buycard` state still lists Alien Metabolism and Made in a Lab, Camouflage has a prompt); the 4th is a guess.
- Not in the bundle at all: promo monsters' boards (Baby Gigazaur, The 100th appear in `MONSTERS` but not in the 101-106 pick list), per-card fishing symbols for Pagura, number of Cyber Bunny tokens, number of debris tiles. Server-only rules (ties, empty supplies) are decided in NOTES.md.

## Shared vs new files

5 files are byte-identical to the base (reuse the base copies): `a5966bbd-lock.svg`, fonts `46329674-power-description.woff2`, `6fe31409-power-description.woff`, `da18b4d7-power-title.woff`, `653e8208-punch.ogg` (BGA sound: **not used**, licence unknown).
Same name, different content (redrawn): box art, `icons.png`, `markers.png`, `power-card-back.jpg`, `energy-cube.png`, `card-bottom.png`, monster boards 1-6, `background.jpg`.
New and used by the build (all copied to `art/tokyobay/` by `tools/cut_tokyobay.py`, never over the base art):

| file | use | cut into |
| --- | --- | --- |
| `board.webp` 800x1260 | Tokyo Bay board (Fame track top, Destruction track bottom, 2 lines of debris tiles) | `art/tokyobay/board.jpg` |
| `debris-base.webp` 552x214, 4 columns | debris tiles type 1..4 | `debris-1..4.png` |
| `debris-king.webp` 552x214, 4 columns | The King's tiles 101..104 | `debris-k1..k4.png` |
| `debris-start.webp` 346x214 (2 columns) | start tile of each line (column 0 = Fame line, column 1 = Destruction line) | `start-g.png`, `start-h.png` |
| `power-cards.webp` 2580x1800, 10x5 of 258x360 | 50 card pictures | `cards/<slug>.jpg` (art + name + text, built by the script) |
| `support-tokens.webp` 1407x402 (col 0 = back, cols 1..6 = faces; row 0 orange, row 1 purple), cells 201x201 | support tokens | `sup-<face>-<row>.png` |
| `monster-board-101..106.jpg` 473x371 | the 6 new monsters | `monster-hades.png` etc. |
| `101-board.webp` 350x265, `101-token.webp` | H.A.D.E.S. R.A.M.P.A.R.T. board and token | `hades-board.png`, `hades-token.png` |
| `104.webp` (Iron Back shield token), `106.webp` (Cyber Bunny tokens), `105.webp` 300x228 3x2 (Kraken tokens) | monster tokens | `iron-token.png`, `bunny-tokens.png`, `kraken-tokens.png` |
| `dice-token.webp`, `dice.webp` 360x120, `icons.png` 480x48 (30 icons of 16 px) | symbols; the base art already has them, only the debris-bonus icons are cut | `ic-*.png` |
| `Game.js`, `lang_*.js`, `*.css` | sources only, not shipped | |

## Rules delta table (Classic -> Tokyo Bay)

| Area | Classic (base project) | Tokyo Bay | Source | Status |
| --- | --- | --- | --- | --- |
| Tracks | 15 spaces each, Buzz tokens lengthen/shorten, Spotlight Zone of 3 spaces, Victory space at the end | Each of Fame and Destruction is a line of 9 spaces, start tile in the middle (position 0), 4 spaces on each side. Spaces start as water. | `Game.js` (`debris-tile-line`, `data-position` -4..4), step DOM 014-028 | found H |
| Moving a marker | one space per pull, bonus only from Buzz tokens | one space per pull; moving onto a water space first draws a Debris tile from the stack and places it there; **every tile the marker moves onto applies its bonus to the puller** | tutorial 102794, 102802 | found H |
| Debris bonuses | none | tile type 1 = dice token, 2 = heart, 3 = energy, 4 = smash on the Rival (1 each); King tiles 101..104 = heart + (dice token / smash / energy / heart) | `debris-base.webp`, `debris-king.webp` (read from the picture), lang 543-547 | derived M (symbol meaning read from the picture and matched to the lang bonus list) |
| Pulling past the last space | n/a (the game is won) | moving beyond your final space (4 on your side) captures a Debris tile instead (taken from the stack) and applies its bonus; 3 captured = win | tutorial 102802 | found H |
| Win conditions | life 0; Victory space; both markers in a Spotlight Zone | life 0; both markers on the last space of your side; 3 captured Debris tiles; victory condition printed on a Power card | tutorial 102772, lang 560-566 | found H |
| Both tracks "complete" | n/a | read as: both markers on your final space (the wording "no water spaces remain visible" is read as "the spaces up to your end are built") | 102772, 102803, lang 562 | derived L (ruling) |
| Dice and rolls | 6 dice (5 on the first turn), 3 rolls, up to 8 with dice tokens | same | 102776 | found H |
| Support tokens | none | each player has 6 tokens (one per die face). After resolving, take as many tokens as conditions met (Fame or Destruction die count 1-2, any Special dice but fewer than the power needs, Hearts rolled at full life; max 1 token per condition); next turn they are extra dice that cannot be rerolled | 102782, 102786, `gamedatas.players[].supportTokens`, lang 325-327, 352-353 | found H (conditions), derived M (token chosen freely, single use) |
| Market | 3 cards, right one -1, refresh 2, +1 energy for no buy | same | 102789, 102791, 102781 | found H |
| Card types | Keep, Discard | Keep, Discard, Reactive Keep (play during the Rival's turn) | 102791 | found H |
| Starting energy | 0 and 1 | 0 and 1 kept (not shown in the tutorial) | none | derived L |
| Monster choice | pick | pick, optionally each player bans one first; pool Tokyo Bay six, base six, or both | lang 312-323, 567-569, tutorial 102774 | found H; ban phase left out (NOTES) |
| Buzz tokens | 11 crowd tokens + The King's | none in the Tokyo Bay board | no Buzz art on the board, no state `placebuzztoken` in the Tokyo Bay flow, buzz lang strings are base leftovers | derived M |
| Stickers (achievements) | none in the base project | 12 stickers (list in `gamedatas.STICKERS`) | gamedatas | found H, **not implemented** (account feature) |
| Tie | n/a | "Both players are dead, the game ends with a tie!" | lang 78 | found H: implemented as a draw |

## Monsters (new)

| # | Name | Health | Power | Board art | Difficulty | Status |
| --- | --- | --- | --- | --- | --- | --- |
| 101 | H.A.D.E.S. | 13 | per 2 specials move the token 1 zone on the R.A.M.P.A.R.T. board (loop 1 -> 2 -> 3 -> 1) and gain the zone's bonus: 1 dice token / pull 1 Fame / Rival takes 3 | `monster-board-101.jpg`, `101-board.webp` | 1 | found H (zone order read from the picture) |
| 102 | Gigarex | 13 | with 1+ special: you and Rival take 1; each further 2 specials: Rival takes 3 more | board 102 | 1 | found H |
| 103 | Pagura | 14 | x specials: reveal x cards from the deck, "fish" the symbols on them (damage, heart, energy, dice token, Fame/Destruction pull), put them at the bottom | board 103 | 2 | found text; **symbols per card missing** -> ruling |
| 104 | Iron Back | 13 | each special: gain 1 shield (max 4) OR once per turn spend all shields for energy or damage; a shield replaces 1 point of damage | board 104 | 2 | found H |
| 105 | Kraken | 15 | each special: take 1 reroll token (face) or give the Rival 1 no-roll token (face) | board 105 | 3 | found H (token faces: free choice, ruling) |
| 106 | Cyber Bunny | 13 | per 2 specials reveal the top Cyber Bunny token (4 effects, lang 574-577); a revealed token is discarded in the buy phase to activate | board 106 | 3 | found H; number of tokens missing -> ruling |
| 1-6 | the base six (Alienoid 14, Cyber Kitty 13, Gigazaur 14, Meka Dragon 12, Space Penguin 13, The King 15) | | as in Classic; The King in Tokyo Bay puts debris tiles on top of the stack instead of Buzz tokens (`Game.js` case 3) | existing art | | found H |
| 7, 8 | Baby Gigazaur, The 100th | | promo monsters, not in the Tokyo Bay pick list | none | | **left out** |

## Card table (50 cards, cell = position in the sheet, 1-based, row by row)

`D` Discard, `K` Keep, `R` Reactive Keep. Cost = number printed in the cell. Cells 1-18 are Discard and 19-50 Keep, by analogy with the base sheet (discards first); the anchors (cell 3, 6 = Discard, 34, 47 = Keep) agree. Names to cells: **derived from the picture, L** unless marked `anchor`. Text = lang file.

| cell | name | type | cost | effect as implemented | text source |
| --- | --- | --- | --- | --- | --- |
| 1 | Forgotten Relic | D | 3 | capture 1 Debris tile | lang 420 |
| 2 | Artificer | D | 3 | pull 1 Destruction; may take 3 damage to pull 1 more | 394 |
| 3 | Master of Ruin (anchor) | D | 5 | put the Destruction marker on its start tile; +1 dice token | 441 |
| 4 | Super Counterattack | D | X | X = Debris tiles on the board; every monster takes X. Price decided: X | 485-486 |
| 5 | Jaws in the Bay | D | 3 | choose a board tile with no marker; apply its bonus twice; tile goes on top of the stack | 424 |
| 6 | Overload (anchor) | D | 3 | +2 energy per Special in your Roll this turn | 462 |
| 7 | Secret Weapon | D | 3 or 8 | act as if you rolled 2 Specials (pay 3) or 6 (pay 8) | 475-477 |
| 8 | Helping Hand | D | 3 | +1 heart per Heart and dice-token bonus on tiles on the board | 422 |
| 9 | Catch This! | D | 8 | put one of your captured tiles at the bottom of the stack; Rival takes 6 | 398 |
| 10 | Jealousy | D | 4 | pull 1 Destruction per Rival Keep card (Rival may discard Keeps first) | 429 |
| 11 | Surprise Attack | D | 4 | Rival takes 1 per Special in your Roll this turn | 490 |
| 12 | Special Move | D | 4 | pull 1 Fame or Destruction per power activation this turn (max 2) | 481 |
| 13 | Super Rare Monster | D | 5 | pull 2 Fame | 488 |
| 14 | Tidal Wave | D | 2 | each monster discards a Keep card | 492 |
| 15 | Chaotic Architecture | D | 4 | choose Fame or Destruction: apply all bonuses on that line | 405 |
| 16 | Last Chance | D | 3 | you and the Rival each capture 1 tile | 432-434 |
| 17 | Drain the Bay | D | 4 | reveal the whole stack, apply every bonus on it (to you), reshuffle | 414 |
| 18 | Pillage the Port | D | 4 | you choose 2 of (+3 hearts, +1 dice token, pull 1 Destruction); the Rival gets the third | 464-467 |
| 19 | Chaos Magic | K | 5 | all six symbols in your Roll: capture 1 tile | 403 |
| 20 | Gambler | K | 3 | Rival has 5 of a kind: +3 energy | 331 |
| 21 | Safe Haven | K | 3 | Rival resolves with 1+ Heart: +1 heart | 339 |
| 22 | Lost at Sea | R | 3 | before Rival resolves: discard to cancel all their Hearts | 336 |
| 23 | Dangerous Waters | K | 5 | capture 1 tile when bought; Rival's energy/heart bonuses become losses | 412 |
| 24 | Metagame Monster | K | 6 | ignore damage from Power cards and special powers | 444 |
| 25 | Martial Expert | K | 5 | the smash debris bonus does 2 | 439 |
| 26 | Tide Master | K | 3 | Rival cannot reroll more times than you did on your turn | 343 |
| 27 | Quick Recharge | K | 3 | energy bonus gives 2 | 471 |
| 28 | Giant Shield | K | 3 | Rival's Roll would give you 5+ damage: take none | 334 |
| 29 | Camouflage (base) | K | 4 | roll 1 die per damage, each Heart ignores 1 | 118 |
| 30 | Tribute | K | 3 | marker reaches its start tile: +1 dice token | 496 |
| 31 | Solid Ground | K | 7 | +1 smash to your Roll per captured tile | 479 |
| 32 | Vampiric Look | K | 7 | on your turn, Rival's first damage: +1 heart | 498 |
| 33 | For Family | K | 5 | victory: fewer hearts than Rival and 2 captured tiles | 418 |
| 34 | Uncertain Destiny (anchor) | K | 5 | before resolving change 1 Destruction to Fame or back | 345 |
| 35 | Forecasting | K | 2 | end of turn without buying: +1 more energy | 416 |
| 36 | Lightning Power | K | 4 | +1 energy per pair of Specials; victory: 18 energy | 436-437 |
| 37 | Mission Assignment | K | 5 | no Fame or Destruction die in your Roll: Rival takes 2 | 446 |
| 38 | Overloaded | K | 4 | victory: 7 Keep cards (no other text found) | 460 |
| 39 | Armor Plating (base) | K | 5 | ignore the first damage each Rival turn | 114 |
| 40 | Extra Head | K | 7 | +1 die | 132 |
| 41 | Alien Metabolism (base) | K | 2 | once per turn discard a market card | 108 |
| 42 | Colossal | K | 9 | -3 hearts on buy; max life 20; +1 heart per pair of Specials; victory 20 hearts | 409-410 |
| 43 | Made in a Lab (base) | K | 4 | first card bought each turn costs 1 less (simplified) | 156 |
| 44 | Multi-Missiles | K | 6 | per pair of smash dice, may pay 1 energy: Rival takes 2 | 448 |
| 45 | Night Vision | K | 3 | drawing a tile: draw 2, keep 1, other to the bottom | 456 |
| 46 | Network Overload | K | 4 | Rival pulls 3+ times in one resolve: they lose all energy | 454 |
| 47 | Risky Lift (anchor) | K | 4 | +1 die; 4 of a kind: take 10 before resolving | 473 |
| 48 | Submersible | R | 7 | before Rival resolves: discard to cancel all their smash | 341 |
| 49 | Multitask | K | 5 | 4+ different results: pull 1 Fame | 452 |
| 50 | Giant Brain | K | 4 | +1 roll | 140 |

All 50 cells, names and costs: derived, L (except the 4 anchors). Count check: 18 D + 32 K/R = 50; 46 new names in the lang file + 4 base cards.

## Support, tiles and tokens (counts)

| item | value | status |
| --- | --- | --- |
| Debris tiles in the stack | 24 (6 of each type) | missing, ruling |
| Support tokens | 6 per player, one per face, single use | derived M |
| King tiles | 4 per The King player (101..104) | derived M |
| Cyber Bunny tokens | 8 (2 of each effect), face-down stack | missing, ruling |
| Kraken tokens | 1 reroll and 1 no-roll per face in the reserve | missing, ruling |
| Pagura fishing symbols | one per card, from a fixed table in the code | missing, ruling |

## Close-out (filled at the end of Phase 3)

See the bottom of NOTES.md: "Inventory close-out".
