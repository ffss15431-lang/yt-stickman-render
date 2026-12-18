# Episode 3 — Second-by-Second Director Narration & Gemini Reference Bible
**Title:** Why Adding a New Road Makes Traffic WORSE (Braess's Paradox)  
**Target Output:** `1080×1920` (9:16 Vertical) @ **30 FPS** | ~46 Seconds (`~1380 frames`)  
**Style Lock:** 2D hand-drawn white-headed stickman (`#fcfaf4`→`#d8d0c1`, dark `#181514` outlines, pill torso, no neck) inside stylized painted-3D worlds (`ACESFilmic` tone mapping, soft PCF shadows, warm rim highlights).

---

## Gemini Reference Image Prompts (1 per Beat = 5 Reference Plates)
Save generated outputs in `02_Reference_Images/Gemini/`:

1. **`ref_01_overpass_ribbon.png` (Beat 1: 0:00–0:08):**  
   `Vertical 9:16 illustration of a 2D hand-drawn white-headed stickman mayor in a navy suit and tiny top hat standing on an elevated painted 3D highway overpass at golden sunset, holding giant shiny golden scissors cutting a bright red satin ribbon stretched between two brass stanchions. Behind him on the highway ramps, a line of stylized 3D sedan cars with glowing red brake lights sit bumper-to-bumper under an overhead green interstate sign reading "NEW SHORTCUT". Detailed city skyline with skyscrapers, drifting orange sunset clouds, streetlamps turning on, warm golden hour key light from the left, stylized 2D stickman in painted 3D world.`

2. **`ref_02_morning_valley.png` (Beat 2: 0:08–0:18):**  
   `Vertical 9:16 isometric high-angle painted 3D miniature valley at crisp bright morning. Two separate curved two-lane asphalt highways—an upper scenic mountain-edge road and a lower straight river-side highway—connecting a cozy red-roofed town at left ("HOME") to a sleek glass-tower downtown at right ("WORK"). A turquoise river with a steel arch bridge runs down the middle valley, surrounded by pine trees, windmills spinning on distant green hills, and drifting white morning clouds. Stylized colorful 3D cars glide evenly along both roads. Bright warm morning sunlight from top-right casting crisp soft shadows.`

3. **`ref_03_shortcut_lever.png` (Beat 3: 0:18–0:28):**  
   `Vertical 9:16 painted 3D roadside scene showing a 2D hand-drawn white-headed stickman engineer wearing a yellow hard hat and reflective safety vest standing beside a steel roadside control pedestal, pulling a giant red-handled industrial lever. Behind him, a brand-new illuminated concrete shortcut bridge with yellow-and-black raised barrier arm lifting up and a glowing overhead LED gantry sign reading "SHORTCUT OPEN" connects two busy highways. Construction cones, toolbox, road signs, and city skyscrapers in the misty midday background. Crisp directional daylight with bright orange warning lights glowing on the gantry.`

4. **`ref_04_cockpit_trap.png` (Beat 4: 0:28–0:38):**  
   `Vertical 9:16 strict interior over-the-shoulder POV inside a stylized 3D car cabin looking forward past the steering wheel toward the front windshield—camera completely inside the car interior. On the left seat, a panicked 2D hand-drawn white-headed stickman driver grips the black steering wheel tightly, leaning forward with a blue sweat drop on his forehead. Detailed stitched dark leather dashboard, glowing center GPS screen showing "65 MIN +20 DELAY" with a red jammed map, center console gear shifter, rearview mirror. Through the rain-streaked front windshield with wiper blades mid-sweep, endless red car brake lights jam a glowing highway tunnel entrance under clearing dark indigo clouds.`

5. **`ref_05_war_room_payoff.png` (Beat 5: 0:38–0:46):**  
   `Vertical 9:16 split narrative style painted 3D city planner war room at warm afternoon. A 2D hand-drawn white-headed stickman planner with round glasses points excitedly at a glowing wooden miniature 3D city-highway table map on a mahogany desk, showing a red "X CLOSED" stamp over the center shortcut bridge while outer highways glow bright green. Behind him, a framed chalkboard reads "BRAESS PARADOX: LESS ROADS = FASTER FLOW", flanked by bookshelves, brass desk lamp, blueprints, and sunlit windows with trees swaying outside.`

---

## Second-by-Second Breakdown (`00:00` – `00:46`)

### BEAT 1: Cold Paradox Hook — Sunset Overpass (`00:00` – `00:08`)
- **00:00 – 00:01**
  - **VO / SFX:** *"If a city is drowning..."* | SFX: Low bass boom + warm brass ribbon-cutting fanfare swell.
  - **Camera:** Medium front-three-quarter `FOV 52`, pos `(-1.6, 1.9, 5.2)`, lookAt `(-0.2, 1.4, -0.5)`. Camera slowly pushes in `(+0.18 Z/s)`. Spatial lock: camera elevated on pedestrian deck `0.6m` inside safety rail.
  - **Character:** Stickman Mayor at `(0.0, 1.15, 1.2)` facing camera, smug smile, navy suit torso, top hat, holding open giant golden scissors (`scale 1.0`, anchored cleanly in right hand).
  - **Props:** Brass stanchion posts at `x = ±1.15, z = 0.85` holding taut red ribbon (`y = 1.05`). Elevated highway deck behind at `z = -2.5..-40`.
  - **Surroundings & BG Changes:** Sunset orange-magenta sky dome; drifting warm clouds move `+X`; 6 background cars cruise smoothly across overpass (`z = -5..-12`) in background before jam.
  - **Lighting:** Golden sunset directional light from `(-8, 5, -10)` (`#ffba73`, intensity `2.4`), warm sky hemi (`#ff9c66`), golden rim `0.55`.
- **00:01 – 00:02**
  - **VO / SFX:** *"...in traffic, building a brand-new..."* | SFX: Metallic scissor *snick* wind-up.
  - **Camera:** Continues smooth push-in to `(-1.4, 1.85, 4.9)`.
  - **Character:** Mayor leans slightly forward, raises golden scissor blades around the taut red ribbon.
  - **Props:** Ribbon vibrates slightly; overhead gantry sign (`z = -6.0`) reads `"NEW SHORTCUT"`.
  - **Surroundings & BG Changes:** Distant city skyline windows begin flickering warm amber as dusk deepens; a small bird flock (3 silhouettes) crosses upper sky.
  - **Lighting:** Consistent golden-hour key; subtle specular glint sweeps across scissor blades.
- **00:02 – 00:03**
  - **VO / SFX:** *"...shortcut should fix it."* | SFX: Crisp ribbon *SNIP!* + metallic chime.
  - **Camera:** Micro punch-zoom (`FOV 52→49`) centered on scissors & ribbon.
  - **Character:** Mayor snaps scissors shut; eyes widen happily.
  - **Props:** Red ribbon splits cleanly into left & right halves drooping down toward stanchions.
  - **Surroundings & BG Changes:** Right as ribbon snaps, overhead gantry LED flashes bright green; 6 overpass cars behind begin braking simultaneously.
  - **Lighting:** Brief warm spark flash at scissor point (`pointLight` pulse).
- **00:03 – 00:04**
  - **VO / SFX:** *(0.2s dramatic beat)* | SFX: Rising tire-screech + double car horn *HONK-HONK!*
  - **Camera:** Smooth crane-up & pull-back (`y: 1.85→3.2, z: 4.7→6.2`) revealing the entire overpass deck behind Mayor.
  - **Character:** Mayor's smug smile freezes, eyebrows tilt worriedly as he hears horns behind him.
  - **Props:** Dropped ribbon ends sway gently in breeze; golden scissors lower to side.
  - **Surroundings & BG Changes:** All overpass cars slam to a stop nose-to-tail; tail-lights jump `emissiveIntensity 1.2 → 4.5` glowing crimson red; sunset clouds shift deeper violet-orange.
  - **Lighting:** Red tail-light bloom (`UnrealBloomPass` strength `0.38`) tints asphalt puddles crimson.
- **00:04 – 00:05**
  - **VO / SFX:** *"Instead, it can trap..."* | SFX: Layered overlapping car horns + low rumble.
  - **Camera:** High three-quarter angle `(2.8, 4.2, 6.8)` looking down the packed overpass `(0, 1.2, -10)`.
  - **Character:** Mayor turns head backward toward jam, sweat drop forms on forehead (`sweat: true`), shocked `O` mouth.
  - **Props:** Overhead billboard at `z = -18` flips digitally from `"NEW SHORTCUT!"` to red `"GRIDLOCK"`.
  - **Surroundings & BG Changes:** Additional cars enter from rear ramp and lock into the jam; streetlamps along bridge rail click ON one by one from foreground to horizon.
  - **Lighting:** Dusk deepens (`sky` shifts slightly cooler top `#2a365c`); orange streetlamp pools illuminate jammed roofs.
- **00:05 – 00:06**
  - **VO / SFX:** *"...every single driver..."* | SFX: Distant ambulance siren faint fade + horn chorus.
  - **Camera:** Slow lateral pan right-to-left keeping jammed red river of cars centered.
  - **Character:** Mayor holds both hands to cheeks in `panic` pose.
  - **Props:** Traffic cones along new shortcut lane wobble subtly from passing wind.
  - **Surroundings & BG Changes:** Sky darkens another notch; city tower windows across skyline light up to 75%.
  - **Lighting:** Warm streetlamp pools contrast against cool twilight shadows.
- **00:06 – 00:08**
  - **VO / SFX:** *"...in a worse gridlock."* | SFX: Heavy whoosh transition out (`whip_left` at `0:08`).
  - **Camera:** Rapid dolly zoom out (`z: 6.8→8.2`) showing the full jammed highway T-junction before whip-pan cut.
  - **Character:** Mayor tiny in lower foreground (`panic` + falling sweat drop).
  - **Props:** All 10 cars locked bumper-to-bumper with pulsing brake glow.
  - **Surroundings & BG Changes:** Dusk clouds drift left; twilight stars faintly appear at zenith.
  - **Lighting:** High-contrast red taillights against warm amber bridge lights.

---

### BEAT 2: Clean Two-Route Baseline — Morning Valley (`00:08` – `00:18`)
- **00:08 – 00:10**
  - **VO / SFX:** *"Imagine two separate highways between home and work."* | SFX: Bright acoustic marimba beat + crisp morning birdsong.
  - **Camera:** High isometric aerial angle `(0.0, 14.5, 13.5)` looking at `(0, 0.5, -2.0)`, `FOV 48`. Spatial lock: unobstructed bird's-eye view over open valley.
  - **Character:** Tiny stickman commuters seated visibly inside open-top / panoramic windshield stylized cars (2 blue on upper road, 2 orange/green on lower road) + a floating `"45 MIN"` crisp highway billboard above Tech City.
  - **Props:** Upper curved highway (`Route A`, `z = -8..-12`) & Lower highway (`Route B`, `z = +4..+8`), `"HOME"` red-roofed cottages on left (`x = -12`), `"WORK"` glass skyline towers on right (`x = +12`), central turquoise river (`z = -2`) with steel truss bridge.
  - **Surroundings & BG Changes:** Morning mist fades smoothly off river; distant white hillside wind turbines spin steadily at `1.2 rad/s`; fluffy clouds drift right across sky.
  - **Lighting:** Clean crisp morning sun `(10, 18, 8)` (`#fff4d8`, intensity `2.5`), soft sky blue fill (`#8ec8ff`).
- **00:10 – 00:14**
  - **VO / SFX:** *"Half the drivers take the upper road, half take the lower road..."* | SFX: Soft rhythmic engine hum + clean UI chime as 2 upper & 2 lower routes highlight subtly.
  - **Camera:** Gentle orbital glide (`x: 0.0→-2.4, y: 14.5→12.2, z: 13.5→11.5`) tracking the balanced split.
  - **Character:** Cars maintain clean 2-car spacing on both routes (`Route A` green glowing lane markers; `Route B` cyan lane markers).
  - **Props:** Roadside pine trees, highway mile markers, tollbooth canopy at entrance (`x = -8.5`).
  - **Surroundings & BG Changes:** River water texture scrolls gently; wind turbines continue spinning; 2 sailboats drift slowly along the river under the arch bridge.
  - **Lighting:** Crisp morning shadows (`PCFSoftShadowMap`, bias `-0.0005`).
- **00:14 – 00:18**
  - **VO / SFX:** *"...and everyone arrives smoothly in forty-five minutes."* | SFX: Pleasant arrival *ding!* + soft crossfade (`xfade` at `0:18`).
  - **Camera:** Smooth push toward Tech City (`x: -2.4→+3.5, y: 12.2→10.5, z: 11.5→10.0`) showing `"45 MIN"` sign glowing green.
  - **Character:** Cars roll cleanly into Tech City parking plaza without slowing down.
  - **Props:** `"45 MIN"` digital gantry sign pulses bright emerald green.
  - **Surroundings & BG Changes:** Morning mist clears completely; bright sunshine warms skyscraper glass reflections.
  - **Lighting:** Warm specular glint across glass office towers.

---

### BEAT 3: The Tempting Shortcut — Construction Switch & Gantry (`00:18` – `00:28`)
- **00:18 – 00:21**
  - **VO / SFX:** *"So city planners build a fast shortcut linking the middle."* | SFX: Hydraulic hiss + heavy mechanical clunk.
  - **Camera:** Ground-level medium shot `(-2.2, 1.9, 5.4)` looking at `(0.4, 1.4, -0.8)`, `FOV 52`. Spatial lock: clear of pedestal and barrier pole (`margin > 0.8m`).
  - **Character:** Stickman Engineer at `(-1.1, 1.15, 1.4)` wearing yellow hard hat + hi-vis vest, smiling confidently, hand on tall red-knobbed control lever (`x = -0.35, z = 1.4`).
  - **Props:** Concrete control pedestal (`0.55×1.1×0.55m`), red/yellow striped barrier gate arm (`length 4.5m` hinged at `x = -2.2`), shiny new Center Shortcut Bridge behind (`z = -4`), overhead LED gantry reading `"SHORTCUT OPEN"`.
  - **Surroundings & BG Changes:** Midday sky; construction cones sit neatly along shoulder; background highway traffic visible approaching the junction.
  - **Lighting:** Bright midday sun `(6, 14, 8)` + bright orange warning beacon rotating atop pedestal.
- **00:21 – 00:24**
  - **VO / SFX:** *"Suddenly, every selfish driver switches..."* | SFX: Lever *CLANK!* + electrical hum + servo whine as barrier rises.
  - **Camera:** Pulls slightly back and pans right (`x: -2.2→-0.6, z: 5.4→6.4`) to frame BOTH Engineer pulling lever AND cars swerving onto the new center bridge!
  - **Character:** Engineer yanks lever down cleanly (`armPose: 'pull'`), grins proudly.
  - **Props:** Barrier arm rotates smoothly `0° → 82°` upward; gantry `"SHORTCUT OPEN"` sign flashes bright cyan/amber; amber strobe beacons spin.
  - **Surroundings & BG Changes:** 4 cars from Route A AND Route B visibly steer onto the center shortcut bridge simultaneously; wind blows a loose blueprint sheet across foreground grass.
  - **Lighting:** Orange gantry beacons cast pulsing amber rim on engineer's hard hat.
- **00:24 – 00:28**
  - **VO / SFX:** *"...to the exact same path, trying to shave off five minutes."* | SFX: Tires squealing into single lane + rapid horn honks + `whip_left` at `0:28`.
  - **Camera:** Tilts up & pushes toward the shortcut bridge ramp (`y: 1.9→3.4, z: 6.4→3.5`) watching all cars funnel into one choked lane.
  - **Character:** Engineer's confident grin switches to awkward side-eye sweat (`sweat: true`) as cars pile up on the bridge!
  - **Props:** Cars pack tightly nose-to-tail onto the center bridge; warning light blinks faster.
  - **Surroundings & BG Changes:** Dark rainclouds begin rolling in across upper sky (`uHorizonColor` cools toward slate blue-grey); distant wind turbines slow slightly as storm arrives.
  - **Lighting:** Sunlight dims smoothly as cloud cover rolls in (`dirLight` intensity `2.4 → 1.4`).

---

### BEAT 4: The Trap Inside the Car — Interior Cockpit POV (`00:28` – `00:38`)
- **00:28 – 00:31**
  - **VO / SFX:** *"Now both routes dump into one bottleneck."* | SFX: Heavy rain drumming on car roof + rhythmic windshield wipers *swish-clack* + muffled traffic horns outside.
  - **Camera:** **STRICT INTERIOR COCKPIT LOCK:** Camera at `(-0.72, 1.38, 0.25)` looking forward-right toward `(+0.18, 1.18, -1.65)` (inside cabin bounds: `X ∈ [-1.45, +1.45]`, `Y ∈ [0.35, 2.35]`, `Z ∈ [-0.85, +1.85]`). Shows Stickman driver on right/center-right seat (`x = +0.28, z = 0.45`), steering wheel (`x = +0.28, z = -0.32`), center GPS/dash (`x = -0.25, z = -0.68`), AND clear view out front windshield (`z = -1.05`) at bumper-to-bumper cars ahead! *Zero exterior roof/pillar clipping.*
  - **Character:** Stickman driver seated behind wheel, gripping wheel rim with both hands (`armPose: 'grip'`), panicked wide eyes (`expr: 'panic'`), diagonal seatbelt strap across torso.
  - **Props:** Stitched dark leather dashboard (`y = 0.5..0.95`), steering wheel (`radius 0.32m`, properly scaled inside cabin—no oversized airbag!), glowing center GPS screen (`"SHORTCUT JAM — 65 MIN"`, flashing red), gear shifter in `"D"`, coffee cup in cupholder, windshield wipers sweeping left-right at `1.8 rad/s`.
  - **Surroundings & BG Changes:** Heavy slanted rain falls **outside** the windshield (`z < -1.3`, strictly culled outside cabin interior so rain never falls inside the car!); 5 cars jammed ahead with glowing red brake lights reflecting off wet tunnel asphalt.
  - **Lighting:** Cool storm-indigo ambient (`#33486e`), bright cyan GPS glow on driver's face (`accentLight`), warm red brake-light glow flooding through windshield.
- **00:31 – 00:35**
  - **VO / SFX:** *"Nobody dares switch back, the rain clears..."* | SFX: Rain fades down smoothly; wipers click OFF and park; low irritated sigh.
  - **Camera:** Slow push `(+0.12 Z)` closer past driver's shoulder toward the windshield & GPS (`(-0.62, 1.35, 0.08)`).
  - **Character:** Driver glances left toward GPS screen (`lookX: -4`), blue sweat drop slides down temple.
  - **Props:** Center GPS ticks `+1` to `"65 MIN (+20 DELAY)"`; wipers finish sweep and park cleanly at bottom of windshield.
  - **Surroundings & BG Changes:** **Explicit Weather Change:** Rain particle opacity smoothly fades `1.0 → 0.0` (`0:32–0:35`), storm clouds part on sky dome revealing glowing amber-pink post-rain twilight sky, wet road puddles remain glossy reflecting red taillights!
  - **Lighting:** Key light warms subtly as sunset breaks through clearing clouds (`#ffd199`).
- **00:35 – 00:38**
  - **VO / SFX:** *"...and every driver is stuck crawling for sixty-five minutes."* | SFX: Car creeps 0.3m then brakes *squeak*; `xfade` at `0:38`.
  - **Camera:** Subtle shake (`0.015m`) as car creeps 0.3m and stops again; focuses on driver's deadpan exhausted stare + glowing red brake wall ahead.
  - **Character:** Driver slumps slightly (`expr: 'wince'` → `'deadpan'`), exhausted blink.
  - **Props:** Dashboard clock blinks `65 MIN`; steering wheel stationary.
  - **Surroundings & BG Changes:** Post-rain sky clear; jammed cars inch forward 0.3m and flash red brake lights again.
  - **Lighting:** Warm post-storm rim light across driver head & steering wheel.

---

### BEAT 5: Proof & Razor Payoff — War Room to Closing the Shortcut (`00:38` – `00:46`)
- **00:38 – 00:42**
  - **VO / SFX:** *"Demolish that shortcut, and traffic magically speeds up again—"* | SFX: Chalkboard underline *scrape* + bold rubber stamp *THUMP!*
  - **Camera:** Medium studio shot in Planner's War Room `(0.45, 1.92, 3.65)` looking at `(-0.1, 1.35, -0.5)`, `FOV 50`. Spatial lock: clear of mahogany desk & bookshelf.
  - **Character:** Stickman Planner (`glasses: true`, burgundy cardigan) stands behind mahogany desk (`x = +0.95, z = -0.35`), excitedly pointing with wooden pointer stick (`armPose: 'point'`) at tabletop 3D highway diorama!
  - **Props:** Detailed mahogany desk holding 3D miniature valley table model (`1.8×1.1m`) where the tiny center shortcut piece lifts up/disappears with a bold red `"CLOSED"` sign, framed chalkboard on back wall (`"BRAESS PARADOX: LESS ROADS = FASTER FLOW"`), brass banker's lamp, globe, stacked books.
  - **Surroundings & BG Changes:** Warm sunlit window on left wall shows afternoon tree leaves swaying gently; floating golden dust motes drift upward in sunbeam.
  - **Lighting:** Warm afternoon window key light `(-5, 6, 3)` (`#ffe2b0`, intensity `2.2`), emerald banker's lamp glow (`#28995a`), warm rim `0.55`.
- **00:42 – 00:46**
  - **VO / SFX:** *"—because sometimes, giving everyone a faster choice slows the whole world down."* | SFX: Barrier *SLAM* shut + bright celebratory whoosh as cars zoom free + clean final chime.
  - **Camera:** Cuts (`whip_right` at `0:42.0`) back to high valley view (`(0, 12.5, 11.5)`) sweeping down toward Route B!
  - **Character:** Tiny Mayor at shortcut gate holds big `"CLOSED"` sign; Stickman driver in foreground red car zooms past waving happily out window (`expr: 'smile'`).
  - **Props:** Center shortcut bridge now blocked by red-white `"CLOSED"` barricade; overhead Tech City clock flips cleanly from `"65 MIN"` back to glowing green `"45 MIN"`.
  - **Surroundings & BG Changes:** Jam dissolves instantly; cars split smoothly 50/50 onto North & South highways and accelerate cleanly into Tech City; bright sunbeams & drifting white clouds cap the loop!
  - **Lighting:** Crisp golden-afternoon daylight, vibrant contrast, clean upbeat finish.
