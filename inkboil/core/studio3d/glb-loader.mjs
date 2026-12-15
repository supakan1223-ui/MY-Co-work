// Three.js Polyfork GLB Loader, Skeleton-Safe Cloning, Deterministic Bone Acting & Cartoon Accessories
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js'
import { stylizeGlbToToon } from './toon-shader.mjs'

// Facing overrides so rotationY = 0 always faces +Z toward camera
const MODEL_YAW_OFFSET = {
  'cat-option-b-base': 0,
  'lounging-cat-a35803': -0.25,
  'dog-base': 0,
  'leading-man-d3366a': 0,
  'slim-knight-base': 0,
  'lounge-sofa-c34b3e': 0,
  'armchair-980c7c': 0,
  'gilded-throne-chair-95cc12': 0,
  'crown-a4a427': 0,
  'silver-cloche-platter-25dd3e': 0,
  'wool-rug-ab2bd1': 0,
  'alcove-bookcase-83894d': 0,
  'flat-screen-television-97b1f3': 0,
  'cat-food-bowl-584f56': 0,
  'street-oil-lamp-d246ea': 0,
  'scribe-s-writing-table-968322': 0,
}

export async function preloadModels(modelIds, basePath = '/assets/models') {
  const loader = new GLTFLoader()
  const uniqueIds = [...new Set(modelIds.filter(Boolean))]
  const cache = new Map()
  await Promise.all(
    uniqueIds.map(
      (id) =>
        new Promise((resolve, reject) => {
          loader.load(
            `${basePath}/${encodeURIComponent(id)}.glb`,
            (gltf) => {
              cache.set(id, gltf)
              resolve()
            },
            undefined,
            (err) => reject(new Error(`Failed loading GLB ${id}: ${err?.message || err}`)),
          )
        }),
    ),
  )
  return cache
}

function makePieEyeTexture(mood = 'smug') {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 128
  const ctx = c.getContext('2d')
  ctx.clearRect(0, 0, 128, 128)

  // Cream sclera oval
  ctx.fillStyle = mood === 'glow' ? '#A8F0FF' : '#FFFDF4'
  ctx.strokeStyle = '#140E0C'
  ctx.lineWidth = 10
  ctx.beginPath()
  ctx.ellipse(64, 64, 48, 54, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()

  if (mood === 'glow') {
    const rg = ctx.createRadialGradient(64, 64, 4, 64, 64, 42)
    rg.addColorStop(0, '#FFFFFF')
    rg.addColorStop(1, '#58D6FF')
    ctx.fillStyle = rg
    ctx.beginPath()
    ctx.ellipse(64, 64, 34, 40, 0, 0, Math.PI * 2)
    ctx.fill()
  } else {
    // Classic 1930s Cuphead pie-cut pupil
    ctx.fillStyle = '#140E0C'
    ctx.beginPath()
    ctx.moveTo(64, 64)
    ctx.arc(64, 64, 24, 0.25, Math.PI * 2 - 0.55)
    ctx.closePath()
    ctx.fill()
  }

  // Heavy half-lidded Garfield eyelid for smug/sleepy mood
  if (mood === 'smug' || mood === 'sleepy') {
    ctx.fillStyle = '#EE8830'
    ctx.beginPath()
    ctx.ellipse(64, 34, 48, 28, 0, Math.PI, Math.PI * 2)
    ctx.lineTo(112, 54)
    ctx.lineTo(16, 54)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = '#140E0C'
    ctx.lineWidth = 9
    ctx.beginPath()
    ctx.moveTo(16, 54)
    ctx.lineTo(112, 54)
    ctx.stroke()
  }

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function createGlassesMesh(inkColor = 0x161110, monocleOnly = false) {
  const g = new THREE.Group()
  const rimMat = new THREE.MeshToonMaterial({ color: monocleOnly ? 0xe5b226 : inkColor })
  const glassMat = new THREE.MeshBasicMaterial({
    color: 0xbef2ff,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
  })

  const makeLens = (x) => {
    const lg = new THREE.Group()
    lg.position.set(x, 0, 0)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.007, 10, 24), rimMat)
    const pane = new THREE.Mesh(new THREE.CircleGeometry(0.043, 20), glassMat)
    lg.add(ring, pane)
    return lg
  }

  if (monocleOnly) {
    const lens = makeLens(0.048)
    g.add(lens)
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0028, 0.16, 6), rimMat)
    chain.position.set(0.095, -0.08, -0.015)
    chain.rotation.z = 0.2
    g.add(chain)
  } else {
    g.add(makeLens(-0.052), makeLens(0.052))
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.009, 0.009), rimMat)
    g.add(bridge)
  }
  return g
}

function createCloakMesh(gradientMap) {
  const g = new THREE.Group()
  const outerMat = new THREE.MeshToonMaterial({
    color: 0x161e36,
    gradientMap,
    side: THREE.DoubleSide,
  })
  const trimMat = new THREE.MeshToonMaterial({
    color: 0x52c8f2,
    emissive: 0x1b668c,
    emissiveIntensity: 0.4,
    gradientMap,
    side: THREE.DoubleSide,
  })
  const inkMat = new THREE.MeshBasicMaterial({ color: 0x05070e, side: THREE.BackSide })

  // Back-draped cape flowing behind the shoulders (-Z) so it never blocks face/chest or actors behind
  const capeGeo = new THREE.CylinderGeometry(0.14, 0.30, 0.56, 14, 1, true, Math.PI * 0.6, Math.PI * 0.8)
  const cape = new THREE.Mesh(capeGeo, outerMat)
  cape.position.set(0, -0.22, -0.10)
  cape.castShadow = true
  const capeOutline = new THREE.Mesh(capeGeo, inkMat)
  capeOutline.position.copy(cape.position)
  capeOutline.scale.setScalar(1.03)

  const collarGeo = new THREE.TorusGeometry(0.15, 0.024, 10, 22, Math.PI * 1.15)
  const collar = new THREE.Mesh(collarGeo, trimMat)
  collar.rotation.set(Math.PI * 0.5, 0, Math.PI * 0.42)
  collar.position.set(0, 0.04, -0.04)

  g.add(cape, capeOutline, collar)
  return g
}

// Spawn a normalized, ground-aligned, toon-styled GLB model
export function spawnModel(modelCache, id, {
  height = 1.0,
  position = [0, 0, 0],
  rotationY = 0,
  gradientMap,
  boilUniform,
  inkColor = 0x161110,
  worldInkWidth = 0.007,
  overrideMap = null,
  tintColor = null,
  emissive = null,
  outline = true,
  isTabbyCat = false,
} = {}) {
  const gltf = modelCache.get(id)
  if (!gltf) throw new Error(`Model not preloaded: ${id}`)

  const clonedScene = SkeletonUtils.clone(gltf.scene)
  clonedScene.updateMatrixWorld(true)

  const rawBox = new THREE.Box3().setFromObject(clonedScene)
  const rawSize = new THREE.Vector3()
  const rawCenter = new THREE.Vector3()
  rawBox.getSize(rawSize)
  rawBox.getCenter(rawCenter)

  const uniformScale = height / Math.max(0.01, rawSize.y)
  clonedScene.scale.multiplyScalar(uniformScale)
  clonedScene.updateMatrixWorld(true)

  const scaledBox = new THREE.Box3().setFromObject(clonedScene)
  const scaledCenter = new THREE.Vector3()
  scaledBox.getCenter(scaledCenter)
  clonedScene.position.x -= scaledCenter.x
  clonedScene.position.z -= scaledCenter.z
  clonedScene.position.y -= scaledBox.min.y

  stylizeGlbToToon(clonedScene, {
    gradientMap,
    boilUniform,
    inkColor,
    worldInkWidth,
    rootScale: uniformScale,
    overrideMap,
    tintColor,
    emissive,
    outline,
    isTabbyCat,
  })

  const orientGroup = new THREE.Group()
  orientGroup.rotation.y = MODEL_YAW_OFFSET[id] ?? 0
  orientGroup.add(clonedScene)

  const outerGroup = new THREE.Group()
  outerGroup.position.set(position[0] || 0, position[1] || 0, position[2] || 0)
  outerGroup.rotation.y = rotationY
  outerGroup.add(orientGroup)
  outerGroup.updateMatrixWorld(true)

  // Map named skeleton bones and store deterministic rest transforms
  const bones = {}
  const restBoneRot = {}
  const restBonePos = {}
  clonedScene.traverse((obj) => {
    if (obj.isBone && obj.name) {
      bones[obj.name] = obj
      restBoneRot[obj.name] = obj.rotation.clone()
      restBonePos[obj.name] = obj.position.clone()
    }
  })

  // Create scale-independent mounts that follow Head / Chest in outerGroup meters
  const outerInv = new THREE.Matrix4().copy(outerGroup.matrixWorld).invert()
  const headBone = bones.Head || bones.head || null
  const chestBone = bones.Chest || bones.Spine2 || bones.Spine || null

  const restHeadQuatInv = new THREE.Quaternion()
  const headMount = new THREE.Group()
  headMount.name = 'headAccessoryMount'
  if (headBone) {
    const m = new THREE.Matrix4().multiplyMatrices(outerInv, headBone.matrixWorld)
    const p = new THREE.Vector3()
    const q = new THREE.Quaternion()
    const s = new THREE.Vector3()
    m.decompose(p, q, s)
    headMount.position.copy(p)
    restHeadQuatInv.copy(q).invert()
  } else {
    headMount.position.set(0, height * 0.78, 0)
  }
  outerGroup.add(headMount)

  const restChestQuatInv = new THREE.Quaternion()
  const chestMount = new THREE.Group()
  chestMount.name = 'chestAccessoryMount'
  if (chestBone) {
    const m = new THREE.Matrix4().multiplyMatrices(outerInv, chestBone.matrixWorld)
    const p = new THREE.Vector3()
    const q = new THREE.Quaternion()
    const s = new THREE.Vector3()
    m.decompose(p, q, s)
    chestMount.position.copy(p)
    restChestQuatInv.copy(q).invert()
  } else {
    chestMount.position.set(0, height * 0.52, 0)
  }
  outerGroup.add(chestMount)

  // AnimationMixer: prefer Lounge/Idle clip over Walk/Run so static/acting shots stay planted
  let mixer = null
  let chosenClip = null
  if (gltf.animations && gltf.animations.length > 0) {
    chosenClip =
      gltf.animations.find((a) => /lounge/i.test(a.name)) ||
      gltf.animations.find((a) => /idle/i.test(a.name)) ||
      gltf.animations[0]
    mixer = new THREE.AnimationMixer(clonedScene)
    const clipAction = mixer.clipAction(chosenClip)
    clipAction.play()
  }

  return {
    id,
    group: outerGroup,
    orientGroup,
    clonedScene,
    height,
    bones,
    restBoneRot,
    restBonePos,
    headBone,
    chestBone,
    restHeadQuatInv,
    restChestQuatInv,
    headMount,
    chestMount,
    mixer,
    clip: chosenClip,
  }
}

export function attachActorAccessories(actorObj, spec, modelCache, { gradientMap, boilUniform } = {}) {
  const { headMount, chestMount, height } = actorObj
  const isQuadrupedCat = actorObj.id.includes('cat')
  // Tuned front-of-face offsets matched directly to Polyfork cat & humanoid head bounds
  const faceZ = isQuadrupedCat ? height * 0.145 : height * 0.10
  const faceY = isQuadrupedCat ? height * -0.035 : height * 0.03

  if (spec.accessory === 'monocle' || spec.accessory === 'glasses') {
    const g = createGlassesMesh(0x161110, spec.accessory === 'monocle')
    g.position.set(0, faceY, faceZ)
    g.scale.setScalar(isQuadrupedCat ? height * 1.05 : height * 0.56)
    headMount.add(g)
  }

  if (spec.accessory === 'crown' && modelCache.has('crown-a4a427')) {
    const crown = spawnModel(modelCache, 'crown-a4a427', {
      height: height * 0.20,
      position: [0, height * 0.085, height * 0.03],
      gradientMap,
      boilUniform,
      tintColor: 0xffd54a,
      worldInkWidth: 0.005,
    })
    headMount.add(crown.group)
  }

  if (spec.cloak) {
    const cloak = createCloakMesh(gradientMap)
    cloak.scale.setScalar(height * 0.85)
    chestMount.add(cloak)
  }

  if (spec.glowEyes) {
    // Small glowing cyan eye-glint orbs aligned directly over the cat's irises
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x8de8ff })
    const eyeGeo = new THREE.SphereGeometry(height * 0.014, 10, 8)
    const eyeL = new THREE.Mesh(eyeGeo, glowMat)
    const eyeR = new THREE.Mesh(eyeGeo, glowMat)
    eyeL.position.set(-height * 0.048, faceY - height * 0.008, faceZ - height * 0.004)
    eyeR.position.set(height * 0.048, faceY - height * 0.008, faceZ - height * 0.004)
    headMount.add(eyeL, eyeR)
  }
}

function syncMountsToBones(actorObj) {
  const { group, headBone, chestBone, headMount, chestMount, restHeadQuatInv, restChestQuatInv } = actorObj
  group.updateMatrixWorld(true)
  const outerInv = new THREE.Matrix4().copy(group.matrixWorld).invert()
  const p = new THREE.Vector3()
  const q = new THREE.Quaternion()
  const s = new THREE.Vector3()
  if (headBone) {
    const m = new THREE.Matrix4().multiplyMatrices(outerInv, headBone.matrixWorld)
    m.decompose(p, q, s)
    headMount.position.copy(p)
    headMount.quaternion.copy(q).multiply(restHeadQuatInv)
  }
  if (chestBone) {
    const m = new THREE.Matrix4().multiplyMatrices(outerInv, chestBone.matrixWorld)
    m.decompose(p, q, s)
    chestMount.position.copy(p)
    chestMount.quaternion.copy(q).multiply(restChestQuatInv)
  }
}

// Deterministic acting & lip-sync at any random-access timestamp t
export function poseActor3d(actorObj, spec, t, mouthLevel = 0) {
  const { bones, restBoneRot, orientGroup, mixer, clip } = actorObj
  const baseScale = spec.scale ?? 1
  const flip = spec.flip ?? 1
  const action = spec.action || 'idle-bounce'
  const speaks = spec.speaks ?? false
  const phase = (spec.phase || 0) + t * 3.4

  // 1. Reset every bone cleanly to rest pose so seeking is 100% deterministic
  for (const [name, bone] of Object.entries(bones)) {
    if (restBoneRot[name]) bone.rotation.copy(restBoneRot[name])
  }

  // Advance authored AnimationClip deterministically if present (e.g. lounging-cat)
  if (mixer && clip) {
    const dur = Math.max(0.1, clip.duration || 1)
    mixer.setTime((t * 0.65) % dur)
  }

  // 2. Rubber-hose squash & stretch breathing
  const breath = Math.sin(phase) * 0.022
  orientGroup.scale.set(
    flip * baseScale * (1 - breath * 0.45),
    baseScale * (1 + breath),
    baseScale * (1 - breath * 0.45),
  )

  // 3. Action-specific bone acting
  const head = bones.Head
  const neck = bones.Neck
  const spine = bones.Spine || bones.Spine1
  const chest = bones.Chest || bones.Spine2
  const jaw = bones.Jaw
  const tail = bones.Tail
  const tailTip = bones.TailTip
  const leftEar = bones.LeftEar
  const rightEar = bones.RightEar
  const lArm = bones.LeftArm
  const rArm = bones.RightArm
  const lFore = bones.LeftForeArm
  const rFore = bones.RightForeArm

  const lookYaw = spec.lookAt === 'left' ? -0.35 : spec.lookAt === 'right' ? 0.35 : spec.lookAt === 'shifty' ? Math.sin(t * 2.3) * 0.25 : 0
  if (head) {
    head.rotation.y += lookYaw + Math.sin(t * 1.9) * 0.06
    head.rotation.z += Math.sin(t * 2.5) * 0.05
    if (action === 'smug-lean') {
      head.rotation.x -= 0.08
      head.rotation.z += 0.14
    } else if (action === 'sleeping-fake') {
      head.rotation.x += 0.18 + Math.sin(t * 2.2) * 0.05
    } else if (action === 'scheming-rub') {
      head.rotation.x += 0.1
      head.rotation.z -= 0.12
    } else if (action === 'shocked-jump') {
      head.rotation.x -= 0.16
    }
  }
  if (neck) {
    neck.rotation.y += lookYaw * 0.45
  }
  if (spine) {
    spine.rotation.x += Math.sin(t * 2.6) * 0.05
  }
  if (chest) {
    chest.rotation.x += Math.sin(t * 2.6 + 0.4) * 0.04
  }

  // Lip-sync Jaw & speaking head bob
  if (jaw && speaks) {
    jaw.rotation.x += (mouthLevel / 3) * 0.34
  }
  if (head && speaks && mouthLevel > 0) {
    head.rotation.x += Math.sin(t * 18) * 0.04 * (mouthLevel / 3)
  }

  // Cat / Dog tail & ear liveliness
  if (tail) tail.rotation.z += Math.sin(t * 4.2) * 0.28
  if (tailTip) tailTip.rotation.z += Math.sin(t * 4.2 - 0.8) * 0.35
  if (leftEar) leftEar.rotation.x += Math.sin(t * 6.1) * 0.08
  if (rightEar) rightEar.rotation.x += Math.cos(t * 5.7) * 0.08

  // Human / Knight arm gestures
  if (lArm && rArm) {
    if (action === 'panic-wave') {
      lArm.rotation.z -= 0.65 + Math.sin(t * 11) * 0.38
      rArm.rotation.z += 0.65 + Math.cos(t * 11) * 0.38
      if (lFore) lFore.rotation.y -= 0.65
      if (rFore) rFore.rotation.y += 0.65
    } else if (action === 'shocked-jump') {
      lArm.rotation.z -= 0.85
      rArm.rotation.z += 0.85
      orientGroup.position.y = Math.abs(Math.sin(t * 6.5)) * 0.12
    } else {
      lArm.rotation.z += Math.sin(t * 2.4) * 0.06
      rArm.rotation.z -= Math.sin(t * 2.4) * 0.06
      orientGroup.position.y = 0
    }
  } else if (action === 'shocked-jump') {
    orientGroup.position.y = Math.abs(Math.sin(t * 6)) * 0.08
  } else {
    orientGroup.position.y = 0
  }

  syncMountsToBones(actorObj)
}
