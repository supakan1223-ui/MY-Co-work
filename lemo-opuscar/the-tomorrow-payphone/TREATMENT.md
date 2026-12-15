# Treatment: ตู้โทรศัพท์ที่โทรหาพรุ่งนี้ได้ (The Tomorrow Payphone)

- **Format:** Vertical 9:16 (`1080×1920`), `24/30 fps` (per benchmark), `103.512 s` (`01:43.5`)
- **Visual Style:** **Roblox / Minecraft Blocky 3D** built in Three.js inside the Lemo-Opuscar pipeline (inspired by `brick-toy` tactile blocky geometry, voxel/pixel-art textures, R6-style articulated blocky characters, and cinematic 4-phase color progression—no LEGO branding).
- **Language:** Thai voiceover (`th-TH-NiwatNeural` temporary TTS, swappable via `--audio` for Google AI Studio WAVs) + burned-in Thai captions (`Kanit Bold`) + `subtitles.srt`.

---

## 1. Three Candidate Structures (and Choice)

1. **Reverse Countdown Investigation:** Start on the rooftop at `23:59` with the bloody/scratched wrench and rewind backward to `23:55` in the alley. *Rejected:* spoils the time-direction twist ("yesterday vs. tomorrow") too early because the audience expects a flashback.
2. **Found-Footage Logbook (Split HUD):** Tell the entire story through CCTV timestamps and phone call logs in split frames. *Rejected:* weakens physical immersion in the rain-slicked alley, crosswalk splash, and cramped stairwell chase.
3. **4-Phase Color & Time-Loop Echo (CHOSEN):** Follow Win chronologically from curious discovery to cocky "cheat-code" montage, to sudden midnight terror and rooftop escape, locking the camera and lighting into 4 distinct color phases so the final rooftop silhouette echoes Beat 1's lonely payphone silhouette—revealing that the "future" voice was actually the past self setting a trap. *Why:* maximizes emotional whiplash between Phase 1's neon/sunlit comedy and Phase 4's claustrophobic horror while matching every beat of `SCRIPT_the-tomorrow-payphone.docx`.

---

## 2. Logline & Arc

- **Logline:** A broke young man discovers an unplugged alley payphone that calls him every night at 23:55 with tomorrow's winning secrets—until the voice orders him onto the apartment rooftop, where a smartphone timestamp reveals the caller wasn't from tomorrow at all.
- **Arc:**
  - **Setup (Beats 1–4, 0.00s–40.85s):** Win finds the severed-wire yellow booth (`23:55`), wins lottery/work predictions, dodges a mud-splashing truck like a game cheater, and proves to skeptical friend Pond that the phone only speaks to Win.
  - **Turn (Beats 5–7, 40.85s–72.14s):** Dead silence cuts into panic—the voice screams *"Don't go to your room! Hide on the rooftop NOW!"* Win sprints up the flickering mint stairwell and locks himself behind the rooftop water tank at `23:59`.
  - **Twist & Ending (Beats 8–10, 72.14s–103.51s):** Phone screen flashes `TODAY: 15 DEC | LOG: 14 DEC (YESTERDAY)`. A second identical blocky silhouette steps out from behind the water tank holding a pipe wrench: *"Sorry, this town only has room for one of us."* Smash to black.

---

## 3. Benchmark (Learn / Don't Learn)

- **Reference Works:** *Minecraft Story Mode / Roblox cinematic thriller shorts* (staging blocky characters against dramatic rim lighting and readable silhouettes) + *Twilight Zone / Black Mirror* bottle-mystery pacing (warm nostalgic prop hiding a cold mechanical paradox).
- **What to learn:** Strong rim/silhouette contrast in night scenes, exaggerated 12 fps stepped/snappy poses for comic beats transitioning into smooth unsettling turns, clear prop callouts (severed copper wire, phone screen timestamp) readable at mobile portrait distance.
- **What not to take:** No copyrighted character skins, no generic flat unlit Minecraft grass plains, no slapstick sound banks during the horror beats.

---

## 4. Shot List (10 Beats, ≥8 Distinct Camera Moves)

| Beat | Time (s) | Framing & Angle | Camera Move | Why |
|---|---|---|---|---|
| **b01 Hook** | `0.00–11.18` | Low-angle extreme CU on severed black cable → Full shot of yellow booth in alley | Low-Angle Track → fast **Tilt-Up** → **Dolly-In** to Win reaching for handset | Establishes the impossible premise (unplugged phone ringing) inside the first 3 seconds |
| **b02 Escalation 1** | `11.18–20.12` | CU handset → **POV** lottery ticket & desk → Medium office clock `09:00` | **Snap-Cut** to POV → rapid **Whip-Pan** to wall clock | Snappy comic-timing payoff showing Win exploiting the cheat code |
| **b03 Escalation 2** | `20.12–30.35` | Medium-Wide side profile at zebra crosswalk | **Slow-Motion Side Tracking** parallel to Win opening clear umbrella | Highlights frozen mud-splash wall inches from Win while bystander gets soaked |
| **b04 Proof** | `30.35–40.85` | **Two-Shot MCU** looking through rain-streaked booth glass | Subtle **Push-In** across booth glass as Pond swaps handset back to Win | Visualizes the rule visually: grey flat static for Pond vs. amber glow for Win |
| **b05 Warning** | `40.85–52.79` | Tight frontal CU inside cramped booth | **Vertigo Dolly Zoom** (FOV widens while camera pushes in) | Physical sensation of the booth closing in as warm amber shifts to cold teal |
| **b06 Escape** | `52.79–60.86` | Low-angle rear chase in mint stairwell → ECU steel bolt | **Handheld Chase Cam** (step-synced bob) → **Snap Insert** on sliding bolt | Transfers panic into forward kinetic speed up the fire-escape stairs |
| **b07 False Hope** | `60.86–72.14` | Wide rooftop skyline → Medium huddled behind stainless tank | **Slow Crane / Arc Shot** sweeping from open city lights into shadow | Creates false spacious relief before narrowing attention to the phone screen |
| **b08 Twist Build** | `72.14–83.01` | ECU glowing phone lockscreen → ECU Win's wide eyes | **Whip Zoom** onto crimson timestamp → sharp cut to pupils | Forces the viewer to read `15 DEC` vs `14 DEC (YESTERDAY)` alongside Win |
| **b09 Realization** | `83.01–92.99` | Wide low framing behind Win | **25° Dutch Angle Pull-Back** revealing empty space & second shadow behind | Makes the rooftop feel tilted and invaded before the double even speaks |
| **b10 Ending** | `92.99–103.51` | **Over-the-Shoulder (OTS)** past frozen Win → ECU Double's face & wrench | **OTS Hold → Snap-Zoom** onto Double's cold smirk → **Hard Cut to Black** | Mirrors Beat 1's silhouette shock and ends on the exact impact sound |

---

## 5. Beat Sheet (Second-by-Second from `timeline.json`)

- `0.00–0.55`: Rain drips in dark alley; amber booth hums; severed cable spark; bell rings (`b01` pre-breath).
- `0.55–10.73`: `b01` VO introduces the unplugged 23:55 payphone; copper-wire callout & golden soundwave ripples.
- `11.18–20.12`: `b02` Snap to sunlit convenience counter / lottery ticket (`CORRECT!`) and `09:00` tidy office desk.
- `20.12–30.35`: `b03` Midday crosswalk; 10-wheel truck blasts mud puddle; Win pops clear umbrella in slow-mo; bystander soaked.
- `30.35–40.85`: `b04` Night alley return; Pond listens → flat grey static `"ซ่าาาา"`; Win listens → warm amber returns.
- `40.85–41.60`: **Real Silence #1** — upbeat synth cuts dead (`0.75s`); fluorescent tube flickers cold teal.
- `41.60–52.79`: `b05` Vertigo dolly zoom; crimson jagged waveform + shaking warning `"หนีขึ้นดาดฟ้าเดี๋ยวนี้!"`.
- `52.79–60.86`: `b06` Handheld sprint up mint stairwell (`402/403/404`), door slam `"ปัง!"`, steel bolt locks.
- `60.86–72.14`: `b07` Silver moonlight rooftop behind steel water tank; phone shows `23:59`; Win sighs in relief.
- `72.14–72.99`: **Real Silence #2** — fragile pad drops out (`0.85s`) leaving only wind & echoing clock tick.
- `72.99–83.01`: `b08` Whip zoom on crimson screen: `TODAY: 15 DEC | LOG: 14 DEC (YESTERDAY)`.
- `83.01–92.99`: `b09` Dutch angle pull-back; clouds cover moon; second tall blocky shadow stretches over Win.
- `92.99–102.16`: `b10` Gravel footsteps stop; Double steps out with rusted pipe wrench under flashing red/white neon.
- `102.16–103.51`: Whisper ends → metallic swing `"ฟุ่บ—ปึ้ก!"` → instant black frame + silence.

---

## 6. Cue Map & Sound Design Table

| Section | Time | Tempo | Ambience Bed | Main Foley (at `EV`) | Music State |
|---|---|---|---|---|---|
| **Phase 1: Hook & Lucky** | `0.00–40.85` | `108–126 BPM` | Night alley rain drips → daytime street hum → alley rain (L-cut) | Antique bell ring (`0.25s`), pen scratch, `"ติ๊ง!"`, truck whoosh + mud splash + umbrella pop, radio static | Mysterious marimba/synth pulse → playful upbeat pluck/bass groove (ducked `-10 dB` under VO) |
| **Silence #1 → Phase 2: Warning & Escape** | `40.85–60.86` | `138–146 BPM` | Dead room tone (`0.75s`) → electrical buzz → stairwell echo | Record-scratch drop, heartbeat thump, panting, running footsteps, steel door slam + bolt click | Hard cut to silence (`40.85–41.60`), then urgent driving synth bassline + ticking hi-hat |
| **Phase 3: False Hope** | `60.86–72.14` | `84 BPM` | High rooftop wind (J-cut from `60.5s`) | Cloth rustle, phone lock chime (`23:59`), relieved exhale | Soft fragile warm pad chord (minor-major tension) |
| **Silence #2 → Phase 4: Twist & Impact** | `72.14–103.51` | `72–60 BPM` | Near-silence (`0.85s`) → deep rooftop wind + distant rumble | Sharp UI glitch ping, loud clock tick, gravel crunch footsteps (`"กร๊อบ... กร๊อบ..."`), wrench `"ฟุ่บ—ปึ้ก!"` | Dissonant rising sub-bass drone + high eerie shimmer → instant dead silence at `102.75s` |

---

## 7. Subtitle & HUD Design

- **Font:** `Kanit Bold` (Thai + Latin, OFL) and `Montserrat Bold` for numeric HUD badges (`23:55`, `09:00`, `CORRECT!`, `15 DEC`).
- **Burned-in Captions:** Centered in the Shorts-safe lower band (`y = 1480..1650`, leaving `y > 1680` and `x > 920` clear of TikTok/Shorts UI). Dark charcoal blocky pill (`#0d1117` at 86% opacity) with a 6px left phase-colored accent bar (amber Phase 1, cold teal/crimson Phase 2, silver-blue Phase 3, blood-red Phase 4), crisp white 42px text, max 2 lines.
- **Subtitle Export:** `cues.json` → `subtitles.srt` via `core/render/srt.py`.
