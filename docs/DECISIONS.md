# Decisions

The lead architect records decisions here. Agents propose a contract change by adding
an entry under "Proposed" at the bottom; the lead moves it up when approved.
After Dec 10, contract changes are additive only.

## Approved

**D-001 Rendering.** Canvas 2D for everything that can appear in a postcard. DOM only for
the HUD, parent menus, file pickers and the Time Tear video viewer. Art is authored as SVG,
rasterized once per scene into sprites, with paper grain and shadows baked in.

**D-002 Libraries.** Keep GSAP (core, MotionPath, CustomEase) and Tweakpane (`next`
channel only). No anime.js, Konva, Proton, two.js, lottie-web or three.js. Springs and
particles are our own code.

**D-003 Two channels.** `main` publishes to `/next/` (test iPad). The `gift` branch
publishes to `/play/` (Marella's iPad) and moves only by a manual promotion.

**D-004 Minimum system.** iPadOS 16.4. A friendly card below that. Build target `safari16.4`.

**D-005 Landscape.** iPadOS ignores the manifest orientation. In portrait the game shows
a "turn me sideways" card and pauses.

**D-006 Network.** None, except `src/platform/pwa.js` re-checking the game's own service
worker for an update. Enforced by the network lint and by `connect-src 'self'`.

**D-007 Backup.** One `.json` file. Videos are included only when they total under 100 MB.

**D-008 Original designs.** Real park and land names may appear as plain text labels.
Every character, emblem, vehicle and building is an original design. Four spec details
were changed to satisfy this: the Galaxy Coaster entrance is a ringed observatory; the
Ghost Manor vehicle is a moonlit sleigh-carriage; Cousin Snowman says "You found me!
High-five, snow-five!"; Glow-Wing flies over glowing cloud-islands.

**D-009 Vintage cartoon intro.** The black-and-white 1928 to 1930 cameo appears in the
Cartoon Runaway Train intro only, drawn only from `docs/vintage-feature-list.md`, and
ships only if it passes the Dec 20 audit. An original rubber-hose duo is built alongside
and ships if the cameo fails or runs late. No other cameos.

**D-010 Budget.** $0 beyond the owner's Claude subscription. No paid services, hosts or
libraries. If a usage limit is reached, work pauses and the cut list applies.

**D-011 The address never changes.** After the gift is installed, the GitHub account
name, repo name and `/play/` path are frozen. Saved family data belongs to that address.

**D-012 The game is 3D, built from public-domain model packs.** Approved by the owner after
the 2D look was turned down. Buildings, trees and the family come from KayKit packs (CC0).
The castle is our own arrangement of pack towers; the carousel, outfits, lights, music and
effects are made in code. D-001 to D-009 describe the earlier 2D plan and are being rewritten.

**D-013 Model slots.** `public/models/hero.glb`, `castle.glb`, `mama.glb`, `papa.glb` and
`naenae.glb` replace the built-in versions when present. What goes in them is the owner's
choice and responsibility. The repo is public.

**D-014 Faces are stored as text.** A face is a 512 px JPEG kept as a data URL string in
IndexedDB, with localStorage as a spare. (Storing image blobs failed on the test iPad.)
Photos are opened three different ways before giving up, and shrunk before use.

**D-015 Photo heads.** A family member with a photo wears a cut-out of their whole head,
hair included, in place of the cartoon head. It always turns to face the camera, so the
family's faces are seen even when they walk away. The background is removed on the iPad by
a small model shipped with the game (`public/vendor/selfie/`); if that cannot run, a plain
head-shaped outline is used. The saved value is JSON text: the square photo and its shape.
The content security policy allows scripts and WebAssembly from the game's own address only.

**D-016 Ride contract.** A ride is one file in `src/game/rides/` that returns a plain object:
`id`, `name`, `icon`, `gate`, `exit`, `seconds`, `idle`, `begin`, `update`, `view`, `end`
(documented at the top of `rides/carousel.js`). The game owns the board button, the ride
camera blend, putting the family back, and the stamp. Ride counts are kept in
`localStorage` under `omft.rides`.

**D-017 The parks follow the real arrangement.** Magic Kingdom first, then Epcot and Animal
Kingdom, each scaled down so rides are a few seconds apart. Real names appear only as plain
text signs. Buildings, vehicles and characters are this game's own designs. `layout.js`
holds the lands, paths and the rides still to build.

**D-018 Every ride has something to do and cannot be failed.** The ride contract gained
`hint`, `score()` and `summary()`, and rides receive the stick and the wand press.

**D-019 Still objects are merged.** Everything that never moves is baked into a few meshes
per patch of ground (`bake.js`) to keep the park fast on an iPad.

**D-020 Depth before breadth.** The owner judged build 16 not engaging enough for a child
who plays Super Mario Odyssey. New rides and parks are paused. The game now has jumping
(with a second jump in the air), platforms, bounce mushrooms, crates that burst, coin
trails and a rideable T-Rex, and the next work is rewards and deeper rides.

**D-021 Real models before homemade shapes.** Where a public-domain (CC0) model exists for
something, the game uses it rather than shapes built in code: palms, the space port, the
star ships, and a pirate ship in the lake. The lake is now shallow enough to wade in, the
ship can be boarded from a stepped pier, and seven treasure chests give ten coins each
(they refill each time the game is opened). Still homemade because no free model was
found: the flying elephants, the teacups, the carousel horses, the coaster train and the
rocket tower.

**D-022 Coins buy things that change the game.** Tapping the coin counter opens a prize
shop: four more gown colours, three more sparkle trails, a baby triceratops (Trixie) who
follows the family, and a fireworks show that darkens the sky for twenty seconds. Prices
are low enough that one good walk round the park buys something. Nothing costs real
money, nothing is ever taken away, and a price she cannot yet afford answers with how
many more coins to find, never a "no". What she owns and wears is saved on the iPad
(`omft.owned`, `omft.gown`, `omft.trail`, `omft.pet`).

**D-023 Rides can have levels and medals.** The coaster is the first: three levels, each
faster, with balloons to pop from level 2 and a night ride on level 3. Every ride ends
with a medal (bronze at the least, so it cannot be failed), any medal opens the next
level, medals pay coins, and gold on all three turns the train golden. A ride opts in by
providing `levels()`, `pick(index)` and `reward()`; the game shows the level picker and
the medal card. Progress is saved in `omft.coaster`.

**D-024 A lighter drawing setting, chosen automatically.** The grown-ups' panel has
Drawing: Auto, Full or Light. Light turns off the glow pass, halves the shadow detail
and draws fewer pixels. Auto (the default) measures the real frame rate while playing
and switches to Light after two slow five-second stretches in a row, remembering that
for next time.

**D-025 "More like a day at the park", with original characters.** Asked to make the game
more Disney-like, the answer is the things a park day is made of, not the studio's own
characters or designs (section 4 still holds): four original park friends who wave and
sign an autograph book (six pages with the T-Rex and Cousin), a parade down Main Street
every five minutes (or for 15 coins) with floats that toss stars, and a colour wash and
searchlights on the castle during fireworks shows.

**D-026 The story before the park.** The first time the game is played (and whenever
"Watch the story again" is tapped) it opens with four beats: a goodbye hug with Anya and
Peepaw at home, a one-minute peekaboo game on the flight to keep her little sister
happy, arriving at the hotel, and opening her room door, which plays her own "best day"
video. The video is chosen in the grown-ups' panel and stored only on that iPad, like
the photos; without one the door opens on a card. The story can be skipped at any
point and nothing in it can be failed. The home and hotel sets stand far outside the
park. The hotel is an original building; its real name is on a plain sign only.

**D-027 Raptors for the family.** While Marella rides the T-Rex, Mama, Papa and Nae Nae
each ride a raptor sized to them.

**D-028 Family voices.** Each family member (except Marella, the player) can have up to
six seconds of their real voice recorded in the grown-ups' panel. It plays at fitting
moments: Anya and Peepaw at the goodbye hug and when she walks up to them, Mama or Papa
after a ride, Cousin at his cart, and her sister's giggle during the flight. Recordings
are stored only on that iPad, beside the photos, and the mute button silences them.

**D-029 A drawn look on top of the models.** Three small shader additions (style.js): a
rim of light on every solid thing (warm by day, cool by night), trees and palms that
sway, and a repeating detail picture on the ground so paving and grass stay sharp under
the camera. The castle gains nine slender spires of the game's own making, stepping up
to one tall point, with lit windows. It remains an original design: a blocky keep with
timber galleries and plain cone-roofed spires, not a copy of any real or film castle.

**D-030 Pirate Lagoon is a star cannon.** The lake is too small to sail round, so the
ride is a balloon gallery from the ship's deck: aim with the stick, tap the wand to
fire a star. Three levels with medals, as on the coaster. It fires stars at balloons
and nothing else.

**D-031 Jobs from the park friends.** Meeting a friend gives one job (win a medal on the
cannon, catch coins while wading, open chests, catch parade stars). A pill on screen
tracks it; going back when it is done pays coins and stars the friend's page.

**D-032 Memory easels.** Up to ten real photos from the trip stand on easels beside the
paths. A grown-up adds them in the gear panel; they are shrunk to 1024 pixels and kept
only on that iPad. Easels appear only for photos that exist. Looking at one shows it
large, pays three coins the first time, and finding them all pays twenty.

**D-033 Names and a backup file.** Each person's name can be changed in the gear panel
(it applies the next time the game opens). "Save a backup file" writes the faces,
voices, trip photos and all progress to one file through the iPad's share sheet (or a
download); "Restore from a file" puts it back. The story video is not included because
of its size. The game itself still sends nothing anywhere.

**D-034 Every ride has levels.** The carousel, the flying elephants and the teacups now
share the coaster's scheme through one helper (rides/levels.js): three levels, a medal
every time, any medal opens the next level, gold on all three pays a bonus. Medals are
judged against what was actually there to catch, so they stay fair at any speed. On
the carousel's harder levels a wave at nothing rests the wand, so timing matters.

**D-035 The hotel is built from plain shapes.** The village houses read as an inn, so
the hotel is now a long white three-storey building with red hipped roofs, a taller
middle with a round tower, end pavilions and a veranda. It is this game's own design
with the real name on a plain sign.

## Proposed

(none)

## D-036 Photo heads show the back of the head from behind

A photo head is a flat cut-out that always turns to the camera, so a person walking away still showed their face ("backwards heads"; the family's feedback was that this would upset her). Each head now has a second picture: the same outline filled with that person's own hair colour (sampled from the top fifth of the cut-out), with a little shine and a few strands. A person facing away from the camera shows that; facing or side-on shows the face. The switch has slack around sideways so it does not flicker. It is made on the iPad from the saved photo each time the game loads, so faces saved earlier get it with no re-picking.

## D-037 Sparkle Mine Train and Jungle River

Two more Magic Kingdom rides from the brief, both with three levels and medals like the other five.

- **Sparkle Mine Train** (north-west of Fantasyland, `rides/mine.js`): mine carts on the shared track builder, round a rocky hill and through a canyon of glowing gems. Lean to scoop gems; from level 2, light lanterns with the wand (they stay lit). The hill is built from plain flat-shaded rocks placed by a fixed-seed scatter that keeps clear of the rails and of the camera's line behind the train. No roofed tunnel: the camera rides behind and above, and a roof would hide the carts. Never dark: level 3 is a night ride lit by the gems and lanterns.
- **Jungle River** (south-west of Adventureland, `rides/jungle.js`): a launch on a loop of river. Steer over water lilies; wave the wand at six baby dinosaurs on the banks to say hello (they hop and twirl). The dinosaurs are the same public-domain pack as the T-Rex, repainted in friendly colours; they are only drawn when she is within 75 m. The river is shallow enough to wade in (`world.waters`), like the lake. Palms and an explorers' camp around it are placed in `lands.js`.

Both are original designs and names; nothing is taken from the real attractions beyond the plain idea of a mine train and a river boat.

## D-038 Volume setting

The grown-ups' panel has Quiet / Medium / Loud (saved as `omft.volume`, included in backups). The park's speaker button still turns everything off and on. Recorded family voices play through the iPad's own media volume and are not scaled by this setting (iPadOS does not let a page change an audio clip's volume).

## D-039 The flight as a cabin, and a self-check

- The flight in the story is now drawn as an aeroplane cabin: a window with the sky, clouds and wing going by (and Florida sliding into view for the last fifth of the minute), and her sister in the next seat. The game itself is unchanged: one big button for a minute. It is still ordinary page elements, no 3D.
- The grown-ups' panel has "Check this iPad": Home Screen install, offline copy, which faces have no photo, voices, the story video, trip photos, measured speed and the sound setting, each marked done, to do or optional. It only reads what is on the iPad; nothing is sent anywhere.

## D-040 Epcot, first version, and the monorail

- **Where**: Epcot is a second walkable area 440 m south of the Magic Kingdom's middle (`EPCOT` in `layout.js`), beyond the mountain ring, which becomes its northern backdrop. As in the real park you come in from the north; the lagoon lies ahead; the eleven countries ring it in their real order, Mexico first on the left round to Canada on the right, The American Adventure straight across.
- **What is built** (`epcot.js`): painted ground, lagoon (a paddle at the edge), promenade, an entrance plaza, a plain name sign for each country, lamps, woods. Each country is suggested by ordinary real-world architecture built from plain shapes (stepped pyramid, timber hall, round blue-roofed hall, bell tower, columned brick hall, red gate and pagoda, sand tower, town house and iron tower, stone lodge), with two made from kit houses (Germany, United Kingdom). None is a copy of the park's own pavilion buildings.
- **No sphere** (replaced by D-051): the park's famous geodesic sphere was left out as its signature silhouette, and the plaza had an original fountain with a gold spire and a ring of flags.
- **Monorail**: a stop by the Magic Kingdom's gate and one at Epcot's. A button fades the screen and moves the family; `activeBounds` switches to the park she is in. The train is a plain white three-car shape. No ride along the beam yet. The parade only starts while she is in the Magic Kingdom.
- **Still to come**: two rides, things to collect and friends in Epcot. For now it is a place to walk round.

## D-041 Epcot's two rides and coins

- **Hang-Glider World Flight** (`rides/glider.js`): the family hangs under a rainbow glider and circles the lagoon over all eleven countries. The stick steers left, right, up and down through breeze clouds (pine, ocean and citrus colours) that pop with a chime. Level 3 is a night flight with fireworks over the lagoon. The route clears every rooftop; near take-off and landing the glider centres itself.
- **Nordic Ice Palace Boat Ride** (`rides/ice.js`): a longboat on a loop of icy canal beyond Norway, round a palace of plain ice crystals. Steer over snowflakes; wave the wand at six plain snowmen to say hello. Level 3 sails under northern lights. The file began as a copy of the Jungle River and keeps its shape; if a third boat ride is ever wanted, the shared part should be pulled out first.
- The brief's third Epcot ride (Little Chef Kitchen Adventure) is not built.
- Coins: a trail round the promenade, up to each country's door, down the way in, in the lagoon's shallows and out to the ice boats.

## D-042 Animal Kingdom, first version, and the Savanna Safari Truck

- **Where**: a third walkable area far to the south-west (`ANIMAL` in `layout.js`). You come in from the south; paths meet at a ring round the middle; Africa is to the north-west, DinoLand to the south-east, and an invented "Glow-Wing Grove" to the south-west (the real land there is named after a film, so its name is not used).
- **Centrepiece**: Lookout Rock, a heap of warm rock with a waterfall and a pool. The real park's great carved tree is its signature and is deliberately not here, for the same reason Epcot has no sphere.
- **Savanna Safari Truck** (`rides/safari.js`): a spotted open truck on a loop of dirt road. Steer over gold stars; tap the wand near an animal to photograph it (a flash, a hop, and one true fact on screen). Giraffes, a zebra, an elephant, a lion and a hippo are built from plain shapes. Three levels with medals.
- **Shared shape**: `jungle.js`, `ice.js` and `safari.js` are three copies of one ride shape (steer over things on a loop, wand at things beside it). That was the fastest way to three rides before Christmas; D-041's "pull the shared part out first" was not done. A fix in one must be checked in the other two. Pull the shared part out after the gift is delivered.
- **Monorail**: three stops now. Each platform has two buttons, one toward each end, one for each of the other parks.
- **T-Rex**: stays in the Magic Kingdom's Frontierland for now, near where the game starts, rather than moving to DinoLand as first planned.

## D-043 Glow-Wing Sky Flight, the glowing grove, the fossil dig and coins

- **Glow-Wing Sky Flight** (`rides/glowwing.js`): the family rides a big, round, furry glowing moth (this game's own creature; nothing from any film) in a circle over Animal Kingdom. Every level is at night. Steer in two directions through glowing seeds. The file began as a copy of the glider ride, as D-042 notes for the boat rides; the same warning applies.
- **Glow-Wing Grove**: giant mushrooms with glowing caps round the launch pad.
- **DinoLand**: a fossil dig: a great rib cage to run under (with coins), a friendly skull, a nest of bright eggs and giant footprints. No ride there yet.
- **Coins** round the rock, down every path, in each land and under the ribs.

## D-044 Find Cousin Snowman, and Fly Home

- **Find Cousin Snowman** (`snowmen.js`): Cousin, dressed as a plain snowman, hides in eight places across the three parks (by his own cart, near the Flying Elephants, behind the Mine Train station, on the Magic Kingdom's monorail platform, by Epcot's fountain, by the ice boats in sunglasses, in Africa, behind the fossil skull). Each time he is inside a heap of snow with his head peeking out; a button pops him out with a line. 15 coins each, 100 for all eight; a counter appears beside the autograph book after the first. If Cousin has a photo, every snowman wears that photo head (one shared picture, with the back-of-head rule from D-036). Not built from the brief: the snowman costume unlock and the spot at the fourth park (which is cut).
- **Fly Home** (`finale.js`): a signpost by the Magic Kingdom's gate. A sunset flight in the story's cabin (tap clouds to turn them into hearts and stars; land whenever she likes), then Anya and Peepaw's house with a Welcome Home banner. There: a scrapbook of the trip (each ride's medals, Star Keys, snowmen, coins; tapping a line makes her "tell" it and the grandparents cheer), a posed family photo with a flash, and a way back to the parks. Simplified from the brief: the house is the outdoor set the story starts at (no living room), the photo is posed but not saved, and there are no sentence magnets.
- Two faults found while testing, both worth remembering: page layers ignore touches unless a rule says otherwise, so a new full-screen layer needs `pointer-events: auto`; and plain class names (`.title`, `.page`) already mean other things in `styles.css`, so new panels should prefix theirs.

## D-045 Friends in Epcot and Animal Kingdom

Four more friends, each with an autograph page and one job: Chef Margot by France (collect 12 coins in Epcot), Ingrid the Viking by Norway (win a medal on the ice boats), Ranger Josie in Africa (win a medal on the safari) and Professor Bones in DinoLand (collect 10 coins in Animal Kingdom). The autograph book now has ten pages. Friends are not drawn from more than 90 m away. Their models come from a second Quaternius pack; see CREDITS for where the files were taken from and what was changed.

## D-046 Galaxy Coaster

The twelfth ride, in Tomorrowland (`rides/galaxy.js`): rocket cars on a glowing track round a little cosmos of planets and soft pink asteroids. It always runs at night. Lean to scoop cosmic gems; tap the wand inside a star-gate (a tall ring over the track) to light it for two points and a burst of speed. Three levels with medals. Simpler than the brief: one track, not three to switch between, and nothing to bump into. The file began as a copy of the Sparkle Mine Train (same warning as D-042). It sits north-east of Tomorrowland, kept east of x = 63 because the Spinning Teacups are just to the west; its far side runs outside the walking bounds.

## D-047 Bouncing Honey Pot Ride, and less to draw

- **Bouncing Honey Pot Ride** (`rides/honey.js`), the thirteenth ride, between the castle and the path from Fantasyland to Tomorrowland (the nearest free ground to Fantasyland). The family sits in a big clay honey pot that bounces round an oval path through three little worlds: a windy autumn forest, a meadow with spotted mushrooms, and a dreamy stretch of pastel cloud-puffs and bubbles. The wand makes the pot hop; a well-timed hop pops the honey pots, balloons and bubbles overhead. A tap in the air is remembered, so the pot bounces again as it lands. Three levels with medals. The teddy bear at the door (tan, blue scarf), the bunnies, owl and hedgehog are plain storybook animals of this game's own; no character from the 1926 book or any film is drawn or named.
- **Only the park she is in**: everything a ride builds goes into a group for its park (`parkGroups` in `game.js`); the other parks' groups are hidden and their rides are not updated.
- **One material for plain colours** (`bake.js`): a plain painted part (one flat colour, not see-through, not glowing) has its colour written into the mesh and shares one of two materials, so many colours merge into one thing to draw. Always on for the still world; opt-in (`mergeInside(root, [], true)`) for moving things, because anything repainted later (the coaster's golden train) must keep its own material.
- **Measured** at the entrance: 717 draw calls before the honey ride, 754 with it, 694 after the two changes above. A count of what is in the scene (`tools/shots.mjs drawcount`) shows no single heavy thing: the work is spread over several hundred small ones.

## D-048 Cosmic Rewind, after her favourite ride

Mark said (Dec 13) that her favourite ride on the trip was Epcot's space coaster and asked for a ride like it. `rides/cosmic.js` is the fourteenth ride, on the east side of Epcot's way in (where the real one stands, on the left as you walk in).

- **What it keeps of the real ride**: the launch backwards (the cars face backwards for the first 46 m while the camera, behind them, sees everyone's faces), round cars that spin to face things, the dark of space (a dome and floor close over the whole track for the ride, so none of the park shows), planets, and upbeat music throughout (the game's own tune with drums).
- **How it plays**: push the stick left or right and the cars turn a quarter turn that way; a star crystal out to the side is collected only while the cars face it. Rings hang over the track: a wand tap inside one gives two points, a burst of speed and one whole spin. Three levels with medals; no input still finishes with bronze.
- **What it leaves out, on purpose**: every character, ship, place name and song from the film the real ride is themed to. Only the ride's own name, "Cosmic Rewind", appears, as plain text on its sign. The cars are plain saucers with a glowing rim; the planets are a ringed giant, a blue-green world, a moon and a small violet one.
- The planets and track are a landmark by day; the dome, the stars and the colour clouds appear only during the ride.
- It began as a copy of the Galaxy Coaster (itself a copy of the Mine Train): three files of one shape now. Same warning as D-042.

## D-049 Winnie-the-Pooh and Steamboat Mickey, from the public domain

Mark asked (Dec 14) for the public-domain Pooh and Mickey. Until now the game had no Disney characters at all (D-047 said so for the Honey Pot Ride). These two are allowed only in their public-domain forms, so that is all that is used:

- **Winnie-the-Pooh and friends** (the 1926 book, and Tigger from the 1928 one, both public domain in the US since 2022 and 2024): Pooh is a plain brown bear with no shirt (the red shirt, and Disney's golden-yellow fur, are later and still protected), standing with Piglet by the Honey Pot Ride's honey tree, beside a pot labelled HUNNY as he spells it in the book. Owl, Eeyore (no bow on his tail), Rabbit, Kanga with Roo, and Tigger (bouncing on his feet, not on a springy tail) live along the ride's path. "Winnie-the-Pooh" is written with Milne's hyphens.
- **Steamboat Mickey** (the 1928 film "Steamboat Willie", public domain in the US since 2024): black and white only, small black oval eyes, a long nose, plain black hands (no gloves), plain small shoes, at the wheel of a black-and-white sternwheel steamboat moored at the lake's north-east shore. Nothing from any later Mickey (white gloves, red shorts, colour, big shoes). Saying hello makes him wave, whistle a tune (the game's own, not the film's) and blow the steam whistle.
- Both sign the autograph book (now twelve pages). The labels are "Winnie-the-Pooh" and "Steamboat Mickey"; nothing in the game says or suggests Disney made or approved it.
- **Limits**: public domain here means the United States. In the UK, Milne's text is protected until the end of 2026 and Shepard's drawings until the end of 2046. Disney still holds trademarks on Mickey and on its Pooh. The game is a free family gift, sold to no one; it is still hosted on a public address. If that ever needs to change, the two characters are self-contained: `steamboat.js`, the two stops and pages in `game.js` and `friends.js`, and the animal makers in `rides/honey.js`.

## D-050 Story buttons could not be tapped

Mark found (Dec 14) that the plane's Peekaboo button and the hotel room's "On to the park!" did nothing. Everything in `#ui` ignores touches unless its own rule says otherwise, and the story's flight and hotel-room screens (and the trip-photo viewer) had no such rule, so a finger went straight through them to the 3D picture. This was so from the day the story was built (build 26). The checks never saw it because they pressed buttons with forced or scripted clicks, which do not care what is on top; the flight then ended on its timer and the room on the test clip ending. Fixed with `pointer-events: auto` on `.flight`, `.theatre` and `.memory` (all three are `display: none` until opened). New check `tools/shots.mjs taps` opens every layer of the page in turn and asks what a finger would land on over each button (38 buttons, all reachable); the story check now presses Peekaboo like a finger and confirms the mood bar fills. Any new screen should be added under `#ui` and pass `taps`.

## D-051 The big silver ball at Epcot

Mark asked (Dec 14) for Epcot's giant ball and set aside the brief's line about signature silhouettes for it ("I didn't write that"). It now stands over the entrance plaza in place of the fountain (`buildBall` in `epcot.js`, `BALL` = radius 9.5 m, centre 16 m up): a geodesic sphere whose every face is a shallow three-sided raised panel (about 2,200 triangles, one mesh, one draw call), silver by day with the panels catching the light, glowing blue-violet with 90 twinkling coloured lights after dark (added to the fairy-light bulbs). Three pairs of legs hold it 6.5 m up so the family walks underneath; the way through from the monorail to the lagoon runs between the legs. The camera stays below the ball when she is under it. The ring of flags, the snowman beside it and a ring of coins underneath stay. It carries no name or logo; the plaza's sign still just says "Epcot". Check: `tools/shots.mjs epcot` views `ball`, `ballfar`, `under`, `ballnight`.

## D-052 Friendly Ghost Manor

The last Magic Kingdom ride from the brief that was still "Opening soon" (build 50, `rides/ghost.js`). It stands on the grass between Liberty Square, Frontierland and Adventureland (the manor's middle at -54, -34), with its way in from the Liberty Square–Frontierland path; the old signpost is gone (`COMING_SOON` is empty). The bouncy mushroom and Star Key that stood there moved a little south-west, to (-61.5, -23.5).

- **Look**: a lilac two-storey Victorian manor with a plum roof, a round tower with a gold star, warm lit windows and lanterns; an open ballroom along its south side (checkered floor, columns, a gold chandelier, a piano and a harp that play themselves with drifting music notes) where three pairs of pastel ghosts waltz overhead all day; round hedges, topiary, smiling pumpkins and lamp posts. Never scary: the ghosts are round, pastel, smiling and rosy-cheeked; no skeletons, screams, dark corners or anything jumping out.
- **Ride**: two plum doom-buggy-style carriages on a low gold track round the manor, at night. Shy ghosts fade in and peek as the carriages come near, and the carriage turns to face them; tapping the wand while one peeks makes it do its own silly trick (twirl, somersault, grow, hop) with a giggle and sparkles (2 points). A ghost that is missed just waves and sinks away. Lean to catch floating candles (1 point). The wand always plays an organ note, so a tap is never wasted. Levels: Moonlit Garden (3 ghosts), Ghostly Ballroom (5), Midnight Waltz (7, three laps). Saved under `omft.ghost`.
- **Cost**: about 24 more draw calls from the entrance; ghosts are merged to three meshes each and the dancers stop drawing when she is over 75 m away.
- **Checks**: `tools/shots.mjs ghost` (three looks, then level 1 with no input: bronze; levels 2 and 3 with perfect play: gold, 34/34 and 63/63).

## D-053 Little Chef Kitchen Adventure, and rides that happen somewhere else

From the brief's Epcot list (build 51, `rides/kitchen.js`). The way in is on the grass beside France (a sign and Chef Pip, an original cream mouse in a tall chef's hat and red neckerchief, on a barrel). Chef Pip shrinks the family to mouse size and drives them in a cheese-wedge cart round a giant kitchen: under two giant tables, past the stove with its glowing oven, round a whole cheese, by a window over painted rooftops (an iron tower far off, no named landmark), copper pans, plates, a flour sack, a teacup and baguettes. Steer (hold left or right, let go for the middle) along three lanes of a blue runner rug to gather golden cheese stars; tomatoes and corks roll toward the cart and just bounce off with a boing and a giggle, never a penalty. Levels: Breakfast Rush, Lunchtime Bustle, Dinner Party (three laps). Saved under `omft.kitchen`. Checks: no input, bronze (8/40); perfect play, gold.

- **Where the kitchen is**: built 80 m under Epcot, a closed room where nothing else can be seen, and drawn only while the ride is on. A ride with `teleports: true` now starts and ends behind the monorail's soft fade (`startRide`/`finishRide` in `game.js`), and the camera jumps instead of flying.

## D-054 The monorail trip

The monorail between parks (build 52, `monorail-trip.js`) is now a short picture-book scene instead of a plain fade, as the brief's Park Hopper asked: a blue-and-white two-car train glides in along its beam past palms and clouds, pauses, and glides out, with the family at the windows (Marella and Nae Nae in front, Mama and Papa behind: their own cut-out photo faces when they have them, a coloured circle with a letter if not) and a sign, "Next stop: Epcot!". About 2.6 seconds; the family is moved while the train is on screen. Check: `tools/shots.mjs monotrip`.

## D-055 The camera and postcard album

From the brief's Scrapbook Camera (build 53, `postcards.js`). A 📷 button under the top-right row snaps the 3D picture on screen (not the buttons) as a postcard: a white border, the place written underneath (the ride's name while riding, otherwise the park), a little star stamp, a double click and a white flash. Postcards go into her album, the 🖼️ pill under the camera (shown once there is one): a grid of tilted postcards, tap one to see it big. The newest 40 are kept, in this iPad's private storage with the faces (`postcardStore`), and they are in the backup file. Nothing leaves the iPad. Checks: `tools/shots.mjs postcard`, and `taps` (40 buttons, all reachable).

## D-056 Spaceship Earth, the time-machine ride inside the big ball

Mark wanted the big ball (D-051); this gives it an inside (build 54, `rides/spaceship.js`). The way in is right under the ball, with "Spaceship Earth" on an arch over the path from the monorail (a real ride name, as plain text, which the brief allows). Like the kitchen, the inside is built out of sight under the park (170 m down) and the ride starts behind the soft fade: white time pods climb a floating spiral track (no supports: `buildTrack(..., { posts: false })`) under a starry dome past six scenes from long ago to now (a cave with a campfire and hand paintings, a hall of scrolls, a printing press with flying pages, an old telephone and radio, a computer and a rocket, and at the top the whole Earth), then spiral back down the inside. Each scene sleeps dimly with a twinkling spark in front: tap the wand as the pods pass and it lights up, with a line about it on screen (2 points). Lean for glowing idea bulbs (1 point). Levels: Long Ago, Clever Inventions, Into Space. Saved under `omft.spaceship`. Checks: no input, bronze; perfect play, gold.

## D-057 Star Keys in every park, and fireworks wherever she is

Build 55. Six more Star Keys (19 in all): three in Epcot (across the lagoon by The American Adventure, between Norway and China, between the United Kingdom and Canada) and three in Animal Kingdom (DinoLand, Glow-Wing Grove, Africa). Keys are saved by their place in `KEY_SPOTS`, so the new ones were added on the end and keys already found stay found. Fireworks (the gentle ones at night, the big show after the last key, and the ones bought in the prize shop) now go up over whichever park she is in: the castle, Epcot's lagoon, or Animal Kingdom's great rock. The last key's message says "Watch the sky!".

## D-058 Steamboat Minnie

Build 56. Minnie as she was in the 1928 film (public domain in the US since 2024, like Mickey: D-049) now waves from the steamboat's bow: black and white only, a pale face, long nose, small black eyes with lashes, a little hat with a flower standing up, a short frilly skirt over pantaloons, plain black hands (no gloves) and plain shoes. Nothing from any later Minnie (no colour, no bow, no polka dots, no gloves). She signs the autograph book too (13 pages): the stop by the boat says "Meet Steamboat Mickey", then "Meet Steamboat Minnie", then "Wave to Mickey and Minnie". Check: `tools/shots.mjs classics`.

## D-059 Expedition Everest, and a fix for turned-over ghosts

Build 57, `rides/everest.js` (shares its shape with the Galaxy Coaster). A mountain coaster in Animal Kingdom's north-east corner, where Asia is in the real park (mountain centre -402, 77; two clumps of trees and the outer ring of trees make way for it). Wooden train cars with a little engine front climb round a tall rocky mountain with a snowy peak and prayer flags, swoop down the east side past orange prayer-flag rings, and pass a friendly yeti of our own: round, white and fluffy with a pale blue face, rosy cheeks and a big smile, never scary. Lean for snow crystals (1 point), tap the wand inside a ring for a whoosh (2), and wave the wand as you pass the yeti (3, once a lap): he jumps, waves with both arms and gives a friendly roar and a giggle. "Expedition Everest" is the real ride's name, as plain text. Levels: Foothills, Snowy Pass, Yeti Peak. Saved under `omft.everest`. Checks: no input, bronze; perfect play, gold.

- **Fix**: a peeking ghost in the Friendly Ghost Manor could appear upside down. `lookAt` can give angles of the form (π, y, π); adding a little sway to the third angle afterwards turned the ghost over. Ghosts (and the yeti) now set plain angles instead.

## D-060 Epcot's lagoon show

Build 58, `lagoon-show.js`. A stop on the promenade by the way in to World Showcase says "Watch the lagoon show". The sky goes to night, the camera looks out over the water from beside the World Showcase sign, and for forty seconds a great glowing globe of the Earth (our own simple continents) with a gold ring of lights rises from the island in the middle and turns, two rings of fountains dance round it in changing colours and patterns, and fireworks fill the sky to the show music. Tapping the wand sends up more fireworks and a burst of fountains. The stop's button becomes a small "✕ End the lagoon show"; walking away also ends it; afterwards the sky goes back to how it was. Over Epcot, fireworks now burst lower (24 to 36 m) so they fit the view. Check: `tools/shots.mjs lagoonshow`.

## D-061 "it's a small world"

Build 59, `rides/smallworld.js`. A gentle boat ride in Fantasyland, east of the carousel and west of the teacups (front at 45, -98; the trees that stood there are skipped in `world.js` without moving any other tree). The front is our own white-and-gold clock tower with pastel spires, a row of little flags, a pink doorway and a smiling-sun clock whose hands turn. Inside (built under the park, behind the soft fade, like the kitchen) a little white boat floats along a bright blue canal through a pastel room with twinkling lights, past six corners of the world: snowy ice with penguins, a windmill with tulips, a pagoda with lanterns, a savanna with an acacia and a giraffe, a rainforest with parrots, and the outback with kangaroos. Each corner has five dolls of different skin tones in bright plain colours (no costumes or national dress, to stay clear of stereotypes). Tap the wand as you pass and they spin, hop and sing a few notes of a music-box tune of our own (2 points; the real ride's song is not used); lean for floating music notes (1 point). "it's a small world" is the real ride's name, as plain text. Levels: Hello, World; Sing Along; Everyone Dances. Saved under `omft.smallworld`. Checks: no input, bronze; perfect play, gold.

## D-062 The ride map

Build 60, `ridemap.js`, from the brief's Park Map Directory. A 🗺️ button (left of the camera) opens "Where shall we go?": a tab for each park and a picture tile for every ride, showing her best medal on each of its three levels. Tapping a ride takes the family straight to a couple of steps from its entrance, facing it: behind the soft fade in the same park, or on the monorail trip if it is in another park (`travel(to, place, hello)` can now put them somewhere other than the stop). Then "Here we are at …! Tap "Ride!" to get on." Check: `tools/shots.mjs ridemap`; `taps` now 45 buttons, all reachable.

## D-063 Peter Pan's Flight

Build 61, `rides/peterpan.js` (a copy of the Hang-Glider World Flight's shape). A cosy town-house front north of the carousel (13, -129; the random trees there are skipped like the small world's), with a glowing nursery window and the real ride's name as plain text. Inside, behind the soft fade (built under the park), a little pirate ship with glowing sails flies after a twinkling fairy light over a moonlit city of rooftops, chimneys and lit windows, round a great clock tower, and out over the sea to an island with palm trees, a lagoon with a little pirate ship, and a sleepy smiling crocodile. Steer (left, right, up, down) through rings of golden fairy dust (1 point each); the wand sprinkles fairy dust. No character from any film appears, only the ship and the fairy light (J. M. Barrie's story is in the public domain in the US). Levels: Over the Rooftops; Second Star; Straight on till Morning. Saved under `omft.pan`. Checks: no input, bronze; perfect play, gold.

## D-064 Pirates of the Caribbean (the brief's Pirate Lagoon Boat Ride)

Build 62, `rides/pirates.js` (the small world's shape). An old stone fort with a striped flag, palms, lanterns and a barrel in Adventureland's south-east corner (-27, 22; random trees there skipped). Inside, behind the soft fade, a wooden boat drifts along a canal through a warm, lantern-lit night cove past six scenes, as the brief describes: a lantern cove, a pirate ship and a fort trading harmless splash cannonballs (fountains in the water), a little town where round, smiling pirates sing a shanty of our own, a dog sitting outside the jail with the keys in his mouth, and a cave piled with treasure. Tap the wand at each scene to bring it to life (2 points); lean for floating gold coins (1). Never scary: no skeletons, no fighting, only splashes. The star-cannon ride on the ship in the lake stays as it was ("Pirate Lagoon"). Levels: Lantern Cove, Splash Battle, Treasure Cave. Saved under `omft.pirates`. Also: the small world's and Peter Pan's fronts now merge to fewer meshes (743 draw calls at the entrance).

## D-065 Chef Pip and the yeti sign the book

Build 63. Two more autograph pages (fifteen in all, both signed with a paw print like Rexy's): Chef Pip on his barrel by the Little Chef Kitchen ("Meet Chef Pip"; he hops and turns when greeted), and the Friendly Yeti beside Expedition Everest ("Meet the Friendly Yeti"; he jumps, waves and gives a friendly roar). Check: `tools/shots.mjs newfriends`.

## D-066 Space Ranger Spin, and tapping on the 3D picture

Build 64, `rides/spaceranger.js`. A silver front with neon trim and a big turning ringed planet at Tomorrowland's east edge (73, 5; random trees there skipped). Inside, behind the soft fade, little two-seat space cars glide along a neon line through a dark room of glowing planets, rockets and friendly round aliens, past floating star targets. A quick tap on the picture zaps the target under the finger (a new kind of input: `game.js` turns a short, still tap on the canvas into `ride.aim(x, y, camera)` for a ride that has `aim`; the ride casts a ray); the wand zaps the nearest target ahead, so it also works with a controller. Lean to spin the car. Our own targets and aliens; no film characters; the real ride's name as plain text. Levels: Training Day (12 targets), Planet Patrol (18), Galaxy Hero (24). Saved under `omft.ranger`. Checks: `shots.mjs ranger` (no input bronze, perfect play gold) and `rangeraim` (a real click on a target raises the score).

## D-067 Bayou Splash, a log flume

Build 65, `rides/flume.js` (the small world's shape). A wooden mill with a turning water wheel in Frontierland's south-west corner (-86, -24; random trees there skipped), facing the Frontierland square. Inside, behind the soft fade, a hollow-log boat floats through a warm evening bayou of mossy trees, lily pads and fireflies past six families of round, smiling frogs (tap the wand and they hop and sing a tune of our own: 2 points), climbs a long lift hill on a wooden flume, and speeds down a big drop into the pond with a great splash. Lean for fireflies (1 point). An original name: the real ride's character is not used. Levels: Firefly Float, Frog Chorus, Big Splash. Saved under `omft.flume`. Checks: no input, bronze; perfect play, gold. (The boat's slope is set with plain angles in 'YXZ' order, so its turn stays a plain turn: see D-059.)

## D-068 Friends on the ride map

Build 66. The ride map has a fourth tab, "✍️ Friends": everyone who signs the autograph book (fifteen), with a tick for those who have. Tapping one takes the family to stand in front of them, by monorail if needed (Captain Rusty is up on his ship, so the trip goes to the pier beside Sharky). `goSomewhere(park, stand, hello)` in `game.js` now does the travelling for both tabs. Check: `tools/shots.mjs friendmap`.

## D-069 DINOSAUR, a jeep ride for the T-Rex fan

Build 67, `rides/dinosaur.js` (the small world's shape, by way of the pirates ride). A warm amber museum front with a big three-toed footprint at DinoLand's east side (-360, 170; Animal Kingdom's outer trees keep clear of it). Inside, behind the soft fade, a jungle-green jeep follows a dirt trail through a night jungle of tall trees and glowing ferns past gentle, brightly painted dinosaurs (the same public-domain kit models as the Jungle River: a parasaurolophus, two triceratops, a stegosaurus, little raptors) and, at the end, a big friendly T-Rex who jumps and roars hello. Never scary: bright colours, nothing chases anyone. Tap the wand as you pass each dinosaur to take its photo (a flash and a click: 2 points); lean for glowing amber (1). The real ride's name as plain text. Levels: Dino Trail, Photo Safari, T-Rex Night. Saved under `omft.dinosaur`. Checks: no input, bronze; perfect play, gold.

## D-070 Test Track

Build 69, `rides/testtrack.js` (from the kitchen ride's shape). A sleek silver building with a blue neon stripe and a loop of test road sweeping out of its roof, west of Epcot's entrance (-46, 370), facing the plaza. Inside, behind the soft fade, a shiny red test car with a blue stripe drives round a dark testing hall with neon strips, tyre stacks and a test rig, on a three-lane road: steer to gather blue design stars (1 point); orange cones bounce out of the way with a boing, never a penalty. At the start of each lap, on the long straight, the car does its speed test: almost twice as fast, with a whoosh. The real ride's name as plain text. Levels: Test Drive, Twisty Course, Speed Test. Saved under `omft.testtrack`. Checks: no input bronze; perfect play gold.

## D-071 Glow River Journey

Build 70, `rides/glowriver.js` (the small world's shape). A mossy cave mouth with glowing mushrooms at the edge of Glow-Wing Grove (-462, 182; Animal Kingdom's trees keep clear). Inside, behind the soft fade, a reed boat drifts along a dark blue river through a night forest of giant glowing mushrooms, past six clusters of great flowers that glow dimly until you tap the wand, when they open wide, glow bright and sing a few soft notes (2 points); lean for drifting glow-seeds (1). Our own forest and name: no film characters. Levels: Firefly Drift, Blooming Night, Glowing Forest. Saved under `omft.glowriver`. Checks: no input bronze; perfect play gold.

## D-072 Ride Champion

Build 71. The 🎟 pill now shows how many different rides she has been on out of all of them ("3 / 26"). The first time every ride in all three parks has a stamp, she becomes a Ride Champion: 100 coins, a message, and a fireworks show over the park she is in (once only, `omft.allrides`). Check: `ALMOST_ALL=1 ONLY_LEVEL=1 node tools/shots.mjs ghost`.
