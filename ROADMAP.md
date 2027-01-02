# Roadmap – Hex Realm

Check off `[x]` when done. Add new ideas to the end of the relevant phase or to "Ideas".

## Phase 0 – foundation ✅
- [x] Hex map with terrain (Plains, Forest, Hills, Mountains, Water)
- [x] Units: Warrior, Archer, Horseman; movement, attack, counterattack
- [x] Cities, gold income, recruiting, conquest
- [x] Simple AI, victory/defeat
- [x] Saving to localStorage, logic tests, browser smoke test

## Phase 1 – playability ✅
- [x] Arrow/path showing the route when hovering over the target tile
- [x] Movement and attack animations (short, so the AI turn is readable)
- [x] Fog of war: you only see the surroundings of your units and cities
- [x] "Next unit with moves" button (Tab)
- [x] Show city income and defense on mouse hover
- [x] AI difficulty selection (Easy / Normal / Hard)
- [x] Touch controls on mobile (larger hit area, attack confirmation)

## Phase 2 – depth ✅
- [x] Buildings in cities (Walls, Market, Barracks)
- [x] Unit experience and promotion
- [x] New units: siege engine, Spearman (bonus against Horsemen)
- [x] Roads or rivers affecting movement (roads; rivers not yet – see Ideas)
- [x] Better AI: defending own cities, concentrating forces, retreating when wounded
- [x] More factions with different bonuses

## Phase 3 – content and polish
- [x] Main menu, map size selection
- [ ] More AI opponents (the code currently assumes two players – a bigger rework, incl. victory and diplomacy)
- [x] Sound effects generated via WebAudio
- [x] End-of-game statistics (strength chart over time)
- [ ] Campaign or scenarios with objectives (waiting for Vladimír – different objectives = change to victory rules, see LOG.md)
- [x] Rivers on hex edges: crossing costs extra movement, bridges on roads, defender bonus (own improvement)
- [x] Random events at the start of a turn: harvest, plague, revolt; can be turned off (own improvement from Ideas)
- [x] The chronicle hides AI actions the player didn't see in the fog of war (own improvement from Ideas)
- [x] Undo move (Z): a move that revealed nothing new can be taken back (own improvement)
- [x] Whole project in English: game UI, code comments, tests and docs (Vladimír's request)

## Phase 4 – tactics and comfort (own improvements) ✅
- [x] Fortify (F): a unit that hasn't acted digs in for +25 % defense until it moves or attacks; AI garrisons fortify too
- [x] End-turn reminder: the button shows how many units can still act, a second press confirms
- [x] City borders: tiles around each city drawn as territory in the owner's colour; resting in own territory heals more
- [x] Multi-turn move orders: a far target becomes the unit's destination and it keeps walking at the start of each turn
- [x] More buildings: watchtower, infirmary, temple, academy (Vladimír's request)

## Phase 5 – map and information (own improvements) ✅
- [x] Map resources: gold mines and horse pastures in city territory (more income, cheaper horsemen)
- [x] Unit tooltip: hovering any visible unit shows its stats, HP, rank and state
- [x] Keyboard shortcuts: number keys recruit in the selected city, `?` shows a shortcut overlay

## Phase 6 – tactics and saves (own improvements) ✅
- [x] Zone of control: a unit that steps next to a visible enemy must stop (stop sign on the tile); leaving is free
- [x] Save to file and load from file (export / import the game as JSON, validated and migrated)
- [x] Threat overlay (T): highlight tiles that visible enemy units could attack next turn

## Phase 7 – smarter AI and new content (own improvements) ✅
- [x] AI weighs danger: archers and catapults keep out of enemy reach, melee units avoid pile-ons, strikes are made from safer tiles
- [x] Scout: a cheap, fast unit that sees far but cannot capture cities; the AI recruits one to explore in the fog
- [x] Map seed: the new game dialog shows and accepts a map number, "Same map again" restarts the current map

## Phase 8 – army development (own improvements) ✅
- [x] Unit upgrades: a unit in an own city that hasn't acted can be retrained (warrior → spearman/horseman, archer → catapult, scout → horseman), keeping rank and HP share; the AI uses it against horsemen and for idle scouts
- [x] Disband: a unit you no longer need can be dismissed (panel button or D, pressed twice); in an own city it returns 40 % of its base price

## Phase 9 – battlefield tactics (own improvements)
- [x] Flanking: +10 % attack for each other own unit next to the defender (max +30 %), shown in the attack preview with ⚔ badges on the flankers
- [x] AI uses flanks: melee units first line up around their targets and strike only when everyone is in place, so each strike gets the others' flank bonus
- [x] High ground: a unit on hills attacking a unit below it gets +20 % attack (shown in the attack preview and the tile panel)
- [x] Cavalry charge: a horseman that has spent 2+ move points this turn gets +25 % attack, but not against a unit in forest; the AI counts the approach

## Phase 10 – clarity and feedback (own improvements)
- [x] Enemy turn report: at the start of your turn a bar sums up what the enemy did to you (units lost/wounded, cities lost, attackers that fell) and red ✕ marks show where you lost something
- [x] Last-seen markers: an enemy unit that disappears into the fog leaves a faded "?" marker where it was last seen (or the tile it walked off into), with a tooltip saying how long ago; forgotten after 3 turns or when the tile is seen again
- [x] Army panel: a collapsible list of all own units (ready first, then marching, fortified, done) with HP, rank and where they stand; clicking a row selects the unit and scrolls the zoomed map to it

## Phase 11 – exploration (own improvements)
- [x] Ancient ruins: pairs of ruins placed fairly on the map; the first unit to stop on one finds treasure, experience, an old map or recruits; a ruin looted in the fog still shows until seen; the AI detours for known ruins
- [x] Auto-explore (🧭 / X): a unit walks into the fog on its own each turn towards where it would see the most unexplored land (and known ruins), never enters foreign cities, stops when an enemy shows up or nothing is left

## Phase 12 – economy war (own improvements)
- [x] Pillage (🔥 / P): a unit standing on an enemy resource plunders it for gold; the resource gives its owner nothing for their next 4 turns; the AI raids nearby player resources too
- [x] Repair (🔧 / R): an own unit standing on a pillaged resource in own territory rebuilds it for 3 gold (ends its turn), the resource works again at once; the AI walks back to repair its own

## Phase 13 – logistics (own improvements)
- [x] Rally points (🚩 / G): an own city can have a flag on a known tile; every unit recruited there gets a move order to it (or the nearest free tile next to it) and sets off at the start of the next turn; a captured city loses its flag
- [x] Swap places (⇄ / S): two neighbouring own units with a move left trade tiles in one step, so a fresh unit can relieve a wounded one at the front; undoable like a move; the AI swaps a wounded unit pressed by an enemy with a healthy melee neighbour
- [x] Road building (🛤 / B): a unit that hasn't attacked builds a road on a roadless tile of own territory for 4 gold (ends its turn); roads serve both sides; the AI extends its network next to roads and cities with spare gold

## Phase 14 – command comfort (own improvements)
- [x] Sentry (👁 / W): a unit keeps watch where it stands (a wounded one rests until fully healed); Tab, the end-turn reminder and the army "ready" count skip it until an enemy comes within 2 tiles at the start of your turn; the banner says who woke up and why
- [x] Wall volley: at the end of its owner's turn a city with walls shoots the weakest adjacent enemy for 2 HP (never below 1, no counter); animated stone, chronicle, turn report, threat overlay and AI danger map count it
- [x] Animation speed (▶ / A): header button and key cycle normal → fast → off, remembered between visits; a saved choice wins over the system "reduce motion" setting (which still makes "off" the default)

## Phase 15 – war stories (own improvements)
- [x] Heroes: a unit reaching Veteran earns a name for life, every unit counts its kills (panel, tooltip, army list, chronicle); a hall of fame in the statistics remembers each side's best units, fallen ones too (the enemy's are revealed at the end)
- [x] Inspiration: a named hero gives own units next to it +10 % defense (also on counterattacks, heroes don't stack); shown in the tooltip, attack preview, hero panel and with gold badges when the hero is selected
- [x] War timeline: the statistics list the game's turning points (first blood, captured cities and capitals, each side's first hero, fallen heroes with 2+ kills, strength leads, victory) with markers under the strength chart; only what you witnessed until the game ends

## Phase 16 – guidance (own improvements)
- [x] Advisor (💡 panel): up to three hints for the turn, most urgent first – an unguarded city with a visible enemy within 3 tiles, a sure kill, a badly wounded unit within enemy reach, a city or ruin reachable now, a pillaged resource to repair, gold to recruit or build with; only what the player can see; a click selects the unit or city; collapsing is remembered
- [x] Recruit suggestion: the city panel marks a unit type that fits the situation (★) with a reason – spearmen against nearby horsemen, a catapult for a close enemy city, archers behind a melee line, a scout while the map is mostly unknown, a horseman for a neutral city; the advisor's recruit hint names it

## Phase 17 – living cities (own improvements)
- [x] City growth: a held city grows to size 2 after 5 of its owner's turns and to size 3 after 7 more (+1 gold per size above 1, dots on the tile); an enemy next to the city halts growth, a captured city loses a size; neutral cities don't grow; the AI values grown cities a bit more
- [x] Trade routes: an own city linked to an own capital by an unbroken road chain (own cities are links, neutral/enemy cities aren't) earns +1 gold; an enemy unit on the road cuts it; built roads can link a city; the city panel shows the route, the advisor points at a visible blocker, AI melee units blockade nearby enemy roads
- [x] Unrest: a city taken from the enemy (not a neutral one) pays no gold and doesn't grow until it calms – 4 of its new owner's turns, 2 with an own garrison inside; a flame on the roof, the city panel and tooltip count down, the advisor sends a unit in, the AI keeps its conquerors in place

## Phase 18 – city management (own improvements)
- [x] City focus (C): each own city is Balanced, Commerce (+1 gold, no growth), Granary (grows twice as fast, −1 gold) or Fortress (garrison +20 % defense, −1 gold; catapults ignore it); a badge on the tile, panel buttons, advisor flags a wasted focus, the AI fortifies threatened cities, grows small ones and trades in grown ones
- [x] Levy (⚑ / L): an own city of size 2+ that isn't restless calls up a free Warrior on its tile and loses a size (growth starts anew); follows the rally point; the advisor's unguarded-city hint suggests it when there's no gold to recruit, the AI levies in an empty threatened city with an empty treasury
- [x] Recruit orders (⏳): a city that can't recruit now (no gold, or occupied) takes an order instead – the dashed order buttons or number keys; it is bought by itself at the start of the next own turn with gold and a free tile (after income and random events), an hourglass marks the city, the banner reports it; recruiting there fulfils it, capture removes it

## Phase 19 – manoeuvre (own improvements)
- [x] Forced march (🥾 / M): a unit that hasn't moved or attacked gets +1 move this turn for 2 HP (needs more than 2 HP), but can't attack and doesn't heal at the end of the turn; a boot on the unit, the button tooltip counts the extra tiles; the AI marches a healthy unit into an unguarded threatened city it couldn't reach otherwise, the advisor's unguarded-city hint names the unit a march gets there
- [x] Hit and run (🏇): horsemen and scouts that survive an attack keep their remaining moves minus 1 to pull back, but can't attack again or enter a foreign city that turn; the attack preview says how far, the AI pulls its riders back to safer tiles
- [x] Pursuit (➜): a warrior or spearman that destroys an adjacent defender outside a city may advance into the freed tile for free that turn, even with no moves left (optional); the attack preview says so, the AI advances when the tile is no more exposed or when a healthy unit closes in on an enemy city

## Phase 20 – hindsight and veterans (own improvements)
- [x] Replay enemy turn (↺ / V): the start-of-turn bar offers to watch the enemy's last turn again – only what you saw of it, even with animations off – on a copy of the state, then the map returns to now; available until you end your turn
- [x] Chronicle places: each chronicle entry keeps the tile it happened on; a click on a line you saw (⌖) scrolls the map there and pulses a ring on the tile – fog lines never carry a place
- [x] Perks: each promotion (Veteran, Elite) lets the unit learn a perk of the owner's choice – ⚔ Drill +10 % attack, 🌲 Pathfinder (forest and hills cost 1), ✚ Medic (+1 healing for it and neighbours), 🔭 Lookout (+1 sight); free, for life; the advisor reminds, the AI picks by unit type

## Phase 21 – the turning year (own improvements)
- [x] Seasons (new game option, on by default): every 3 rounds the season turns – 🌱 spring thaw (crossing a river +1 more), ☀ summer, 🍂 autumn harvest (+1 gold for cities of size 2+), ❄ winter (rivers freeze: free to cross, no river defense; units outside own territory don't heal and lose 1 HP, never below 1); header badge, banner news, snow and ice on the map, frost warning in the unit panel; the AI brings weak units home in winter
- [x] Winter advisor (❄): from the last round of autumn the advisor names the most wounded unit (≤ 60 % HP) outside your territory that can still move and tells you to bring it home before the frost
- [x] Winter camp (⛺): a unit fortified outside your territory in winter doesn't lose HP to the frost (it still doesn't heal); the fortify button, unit panel, tile panel and advisor offer it, the AI digs in units that stay put in the cold

## Phase 22 – working the land (own improvements)
- [x] Woodcutting (🪓 / H): a unit that hasn't attacked and has a move left fells a forest of its own territory (not a city, resource or ruin) for +6 gold and ends its turn; the tile becomes plains for good (stumps on the map) – cheaper to cross, but no forest cover and no shelter from charges; the AI fells timber when its treasury runs dry and no enemy is near
- [x] Planting (🌱 / N): a unit that hasn't attacked and has a move left plants saplings on plains of its own territory (not a city, resource or ruin) for 3 gold and ends its turn; 4 rounds later they are a forest – a felled forest grows back, bare plains become new woods; sprouts on the map, the tile panel counts down; the AI replants its felled forests (or plains next to its woods) with gold to spare
- [x] Farms (🌾 / K): a unit that hasn't attacked and has a move left lays out a farm on plains of its own territory right next to an own city (not a resource, ruin or saplings) for 5 gold and ends its turn; each working farm (up to 2 per city) adds +1 to the city's growth every turn, only while the city grows at all; an enemy standing on a farm tramples it; a farm feeds whoever holds the city; the AI farms around its growing cities with gold to spare

## Phase 23 – raids on the land (own improvements)
- [x] Burning farms (🔥 / P): a raider (not a scout) that hasn't attacked and has a move left burns an enemy farm it stands on for +3 gold and ends its turn; the farm is gone for good until its owner lays it out anew; chronicle, floater and the enemy turn report ("A farm of yours was burnt."); the AI raids farms it can see (a little below resources)
- [x] Raid alert (🔥 advisor hint): a visible enemy raider (not a scout) standing on or next to an own farm or working resource is flagged before it can burn or pillage it; the hint names a unit that can strike it and survive, else one that can walk onto the free tile to guard it

## Phase 24 – the treasury (own improvements)
- [x] Treasury ledger (💰 / I): a panel (also opened by clicking the header gold) splits the income into its sources – capital and city taxes, faction, markets, temples, gold mines, grown cities, trade routes, autumn harvest, city focus (and the AI's difficulty bonus) – lists every own city with what it pays, and shows in red the gold lost right now to unrest, pillaged mines and cut trade routes; a city row selects the city
- [x] Sack: taking a city from the other player (not a neutral one) carries off a quarter of the loser's treasury (half for a capital, at most 20 gold); chronicle, floater, enemy turn report, and the treasury panel shows what a lost city would cost you right now

## Phase 25 – famous heroes (own improvements)
- [x] Bounty: a named hero with 3+ kills carries a bounty on its head – whoever destroys it (attack or counterattack) is paid 1 gold per kill, at most 8; attack preview, unit panel and tooltip, chronicle, floater, enemy turn report; the advisor's sure kill prefers a bounty, the AI goes for famous heroes
- [x] Champion guard (🎖 advisor hint): a famous own hero (with a bounty) that can still move, outside an own city, within reach of 2+ visible enemies – or of one when it is down to 60 % HP – is flagged with the bounty the enemy would collect; the AI's danger penalty grows with its own heroes' bounties, so it keeps them out of pile-ons

## Phase 26 – reading the battlefield (own improvements)
- [x] Attack outlook: when an own unit is selected, every enemy it can attack right now carries a badge with the expected result – gold crosshair sure kill, green ^ favourable, grey = even trade, orange v costly, red ! fatal; the unit panel counts them ("⚔ In reach: 1 sure kill, 1 favourable"), the attack preview (tooltip and touch confirmation) names it; only visible enemies
- [x] Move exposure: the end of a move this turn carries a badge – green ✓ when no visible enemy could strike the unit there next turn, orange with the number of enemies (and known enemy walls) that could, red when together they could destroy it; the move tooltip and the touch confirmation sum up the damage (fortification is lost by moving)
- [x] Enemy reach: clicking a visible enemy unit shows its next turn – orange tiles it could move to with full movement, a dashed red edge on tiles it could only strike, a red dashed ring on own units it could attack; the unit panel (👣) lists them with the preview damage ("could fall") and own cities it could walk into; only explored land

## Phase 27 – recovery (own improvements)
- [x] Healing forecast (✚): a wounded own unit's panel says what the end of the turn does to its HP where it stands (heal, medic, no healing after a move, winter frost) and in how many turns of rest it is whole again (seasons counted round by round); the move tooltip and touch confirmation say when the target tile heals it (an own city heals even after a move) or when the frost bites there
- [x] Rest spot (✚): for a wounded own unit the tile in this turn's reach where it is whole soonest – an own city, or own territory instead of the wild – when it beats staying (fewer turns, or more HP now); tiles where visible enemies could destroy it after this turn's healing are skipped; green outline and ✚ badge on the map, a unit panel line with both turn counts, the advisor's badly-wounded hint names the city
- [x] AI healing retreat: a wounded AI unit retreats where it heals – own territory over the wild, no frost in winter, an infirmary city first – using the same healing rules as the forecast (`restHp`, `HEAL_RETREAT`)
- [x] Army recovery: the army list shows under a wounded unit's HP (✚) in how many turns of rest where it stands it is whole again (– when not soon, with a tooltip), and the summary counts the wounded

## Phase 28 – sieges (own improvements)
- [x] Encirclement (⛓): 3+ enemy units next to a city with every other passable tile around it next to one of them close the ring (an own unit on any tile around keeps a gate open) – the city pays no gold, its garrison doesn't heal, and every 3 of its owner's turns in the ring it starves a size (not below 1); chains on the map, city panel, tooltip, treasury, banner, advisor tells how to break it
- [x] AI sieges: AI melee units near a garrisoned enemy city head for the gate tiles that close the ring soonest and hold them; units near an own encircled city go for the besiegers or step onto a free gate
- [x] Siege planner: selecting an enemy city (with every tile around it in sight) marks the gate tiles that bring the ring closest to closing (steel outline, chain badge), the city panel counts your units at the gates; the advisor names a unit that can close a ring one unit short
- [x] Sortie: a unit inside its own encircled city that attacks one of the besiegers strikes with +25 % attack; attack preview, city panel, advisor's break-the-ring hint and help name it; the AI's garrisons value breaking out
- [x] Breach (🧱): a catapult that strikes the garrison of a walled enemy city knocks a hole in the walls – until the start of the owner's 3rd turn the walls give no defense and don't shoot (another hit restarts the count, a captured city keeps the hole); attack preview, rubble on the map, city panel and tooltip, banner when mended; the AI values opening standing walls
- [x] Masons (🔨): the owner of a breached city that isn't encircled can mend the walls at once from the city panel for 4 gold per turn the hole would still stand – the walls defend and shoot again that very turn; the advisor reminds when a visible enemy is within 3 tiles, the AI mends its own walls with an enemy near and gold to spare (own improvement, added after Phase 39)

## Phase 29 – holding the land (own improvements)
- [x] Stockade (🪵 / O): a unit that hasn't attacked and has a move left raises a palisade on a tile of its own territory (not a city or a ruin) for 6 gold and ends its turn; it gives the units of whoever holds the land +25 % defense and shelters them from cavalry charges (catapults ignore it), changes sides with the city, and an enemy raider (not a scout) burns it down with pillage (+2 gold); stakes on the map, tile panel, unit tooltip, attack preview, chronicle, enemy turn report; the AI raises one where its unit faces the enemy and burns the player's it stands on
- [x] Stockade advisor (🪵 hint): an own unit in own land (not a city) that 2+ visible enemies could strike next turn and that can raise a stockade right now is told to raise one there (most threatened first; the badly wounded and famous heroes are told to pull back instead); the raid alert now also flags an enemy raider on or next to an own stockade
- [x] AI stockade raids: an empty player stockade the AI can see within its raid detour (4 tiles) is its raiders' top raid goal (weight 0.97, above resources 0.95 and farms 0.9) – it burns first; a stockade a unit stands behind is attacked, not raided

## Phase 30 – watch over the land (own improvements)
- [x] Beacon (🏮 / J): a unit that hasn't attacked and has a move left lights a watch fire on a tile of its own territory (not a city, a ruin or a stockade – one field work per tile) for 5 gold and ends its turn; whoever holds the land sees 3 tiles around it (4 on hills) with nobody standing there; it changes sides with the city, an enemy raider (not a scout) burns it down with pillage (+2 gold, after a stockade, before a farm); pole and flame on the map, tile panel, button tooltip counts the newly watched tiles, chronicle, enemy turn report; the AI lights beacons on the quiet edges of its land where they watch the most new tiles and its raiders go for the player's
- [x] Beacon alarm (🏮): an own beacon with an enemy unit within the fire's sight raises the alarm – a dashed red outline and a red ! on the map while the enemy is there, the start-of-turn bar names the beacon and the enemy types, the tile panel says so, and own units on watch within the fire's sight are called to arms (woken); computed from what the fire sees anyway, nothing stored
- [x] Beacon advisor (🏮 hint): with fog, an own unit on a quiet edge of own land (no visible enemy within 3, not fortified) that can light a beacon where the fire would watch 8+ tiles no own city or beacon sees is told to light one (most new tiles first; only when the gold leaves 10 to spare); the raid alert also flags an enemy raider on or next to an own beacon

## Phase 31 – ranged tactics (own improvements)
- [x] Take aim (🎯 / Y): an archer that hasn't moved or attacked gives up its turn to aim; until its owner's next turn the first enemy that moves onto a tile within its range takes a normal attack from it (no counterattack, at the first tile of the path in range, never below 1 HP, the move goes on); the shot uses up the aim; crosshair badge, aim zones (red for visible enemy aimers while an own unit is selected), move tooltip / touch confirmation warn, chronicle, turn report, replay; the AI aims with idle archers and garrisons that see an enemy and avoids ending moves in aimed zones
- [x] Aim advisor (🎯 hint): an own archer that can still aim, has no visible enemy in range and sees an enemy within 4 tiles that could walk into its range next turn is told to take aim (most such enemies first); the badly wounded and endangered heroes are left to their own hints
- [x] Forest cover (🌲): a unit in forest defends +25 % better against archers and catapults – their attacks, their counterattacks and an aiming archer's shot – on top of the forest's own bonus; melee is unaffected; attack preview, tile panel, unit tooltip, help; the AI's targeting and danger map count it through the combat preview

## Phase 32 – understanding the fight (own improvements)
- [x] Combat breakdown: under the attack preview (tooltip, touch confirmation) grey lines list each side's base strength and every factor that changes it – rank, drill, type bonus, siege, wounds, flank/high ground/charge/sortie, terrain, fortification, inspiration, stockade, cover, city, walls, fortress focus, river – and the damage sum (4 × attack ÷ defense, counter 3 × …); the factors multiply exactly to the preview's numbers (tested on real AI games)
- [x] Strike planner: clicking a visible enemy unit on your turn lists (⚔ in the unit panel) your units that could still attack it this turn – from where they stand or after a move, each on its own best tile (no two on one) – with the damage each deals and the counter it takes, and whether together they could destroy it; a damage pill coloured like the attack outlook (→ when it must move first) sits on each of them on the map

## Phase 33 – coordinated attacks (own improvements)
- [x] Strike order: the strike planner plays its strikes one after another on a copy of the board – everyone who must move steps into place first (so they flank the target for the others), then the best strike left goes next against the target as it is by then (wounded, with fallen strikers no longer flanking); the panel numbers the strikes ("in this order: 1. …, 2. …", flank shown), the map pills carry the number (2·−5), strikes not needed after the kill are left off ("1 more unit isn't needed"), the total counts no more than the target's HP
- [x] Focus fire (⚔ advisor hint): a visible enemy no single unit can finish, but 2–3 own units can destroy together this turn (strike planner: move first, then strike in order) without losing a striker, is flagged – bounty first, then fewer strikes, a pricier unit; the hint names the strikers in order and a click selects the enemy so the plan and numbered pills show
- [x] Carry out the plan (▶ / Q): a strike plan of 2+ strikes can be played in one go from the enemy's panel – every planned mover steps in (spare ones too, the plan counts their flank), then the needed strikes follow in order; a striker that would now fall when the plan said it wouldn't holds back, the banner sums it up; animated like other actions

## Phase 34 – the enemy gangs up (own improvements)
- [x] AI focus fire: on Normal and Hard, before its units act one by one, the AI looks for visible player units that 2–3 of its units can destroy together this turn without losing one (the same strike planner as the player's ⚔ hint) and carries out up to 3 such plans – movers step in first, then the strikes in order; garrisons and wounded units falling back stay out; Easy never gangs up
- [x] Gang-up warning (☠ advisor hint): an own unit outside an own city that can still move and that 2+ visible enemies could destroy together next turn where it stands is flagged (the priciest first) – with the way out: a tile in reach out of their reach (✓ badges when selected) or the one where they deal the least, or that fortifying is enough; else cover it or strike first
- [x] AI evasion: on Normal and Hard an AI unit heading for its goal passes over a tile where 2+ visible player units could destroy it together next turn (the gang-up warning's exposure, among its 4 best tiles; foreign cities always worth it), and after its moves up to 3 units still able to act that stand in such a trap fortify (when that alone saves them) or step back to the warning's refuge; Easy still walks into traps

## Phase 35 – keeping games (own improvements)
- [x] Save slots: the Saves panel keeps up to 3 games in the browser besides the automatic save – each slot shows turn, difficulty, map size, faction and the player's own cities, units and gold (won/lost for a finished game; nothing the fog hides) with the time it was kept; overwriting a full slot and loading (which replaces the game in progress) need a second press; loading is validated and migrated like a save file
- [x] Restart turn (⟲ / U): the state at the start of the player's turn (or when a game is started or loaded) is kept in the browser; a button in the Saves panel – pressed twice – puts the board back to it so the whole turn can be played again; stale checkpoints (another game or turn), the AI's turn and a finished game are refused, the checkpoint survives a page reload
- [x] Earlier turns: the browser keeps how the player's last 5 turns of the game in progress began (rolling, dropped for another game or a branch the player went back from); the Saves panel lists them newest first with cities, units and gold, and "⟲ Back" – pressed twice – goes back to one, also after a defeat

## Phase 36 – finding your way (own improvements)
- [x] Minimap: with the zoomed map on a phone, a small overview next to the zoom button shows the whole land as the player knows it – terrain, territory tint, cities, the units they see, last-seen markers, the fog dimmed, unexplored land dark – with a frame around the part in view and "Explored N % of the map"; a tap or drag on it scrolls the map there
- [x] Map pins (📌 / .): pin mode puts the player's own marks on explored tiles – ⚔ attack, 🛡 hold, ★ note, ⚠ danger (up to 6, one per tile; tap again to take away, another kind changes it); drawn on the map and minimap, a hover line, a pin list naming the nearest known city with ⌖ to show it; notes only (no rule or AI reads them), kept in saves, undo / restart / earlier turns keep them
- [x] Cities panel (🏰): a list of every city the player knows (Cities in the header opens it) – own ones first (capital first) with gold, garrison, encirclement, enemies within 3 tiles and unrest; then enemy and neutral cities nearest first with owner, distance from the nearest own city, the garrison while in sight and which own unit gets to their gates soonest by known land; a click selects the city, scrolls the map there and pulses a ring
- [x] Map key (🗺 / ,): a header button brings up a panel listing every kind of sign on the player's known map – terrain, rivers, bridges, roads, resources, pillaged ones, ruins, farms, saplings, stumps, stockades, beacons, last-seen markers – each with a sample drawn by the map's own painters, how many there are and what it does under the rules in force (faction and season counted); ⌖ scrolls to the nearest one (to the selected unit or city, else the capital) and pulses it, again for the next

## Phase 37 – keeping score (own improvements)
- [x] Final score and records (🏅): a finished game scores points for the player – victory 1000, 15 per round won under the map's par (20 / 30 / 45), 40 per city held, 25 per city taken, 10 per enemy unit destroyed, −5 per unit lost (never below 0), × difficulty (Easy 0.6, Hard 1.5) and × 0.8 without fog; the banner and the top of the statistics show it with its breakdown; the browser keeps the best 8 games as "Your records" (one entry per map and settings, its best), the banner says a new best / the place / the best on this map
- [x] Medals (🎖): eight feats a finished game can earn – first victory, a win by the par round, a win without losing a unit, 5 cities taken, 15 enemy units destroyed, one unit with 5 kills, a win on a large map, a win on Hard with fog – collected in the browser across games (each counts the different games that earned it, the same game finished again adds nothing); the banner names new ones, the statistics list them all with the locked ones greyed
- [x] Career (📜): every finished game is remembered in the browser (one entry per game – finished again after going back, its new result replaces the old one in place; the newest 200 kept); the statistics sum it up under the records – games, victories and defeats with the share won, current and best win streak, won–lost per difficulty, fastest victory per map size, enemy units destroyed and own units lost over all games; the banner cheers a streak of 2+ wins

## Phase 38 – challenges (own improvements)
- [x] Daily challenge (📅): a button at the top of the new game dialog starts the day's own game – map number, size, faction and difficulty picked from the date alone (fog, events and seasons on), the same for everyone that day; the dialog shows what it is and how you did (won in round N, best score), the side panel marks the game (recognised by its game key up to 7 days later, nothing stored), the dialog's saved choices stay untouched
- [x] Challenge week and daily streak (🔥): under the daily button the last 7 days' challenges as day buttons marked 🏆 won, ✗ played but not won, · open (tooltip with the settings and result); a press starts that day's challenge, so a missed day can still be played; the streak line counts the days in a row whose challenge was won (from yesterday while today's is open) with the best run of the last year – all worked out from the career kept in the browser, nothing new stored

## Phase 39 – sharing (own improvements)
- [x] Share result (📋): under the score of a finished game a button puts a few lines of text to paste to a friend – the day's challenge (or the map number, so they can play the same game), victory or defeat with the round and par, map size, factions, difficulty, fog, points, units destroyed / cities taken / units lost, and a strip of up to 10 squares for how the strength of the armies went (🟩 ahead, 🟨 even, 🟥 behind); copied to the clipboard when the browser allows, else shown selected to copy by hand; nothing is sent anywhere
- [x] Challenge codes (🎯): a short typo-checked code ("HEX-4242-shfh7x") holds a whole game – map number, size, both factions, difficulty, fog / events / seasons; the shared result carries it (as a `#play=` link when the page is on the web); pasting a code, a link or a friend's whole shared text into the map number field shows their game with "▶ Play this game" (Start game plays it too), a link opens the dialog with it ready; the dialog shows the current game's code; the dialog's choices and saved preferences stay untouched
- [x] A friend's result to beat (🥊): a friend's whole shared text pasted into the new game dialog also brings their result (points, victory or defeat, round) – the challenge box shows it, the game keeps it (`state.rival`, kept in saves) and the side panel reminds you; at the end the banner and the statistics say whether you beat it (equal points: the sooner victory wins) and your own shared text answers them ("🥊 Beat your 1180 by 120!")

## Phase 40 – standing orders (own improvements)
- [x] Patrol (🔁 / ;): a unit walks back and forth between where it stands and a known tile 2+ tiles away (picked on the map after the panel button), by itself at the start of each turn like a move order; it never takes a foreign city, turns round when an own unit stands on its far post, Tab / the end-turn reminder skip it, the army list says "on patrol"; an enemy in sight or any other order ends it (the bar says so); a badge on the unit
- [x] Follow (🐾 / '): a unit picks another own unit to escort – it walks to the cheapest free tile next to it right after the leader moves (undoable together) and at the start of each turn after the other orders; never takes a foreign city, Tab skips it, the army list says "following"; one leader per column, at most 3 followers; an enemy in sight at the start of a turn, the leader's death or any other order ends it; footprints badge on the unit
- [x] Screen and AI escorts (🛡): an archer or catapult with an own melee unit (not a scout) next to it defends +25 % against melee attacks and counterattacks – attack preview, combat breakdown, tooltip and unit panel show it; on Normal and Hard the AI gives its catapults and archers near a visible enemy a melee bodyguard (catapults first, at most 2 a turn) that steps next to its charge on the side facing the enemy when it has no strike to make
- [x] Go heal (🏥 / +): a wounded unit far from home marches to the own city where it gets whole soonest (march + rest, up to 5 turns of marching, seasons and encirclement counted) and lies down to rest until healed on arrival; offered only when it beats resting where it stands (the button says both); an enemy in sight stops the march, a lost city ends the trip, the bar says so
- [x] Dig in (⛨ / F): a unit that already moved or attacked gets "⛨ Dig in next turn" instead of Fortify – Tab skips it and it fortifies where it stands at the start of the next turn, even with an enemy in sight (faded shield badge; any order cancels it); a plain march gets a "⛨ Dig in on arrival" toggle, so it fortifies at its target the turn after it gets there
- [x] Orders overlay (⇢ / -): a header button draws every standing order of the player's units at once – a dashed line along the known route of each march (yellow, a shield where it digs in on arrival), patrol (blue, a ring on its other post) and healing trip (green), a dotted link from each follower to its leader; its tooltip counts units marching, on patrol, going to heal, following, exploring, digging in, on watch and resting; remembered between visits

## Phase 41 – knowing the enemy (own improvements)
- [x] Enemy panel (🔍): a side panel lists every enemy unit the player knows of – in sight now (HP, rank, hero name) or last seen in the fog (HP as last seen, how long ago) – nearest to an own city first; it sums up their mix ("2 Warriors, 1 Archer") and compares their known power with the player's army (stronger / about even / weaker – "by what you have seen" while fog hides the rest); the header counts them while closed; a click selects a unit in sight (its strike plan shows) or points at a last-seen tile
- [x] New sightings (👁): with fog on, the start-of-turn bar names the enemy units that came into sight during the enemy's turn – walked out of the fog or recruited in sight – how many and the one nearest an own city ("👁 An enemy Horseman came into sight 2 tiles from Oakford."), in a neutral tone that doesn't colour the bar; each of them carries a small yellow eye above it until the turn ends (gone when it dies or slips back into the fog)
- [x] City memory (🕰): with fog on, a city out of sight shows what the player last saw of it – owner, size, buildings, unrest, breached walls, who stood inside – on the map, its territory, the minimap, the 🏰 cities panel, the tooltip and the city panel ("last seen 2 turns ago with a Warrior inside"); a town the AI takes in the fog still looks neutral until seen again; own cities and the end of the game always show the truth
- [x] Enemy trails (↝): where the player saw enemy units walk during the enemy's turn, a faint red dashed trail with an arrow shows the way they came until the turn ends – only the stretches that were in sight at the time, plus the one step in from or out into the fog (the side they came from or left towards); the trail of the selected or hovered enemy stands out and its tooltip says how many tiles it was seen moving; works without fog too (whole moves)
- [x] Enemy headings (➹): a trail that brought an enemy unit at least 2 tiles (and half its seen steps) closer to an own city, ending within 8 tiles of it, counts as closing in on that city – the start-of-turn bar warns in a neutral tone ("➹ 2 enemy units are closing in on Oakford (nearest 2 tiles away), 1 on Ashby."), the unit's tooltip and its row in the 🔍 Enemy panel name the city; units wandering past or walking away give nothing
- [x] Ghost range (🕰): hovering (or tapping) a last-seen enemy marker washes in violet every known tile it could be on by the end of the enemy's next turn – its full move for each enemy turn since it was seen plus the next one (one more when it was seen walking into the fog), terrain, roads, rivers and season counted, units and zones of control not; own cities it could reach get a red dashed ring, the tooltip and tile panel say so, its row in the 🔍 Enemy panel ends with "🕰 could reach Oakford" (own improvement)

## Phase 42 – using the terrain (own improvements)
- [x] Ambush (🌳): a warrior or spearman standing in forest that strikes an adjacent enemy in the open (plains, not a city) gets +20 % attack – stacks with flanking, not on the counterattack; attack preview label, combat breakdown, tile panel, map key and help name it; the AI's attack choices count it through the combat preview
- [x] Tangled riders (🐎): a horseman standing in forest outside a city gets no terrain defense (nor a faction's forest extra) – the trees still shield it from arrows; attack preview label, combat breakdown, unit tooltip, tile panel, map key and help say so; the AI weighs tiles for its riders with it (attack spots, retreats, exposure, positions)
- [x] Vantage points (🌳 ⛰): with an own unit selected, every tile it can still reach this turn from which it could strike a visible enemy with an ambush (from forest) or from high ground (from hills) carries a small badge at the bottom-left – green with a tree, ochre with hill tops; hovering (or the first tap on) the tile says the bonus, the targets and the damage from there, flanks included
- [x] Vantage advisor (🌳 / ⛰): the 💡 advisor points at the own unit that would gain the most by striking a visible enemy from a wood or hill in reach instead of from where it stands (or at all), as long as the blow back doesn't kill it – with the bonus, the damage and what it would deal otherwise; the click selects the unit so the badge shows
- [x] Take cover (🌲 / ⛰): with an own unit selected that visible enemies could strike next turn where it stands, the wood or hill in reach where the blows would be lightest (at least 2 HP lighter and not deadly) gets a blue dashed outline with a small shield; the unit panel says how much it saves and the 💡 advisor points at the unit that gains the most (own improvement)
- [x] Hilltop range (⛰): an archer or catapult standing on hills shoots 1 tile farther (archer range 3) – when it attacks, strikes back, takes aim, and in the threat overlay, move exposure, enemy reach, strike planner, advisor and the AI's strike and position choices; unit panel, tooltip, attack label, tile panel, map key and help say so (own improvement)
- [x] Hilltop reach (🏹): with an archer or catapult selected, a hill in reach from which it could shoot a visible enemy beyond its usual range gets its own blue vantage badge (a hill with an arrow); hovering (or the first tap on) the hill says how far, the damage (with the high ground bonus) and whether anything can shoot back; the 💡 vantage advisor names such a shot (own improvement)

## Phase 43 – your own army (own improvements)
- [x] Rename hero (✎): a named unit of the player gets a ✎ button next to its name in the unit panel; a small dialog takes a new name (1–16 letters, digits, spaces, ' and -, tidied, not used by any living or remembered unit, case ignored); the chronicle notes it for its owner only, the hall of fame and every panel use it, moves that can still be undone keep it, shortcuts stay quiet while typing
- [x] Service record (📜): every unit keeps the turn it joined the army, the battles it fought (attacking or attacked) and the cities it took next to its kills; the unit panel of an own unit shows "📜 Since turn 3 (4 turns) · 7 battles · 2 kills · 1 city taken", the hall of fame adds battles and cities, fallen heroes keep their record (own improvement)
- [x] Vengeance (🎯): when a named hero with 2+ kills falls in battle (attack or counterattack), its side marks the unit that killed it – an orange reticle on the map – and strikes it with +20 % attack (not on counterattacks) for its next 2 turns (plus the rest of the turn when the hero fell on its own side's turn); attack preview, combat breakdown, unit panel, tooltip, chronicle and help say so; the AI's attack choices count it through the preview (own improvement)
- [x] Mentoring (🎓): at the end of its owner's turn every Elite teaches one own Recruit standing next to it (+1 XP, so it can reach Veteran, never beyond) – a recruit learns from one mentor a turn, higher ranks pick first, each the student nearest promotion; the unit panel and tooltip say who learns from whom ("🎓 Learns from Edda (Warrior) at the end of your turn: +1 XP (2/3 to Veteran)"), a floater shows each lesson, both sides' veterans teach the same way (own improvement)
- [x] Epithets (🏷): a named hero earns a by-name for its deeds – “the Slayer” (4 kills), “the Citytaker” (2 cities taken), “the Steadfast” (12 battles), the first met in that order; shown next to the name in the unit panel, tooltip and hall of fame, announced in the chronicle with a floater; the panel of an own hero without one says how far it is from the nearest (own improvement)

## Phase 44 – ending the turn (own improvements)
- [x] End-of-turn forecast (⏭): a small line under the End turn button (and its tooltip) sums up what ending the turn does at once – how many own units heal and by how much (a promotion heal counted), who loses HP to the winter frost, lessons from Elites and promotions, the walls' shots at enemies in sight, hunts for vengeance that run out; worked out by playing the end-of-turn steps on a copy, so it always agrees with the real end of the turn
- [x] Last look (☠): the end-of-turn line warns first, in red, when visible enemies could destroy own units next turn where they will stand once the turn is over (healing, frost and wall shots counted, exact exposure); clicking the warning selects those units one by one, priciest first
- [x] Open gates (🚪): right after the ☠ warning, the end-of-turn line names the own cities nobody will stand in once the turn is over while a visible enemy that can take cities could walk in next turn (terrain, roads, zones of control and units in the way counted; capitals first, scouts ignored, fog-safe); clicking it selects those cities one by one and the city panel says who could come ("🚪 Nobody guards Oakford once your turn ends – an enemy Horseman 2 tiles away could walk in next turn.") (own improvement)
- [x] Spare gold (⚑): the end-of-turn line says how much gold would stay unspent while own cities could still recruit (empty city tile, no waiting recruit order, gold for the cheapest unit there) – open gates first, then the capital; a gold dashed button selects those cities one by one, and the 🚪 city panel line adds that recruiting there would close the gate (own improvement)
- [x] Sure kills left (🗡): the end-of-turn line says when visible enemies could still be destroyed this turn by an own unit that survives the blow back – from where it stands or after a move (aiming archers in sight, the charge and the new tile counted, never onto a foreign city); a gold dashed button selects those units one by one, the unit panel names the target and where to strike from, a tile to move to first gets a gold outline with a blade (own improvement)

## Phase 45 – the enemy learns from your tools (own improvements)
- [x] AI mop-up (🗡): on Normal and Hard, after its planned strikes the AI runs the player's "sure kills left" check from its own side and carries out up to 4 of them – a unit that hasn't struck destroys a visible enemy and survives the blow back, from where it stands or after a move; garrisons and wounded units only strike from where they stand; hit and run and pursuit follow as usual
- [x] AI open gates (🚪): on Normal and Hard, before its units act one by one, the AI looks for foreign cities in sight with nobody inside that one of its units can walk into this turn – the player's open-gate warning from the other side – and walks in (up to 3: capitals, then enemy cities, then neutral ones; the cheapest way in, then the cheaper unit); garrisons stay home, scouts can't capture, the new holder then acts as usual

## Phase 46 – the board on big screens (own improvements)
- [x] Fitted board: on screens wider than a phone the map grows to fill its column as far as the window height allows (no fixed 900 px cap – the whole map always fits on screen), stays in view while the side panel scrolls (sticky), and gets a finer backing store when shown larger than its natural size, so it stays sharp

## Phase 47 – playing by keyboard (own improvements)
- [x] Keyboard map cursor: the arrow keys move a gold dashed cursor over the board one tile at a time along the rows you see (it starts on the selected unit or city, or your capital, stays put at the edge); the tile shows its tooltip, path and attack estimate like a mouse hover, and Space acts on it like a click (select, move, attack, march), Tab brings it to the next unit; the mouse or Esc takes over again; a focused button or field keeps its own arrows and Space
- [x] City keys (] / [): `]` selects the next own city and `[` the previous one (capital first, then by id, wrapping around; with no own city selected `]` starts at the capital, `[` at the last), on its own without a unit, so the number keys recruit there and C, G, L work on it; the city comes into view and a shown map cursor moves onto it (own improvement)
- [x] Enemy keys (/ / \): `/` selects the next enemy unit in sight and `\` the previous one (nearest to your army first, then by id, wrapping around; units in the fog are skipped), so its panel – reach, threats, the strike plan – shows and Q carries out the plan without the mouse; the unit comes into view and a shown map cursor moves onto it (own improvement)
- [x] Previous unit (Shift + Tab): steps back through the units that can still act (highest id first with nothing selected, wrapping around), so a unit Tab went past is one key away; a unit that just finished counts by its id, so Shift + Tab lands on the one before it; a shown map cursor follows (own improvement)
- [x] Cursor jump (Shift + arrow): the map cursor moves 3 tiles at once in that direction and stops on the last tile at the map edge, so crossing a large map takes a few presses instead of a dozen (own improvement)
- [x] Cursor home (Home): brings the map cursor back to the selected unit (or city, or enemy) after wandering off, and a second press takes it to your capital, so you never walk it back tile by tile (own improvement)
- [x] Skip this turn (💤 / Backspace): the selected unit is left be for the rest of the turn – Tab, Shift + Tab, the end-turn reminder and the army's "ready" count pass it by – and is back by itself next turn (unlike sentry, which waits for an enemy); a second press or moving it takes the skip back (own improvement)

## Phase 48 – recruiting by keyboard (own improvements)
- [x] Recruit-ready cities (} / {): `}` selects the next own city that can still recruit this turn (free city tile, no waiting recruit order, gold for the cheapest unit there) and `{` the previous one, in the order of the ⚑ spare-gold line (open gates first, then capitals), so the number keys recruit there at once; a shown map cursor follows; with none, a short note under End turn says why

- [x] Suggested recruit (=): buys the ★ unit the advisor suggests in the selected city – or, when that city can't recruit, in the first city that still can (the ⚑ order) – and then selects the next recruit-ready city, so pressing = a few times spends the spare gold city by city; a city with a waiting order is left to it; with nothing to buy, a short note under End turn (own improvement)

## Phase 49 – building by keyboard (own improvements)
- [x] Suggested building (*): the city panel marks the building the advisor would put up there (★, the build order market → walls → barracks → …, keeping 10 gold for a recruit) and `*` builds it – or, with no own city selected or nothing fitting there, the advisor's pick across all cities (capital first); the city stays selected; with nothing to build, a short note under End turn
- [x] Build orders (🏗): a building you can't afford yet gets a dashed "save up" button – the city saves up for it and it goes up by itself at the start of your first turn whose treasury holds its cost (after recruit orders); gold bricks on the city tile, a panel and tooltip line with the gold still missing, the banner says when it went up; one per city, building it by hand fulfils it, a captured city loses it (own improvement)

## Ideas (unordered)
- AI last look / doomed strikes – measured, not shipped (see LOG 2026-12-28, v0.126.0)
- Diplomacy with multiple AIs
