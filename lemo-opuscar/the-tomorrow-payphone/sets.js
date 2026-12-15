// 4 Roblox/Minecraft Blocky 3D Sets for "The Tomorrow Payphone"
import { mulberry } from '/core/lib.js';

export function buildSets(THREE, tex) {
  const groups = {};

  // =========================================================================
  // SET 1: DEAD-END NEON ALLEY & SEVERED-CORD PAYPHONE BOOTH (Beats 1, 4, 5)
  // =========================================================================
  const alley = new THREE.Group();
  {
    // Wet asphalt floor
    const floorMat = new THREE.MeshStandardMaterial({ map: tex.asphalt, roughness: 0.24, metalness: 0.18 });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(14, 0.2, 26), floorMat);
    floor.position.set(0, -0.1, 0);
    floor.receiveShadow = true;
    alley.add(floor);

    // Neon puddles on wet asphalt
    const puddleColors = ['#ff2e63', '#00e5ff', '#f59e0b', '#ff2e63', '#00e5ff'];
    const puddlePos = [
      [-1.1, 0.012, 2.3, 1.4, 0.9],
      [1.3, 0.012, 1.5, 1.8, 1.1],
      [-0.6, 0.012, -1.8, 2.2, 1.3],
      [1.5, 0.012, 4.2, 1.3, 1.5],
      [-1.7, 0.012, 4.6, 1.1, 0.8],
    ];
    puddlePos.forEach(([x, y, z, w, d], i) => {
      const pMat = new THREE.MeshStandardMaterial({
        color: puddleColors[i],
        emissive: puddleColors[i],
        emissiveIntensity: 0.35,
        roughness: 0.05,
        metalness: 0.65,
        transparent: true,
        opacity: 0.68,
      });
      const p = new THREE.Mesh(new THREE.BoxGeometry(w, 0.015, d), pMat);
      p.position.set(x, y, z);
      alley.add(p);
    });

    // Crushed soda cans on foreground asphalt
    const canMatRed = new THREE.MeshStandardMaterial({ color: '#d92638', metalness: 0.6, roughness: 0.35 });
    const canMatBlue = new THREE.MeshStandardMaterial({ color: '#2563eb', metalness: 0.6, roughness: 0.35 });
    [
      [-1.4, 0.05, 3.1, 0.5, canMatRed],
      [0.9, 0.05, 3.6, -0.8, canMatBlue],
      [-0.8, 0.05, 1.6, 1.2, canMatRed],
    ].forEach(([x, y, z, rot, m]) => {
      const can = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.16), m);
      can.position.set(x, y, z);
      can.rotation.y = rot;
      alley.add(can);
    });

    // Damp brick alley walls (left & right + dead-end back)
    const brickMat = new THREE.MeshStandardMaterial({ map: tex.brick, roughness: 0.88 });
    const wallL = new THREE.Mesh(new THREE.BoxGeometry(1.0, 9.0, 26), brickMat);
    wallL.position.set(-3.9, 4.5, 0);
    wallL.receiveShadow = true;
    const wallR = new THREE.Mesh(new THREE.BoxGeometry(1.0, 9.0, 26), brickMat);
    wallR.position.set(3.9, 4.5, 0);
    wallR.receiveShadow = true;
    const wallBack = new THREE.Mesh(new THREE.BoxGeometry(9.0, 9.0, 1.0), brickMat);
    wallBack.position.set(0, 4.5, -10.5);
    alley.add(wallL, wallR, wallBack);

    // Convenience store signage & vending machine near alley mouth
    const vendBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 2.2, 1.2),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.45 })
    );
    vendBody.position.set(2.7, 1.1, 4.8);
    const vendScreen = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 1.2, 0.85),
      new THREE.MeshStandardMaterial({ color: '#7dd3fc', emissive: '#38bdf8', emissiveIntensity: 0.85 })
    );
    vendScreen.position.set(2.14, 1.35, 4.8);
    alley.add(vendBody, vendScreen);

    // Neon wall signs (red & cyan)
    const signCyan = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.85, 1.7),
      new THREE.MeshStandardMaterial({ color: '#00f5ff', emissive: '#00e5ff', emissiveIntensity: 1.5 })
    );
    signCyan.position.set(3.3, 3.3, 2.2);
    const signRed = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.65, 1.4),
      new THREE.MeshStandardMaterial({ color: '#ff2e63', emissive: '#ff1f5a', emissiveIntensity: 1.4 })
    );
    signRed.position.set(-3.3, 3.6, -2.5);
    alley.add(signCyan, signRed);

    // Overhead utility pole & sagging black wires
    const wireMat = new THREE.MeshStandardMaterial({ color: '#0e1116', roughness: 0.7 });
    for (let i = 0; i < 4; i++) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.04, 0.04), wireMat);
      w.position.set(0, 4.8 + i * 0.32, -1.5 - i * 1.9);
      w.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.06;
      alley.add(w);
    }

    // --- HERO PROP: YELLOW-AND-GLASS PAYPHONE BOOTH ---
    const booth = new THREE.Group();
    booth.position.set(-1.75, 0, -0.3);
    alley.add(booth);

    const yellowMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.42, metalness: 0.15 });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: '#1f242d', roughness: 0.5, metalness: 0.5 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.28,
      roughness: 0.12,
      metalness: 0.2,
    });

    // Booth base & pole
    const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.14, 1.35), darkMetalMat);
    basePlinth.position.y = 0.07;
    booth.add(basePlinth);

    // 4 corner posts
    [
      [-0.58, -0.58],
      [0.58, -0.58],
      [-0.58, 0.58],
      [0.58, 0.58],
    ].forEach(([px, pz]) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.55, 0.11), yellowMat);
      post.position.set(px, 1.34, pz);
      post.castShadow = true;
      booth.add(post);
    });

    // Lower yellow panels (left, back, right)
    const lowBack = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.85, 0.08), yellowMat);
    lowBack.position.set(0, 0.56, -0.58);
    const lowL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 1.16), yellowMat);
    lowL.position.set(-0.58, 0.56, 0);
    const lowR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 1.16), yellowMat);
    lowR.position.set(0.58, 0.56, 0);
    booth.add(lowBack, lowL, lowR);

    // Upper glass panes (front open on +X or +Z — open toward +Z / +X so camera sees inside clearly)
    const glassBack = new THREE.Mesh(new THREE.BoxGeometry(1.08, 1.45, 0.04), glassMat);
    glassBack.position.set(0, 1.72, -0.58);
    const glassL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.45, 1.08), glassMat);
    glassL.position.set(-0.58, 1.72, 0);
    // Front-right half glass door frame so Beat 4 "through glass" shot works cleanly!
    const glassFront = new THREE.Mesh(new THREE.BoxGeometry(1.08, 1.45, 0.04), glassMat);
    glassFront.position.set(0, 1.72, 0.58);
    booth.add(glassBack, glassL, glassFront);

    // Roof cap & glowing overhead amber sign box
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.22, 1.42), yellowMat);
    roofCap.position.y = 2.66;
    booth.add(roofCap);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#fbbf24',
      emissiveIntensity: 1.8,
    });
    const bulbBox = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 0.95), bulbMat);
    bulbBox.position.y = 2.52;
    booth.add(bulbBox);

    // Payphone metal unit inside booth (mounted on back wall)
    const phoneBox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.22), darkMetalMat);
    phoneBox.position.set(0, 1.48, -0.44);
    booth.add(phoneBox);

    // Green monochrome LCD screen on payphone
    const lcd = new THREE.Mesh(
      new THREE.PlaneGeometry(0.24, 0.12),
      new THREE.MeshBasicMaterial({ map: tex.payLcd })
    );
    lcd.position.set(0, 1.66, -0.325);
    booth.add(lcd);

    // Cradle handset (hidden when Win/Pond picks it up)
    const cradleHandset = new THREE.Group();
    cradleHandset.position.set(-0.18, 1.48, -0.32);
    const chBar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.34, 0.09), darkMetalMat);
    const chTop = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.10, 0.13), darkMetalMat);
    chTop.position.set(0, 0.12, 0.04);
    const chBot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.10, 0.13), darkMetalMat);
    chBot.position.set(0, -0.12, 0.04);
    cradleHandset.add(chBar, chTop, chBot);
    booth.add(cradleHandset);

    // SEVERED POWER CORD AT BASE WITH EXPOSED COPPER WIRE TIPS!
    const cordGroup = new THREE.Group();
    cordGroup.position.set(0.48, 0.14, 0.56);
    const cordSeg1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.08), wireMat);
    cordSeg1.position.set(0, 0.15, 0);
    cordSeg1.rotation.z = -0.35;
    const cordSeg2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.08), wireMat);
    cordSeg2.position.set(0.12, -0.02, 0.12);
    cordSeg2.rotation.x = 0.6;
    cordSeg2.rotation.z = -0.7;
    // Exposed copper tips
    const copperMat = new THREE.MeshStandardMaterial({
      color: '#ea580c',
      emissive: '#f97316',
      emissiveIntensity: 0.7,
      metalness: 0.8,
      roughness: 0.25,
    });
    const tip1 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.09, 0.03), copperMat);
    tip1.position.set(0.22, -0.08, 0.20);
    tip1.rotation.z = -0.8;
    const tip2 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.09, 0.03), copperMat);
    tip2.position.set(0.25, -0.06, 0.16);
    tip2.rotation.z = -0.5;
    // Floor severed stub
    const floorStub = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.35), wireMat);
    floorStub.position.set(0.42, -0.10, 0.26);
    floorStub.rotation.y = 0.4;
    cordGroup.add(cordSeg1, cordSeg2, tip1, tip2, floorStub);
    booth.add(cordGroup);

    // Booth interior point light
    const boothLight = new THREE.PointLight('#fbbf24', 8.5, 9, 1.4);
    boothLight.position.set(-1.75, 2.35, -0.3);
    boothLight.castShadow = true;
    alley.add(boothLight);

    // Streetlight & neon accent lights
    const neonCyanLight = new THREE.PointLight('#00e5ff', 5.5, 13, 1.4);
    neonCyanLight.position.set(2.4, 3.0, 2.2);
    const neonRedLight = new THREE.PointLight('#ff2e63', 5.0, 13, 1.4);
    neonRedLight.position.set(-2.4, 3.2, -2.5);
    const alleyFill = new THREE.HemisphereLight('#38bdf8', '#1e293b', 0.85);
    alley.add(neonCyanLight, neonRedLight, alleyFill);

    // Voxel rain streaks (48 deterministic blocks)
    const rainGroup = new THREE.Group();
    const rainMat = new THREE.MeshBasicMaterial({ color: '#93c5fd', transparent: true, opacity: 0.45 });
    const rndRain = mulberry(888);
    const rainDrops = [];
    for (let i = 0; i < 48; i++) {
      const drop = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.42, 0.025), rainMat);
      const bx = (rndRain() - 0.5) * 7.2;
      const by = rndRain() * 6.0;
      const bz = -4 + rndRain() * 10;
      drop.position.set(bx, by, bz);
      rainGroup.add(drop);
      rainDrops.push({ mesh: drop, bx, by, bz, spd: 6.5 + rndRain() * 3.5 });
    }
    alley.add(rainGroup);

    groups.alley = {
      root: alley,
      booth,
      boothLight,
      bulbMat,
      cradleHandset,
      neonCyanLight,
      neonRedLight,
      rainDrops,
      tip1,
      tip2,
    };
  }

  // =========================================================================
  // SET 2A: BRIGHT FLUORESCENT OFFICE (Beat 2)
  // =========================================================================
  const office = new THREE.Group();
  {
    const oFloor = new THREE.Mesh(
      new THREE.BoxGeometry(12, 0.2, 12),
      new THREE.MeshStandardMaterial({ map: tex.officeFloor, roughness: 0.65 })
    );
    oFloor.position.y = -0.1;
    oFloor.receiveShadow = true;
    office.add(oFloor);

    const wallMat = new THREE.MeshStandardMaterial({ color: '#eef2f6', roughness: 0.8 });
    const oBack = new THREE.Mesh(new THREE.BoxGeometry(12, 6, 0.4), wallMat);
    oBack.position.set(0, 3, -4.5);
    const oLeft = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6, 12), wallMat);
    oLeft.position.set(-5.2, 3, 0);
    office.add(oBack, oLeft);

    // Sunny blue window
    const winFrame = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 2.2, 0.15),
      new THREE.MeshBasicMaterial({ color: '#bae6fd' })
    );
    winFrame.position.set(-2.4, 2.8, -4.25);
    office.add(winFrame);

    // Wall clock pointing to 09:00!
    const clockBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 1.15, 0.14),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4 })
    );
    clockBody.position.set(1.6, 3.2, -4.24);
    const clockFace = new THREE.Mesh(
      new THREE.PlaneGeometry(0.98, 0.98),
      new THREE.MeshBasicMaterial({ map: tex.clock })
    );
    clockFace.position.set(1.6, 3.2, -4.16);
    office.add(clockBody, clockFace);

    // Wooden desks
    const woodMat = new THREE.MeshStandardMaterial({ map: tex.wood, roughness: 0.6 });
    const legMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5 });
    [
      [0, -0.8],
      [-2.8, -0.8],
      [2.8, -0.8],
    ].forEach(([dx, dz]) => {
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 1.1), woodMat);
      top.position.set(dx, 0.85, dz);
      top.castShadow = true;
      top.receiveShadow = true;
      const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.82, 0.9), legMat);
      leg1.position.set(dx - 0.9, 0.41, dz);
      const leg2 = leg1.clone();
      leg2.position.set(dx + 0.9, 0.41, dz);
      office.add(top, leg1, leg2);
    });

    // Neat stacked folders on Win's center desk
    const folderColors = ['#f59e0b', '#3b82f6', '#10b981'];
    folderColors.forEach((c, idx) => {
      const f = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.07, 0.34),
        new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 })
      );
      f.position.set(0.35, 0.945 + idx * 0.075, -0.75);
      f.rotation.y = (idx - 1) * 0.08;
      office.add(f);
    });

    // Lottery ticket on foreground counter / desk
    const ticket = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.02, 0.22),
      new THREE.MeshStandardMaterial({ color: '#fef08a', roughness: 0.5 })
    );
    ticket.position.set(-0.35, 0.92, -0.65);
    office.add(ticket);

    // Overhead fluorescent ceiling panel
    const ceilLight = new THREE.Mesh(
      new THREE.BoxGeometry(4.5, 0.1, 1.2),
      new THREE.MeshBasicMaterial({ color: '#f8fafc' })
    );
    ceilLight.position.set(0, 4.6, -1.0);
    office.add(ceilLight);

    const oSun = new THREE.DirectionalLight('#fffbeb', 2.4);
    oSun.position.set(-3, 6, 4);
    oSun.castShadow = true;
    const oAmb = new THREE.HemisphereLight('#e0f2fe', '#cbd5e1', 1.4);
    office.add(oSun, oAmb);

    groups.office = { root: office };
  }

  // =========================================================================
  // SET 2B: MIDDAY CITY CROSSWALK & MUD-SPLASH TRUCK (Beat 3)
  // =========================================================================
  const crosswalk = new THREE.Group();
  {
    const road = new THREE.Mesh(
      new THREE.BoxGeometry(20, 0.2, 16),
      new THREE.MeshStandardMaterial({ color: '#2b303a', roughness: 0.8 })
    );
    road.position.set(0, -0.1, 0);
    road.receiveShadow = true;
    crosswalk.add(road);

    // Zebra stripes
    const zebra = new THREE.Mesh(
      new THREE.PlaneGeometry(7.5, 4.0),
      new THREE.MeshStandardMaterial({ map: tex.crosswalk, roughness: 0.78 })
    );
    zebra.rotation.x = -Math.PI / 2;
    zebra.position.set(0, 0.015, 0);
    zebra.receiveShadow = true;
    crosswalk.add(zebra);

    // Sidewalk curb behind Win
    const curb = new THREE.Mesh(
      new THREE.BoxGeometry(20, 0.22, 4.5),
      new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.85 })
    );
    curb.position.set(0, 0.11, -4.2);
    curb.receiveShadow = true;
    crosswalk.add(curb);

    // Muddy rainwater puddle in lane behind Win
    const mudPuddle = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 0.025, 2.2),
      new THREE.MeshStandardMaterial({ color: '#5c4938', roughness: 0.12, metalness: 0.35 })
    );
    mudPuddle.position.set(0.0, 0.02, -0.7);
    crosswalk.add(mudPuddle);

    // Daytime background skyline buildings
    const bColors = ['#cbd5e1', '#93c5fd', '#e2e8f0', '#bfdbfe'];
    for (let i = -3; i <= 3; i++) {
      const h = 6 + (Math.abs(i * 3) % 5) * 1.8;
      const b = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, h, 2.6),
        new THREE.MeshStandardMaterial({ color: bColors[Math.abs(i) % bColors.length], roughness: 0.75 })
      );
      b.position.set(i * 3.1, h / 2, -8.5);
      crosswalk.add(b);
    }

    // Blocky 10-wheel delivery truck!
    const truck = new THREE.Group();
    const cabMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.4 });
    const boxMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.55 });
    const tireMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.85 });
    const glassTruckMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.2, metalness: 0.4 });

    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.75, 1.9), cabMat);
    cab.position.set(2.2, 1.25, 0);
    cab.castShadow = true;
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.75, 1.65), glassTruckMat);
    windshield.position.set(3.1, 1.55, 0);
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.4, 2.1), boxMat);
    cargo.position.set(-1.3, 1.65, 0);
    cargo.castShadow = true;
    truck.add(cab, windshield, cargo);

    [-2.8, -1.6, 2.1].forEach((wx) => {
      [-0.95, 0.95].forEach((wz) => {
        const wheel = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.76, 0.36), tireMat);
        wheel.position.set(wx, 0.38, wz);
        truck.add(wheel);
      });
    });
    truck.position.set(-12, 0, 2.6);
    crosswalk.add(truck);

    // Blocky mud-water splash wall (animated scale/position in Beat 3 slow-mo)
    const splashGroup = new THREE.Group();
    const splashMat = new THREE.MeshStandardMaterial({
      color: '#7c5e3c',
      transparent: true,
      opacity: 0.82,
      roughness: 0.2,
    });
    const foamMat = new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.72,
      roughness: 0.15,
    });
    const rndSplash = mulberry(333);
    for (let i = 0; i < 34; i++) {
      const sz = 0.18 + rndSplash() * 0.28;
      const m = new THREE.Mesh(new THREE.BoxGeometry(sz, sz * 1.4, sz), i % 3 === 0 ? foamMat : splashMat);
      m.position.set(
        (rndSplash() - 0.5) * 3.0,
        0.2 + rndSplash() * 2.1,
        1.15 - rndSplash() * 1.1
      );
      splashGroup.add(m);
    }
    crosswalk.add(splashGroup);

    const daySun = new THREE.DirectionalLight('#fff7ed', 2.8);
    daySun.position.set(5, 10, 6);
    daySun.castShadow = true;
    const daySky = new THREE.HemisphereLight('#7dd3fc', '#94a3b8', 1.4);
    crosswalk.add(daySun, daySky);

    groups.crosswalk = { root: crosswalk, truck, splashGroup };
  }

  // =========================================================================
  // SET 3: CLAUSTROPHOBIC APARTMENT STAIRWELL (Beat 6)
  // =========================================================================
  const stairwell = new THREE.Group();
  {
    const mintMat = new THREE.MeshStandardMaterial({ map: tex.mint, roughness: 0.85 });
    const stepMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.75 });
    const railMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.6, roughness: 0.45 });

    // Corridor walls left & right (narrow!)
    const swL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 12, 22), mintMat);
    swL.position.set(-1.95, 5.5, -4);
    const swR = new THREE.Mesh(new THREE.BoxGeometry(0.4, 12, 22), mintMat);
    swR.position.set(1.95, 5.5, -4);
    const swCeil = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.4, 22), mintMat);
    swCeil.position.set(0, 10.5, -4);
    stairwell.add(swL, swR, swCeil);

    // Numbered apartment doors 402, 403, 404 along corridor
    [
      [tex.door402, 2.2, -1.72, 1],
      [tex.door403, -0.4, 1.72, -1],
      [tex.door404, -3.0, -1.72, 1],
    ].forEach(([dTex, zPos, xPos, side]) => {
      const door = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 2.25, 1.05),
        new THREE.MeshStandardMaterial({ map: dTex, roughness: 0.65 })
      );
      door.position.set(xPos, 1.15, zPos);
      if (side < 0) door.rotation.y = Math.PI;
      stairwell.add(door);
    });

    // Flat hallway segment leading to stairs
    const hallFloor = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.2, 8.5), stepMat);
    hallFloor.position.set(0, -0.1, 1.0);
    stairwell.add(hallFloor);

    // Ascending metal fire-escape steps (14 steps climbing from z=-3 to z=-10, y=0 to y=4.2)
    for (let i = 0; i < 14; i++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.24, 0.56), stepMat);
      step.position.set(0, i * 0.30 + 0.12, -3.2 - i * 0.50);
      step.receiveShadow = true;
      stairwell.add(step);

      // Railing posts casting bar shadows
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.0, 0.08), railMat);
      post.position.set(1.45, i * 0.30 + 0.65, -3.2 - i * 0.50);
      stairwell.add(post);
    }

    // Top landing + Heavy Steel Rooftop Door + Sliding Bolt
    const topLanding = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.25, 3.0), stepMat);
    topLanding.position.set(0, 4.15, -11.4);
    stairwell.add(topLanding);

    const hatchDoor = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 2.5, 0.18),
      new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.55, roughness: 0.45 })
    );
    hatchDoor.position.set(0, 5.45, -12.6);
    stairwell.add(hatchDoor);

    // Sliding steel bolt on door
    const boltPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.28, 0.08),
      new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.7, roughness: 0.35 })
    );
    boltPlate.position.set(0.35, 5.25, -12.48);
    const doorBolt = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.12, 0.12),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.85, roughness: 0.25 })
    );
    doorBolt.position.set(0.15, 5.25, -12.42);
    stairwell.add(boltPlate, doorBolt);

    // Flickering overhead fluorescent tubes
    const tubeMat = new THREE.MeshBasicMaterial({ color: '#a7f3d0' });
    const tube1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 1.6), tubeMat);
    tube1.position.set(0, 3.4, 0.5);
    const tube2 = tube1.clone();
    tube2.position.set(0, 6.8, -6.5);
    const tube3 = tube1.clone();
    tube3.position.set(0, 8.2, -11.2);
    stairwell.add(tube1, tube2, tube3);

    const stairLight1 = new THREE.PointLight('#99f6e4', 13.0, 13, 1.3);
    stairLight1.position.set(0, 3.2, 0.5);
    const stairLight2 = new THREE.PointLight('#5eead4', 13.0, 14, 1.3);
    stairLight2.position.set(0, 6.4, -7.2);
    const stairLight3 = new THREE.PointLight('#a7f3d0', 11.0, 11, 1.3);
    stairLight3.position.set(0, 7.6, -11.2);
    const stairAmb = new THREE.HemisphereLight('#ccfbf1', '#1e293b', 1.15);
    stairwell.add(stairLight1, stairLight2, stairLight3, stairAmb);

    groups.stairwell = {
      root: stairwell,
      tubeMat,
      stairLight1,
      stairLight2,
      stairLight3,
      doorBolt,
      hatchDoor,
    };
  }

  // =========================================================================
  // SET 4: MIDNIGHT ROOFTOP & WATER TANK (Beats 7, 8, 9, 10)
  // =========================================================================
  const rooftop = new THREE.Group();
  {
    const roofDeck = new THREE.Mesh(
      new THREE.BoxGeometry(16, 0.4, 16),
      new THREE.MeshStandardMaterial({ map: tex.roof, roughness: 0.92 })
    );
    roofDeck.position.set(0, -0.2, 0);
    roofDeck.receiveShadow = true;
    rooftop.add(roofDeck);

    // Waist-high concrete perimeter parapet wall
    const paraMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.9 });
    const paraBack = new THREE.Mesh(new THREE.BoxGeometry(16, 1.15, 0.45), paraMat);
    paraBack.position.set(0, 0.57, -7.75);
    const paraL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.15, 16), paraMat);
    paraL.position.set(-7.75, 0.57, 0);
    const paraR = paraL.clone();
    paraR.position.set(7.75, 0.57, 0);
    rooftop.add(paraBack, paraL, paraR);

    // Loose gravel patches & rooftop puddle
    const roofPuddle = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 0.015, 2.2),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.08, metalness: 0.65 })
    );
    roofPuddle.position.set(0.4, 0.01, 2.0);
    rooftop.add(roofPuddle);

    // Massive Cylindrical Stainless-Steel Water Tank on steel legs
    const tankGroup = new THREE.Group();
    tankGroup.position.set(-2.1, 0, -2.6);
    const legMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.6, roughness: 0.45 });
    [
      [-1.0, -1.0],
      [1.0, -1.0],
      [-1.0, 1.0],
      [1.0, 1.0],
    ].forEach(([lx, lz]) => {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.2, 0.24), legMat);
      l.position.set(lx, 0.6, lz);
      l.castShadow = true;
      tankGroup.add(l);
    });
    const tankCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(1.65, 1.65, 3.6, 16),
      new THREE.MeshStandardMaterial({ map: tex.steel, metalness: 0.72, roughness: 0.28 })
    );
    tankCyl.position.y = 2.9;
    tankCyl.castShadow = true;
    tankCyl.receiveShadow = true;
    const tankLid = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 1.75, 0.18, 16),
      new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.7, roughness: 0.3 })
    );
    tankLid.position.y = 4.75;
    tankGroup.add(tankCyl, tankLid);
    rooftop.add(tankGroup);

    // Rooftop TV antennas & ventilation pipes
    const antMat = new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.65, roughness: 0.4 });
    const ventBox = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 1.1), antMat);
    ventBox.position.set(3.8, 0.45, -3.5);
    const antMast = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.6, 0.1), antMat);
    antMast.position.set(4.5, 1.8, -6.5);
    const antBar1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.08), antMat);
    antBar1.position.set(4.5, 3.1, -6.5);
    const antBar2 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.08), antMat);
    antBar2.position.set(4.5, 2.5, -6.5);
    rooftop.add(ventBox, antMast, antBar1, antBar2);

    // Distant glowing Bangkok blocky night skyline
    const skyline = new THREE.Group();
    const rndCity = mulberry(909);
    for (let i = -8; i <= 8; i++) {
      if (Math.abs(i) < 1) continue;
      const bw = 2.2 + rndCity() * 1.8;
      const bh = 8 + rndCity() * 16;
      const bz = -18 - rndCity() * 16;
      const b = new THREE.Mesh(
        new THREE.BoxGeometry(bw, bh, bw),
        new THREE.MeshStandardMaterial({
          map: tex.cityWin,
          emissiveMap: tex.cityWin,
          emissive: '#ffffff',
          emissiveIntensity: 0.55,
          roughness: 0.8,
        })
      );
      b.position.set(i * 3.1, bh / 2 - 9.0, bz);
      skyline.add(b);
    }
    rooftop.add(skyline);

    // Silver Moon + Storm Clouds (clouds roll across moon in Beat 9!)
    const moon = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 2.6, 0.3),
      new THREE.MeshBasicMaterial({ color: '#e2e8f0' })
    );
    moon.position.set(3.5, 11.5, -24);
    rooftop.add(moon);

    const stormCloudGroup = new THREE.Group();
    const cloudMat = new THREE.MeshBasicMaterial({ color: '#0b101d' });
    [
      [0, 11.2, -21, 5.5, 1.8],
      [-3.5, 10.6, -21.2, 4.2, 1.5],
      [3.2, 11.8, -20.8, 4.8, 1.6],
    ].forEach(([cx, cy, cz, cw, ch]) => {
      const c = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, 0.5), cloudMat);
      c.position.set(cx, cy, cz);
      stormCloudGroup.add(c);
    });
    stormCloudGroup.position.x = -11;
    rooftop.add(stormCloudGroup);

    // Pale silver moonlight + smartphone glow + flashing crimson/white Beat 10 billboard light
    const moonLight = new THREE.DirectionalLight('#cbd5e1', 1.45);
    moonLight.position.set(4, 12, -10);
    moonLight.castShadow = true;
    moonLight.shadow.mapSize.set(1024, 1024);
    moonLight.shadow.camera.near = 1;
    moonLight.shadow.camera.far = 35;
    moonLight.shadow.camera.left = -8;
    moonLight.shadow.camera.right = 8;
    moonLight.shadow.camera.top = 8;
    moonLight.shadow.camera.bottom = -8;

    const roofAmb = new THREE.HemisphereLight('#1e293b', '#090d16', 0.65);

    const phoneGlowLight = new THREE.PointLight('#38bdf8', 0, 3.5, 1.6);
    phoneGlowLight.position.set(-0.2, 1.3, 1.5);

    const billboardLight = new THREE.PointLight('#ef4444', 0, 18, 1.2);
    billboardLight.position.set(4.5, 4.2, 4.5);

    rooftop.add(moonLight, roofAmb, phoneGlowLight, billboardLight);

    groups.rooftop = {
      root: rooftop,
      tankGroup,
      moon,
      stormCloudGroup,
      moonLight,
      roofAmb,
      phoneGlowLight,
      billboardLight,
    };
  }

  return groups;
}
