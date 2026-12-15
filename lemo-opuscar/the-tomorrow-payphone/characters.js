// Articulated Roblox R6 / Minecraft-blocky 3D character rigs and pose interpolation
import { lerp, ss } from '/core/lib.js';
import { updateFaceCanvas } from './textures.js';

export function createCharacter(THREE, opts = {}) {
  const {
    name = 'win',
    skin = '#f2c8a0',
    jacket = '#2f343d',       // charcoal-grey hoodie for Win, mustard '#d49a2a' for Pond
    shirt = '#e5e7eb',
    pants = '#1b2028',
    shoes = '#dfe3e8',
    hairColor = '#171920',
    glasses = false,
    spikyHair = false,
    hasSlingBag = true,
    scale = 1.0,
    wetLook = false,
  } = opts;

  const root = new THREE.Group();
  root.scale.setScalar(scale);

  // Grounded contact-shadow disc (fast replacement for CPU shadow maps)
  const contactShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 12),
    new THREE.MeshBasicMaterial({ color: '#04060a', transparent: true, opacity: 0.38, depthWrite: false })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  const rough = wetLook ? 0.35 : 0.78;
  const matSkin = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.72 });
  const matJacket = new THREE.MeshStandardMaterial({ color: jacket, roughness: rough });
  const matShirt = new THREE.MeshStandardMaterial({ color: shirt, roughness: 0.8 });
  const matPants = new THREE.MeshStandardMaterial({ color: pants, roughness: rough + 0.08 });
  const matShoes = new THREE.MeshStandardMaterial({ color: shoes, roughness: 0.65 });
  const matHair = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.82 });
  const matDark = new THREE.MeshStandardMaterial({ color: '#11141a', roughness: 0.6 });

  // Dynamic face canvas + texture
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = 128;
  faceCanvas.height = 128;
  updateFaceCanvas(faceCanvas, { mood: 'curious', glasses, skinColor: skin });
  const faceTex = new THREE.CanvasTexture(faceCanvas);
  faceTex.magFilter = THREE.NearestFilter;
  faceTex.minFilter = THREE.NearestFilter;
  faceTex.colorSpace = THREE.SRGBColorSpace;
  const matFace = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.68 });

  // Body pivot at hip height (~0.82m) so bending/crouching stays grounded
  const pelvis = new THREE.Group();
  pelvis.position.y = 0.82;
  root.add(pelvis);

  // Torso
  const torso = new THREE.Group();
  pelvis.add(torso);

  const torsoBox = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.74, 0.36), matJacket);
  torsoBox.position.y = 0.37;
  torsoBox.castShadow = true;
  torsoBox.receiveShadow = true;
  torso.add(torsoBox);

  // Inner shirt V-stripe & hoodie zipper
  const teeStripe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.375), matShirt);
  teeStripe.position.set(0, 0.61, 0);
  torso.add(teeStripe);

  const zip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.50, 0.378), matDark);
  zip.position.set(0, 0.25, 0);
  torso.add(zip);

  // Hoodie collar/hood at back
  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.18), matJacket);
  hood.position.set(0, 0.72, -0.18);
  torso.add(hood);

  // Crossbody sling bag
  if (hasSlingBag) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.08, 0.385), matDark);
    strap.position.set(0, 0.38, 0);
    strap.rotation.z = -0.68;
    torso.add(strap);

    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.14), matDark);
    pouch.position.set(0.24, 0.14, -0.22);
    pouch.castShadow = true;
    torso.add(pouch);
  }

  // Head pivot
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.76, 0);
  torso.add(headPivot);

  const headMats = [matSkin, matSkin, matHair, matSkin, matFace, matHair];
  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.52, 0.52), headMats);
  headMesh.position.y = 0.27;
  headMesh.castShadow = true;
  headPivot.add(headMesh);

  // Blocky hair crown
  const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.56), matHair);
  hairTop.position.set(0, 0.53, -0.01);
  headPivot.add(hairTop);

  if (spikyHair) {
    for (let i = -1; i <= 1; i++) {
      const spike = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.16), matHair);
      spike.position.set(i * 0.16, 0.63, 0.06);
      spike.rotation.x = 0.25;
      headPivot.add(spike);
    }
  } else {
    const bangsL = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.12, 0.08), matHair);
    bangsL.position.set(-0.15, 0.45, 0.25);
    const bangsR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.10, 0.08), matHair);
    bangsR.position.set(0.14, 0.46, 0.25);
    headPivot.add(bangsL, bangsR);
  }

  // Arms (left = +x in Roblox front-facing +Z, right = -x)
  function makeArm(side) {
    const sh = new THREE.Group();
    sh.position.set(side * 0.47, 0.68, 0);
    torso.add(sh);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.52, 0.26), matJacket);
    sleeve.position.y = -0.26;
    sleeve.castShadow = true;
    sh.add(sleeve);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.20, 0.22), matSkin);
    hand.position.y = -0.60;
    hand.castShadow = true;
    sh.add(hand);
    const palmAnchor = new THREE.Group();
    palmAnchor.position.set(0, -0.66, 0.08);
    sh.add(palmAnchor);
    return { sh, palmAnchor };
  }
  const armL = makeArm(1);
  const armR = makeArm(-1);

  // Legs
  function makeLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.17, 0, 0);
    pelvis.add(hip);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.64, 0.31), matPants);
    leg.position.y = -0.32;
    leg.castShadow = true;
    hip.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.18, 0.38), matShoes);
    shoe.position.set(0, -0.73, 0.03);
    shoe.castShadow = true;
    hip.add(shoe);
    return hip;
  }
  const legL = makeLeg(1);
  const legR = makeLeg(-1);

  // Attachable props in palms (only visible when activated)
  // 1) Payphone handset in right palm
  const handsetProp = new THREE.Group();
  const hsBar = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.38, 0.10), matDark);
  const hsTop = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.16), matDark);
  hsTop.position.set(0, 0.14, 0.06);
  const hsBot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.16), matDark);
  hsBot.position.set(0, -0.14, 0.06);
  handsetProp.add(hsBar, hsTop, hsBot);
  handsetProp.visible = false;
  armR.palmAnchor.add(handsetProp);

  // 2) Clear plastic convenience-store umbrella in left palm
  const umbProp = new THREE.Group();
  const umbShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 0.92, 6),
    new THREE.MeshStandardMaterial({ color: '#d8dee9', metalness: 0.4, roughness: 0.4 })
  );
  umbShaft.position.y = 0.46;
  const umbCanopyMat = new THREE.MeshStandardMaterial({
    color: '#c9e8ff',
    transparent: true,
    opacity: 0.48,
    roughness: 0.15,
    side: THREE.DoubleSide,
  });
  const umbCanopy = new THREE.Mesh(new THREE.ConeGeometry(0.88, 0.36, 8, 1, true), umbCanopyMat);
  umbCanopy.position.y = 0.86;
  const umbRim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.88, 0.88, 0.06, 8, 1, true),
    new THREE.MeshStandardMaterial({ color: '#eef7ff', transparent: true, opacity: 0.55, side: THREE.DoubleSide })
  );
  umbRim.position.y = 0.66;
  umbProp.add(umbShaft, umbCanopy, umbRim);
  umbProp.visible = false;
  armL.palmAnchor.add(umbProp);

  // 3) Smartphone in right palm (with glowing screen)
  const phoneProp = new THREE.Group();
  const phoneBody = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.26, 0.025), matDark);
  const phoneScreenMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
  const phoneScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.22), phoneScreenMat);
  phoneScreen.position.z = 0.015;
  phoneProp.add(phoneBody, phoneScreen);
  phoneProp.visible = false;
  armR.palmAnchor.add(phoneProp);

  // 4) Heavy rusted steel pipe wrench in right palm (for the Double)
  const wrenchProp = new THREE.Group();
  const wrMat = new THREE.MeshStandardMaterial({ color: '#5c463d', metalness: 0.72, roughness: 0.38 });
  const wrHeadMat = new THREE.MeshStandardMaterial({ color: '#7c848e', metalness: 0.85, roughness: 0.28 });
  const wrShaft = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.06), wrMat);
  wrShaft.position.set(0, -0.26, 0.16);
  wrShaft.rotation.x = Math.PI * 0.42;
  const wrJaw = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.14), wrHeadMat);
  wrJaw.position.set(0, -0.50, 0.40);
  const wrHook = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.10, 0.12), wrHeadMat);
  wrHook.position.set(0, -0.44, 0.50);
  wrenchProp.add(wrShaft, wrJaw, wrHook);
  wrenchProp.visible = false;
  armR.palmAnchor.add(wrenchProp);

  let lastFaceKey = '';
  function setFace(faceOpts) {
    const key = JSON.stringify(faceOpts);
    if (key === lastFaceKey) return;
    lastFaceKey = key;
    updateFaceCanvas(faceCanvas, { glasses, skinColor: skin, ...faceOpts });
    faceTex.needsUpdate = true;
  }

  function setPose(p = {}) {
    pelvis.position.y = p.pelvisY ?? 0.82;
    torso.rotation.set(p.torsoX ?? 0, p.torsoY ?? 0, p.torsoZ ?? 0);
    headPivot.rotation.set(p.headX ?? 0, p.headY ?? 0, p.headZ ?? 0);
    armL.sh.rotation.set(p.armLX ?? 0, p.armLY ?? 0, p.armLZ ?? 0.06);
    armR.sh.rotation.set(p.armRX ?? 0, p.armRY ?? 0, p.armRZ ?? -0.06);
    legL.rotation.set(p.legLX ?? 0, 0, p.legLZ ?? 0);
    legR.rotation.set(p.legRX ?? 0, 0, p.legRZ ?? 0);
  }

  return {
    name,
    root,
    pelvis,
    torso,
    headPivot,
    armL,
    armR,
    legL,
    legR,
    props: { handset: handsetProp, umbrella: umbProp, phone: phoneProp, wrench: wrenchProp, phoneScreenMat },
    setFace,
    setPose,
  };
}

export function blendPose(a, b, t) {
  const k = ss(t);
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  const out = {};
  for (const key of keys) {
    out[key] = lerp(a[key] ?? 0, b[key] ?? 0, k);
  }
  return out;
}

export function runPose(phase, amp = 0.78) {
  const s = Math.sin(phase);
  const bob = Math.abs(Math.cos(phase)) * 0.08;
  return {
    pelvisY: 0.80 + bob,
    torsoX: 0.24,
    torsoY: s * 0.14,
    headX: -0.10,
    armLX: -s * amp * 0.9,
    armLZ: 0.14,
    armRX: s * amp * 0.9,
    armRZ: -0.14,
    legLX: s * amp,
    legRX: -s * amp,
  };
}
