// Main 3D renderer + choreography + deterministic window.render(t)
import * as THREE from '/node_modules/three/build/three.module.js';
import { clamp, seg, ss, eo, lerp, hash } from '/core/lib.js';
import { createTexturePack } from './textures.js';
import { createCharacter, blendPose, runPose } from './characters.js';
import { buildSets } from './sets.js';
import { drawHUD, getDiegeticCards } from './hud.js';

const IMPACT_CUT_TIME = 102.55;

export async function boot() {
  // Wait for Thai/Latin fonts so canvas text never draws with fallback font
  await document.fonts.ready;

  const [timeline, cues] = await Promise.all([
    fetch('./timeline.json').then((r) => r.json()),
    fetch('./cues.json').then((r) => r.json()),
  ]);

  const W = window.innerWidth || 1080;
  const H = window.innerHeight || 1920;
  const params = new URLSearchParams(location.search);
  const NO3D = params.get('no3d') === '1';
  const SCALE = Math.min(1, Math.max(0.4, Number(params.get('scale') || 1)));

  const glCanvas = document.getElementById('gl');
  const hudCanvas = document.getElementById('hud');
  hudCanvas.width = W;
  hudCanvas.height = H;
  const hudCtx = hudCanvas.getContext('2d');

  const renderer = new THREE.WebGLRenderer({
    canvas: glCanvas,
    antialias: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setSize(Math.round(W * SCALE), Math.round(H * SCALE), false);
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#070a12');
  scene.fog = new THREE.Fog('#070a12', 8, 28);

  const camera = new THREE.PerspectiveCamera(46, W / H, 0.1, 80);

  const tex = createTexturePack(THREE);
  const sets = buildSets(THREE, tex);
  scene.add(sets.alley.root, sets.office.root, sets.crosswalk.root, sets.stairwell.root, sets.rooftop.root);

  // Subtle global ambient fill so shadowed faces never crush into pure black unless intended
  const globalFill = new THREE.AmbientLight('#94a3b8', 0.26);
  scene.add(globalFill);

  // Characters
  const win = createCharacter(THREE, {
    name: 'win',
    jacket: '#333942',
    shirt: '#e5e7eb',
    pants: '#181c24',
    shoes: '#e2e8f0',
    hasSlingBag: true,
    wetLook: true,
  });
  const pond = createCharacter(THREE, {
    name: 'pond',
    jacket: '#d49a2a',
    shirt: '#f1f5f9',
    pants: '#253957',
    shoes: '#cbd5e1',
    glasses: true,
    spikyHair: true,
    hasSlingBag: false,
    scale: 1.04,
  });
  const doubleChar = createCharacter(THREE, {
    name: 'double',
    jacket: '#333942',
    shirt: '#e5e7eb',
    pants: '#181c24',
    shoes: '#e2e8f0',
    hasSlingBag: true,
    wetLook: false, // Completely dry!
  });
  const bystander = createCharacter(THREE, {
    name: 'bystander',
    jacket: '#3b82f6',
    shirt: '#ffffff',
    pants: '#334155',
    shoes: '#475569',
    hasSlingBag: false,
  });
  scene.add(win.root, pond.root, doubleChar.root, bystander.root);

  const bMap = Object.fromEntries(timeline.beats.map((b) => [b.id, b]));

  // Sound event list for mix.py
  const EV = [
    // Beat 1
    { t: 0.25, type: 'ring' },
    { t: 2.80, type: 'spark' },
    { t: 5.80, type: 'ring' },
    { t: 7.50, type: 'pickup' },
    // Beat 2
    { t: bMap.b02.t0 + 0.05, type: 'snap_cut' },
    { t: bMap.b02.t0 + 1.40, type: 'pen_scratch' },
    { t: bMap.b02.t0 + 2.25, type: 'ding' },
    { t: bMap.b02.t0 + 5.10, type: 'whoosh' },
    // Beat 3
    { t: bMap.b03.t0 + 0.40, type: 'truck_pass' },
    { t: bMap.b03.t0 + 3.60, type: 'umbrella_pop' },
    { t: bMap.b03.t0 + 4.10, type: 'water_splash' },
    // Beat 4
    { t: bMap.b04.t0 + 3.25, type: 'static_burst' },
    { t: bMap.b04.t0 + 6.85, type: 'beep_link' },
    // Beat 5 (silence -> drop -> heartbeat -> glitch)
    { t: bMap.b05.t0, type: 'record_scratch' },
    { t: bMap.b05.voStart, type: 'heartbeat' },
    { t: bMap.b05.voStart + 1.6, type: 'heartbeat' },
    { t: bMap.b05.voStart + 3.2, type: 'heartbeat' },
    { t: bMap.b05.voStart + 4.8, type: 'heartbeat' },
    { t: bMap.b05.voStart + 6.0, type: 'alert_glitch' },
    { t: bMap.b05.voStart + 6.8, type: 'heartbeat' },
    { t: bMap.b05.voStart + 8.4, type: 'heartbeat' },
    // Beat 6 (running footsteps + door slam + bolt)
    { t: bMap.b06.t0 + 0.25, type: 'footstep_run' },
    { t: bMap.b06.t0 + 1.25, type: 'footstep_run' },
    { t: bMap.b06.t0 + 2.25, type: 'footstep_run' },
    { t: bMap.b06.t0 + 3.25, type: 'footstep_run' },
    { t: bMap.b06.t0 + 4.25, type: 'footstep_run' },
    { t: bMap.b06.t0 + 5.75, type: 'door_slam' },
    { t: bMap.b06.t0 + 6.65, type: 'bolt_click' },
    // Beat 7
    { t: bMap.b07.t0 + 3.60, type: 'phone_chime' },
    // Beat 8 (silence -> twist UI -> clock ticks)
    { t: bMap.b08.voStart, type: 'ui_twist' },
    { t: bMap.b08.voStart + 1.5, type: 'clock_tick' },
    { t: bMap.b08.voStart + 3.0, type: 'clock_tick' },
    { t: bMap.b08.voStart + 4.5, type: 'clock_tick' },
    { t: bMap.b08.voStart + 6.0, type: 'clock_tick' },
    { t: bMap.b08.voStart + 7.5, type: 'clock_tick' },
    { t: bMap.b08.voStart + 9.0, type: 'clock_tick' },
    // Beat 9 (gravel footsteps)
    { t: bMap.b09.t0 + 2.0, type: 'gravel_step' },
    { t: bMap.b09.t0 + 4.1, type: 'gravel_step' },
    { t: bMap.b09.t0 + 6.2, type: 'gravel_step' },
    { t: bMap.b09.t0 + 8.3, type: 'gravel_step' },
    // Beat 10 (final footsteps + wrench strike)
    { t: bMap.b10.t0 + 0.3, type: 'gravel_step' },
    { t: bMap.b10.t0 + 1.5, type: 'gravel_step' },
    { t: IMPACT_CUT_TIME - 0.30, type: 'wrench_whoosh' },
    { t: IMPACT_CUT_TIME, type: 'wrench_hit' },
  ];

  function hideAllProps(c) {
    c.props.handset.visible = false;
    c.props.umbrella.visible = false;
    c.props.phone.visible = false;
    c.props.wrench.visible = false;
  }

  function render(t) {
    t = clamp(t, 0, timeline.totalDur);

    // Reset shared state cleanly (deterministic!)
    sets.alley.root.visible = false;
    sets.office.root.visible = false;
    sets.crosswalk.root.visible = false;
    sets.stairwell.root.visible = false;
    sets.rooftop.root.visible = false;

    win.root.visible = true;
    pond.root.visible = false;
    doubleChar.root.visible = false;
    bystander.root.visible = false;

    hideAllProps(win);
    hideAllProps(pond);
    hideAllProps(doubleChar);
    hideAllProps(bystander);

    camera.rotation.order = 'YXZ';
    let camRoll = 0;
    let camFov = 46;
    const camPos = new THREE.Vector3(0, 1.6, 4);
    const camLook = new THREE.Vector3(0, 1.3, 0);

    // Natural blink every ~3.4s
    const blinkCycle = t % 3.4;
    const blink = blinkCycle > 3.24 ? 1 : 0;
    const activeBeat = timeline.beats.find((b) => t >= b.t0 && t < b.t1) || timeline.beats[timeline.beats.length - 1];
    const speaking = t >= activeBeat.voStart && t <= activeBeat.voEnd ? Math.abs(Math.sin(t * 17)) * 0.85 : 0;

    // -----------------------------------------------------------------------
    // BEAT 1: HOOK — Alley + Severed Cord + Ringing Booth (0.00 -> 11.175s)
    // -----------------------------------------------------------------------
    if (t < bMap.b02.t0) {
      const u = seg(t, bMap.b01.t0, bMap.b01.t1);
      sets.alley.root.visible = true;
      scene.background.set('#070b14');
      scene.fog.color.set('#070b14');
      scene.fog.near = 8;
      scene.fog.far = 26;
      globalFill.intensity = 0.55;

      // Warm amber booth glow
      sets.alley.boothLight.color.set('#fbbf24');
      sets.alley.boothLight.intensity = 8.5 + Math.sin(t * 5) * 0.6;
      sets.alley.bulbMat.emissive.set('#fbbf24');
      sets.alley.bulbMat.emissiveIntensity = 1.8;

      // Copper spark pulse at severed wire
      const spark = Math.sin(t * 28) > 0.7 ? 2.5 : 0.6;
      sets.alley.tip1.material.emissiveIntensity = spark;

      // Animate voxel rain deterministically
      for (const r of sets.alley.rainDrops) {
        r.mesh.position.y = ((r.by - t * r.spd) % 6.0 + 6.0) % 6.0;
      }

      // Win stands beside booth; picks up handset after t=7.2s
      win.root.position.set(-1.35, 0, -0.05);
      win.root.rotation.set(0, 0.45, 0);
      const pickedUp = t >= 7.2;
      sets.alley.cradleHandset.visible = !pickedUp;
      win.props.handset.visible = pickedUp;

      const reachPose = {
        torsoY: -0.15,
        headX: 0.12,
        headY: 0.25,
        armRX: -1.15,
        armRY: 0.25,
        armLX: -0.65,
        armLZ: 0.35, // pointing down toward severed wire
      };
      const listenPose = {
        torsoY: 0.08,
        headX: -0.05,
        headY: 0.12,
        armRX: -2.05,
        armRY: -0.35,
        armRZ: -0.35,
        armLX: -0.15,
        armLZ: 0.1,
      };
      const pAlpha = seg(t, 7.0, 7.8);
      win.setPose(blendPose(reachPose, listenPose, pAlpha));
      win.setFace({ mood: pickedUp ? 'smirk' : 'curious', blink, mouth: speaking, lookX: -0.2 });

      // Camera: Low angle on severed wire -> Tilt Up (showing full booth & Win) -> Dolly in
      if (t < 3.6) {
        const k = ss(seg(t, 0.0, 3.6));
        camPos.set(lerp(0.25, -0.15, k), lerp(0.36, 0.52, k), lerp(1.95, 1.75, k));
        camLook.set(lerp(-1.18, -1.35, k), lerp(0.22, 0.42, k), lerp(0.25, 0.12, k));
      } else if (t < 7.2) {
        const k = ss(seg(t, 3.6, 7.2));
        camPos.set(lerp(-0.15, 1.05, k), lerp(0.52, 1.75, k), lerp(1.75, 3.25, k));
        camLook.set(lerp(-1.35, -1.45, k), lerp(0.42, 1.45, k), lerp(0.12, -0.18, k));
      } else {
        const k = ss(seg(t, 7.2, 11.1));
        camPos.set(lerp(1.05, 0.22, k), lerp(1.75, 1.68, k), lerp(3.25, 2.20, k));
        camLook.set(lerp(-1.45, -1.38, k), lerp(1.45, 1.54, k), lerp(-0.18, -0.08, k));
      }
    }

    // -----------------------------------------------------------------------
    // BEAT 2: ESCALATION 1 — Lottery POV & 09:00 Office (11.175 -> 20.121s)
    // -----------------------------------------------------------------------
    else if (t < bMap.b03.t0) {
      sets.office.root.visible = true;
      scene.background.set('#dbeafe');
      scene.fog.color.set('#dbeafe');
      scene.fog.near = 14;
      scene.fog.far = 36;
      globalFill.intensity = 0.55;

      // Win stands smugly behind center desk with stacked folders
      win.root.position.set(0.0, 0, -1.65);
      win.root.rotation.set(0, 0, 0);
      win.setPose({
        torsoX: 0.04,
        armLX: -0.45,
        armLZ: 0.25,
        armRX: -0.55,
        armRZ: -0.2,
      });
      win.setFace({ mood: 'smirk', blink, mouth: speaking });

      // Panicked coworker rushing in background
      bystander.root.visible = true;
      const runPhase = (t - bMap.b02.t0) * 11;
      bystander.root.position.set(lerp(-2.5, 2.2, seg(t, bMap.b02.t0 + 3.0, bMap.b02.t1)), 0, -2.9);
      bystander.root.rotation.set(0, Math.PI / 2, 0);
      bystander.setPose(runPose(runPhase, 0.7));
      bystander.setFace({ mood: 'panic', sweat: true });

      const local = t - bMap.b02.t0;
      if (local < 4.8) {
        // Snap-cut to POV / high-angle desk & lottery ticket
        const k = ss(seg(local, 0, 4.8));
        camPos.set(lerp(-0.35, 0.0, k), lerp(1.65, 1.55, k), lerp(0.85, 1.15, k));
        camLook.set(lerp(-0.15, 0.05, k), lerp(0.95, 1.38, k), lerp(-0.85, -1.45, k));
      } else if (local < 6.8) {
        // Whip pan up to 09:00 wall clock!
        const k = ss(seg(local, 4.8, 5.5));
        camPos.set(0.15, 1.65, 1.1);
        camLook.set(lerp(0.05, 1.55, k), lerp(1.38, 3.15, k), lerp(-1.45, -4.1, k));
      } else {
        // Return to Win smug at desk with folders
        const k = ss(seg(local, 6.8, 7.6));
        camPos.set(lerp(0.15, -0.45, k), lerp(1.65, 1.52, k), lerp(1.1, 1.05, k));
        camLook.set(lerp(1.55, 0.15, k), lerp(3.15, 1.42, k), lerp(-4.1, -1.55, k));
      }
    }

    // -----------------------------------------------------------------------
    // BEAT 3: ESCALATION 2 — Slow-Mo Crosswalk & Mud-Splash Umbrella (20.121 -> 30.346s)
    // -----------------------------------------------------------------------
    else if (t < bMap.b04.t0) {
      sets.crosswalk.root.visible = true;
      scene.background.set('#7dd3fc');
      scene.fog.color.set('#bae6fd');
      scene.fog.near = 16;
      scene.fog.far = 42;
      globalFill.intensity = 0.6;

      const local = t - bMap.b03.t0;
      // Win walks along foreground crosswalk (z=0.65), steps back (z=1.1) & pops umbrella right before splash
      const walkX = lerp(-1.5, 0.15, ss(seg(local, 0, 3.5)));
      const stepBackZ = lerp(0.65, 1.15, ss(seg(local, 3.2, 4.1)));
      win.root.position.set(walkX, 0, stepBackZ);
      win.root.rotation.set(0, 0.35, 0);

      const umbOpen = local >= 3.5;
      win.props.umbrella.visible = umbOpen;
      if (local < 3.4) {
        win.setPose(runPose(local * 7.5, 0.45));
        win.setFace({ mood: 'smirk', blink, mouth: speaking });
      } else {
        const pop = ss(seg(local, 3.5, 4.0));
        win.setPose({
          armLX: lerp(-0.3, -1.45, pop),
          armLZ: 0.25,
          armRX: 0.15,
          armRZ: -0.15,
          headY: 0.25,
        });
        win.setFace({ mood: 'smirk', blink, mouth: speaking, lookX: 0.4 });
      }

      // Bystander next to Win gets drenched!
      bystander.root.visible = true;
      bystander.root.position.set(1.45, 0, 0.45);
      bystander.root.rotation.set(0, -0.15, 0);
      const hit = local >= 4.3;
      bystander.setPose(
        hit
          ? { torsoX: -0.22, armLX: -2.2, armLZ: 0.6, armRX: -2.2, armRZ: -0.6 }
          : { armLX: -0.1, armRX: -0.1 }
      );
      bystander.setFace({ mood: hit ? 'wet_shock' : 'curious' });

      // 10-wheel truck blasts through puddle behind Win (z = -1.7, never blocking camera!)
      const truckX = local < 4.0
        ? lerp(-11.0, -0.5, seg(local, 0.3, 4.0))
        : lerp(-0.5, 8.5, seg(local, 4.0, 10.2));
      sets.crosswalk.truck.position.set(truckX, 0, -1.7);

      // Mud splash wall erupts from z=-0.5 toward Win & bystander!
      const spProg = ss(seg(local, 3.95, 5.2));
      sets.crosswalk.splashGroup.visible = local >= 3.9;
      sets.crosswalk.splashGroup.position.set(0.55, 0, -0.25);
      sets.crosswalk.splashGroup.scale.set(0.4 + 0.85 * spProg, 0.15 + 1.15 * spProg, 0.4 + 0.8 * spProg);

      // Slow-motion side tracking camera in front of Win (z = 4.2 -> never occluded)
      camPos.set(lerp(-1.9, 1.5, ss(seg(local, 0, 10.0))), 1.52, 4.25);
      camLook.set(lerp(-0.4, 0.55, ss(seg(local, 0, 10.0))), 1.25, -0.3);
    }

    // -----------------------------------------------------------------------
    // BEAT 4: PROOF OF RULE — Two-Shot Through Glass (30.346 -> 40.850s)
    // -----------------------------------------------------------------------
    else if (t < bMap.b05.t0) {
      sets.alley.root.visible = true;
      scene.background.set('#070b14');
      scene.fog.color.set('#070b14');
      scene.fog.near = 6;
      scene.fog.far = 22;
      globalFill.intensity = 0.28;

      for (const r of sets.alley.rainDrops) {
        r.mesh.position.y = ((r.by - t * r.spd) % 6.0 + 6.0) % 6.0;
      }

      const local = t - bMap.b04.t0;
      const winHasPhone = local >= 6.85;

      // Pond holds handset 30.35..37.2s -> static -> hands back to Win
      sets.alley.cradleHandset.visible = false;
      pond.root.visible = true;
      pond.root.position.set(-1.35, 0, -0.05);
      pond.root.rotation.set(0, -0.25, 0);
      pond.props.handset.visible = !winHasPhone;
      pond.props.umbrella.visible = true;

      win.root.position.set(-2.02, 0, -0.22);
      win.root.rotation.set(0, 0.35, 0);
      win.props.handset.visible = winHasPhone;

      if (!winHasPhone) {
        pond.setPose({ armRX: -2.0, armRY: -0.3, armLX: -0.5, headZ: local > 3.2 ? -0.18 : 0 });
        pond.setFace({ mood: local > 3.2 ? 'confused' : 'smirk', blink });
        win.setPose({ armLX: -0.4, armRX: -0.2, headY: -0.35 });
        win.setFace({ mood: 'curious', blink, mouth: speaking, lookX: 0.5 });
        sets.alley.boothLight.intensity = 4.2; // Dim while Pond holds phone
      } else {
        pond.setPose({ armRX: -0.25, armLX: -0.55, headY: 0.35 });
        pond.setFace({ mood: 'confused', blink, lookX: -0.6 });
        win.setPose({ armRX: -2.05, armRY: -0.35, headY: 0.1 });
        win.setFace({ mood: 'curious', blink, mouth: speaking });
        sets.alley.boothLight.intensity = 9.5; // Flares bright warm amber again!
      }

      // Two-shot MCU looking through booth front glass pane
      const k = ss(seg(local, 0, 10.2));
      camPos.set(lerp(-1.15, -1.45, k), 1.62, lerp(2.25, 1.75, k));
      camLook.set(lerp(-1.68, -1.85, k), 1.48, -0.12);
    }

    // -----------------------------------------------------------------------
    // BEAT 5: MID-ACT WARNING — Vertigo Dolly Zoom in Teal Booth (40.850 -> 52.792s)
    // -----------------------------------------------------------------------
    else if (t < bMap.b06.t0) {
      sets.alley.root.visible = true;
      scene.background.set('#03090e');
      scene.fog.color.set('#041118');
      scene.fog.near = 4;
      scene.fog.far = 16;
      globalFill.intensity = 0.22;

      for (const r of sets.alley.rainDrops) {
        r.mesh.position.y = ((r.by - t * r.spd) % 6.0 + 6.0) % 6.0;
      }

      const local = t - bMap.b05.t0;
      // Shift from warm amber to cold flickering teal!
      const flicker = local < 1.2 ? (Math.sin(t * 48) > 0 ? 1 : 0.15) : 1;
      const tealShift = ss(seg(local, 0.2, 1.3));
      sets.alley.boothLight.color.lerpColors(new THREE.Color('#fbbf24'), new THREE.Color('#2dd4bf'), tealShift);
      sets.alley.boothLight.intensity = 9.0 * flicker;
      sets.alley.bulbMat.emissive.lerpColors(new THREE.Color('#fbbf24'), new THREE.Color('#2dd4bf'), tealShift);
      sets.alley.bulbMat.emissiveIntensity = 1.9 * flicker;

      // Win huddles hunched inside booth clutching handset with both hands
      sets.alley.cradleHandset.visible = false;
      win.root.position.set(-1.75, 0, -0.22);
      win.root.rotation.set(0, 0.12, 0);
      win.props.handset.visible = true;
      const panic = ss(seg(local, 1.8, 3.5));
      win.setPose({
        pelvisY: lerp(0.82, 0.74, panic),
        torsoX: lerp(0.05, 0.22, panic),
        armRX: -2.08,
        armRY: -0.35,
        armLX: lerp(-0.2, -1.75, panic),
        armLY: lerp(0, 0.45, panic),
      });
      win.setFace({
        mood: local > 2.2 ? 'panic' : 'shock',
        blink: 0,
        mouth: speaking,
        sweat: true,
      });

      // Vertigo Dolly Zoom: push closer while widening FOV from 38 -> 72 deg!
      const vz = ss(seg(local, 1.0, 10.5));
      camFov = lerp(38, 72, vz);
      camPos.set(lerp(-1.25, -1.52, vz), 1.60, lerp(1.75, 0.72, vz));
      camLook.set(-1.72, 1.48, -0.22);
    }

    // -----------------------------------------------------------------------
    // BEAT 6: ESCAPE — Handheld Chase Up Mint Stairwell (52.792 -> 60.864s)
    // -----------------------------------------------------------------------
    else if (t < bMap.b07.t0) {
      sets.stairwell.root.visible = true;
      scene.background.set('#081715');
      scene.fog.color.set('#0a1f1c');
      scene.fog.near = 4;
      scene.fog.far = 16;
      globalFill.intensity = 0.3;

      const local = t - bMap.b06.t0;
      const flk = Math.sin(t * 37) > -0.65 ? 1 : 0.45;
      sets.stairwell.stairLight1.intensity = 13.0 * flk;
      sets.stairwell.stairLight2.intensity = 13.0 * flk;
      sets.stairwell.stairLight3.intensity = 11.0 * flk;

      if (local < 5.65) {
        // Win sprints down corridor then climbs stairs two steps at a time
        const pCorridor = seg(local, 0, 2.3);
        const pStairs = seg(local, 2.3, 5.65);
        const wz = local < 2.3 ? lerp(2.6, -2.8, pCorridor) : lerp(-2.8, -10.8, pStairs);
        const wy = local < 2.3 ? 0 : lerp(0, 4.25, pStairs);

        win.root.position.set(0, wy, wz);
        win.root.rotation.set(0, Math.PI, 0); // running away from camera (-Z)
        win.setPose(runPose(local * 15, 0.85));
        win.setFace({ mood: 'panic', sweat: true });

        // Handheld chase cam pulled back behind Win so mint walls, doors, and stairs read clearly
        const bobX = Math.sin(local * 15) * 0.08;
        const bobY = Math.abs(Math.cos(local * 15)) * 0.10;
        camRoll = Math.sin(local * 11) * 0.035;
        camPos.set(bobX, wy + 1.85 + bobY, wz + 3.25);
        camLook.set(0, wy + 1.35, wz - 2.2);
      } else {
        // Snap Insert on Steel Rooftop Door + Sliding Bolt locking shut!
        win.root.visible = false;
        const boltK = ss(seg(local, 6.2, 6.8));
        sets.stairwell.doorBolt.position.x = lerp(0.15, 0.55, boltK);
        camPos.set(0.28, 5.32, -10.85);
        camLook.set(0.35, 5.25, -12.45);
      }
    }

    // -----------------------------------------------------------------------
    // BEATS 7-10: MIDNIGHT ROOFTOP (60.864 -> 103.512s)
    // -----------------------------------------------------------------------
    else {
      sets.rooftop.root.visible = true;
      const isPhase4 = t >= bMap.b09.t0;
      scene.background.set(isPhase4 ? '#03050a' : '#081020');
      scene.fog.color.set(isPhase4 ? '#03050a' : '#0a1428');
      scene.fog.near = isPhase4 ? 5 : 10;
      scene.fog.far = isPhase4 ? 22 : 34;

      // Subtle wind sway on Win
      const windSway = Math.sin(t * 3.8) * 0.03;

      // BEAT 7: FALSE HOPE (60.864 -> 72.142s)
      if (t < bMap.b08.t0) {
        const local = t - bMap.b07.t0;
        globalFill.intensity = 0.28;
        sets.rooftop.moonLight.intensity = 1.5;
        sets.rooftop.stormCloudGroup.position.x = -11;
        sets.rooftop.phoneGlowLight.color.set('#38bdf8');
        sets.rooftop.phoneGlowLight.intensity = local > 3.2 ? 2.5 : 0;
        sets.rooftop.billboardLight.intensity = 0;

        win.root.position.set(-0.2, 0, 0.85);
        win.root.rotation.set(0, 0.25, 0);
        win.props.phone.visible = true;
        win.props.phoneScreenMat.color.set('#38bdf8');
        win.setPose({
          pelvisY: 0.42,
          torsoX: -0.10 + windSway,
          headX: local > 6.5 ? -0.15 : 0.22,
          armRX: -0.95,
          armRY: -0.35,
          legLX: -1.2,
          legRX: -1.2,
        });
        win.setFace({
          mood: local > 6.2 ? 'relieved' : 'curious',
          blink,
          mouth: speaking,
          lookY: 0.3,
        });

        // Slow Crane / Arc Shot from skyline down to Win behind water tank
        const arc = ss(seg(local, 0, 9.5));
        camPos.set(lerp(4.6, 0.85, arc), lerp(4.2, 1.32, arc), lerp(-4.5, 2.75, arc));
        camLook.set(lerp(-0.5, -0.25, arc), lerp(1.8, 0.92, arc), lerp(-2.5, 0.75, arc));
      }

      // BEAT 8: TWIST BUILD — Crimson Timestamp Reveal (72.142 -> 83.006s)
      else if (t < bMap.b09.t0) {
        const local = t - bMap.b08.t0;
        globalFill.intensity = 0.16;
        sets.rooftop.moonLight.intensity = 0.95;
        sets.rooftop.stormCloudGroup.position.x = lerp(-11, -5, seg(local, 0, 10.8));
        sets.rooftop.phoneGlowLight.color.set('#ef4444');
        sets.rooftop.phoneGlowLight.intensity = 4.2 + Math.sin(t * 14) * 0.6;
        sets.rooftop.billboardLight.intensity = 0;

        win.root.position.set(-0.2, 0, 0.85);
        win.root.rotation.set(0, 0.22, 0);
        win.props.phone.visible = true;
        win.props.phoneScreenMat.color.set('#ef4444');
        win.setPose({
          pelvisY: 0.42,
          torsoX: -0.05,
          headX: 0.12,
          armRX: -1.10,
          armRY: -0.32,
          legLX: -1.2,
          legRX: -1.2,
        });
        win.setFace({
          mood: local > 2.5 ? 'horror' : 'shock',
          blink: 0,
          mouth: speaking,
          pale: seg(local, 2.5, 5.0),
          sweat: true,
        });

        // Whip Zoom onto Win & crimson phone glow
        const wz = eo(seg(local, 0.8, 2.4));
        camFov = lerp(46, 29, wz);
        camPos.set(lerp(0.85, 0.25, wz), lerp(1.32, 1.15, wz), lerp(2.75, 2.05, wz));
        camLook.set(-0.18, 1.05, 0.85);
      }

      // BEAT 9: CLIMAX REALIZATION — 25° Dutch Angle Pull-Back + Double Shadow (83.006 -> 92.986s)
      else if (t < bMap.b10.t0) {
        const local = t - bMap.b09.t0;
        globalFill.intensity = 0.14;
        // Storm clouds swallow moon!
        sets.rooftop.stormCloudGroup.position.x = lerp(-5, 3.6, ss(seg(local, 0, 6.0)));
        sets.rooftop.moonLight.intensity = lerp(0.95, 0.24, ss(seg(local, 0, 5.0)));
        sets.rooftop.phoneGlowLight.color.set('#ef4444');
        sets.rooftop.phoneGlowLight.intensity = 2.6;
        sets.rooftop.billboardLight.intensity = 0;

        win.root.position.set(-0.2, 0, 0.85);
        win.root.rotation.set(0, 0.15, 0);
        win.props.phone.visible = true;
        win.props.phoneScreenMat.color.set('#ef4444');
        const turnHead = ss(seg(local, 3.0, 7.5));
        win.setPose({
          pelvisY: 0.42,
          torsoY: lerp(0, 0.55, turnHead),
          headY: lerp(0, 1.45, turnHead),
          armRX: -0.85,
          legLX: -1.2,
          legRX: -1.2,
        });
        win.setFace({ mood: 'horror', blink: 0, mouth: speaking, pale: 1, sweat: true, lookX: 0.7 });

        // Double steps closer from tank shadow
        doubleChar.root.visible = true;
        const stepK = ss(seg(local, 1.5, 9.5));
        doubleChar.root.position.set(lerp(-1.45, -0.75, stepK), 0, lerp(-1.15, -0.25, stepK));
        doubleChar.root.rotation.set(0, 0.65, 0);
        doubleChar.props.wrench.visible = true;
        doubleChar.setPose(runPose(local * 4.5, 0.35));
        doubleChar.setFace({ mood: 'cold_double', pale: 0.5 });

        // 25-degree Dutch Angle Pull-Back
        const pb = ss(seg(local, 0, 9.5));
        camRoll = lerp(0.05, 0.436, ss(seg(local, 0.2, 2.5))); // 25 deg = 0.436 rad
        camPos.set(lerp(0.25, 1.55, pb), lerp(1.15, 1.85, pb), lerp(2.05, 4.15, pb));
        camLook.set(lerp(-0.2, -0.55, pb), lerp(1.05, 1.15, pb), lerp(0.85, 0.15, pb));
      }

      // BEAT 10: CHILLING TWIST ENDING — OTS -> Snap Zoom -> Blackout (92.986 -> 103.512s)
      else {
        const local = t - bMap.b10.t0;
        globalFill.intensity = 0.28;
        sets.rooftop.stormCloudGroup.position.x = 3.6;
        sets.rooftop.moonLight.intensity = 0.45;
        sets.rooftop.phoneGlowLight.intensity = 0;

        // Flashing red & white billboard light across both faces!
        const flashStep = Math.floor(local * 6) % 3;
        sets.rooftop.billboardLight.color.set(flashStep === 0 ? '#ef4444' : flashStep === 1 ? '#f8fafc' : '#991b1b');
        sets.rooftop.billboardLight.intensity = flashStep === 2 ? 4.0 : 16.0;

        // Frozen Win in lower-right OTS foreground
        win.root.position.set(0.65, 0, 1.55);
        win.root.rotation.set(0, 2.75, 0); // facing back toward Double
        win.setPose({ pelvisY: 0.42, legLX: -1.2, legRX: -1.2 });
        win.setFace({ mood: 'horror', blink: 0, pale: 1 });

        // Double steps into full view holding pipe wrench, tilts head, cold smile
        doubleChar.root.visible = true;
        const approach = ss(seg(local, 0, 2.6));
        doubleChar.root.position.set(lerp(-0.75, -0.35, approach), 0, lerp(-0.25, 0.15, approach));
        doubleChar.root.rotation.set(0, 0.52, 0);
        doubleChar.props.wrench.visible = true;

        // Wrench raises right before cut to black
        const raiseWrench = ss(seg(local, IMPACT_CUT_TIME - bMap.b10.t0 - 0.55, IMPACT_CUT_TIME - bMap.b10.t0 - 0.15));
        const swingWrench = ss(seg(local, IMPACT_CUT_TIME - bMap.b10.t0 - 0.15, IMPACT_CUT_TIME - bMap.b10.t0));
        doubleChar.setPose({
          headZ: 0.16,
          armRX: lerp(-0.1, -2.05, raiseWrench) + swingWrench * 2.4,
          armLX: -0.05,
        });
        doubleChar.setFace({ mood: 'cold_double', mouth: speaking, pale: 0.5 });

        // OTS Hold -> Snap Zoom past Win cleanly onto Double's cold smile & wrench!
        const sz = eo(seg(local, 5.2, 7.8));
        camFov = lerp(45, 38, sz);
        camPos.set(lerp(1.45, 0.15, sz), lerp(1.52, 1.72, sz), lerp(2.85, 1.85, sz));
        camLook.set(lerp(-0.20, -0.35, sz), lerp(1.38, 1.52, sz), lerp(0.15, 0.15, sz));
      }
    }

    camera.fov = camFov;
    camera.updateProjectionMatrix();
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    if (camRoll !== 0) camera.rotateZ(camRoll);

    if (!NO3D && t < IMPACT_CUT_TIME) {
      renderer.render(scene, camera);
    }
    drawHUD(hudCtx, W, H, t, timeline, cues, IMPACT_CUT_TIME);
  }

  window.DUR = timeline.totalDur;
  window.EV = EV;
  window.render = render;
  window.TEXTS = (t) => {
    if (t >= IMPACT_CUT_TIME) return [];
    return getDiegeticCards(t, bMap);
  };

  // Warm up shaders & first frame
  render(0);
  window.READY = true;
}

boot().catch((e) => {
  console.error(e);
  throw e;
});
