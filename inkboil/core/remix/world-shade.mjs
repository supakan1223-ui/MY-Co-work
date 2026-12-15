// Unified Stylized Two-Tone World Lighting & Lit 2D Character Card Shading
// Adapted and fused from claude-animated-shorts (shade.ts, cardshade.ts, lights.ts) for three@0.187.0
import * as THREE from 'three'

export const REMIX_LIGHTS = {
  'cuphead-day': {
    id: 'cuphead-day',
    dark: false,
    az: 66,
    el: 44,
    lit: [1.56, 1.44, 1.24],
    shade: [0.38, 0.32, 0.46],
    lift: [0.06, 0.05, 0.10],
    lambert: 0.36,
    sideK: 0.85,
    term: 0.22,
    bounce: [0.06, 0.03, 0.01],
    sat: 1.08,
    charTint: [1.0, 0.94, 0.88],
    charShade: 0.86,
    charGrad: 0.08,
    bodyGrad: 0.20,
    sideTint: [0.92, 0.90, 0.98],
    rimColor: [0.98, 0.62, 0.22],
    rimWarm: 1.0,
    sunCol: '#FFF1CE',
    sunI: 2.9,
    fog: '#E7D1B2',
    fogNear: 12,
    fogFar: 65,
    inkColor: '#1B110E',
    blobOpacity: 0.42,
  },
  'hollow-night': {
    id: 'hollow-night',
    dark: true,
    az: -52,
    el: 34,
    lit: [0.76, 0.96, 1.32],
    shade: [0.15, 0.19, 0.36],
    lift: [0.03, 0.05, 0.12],
    lambert: 0.34,
    sideK: 0.78,
    term: 0.26,
    bounce: [0.02, 0.05, 0.09],
    sat: 1.06,
    charTint: [0.88, 0.94, 1.06],
    charShade: 0.84,
    charGrad: 0.09,
    bodyGrad: 0.22,
    sideTint: [0.76, 0.84, 1.02],
    rimColor: [0.42, 0.84, 1.0],
    rimWarm: 0.85,
    sunCol: '#A8D8FF',
    sunI: 1.9,
    fog: '#101A36',
    fogNear: 9,
    fogFar: 42,
    inkColor: '#0A0D18',
    blobOpacity: 0.56,
  },
}

export const TONE = {
  uLitCol: { value: new THREE.Vector3(1.56, 1.44, 1.24) },
  uShadeCol: { value: new THREE.Vector3(0.38, 0.32, 0.46) },
  uShadeLift: { value: new THREE.Vector3(0.06, 0.05, 0.10) },
  uLambert: { value: 0.36 },
  uSideK: { value: 0.85 },
  uTerm: { value: 0.22 },
  uBounce: { value: new THREE.Vector3(0.06, 0.03, 0.01) },
  uSat: { value: 1.08 },
}

export const CHAR = {
  uCharTint: { value: new THREE.Vector3(1.0, 0.94, 0.88) },
  uCharShade: { value: 0.86 },
  uGrad: { value: 0.08 },
  uBodyGrad: { value: 0.20 },
  uSideTint: { value: new THREE.Vector3(0.92, 0.90, 0.98) },
  uRimColor: { value: new THREE.Vector3(0.98, 0.62, 0.22) },
  uRimWarm: { value: 1.0 },
  uGradK: { value: 4.5 },
  uGradKB: { value: 1.5 },
  uTintK: { value: 0.55 },
  uNorm: { value: 0.7 },
  uGain: { value: 1.04 },
  uPx: { value: 1.0 },
}

// Capture sun shadow visibility AND local point/spot light accumulation cleanly inside Three.js light loop
export const LFB = THREE.ShaderChunk.lights_fragment_begin
  .replace(
    '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )',
    'vec3 localLights = reflectedLight.directDiffuse;\n#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )',
  )
  .replace(
    'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]',
    'sunVis = ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]',
  )
  .replace(
    'vDirectionalShadowCoord[ i ] ) : 1.0;',
    'vDirectionalShadowCoord[ i ] ) : 1.0;\n\t\tdirectLight.color *= sunVis;',
  )

if (!LFB.includes('directLight.color *= sunVis') || !LFB.includes('vec3 localLights')) {
  throw new Error('world-shade.mjs: Three.js ShaderChunk.lights_fragment_begin signature mismatch')
}

const TWO_TONE_GLSL = /* glsl */ `
#if NUM_DIR_LIGHTS > 0
{
  vec3 sunV = directionalLights[ 0 ].direction;
  vec3 upV = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
  float ndl = max( dot( geometryNormal, sunV ), 0.0 );
  float sunTerm = sunVis * smoothstep( 0.0, uTerm, ndl );
  float skyK = mix( uSideK, 1.0, 0.5 + 0.5 * dot( geometryNormal, upV ) );
  vec3 lit = uLitCol * mix( 1.0, ndl, uLambert );
  float facing = max( dot( geometryNormal, geometryViewDir ), 0.0 );
  vec3 alb = max( mix( vec3( dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) ), diffuseColor.rgb, uSat ), 0.0 );
  reflectedLight.directDiffuse = alb * ( mix( uShadeCol, lit, sunTerm ) * skyK
    + uBounce * facing * clamp( 1.0 - dot( geometryNormal, upV ), 0.0, 1.0 ) * ( 1.0 - sunTerm ) )
    + uShadeLift * LIFT_K * ( 1.0 - sunTerm )
    + localLights * 0.92;
  reflectedLight.indirectDiffuse = vec3( 0.0 );
}
#endif
`

const TONE_DECL = `#include <common>
uniform vec3 uLitCol; uniform vec3 uShadeCol; uniform vec3 uShadeLift;
uniform float uLambert; uniform float uSideK; uniform float uTerm;
uniform vec3 uBounce; uniform float uSat;`

export function twoTone(mat, liftK = 1) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, TONE)
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `${TONE_DECL}\n#define LIFT_K ${liftK.toFixed(3)}`)
      .replace('#include <lights_fragment_begin>', `float sunVis = 1.0;\n${LFB}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${TWO_TONE_GLSL}`)
  }
  mat.customProgramCacheKey = () => `remixTwoTone_${liftK.toFixed(3)}`
  return mat
}

const CARD_GLSL = /* glsl */ `
vec3 tintK = mix( vec3( 1.0 ), uCharTint, uTintK );
tintK /= pow( max( dot( tintK, vec3( 0.2126, 0.7152, 0.0722 ) ), 0.2 ), uNorm );
vec3 outgoingLight = diffuseColor.rgb * tintK;
#if NUM_DIR_LIGHTS > 0
{
  vec3 sunV = directionalLights[ 0 ].direction;
  vec3 upV = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
  float side = sign( sunV.x + 1e-4 ) * smoothstep( 0.0, 0.35, abs( sunV.x ) );
  float head = smoothstep( 0.54, 0.62, vMapUv.y );
  float hw = mix( 0.20, 0.26, head );
  float uu = clamp( ( vMapUv.x - 0.5 ) / hw, -1.0, 1.0 ) * sign( dFdx( vMapUv.x ) + 1e-7 );
  float tSide = uu * side;
  float g = mix( uBodyGrad * uGradKB, min( uGrad * uGradK, 0.36 ), head );
  float dark = smoothstep( -0.15, 0.9, -tSide );
  vec3 sideK = mix( vec3( 1.0 ), uSideTint, dark * clamp( g / max( min( uGrad * uGradK, 0.36 ), 1e-3 ), 0.0, 1.5 ) * 0.55 );
  float top = 1.0 + 0.05 * clamp( ( vMapUv.y - 0.72 ) / 0.14, -1.0, 1.0 ) * clamp( dot( sunV, upV ) * 2.0, 0.0, 1.0 ) * head;
  float lift = 1.0 + 0.05 * smoothstep( 0.0, 0.9, tSide );
  outgoingLight *= mix( uCharShade, 1.0, sunVis ) * ( 1.0 - g * dark ) * sideK * top * lift * uGain;
  outgoingLight += diffuseColor.rgb * localLights * 0.38;
  #ifdef USE_MAP
  {
    float sl = length( sunV.xy );
    vec2 d2 = sunV.xy / max( sl, 1e-4 );
    vec2 duv = 2.4 * uPx * ( d2.x * dFdx( vMapUv ) + d2.y * dFdy( vMapUv ) );
    float edge = step( texture2D( map, vMapUv + duv ).a, 0.45 );
    vec4 cIn = texture2D( map, vMapUv - normalize( duv + vec2( 1e-9 ) ) * vec2( 0.024, 0.015 ) );
    float rimMask = step( 0.5, cIn.a ) * step( 0.08, max( cIn.r, max( cIn.g, cIn.b ) ) );
    float rim = uRimWarm * smoothstep( 0.08, 0.4, sl ) * edge * rimMask * mix( 0.65, 1.0, sunVis );
    outgoingLight += uRimColor * rim * 0.65;
  }
  #endif
}
#endif
outgoingLight += totalEmissiveRadiance;
`

const CARD_DECL = `#include <common>
uniform vec3 uCharTint; uniform float uCharShade; uniform float uGrad; uniform float uBodyGrad;
uniform vec3 uSideTint; uniform vec3 uRimColor; uniform float uRimWarm;
uniform float uGradK; uniform float uGradKB; uniform float uTintK; uniform float uNorm;
uniform float uGain; uniform float uPx;`

export function cardShade(mat) {
  mat.emissive.set(0x000000)
  mat.emissiveIntensity = 0
  mat.emissiveMap = null
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, CHAR)
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', CARD_DECL)
      .replace('#include <lights_fragment_begin>', `float sunVis = 1.0;\n${LFB}`)
      .replace('vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;', CARD_GLSL)
  }
  mat.customProgramCacheKey = () => 'remixCardShade_v1'
  return mat
}

// Soft multiplicative ground contact shadow blob beneath 2D character cards
export function blobMaterial(map, opacity = 0.85) {
  return new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    opacity,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    side: THREE.DoubleSide,
  })
}

export function applyLightingPreset(presetId, camera, sunLight) {
  const p = REMIX_LIGHTS[presetId] || REMIX_LIGHTS['cuphead-day']
  TONE.uLitCol.value.set(...p.lit)
  TONE.uShadeCol.value.set(...p.shade)
  TONE.uShadeLift.value.set(...p.lift)
  TONE.uLambert.value = p.lambert
  TONE.uSideK.value = p.sideK
  TONE.uTerm.value = p.term
  TONE.uBounce.value.set(...p.bounce)
  TONE.uSat.value = p.sat

  CHAR.uCharTint.value.set(...p.charTint)
  CHAR.uCharShade.value = p.charShade
  CHAR.uGrad.value = p.charGrad
  CHAR.uBodyGrad.value = p.bodyGrad
  CHAR.uSideTint.value.set(...p.sideTint)
  CHAR.uRimColor.value.set(...p.rimColor)
  CHAR.uRimWarm.value = p.rimWarm

  if (sunLight && camera) {
    const fwd = new THREE.Vector3()
    camera.getWorldDirection(fwd)
    fwd.y = 0
    if (fwd.lengthSq() < 1e-5) fwd.set(0, 0, -1)
    fwd.normalize()
    const azRad = THREE.MathUtils.degToRad(p.az)
    const elRad = THREE.MathUtils.degToRad(p.el)
    const dir = fwd.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -azRad)
    const dist = 14
    sunLight.position.set(
      dir.x * Math.cos(elRad) * dist,
      Math.sin(elRad) * dist,
      dir.z * Math.cos(elRad) * dist,
    )
    sunLight.color.set(p.sunCol)
    sunLight.intensity = p.sunI
  }
  return p
}
