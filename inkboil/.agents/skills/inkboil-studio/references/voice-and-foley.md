# Voice Lab & Cartoon Foley Guide

## Thai Voice Presets (`audio/voice-lab.mjs`)

- **`kid-bright` *(default)*:** Uses `th-TH-PremwadeeNeural` (`--rate=+10%`) passed through single-stage `rubberband=pitch=1.16:formant=shifted` + gentle 260Hz de-box EQ + 4.6kHz sparkle + compression. Crisp, bright, cheerful child-like tone without chipmunk artifacts.
- **`kid-playful`:** Higher energy (`pitch=1.20`, `--rate=+12%`) for mischievous comedy beats.
- **`kid-soft`:** Slightly gentler (`pitch=1.12`, `--rate=+8%`) for cozy bedtime-story intros.
- **`story-warm`:** Unshifted `th-TH-NiwatNeural` narrator tone.

### Using External / Recorded Child Voice
```bash
node pipeline/cli.mjs voice <slug> --audio path/to/recorded-child.mp3
```
Dead air is tightened automatically and mapped to `timing.json` + 30fps `mouth-curve.json`.

### Tip for Natural Thai Edge-TTS Delivery
Use `beats[].say` for spoken phrasing with spaces as subtle micro-pauses, while keeping `beats[].line` and `beats[].tokens` clean for on-screen Thai comic captions.

## Synthesized Cartoon Foley Cues (`audio/foley-synth.mjs`)
- Comedy & movement: `rubber-boing`, `cheek-pop`, `slide-up`, `slide-down`, `wood-bonk`, `giggle-pluck`
- Reveals & twists: `bulb-ding`, `vinyl-stop`, `hollow-chime`, `cloak-whoosh`, `iris-zip`, `dramatic-chord`
