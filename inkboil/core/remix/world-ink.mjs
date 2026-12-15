// Profile-Aware Screen-Space World InkPass + Thin-Lens Vogel DoF + Highlight Bloom + Color Grade
// Scales shader taps, AA, and render-target precision automatically between Mobile (llvmpipe) and PC/PC-Ultra GPUs
import * as THREE from 'three'

export const NOINK = 3 // Layer excluded from World InkPass (2D cards, sky, sunbeams, rain)

const PACK_GLSL = /* glsl */ `
vec2 packDepth16(float d) {
  float c = clamp(d, 0.0, 0.99999);
  float hi = floor(c * 255.0) / 255.0;
  float lo = fract(c * 255.0);
  return vec2(hi, lo);
}
float unpackDepth16(vec2 rg) {
  return rg.x + rg.y / 255.0;
}
`

const FULLSCREEN_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

function createWorldNormalDepthMat(maxDepth = 50) {
  return new THREE.ShaderMaterial({
    uniforms: { uMaxDepth: { value: maxDepth } },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying float vLinZ;
      uniform float uMaxDepth;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vLinZ = -mv.z / uMaxDepth;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      ${PACK_GLSL}
      varying vec3 vN;
      varying float vLinZ;
      void main() {
        vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
        gl_FragColor = vec4(n.x * 0.5 + 0.5, n.y * 0.5 + 0.5, packDepth16(vLinZ));
      }
    `,
    side: THREE.DoubleSide,
  })
}

function createCutoutDepthMat(maxDepth = 50) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMaxDepth: { value: maxDepth },
      tCut: { value: null },
      uCut: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vLinZ;
      uniform float uMaxDepth;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vLinZ = -mv.z / uMaxDepth;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      ${PACK_GLSL}
      uniform sampler2D tCut;
      uniform float uCut;
      varying vec2 vUv;
      varying float vLinZ;
      void main() {
        if (uCut > 0.0 && texture2D(tCut, vUv).a < uCut) discard;
        gl_FragColor = vec4(packDepth16(vLinZ), uCut > 0.0 ? 1.0 : 0.0, 1.0);
      }
    `,
    side: THREE.DoubleSide,
  })
}

function createInkCompositeMat({ inkSteps = 4, inkAA = 'cross5' } = {}) {
  const useTent9 = inkAA === 'tent9' ? 1 : 0
  return new THREE.ShaderMaterial({
    uniforms: {
      tBeauty: { value: null },
      tWorld: { value: null },
      tMainDepth: { value: null },
      uTexel: { value: new THREE.Vector2(1 / 1080, 1 / 1920) },
      uMaxDepth: { value: 50.0 },
      uInkColor: { value: new THREE.Color('#160E12') },
      uFogColor: { value: new THREE.Color('#E7D1B2') },
      uStrength: { value: 0.94 },
      uBoil: { value: 0.0 },
      uPxScale: { value: 1.0 },
    },
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: /* glsl */ `
      #define INK_STEPS ${inkSteps}
      #define USE_TENT9 ${useTent9}
      ${PACK_GLSL}
      uniform sampler2D tBeauty;
      uniform sampler2D tWorld;
      uniform sampler2D tMainDepth;
      uniform vec2 uTexel;
      uniform float uMaxDepth;
      uniform vec3 uInkColor;
      uniform vec3 uFogColor;
      uniform float uStrength;
      uniform float uBoil;
      uniform float uPxScale;
      varying vec2 vUv;

      float worldZ(vec2 uv) {
        return unpackDepth16(texture2D(tWorld, uv).ba) * uMaxDepth;
      }
      float mainZ(vec2 uv) {
        return unpackDepth16(texture2D(tMainDepth, uv).rg) * uMaxDepth;
      }
      vec3 worldN(vec2 uv) {
        vec2 g = texture2D(tWorld, uv).rg * 2.0 - 1.0;
        float nz = sqrt(max(0.0, 1.0 - dot(g, g)));
        return normalize(vec3(g, nz));
      }

      float rawEdge(vec2 uv) {
        float wz = worldZ(uv);
        float mz = mainZ(uv);
        if (wz > uMaxDepth * 0.95 || mz + 0.06 < wz) return 0.0;

        vec3 n0 = worldN(uv);
        float invZ0 = 1.0 / max(wz, 0.15);
        float wSil = mix(3.6, 1.8, clamp((wz - 3.0) / 26.0, 0.0, 1.0)) * uPxScale;
        float wCrease = wSil * 0.72;
        float jit = 0.08 * sin(uv.y * 42.0 + uBoil * 2.3) + 0.06 * cos(uv.x * 36.0 + uBoil * 3.1);

        float edgeMax = 0.0;
        vec2 dirs[4];
        dirs[0] = vec2(1.0, 0.0);
        dirs[1] = vec2(0.0, 1.0);
        dirs[2] = vec2(0.7071, 0.7071);
        dirs[3] = vec2(-0.7071, 0.7071);

        for (int a = 0; a < 4; a++) {
          for (int stepIdx = 1; stepIdx <= INK_STEPS; stepIdx++) {
            float d = float(stepIdx) * 1.15 + jit;
            if (d > max(wSil, wCrease) + 0.6) continue;
            vec2 off = dirs[a] * d * uTexel;
            float zp = worldZ(uv + off);
            float zm = worldZ(uv - off);

            float d2 = (1.0 / max(zp, 0.15) + 1.0 / max(zm, 0.15) - 2.0 * invZ0) / invZ0;
            float jump = smoothstep(0.014, 0.045, max(-d2, max(0.0, (zp - wz) / max(wz, 0.5)) * 0.5 + max(0.0, (zm - wz) / max(wz, 0.5)) * 0.5));
            float nearOnly = step(wz + 0.02, max(zp, zm));
            float silCov = clamp(wSil + 0.5 - d, 0.0, 1.0);
            edgeMax = max(edgeMax, jump * nearOnly * silCov);

            if (d <= wCrease + 0.5) {
              vec3 np = worldN(uv + off);
              float sameSurface = 1.0 - smoothstep(0.03, 0.08, abs(zp - wz) / max(wz, 0.5));
              float ndn = dot(n0, np);
              float crease = (1.0 - smoothstep(0.62, 0.80, ndn)) * sameSurface;
              float creaseCov = clamp(wCrease + 0.45 - d, 0.0, 1.0);
              edgeMax = max(edgeMax, crease * creaseCov * 0.78);
            }
          }
        }
        return clamp(edgeMax, 0.0, 1.0);
      }

      void main() {
        vec4 col = texture2D(tBeauty, vUv);
        #if USE_TENT9 == 1
          float e = rawEdge(vUv) * 0.25
            + (rawEdge(vUv + vec2(uTexel.x, 0.0)) + rawEdge(vUv - vec2(uTexel.x, 0.0))
              + rawEdge(vUv + vec2(0.0, uTexel.y)) + rawEdge(vUv - vec2(0.0, uTexel.y))) * 0.125
            + (rawEdge(vUv + vec2(uTexel.x, uTexel.y)) + rawEdge(vUv + vec2(-uTexel.x, uTexel.y))
              + rawEdge(vUv + vec2(uTexel.x, -uTexel.y)) + rawEdge(vUv - vec2(uTexel.x, uTexel.y))) * 0.0625;
        #else
          float e = rawEdge(vUv) * 0.4
            + rawEdge(vUv + vec2(uTexel.x, 0.0)) * 0.15
            + rawEdge(vUv - vec2(uTexel.x, 0.0)) * 0.15
            + rawEdge(vUv + vec2(0.0, uTexel.y)) * 0.15
            + rawEdge(vUv - vec2(0.0, uTexel.y)) * 0.15;
        #endif

        float wz = worldZ(vUv);
        float fogMix = smoothstep(14.0, 42.0, wz) * 0.42;
        vec3 inkCol = mix(uInkColor, uFogColor, fogMix);

        vec3 colDisp = pow(max(col.rgb, 0.0), vec3(1.0 / 2.2));
        vec3 outDisp = mix(colDisp, inkCol, clamp(e * uStrength, 0.0, 1.0));
        gl_FragColor = vec4(pow(max(outDisp, 0.0), vec3(2.2)), col.a);
      }
    `,
  })
}

function createPostMat({ dofTaps = 16, bloomTaps = 12 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      tInked: { value: null },
      tMainDepth: { value: null },
      uTexel: { value: new THREE.Vector2(1 / 1080, 1 / 1920) },
      uMaxDepth: { value: 50.0 },
      uFocusDist: { value: 4.5 },
      uDofStrength: { value: 5.5 },
      uBloomStrength: { value: 0.36 },
      uDarkMood: { value: 0.0 },
    },
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: /* glsl */ `
      #define DOF_TAPS ${dofTaps}
      #define BLOOM_TAPS ${bloomTaps}
      ${PACK_GLSL}
      uniform sampler2D tInked;
      uniform sampler2D tMainDepth;
      uniform vec2 uTexel;
      uniform float uMaxDepth;
      uniform float uFocusDist;
      uniform float uDofStrength;
      uniform float uBloomStrength;
      uniform float uDarkMood;
      varying vec2 vUv;

      float depthAt(vec2 uv) {
        return unpackDepth16(texture2D(tMainDepth, uv).rg) * uMaxDepth;
      }

      float cocRadius(float d) {
        float diff = (d - uFocusDist) / max(d, 0.8);
        float signedCoc = diff < 0.0 ? diff * 1.4 : diff * 0.85;
        return clamp(abs(signedCoc) * uDofStrength, 0.0, 7.5);
      }

      void main() {
        float d0 = depthAt(vUv);
        float R0 = cocRadius(d0);
        vec3 center = texture2D(tInked, vUv).rgb;

        vec3 dofAccum = center;
        float wAccum = 1.0;
        if (R0 > 0.35) {
          const float GOLDEN = 2.39996323;
          for (int i = 0; i < DOF_TAPS; i++) {
            float fi = float(i);
            float rad = sqrt((fi + 0.5) / float(DOF_TAPS)) * R0;
            float ang = fi * GOLDEN;
            vec2 offUv = clamp(vUv + vec2(cos(ang), sin(ang)) * rad * uTexel, 0.002, 0.998);
            float ds = depthAt(offUv);
            float Rs = cocRadius(ds);
            float allow = (ds < d0) ? 1.0 : clamp(Rs / max(R0, 0.01), 0.15, 1.0);
            dofAccum += texture2D(tInked, offUv).rgb * allow;
            wAccum += allow;
          }
        }
        vec3 baseCol = dofAccum / wAccum;

        vec3 bloom = vec3(0.0);
        const float GOLDEN_B = 2.39996323;
        for (int b = 0; b < BLOOM_TAPS; b++) {
          float fb = float(b);
          float r = (1.5 + fb * (17.0 / float(BLOOM_TAPS)));
          float a = fb * GOLDEN_B;
          vec2 bUv = clamp(vUv + vec2(cos(a), sin(a)) * r * uTexel * 2.2, 0.002, 0.998);
          vec3 s = texture2D(tInked, bUv).rgb;
          float lum = dot(s, vec3(0.2126, 0.7152, 0.0722));
          float w = smoothstep(0.72, 1.08, lum);
          bloom += s * w;
        }
        bloom /= float(BLOOM_TAPS);
        vec3 combined = baseCol + bloom * uBloomStrength;

        vec3 disp = pow(max(combined, 0.0), vec3(1.0 / 2.2));
        disp = mix(disp, smoothstep(0.0, 1.0, disp), 0.24);
        float lumD = dot(disp, vec3(0.2126, 0.7152, 0.0722));
        vec3 tint = mix(vec3(1.03, 1.00, 0.95), vec3(0.92, 0.98, 1.08), uDarkMood);
        disp *= mix(tint, vec3(1.0), smoothstep(0.15, 0.8, lumD));

        vec2 vc = (vUv - 0.5) * vec2(1.0, 1.15);
        float vig = 1.0 - smoothstep(0.45, 0.98, length(vc)) * mix(0.26, 0.42, uDarkMood);
        disp *= vig;

        gl_FragColor = vec4(clamp(disp, 0.0, 1.0), 1.0);
      }
    `,
  })
}

export class RemixComposer {
  constructor(renderer, width, height, maxDepth = 50, quality = {}) {
    this.renderer = renderer
    this.width = width
    this.height = height
    this.maxDepth = maxDepth
    this.quality = quality

    const useHalf = Boolean(quality.halfFloat) && renderer.extensions?.has('EXT_color_buffer_half_float')
    const beautyType = useHalf ? THREE.HalfFloatType : THREE.UnsignedByteType

    const beautyOpts = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: beautyType,
      depthBuffer: true,
    }
    const nearestOpts = {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
    }

    this.beautyRT = new THREE.WebGLRenderTarget(width, height, beautyOpts)
    this.worldRT = new THREE.WebGLRenderTarget(width, height, nearestOpts)
    this.mainDepthRT = new THREE.WebGLRenderTarget(width, height, nearestOpts)
    this.inkedRT = new THREE.WebGLRenderTarget(width, height, beautyOpts)

    this.worldNormalDepthMat = createWorldNormalDepthMat(maxDepth)
    this.cutoutDepthMat = createCutoutDepthMat(maxDepth)
    this.inkMat = createInkCompositeMat({
      inkSteps: quality.inkSteps || 4,
      inkAA: quality.inkAA || 'cross5',
    })
    this.postMat = createPostMat({
      dofTaps: quality.dofTaps || 12,
      bloomTaps: quality.bloomTaps || 8,
    })

    this.inkMat.uniforms.tBeauty.value = this.beautyRT.texture
    this.inkMat.uniforms.tWorld.value = this.worldRT.texture
    this.inkMat.uniforms.tMainDepth.value = this.mainDepthRT.texture
    this.inkMat.uniforms.uTexel.value.set(1 / width, 1 / height)
    this.inkMat.uniforms.uMaxDepth.value = maxDepth
    this.inkMat.uniforms.uPxScale.value = height / 1920

    this.postMat.uniforms.tInked.value = this.inkedRT.texture
    this.postMat.uniforms.tMainDepth.value = this.mainDepthRT.texture
    this.postMat.uniforms.uTexel.value.set(1 / width, 1 / height)
    this.postMat.uniforms.uMaxDepth.value = maxDepth

    this.quadGeo = new THREE.PlaneGeometry(2, 2)
    this.fsScene = new THREE.Scene()
    this.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    this.fsMesh = new THREE.Mesh(this.quadGeo, this.inkMat)
    this.fsScene.add(this.fsMesh)
  }

  render(scene, camera, opts = {}) {
    const r = this.renderer
    const {
      boil = 0,
      focusDist = 4.6,
      dofStrength = 5.2,
      bloomStrength = 0.34,
      inkColor = '#160E12',
      fogColor = '#E7D1B2',
      inkStrength = 0.94,
      darkMood = false,
    } = opts

    this.inkMat.uniforms.uBoil.value = boil
    this.inkMat.uniforms.uInkColor.value.set(inkColor)
    this.inkMat.uniforms.uFogColor.value.set(fogColor)
    this.inkMat.uniforms.uStrength.value = inkStrength

    this.postMat.uniforms.uFocusDist.value = focusDist
    this.postMat.uniforms.uDofStrength.value = dofStrength
    this.postMat.uniforms.uBloomStrength.value = bloomStrength
    this.postMat.uniforms.uDarkMood.value = darkMood ? 1.0 : 0.0

    const prevBg = scene.background
    const prevFog = scene.fog
    const prevLayerMask = camera.layers.mask

    camera.layers.enable(0)
    camera.layers.enable(NOINK)
    r.setRenderTarget(this.beautyRT)
    r.clear()
    r.render(scene, camera)

    camera.layers.set(0)
    scene.background = null
    scene.fog = null
    scene.overrideMaterial = this.worldNormalDepthMat
    r.setRenderTarget(this.worldRT)
    r.setClearColor(0x8080ff, 1)
    r.clear()
    r.render(scene, camera)

    const hiddenForDepth = []
    scene.traverse((obj) => {
      if (obj.visible && obj.userData?.skipDepth) {
        obj.visible = false
        hiddenForDepth.push(obj)
      }
    })

    const savedOnBefore = []
    scene.traverse((obj) => {
      if ((obj.isMesh || obj.isInstancedMesh) && obj.material && !Array.isArray(obj.material)) {
        const m = obj.material
        savedOnBefore.push([obj, obj.onBeforeRender])
        if (m.alphaTest > 0 && m.map) {
          obj.onBeforeRender = () => {
            this.cutoutDepthMat.uniforms.tCut.value = m.map
            this.cutoutDepthMat.uniforms.uCut.value = m.alphaTest
          }
        } else {
          obj.onBeforeRender = () => {
            this.cutoutDepthMat.uniforms.tCut.value = null
            this.cutoutDepthMat.uniforms.uCut.value = 0.0
          }
        }
      }
    })

    camera.layers.enable(0)
    camera.layers.enable(NOINK)
    scene.overrideMaterial = this.cutoutDepthMat
    r.setRenderTarget(this.mainDepthRT)
    r.setClearColor(0xffffff, 1)
    r.clear()
    r.render(scene, camera)

    scene.overrideMaterial = null
    scene.background = prevBg
    scene.fog = prevFog
    camera.layers.mask = prevLayerMask
    for (const obj of hiddenForDepth) obj.visible = true
    for (const [obj, fn] of savedOnBefore) obj.onBeforeRender = fn

    this.fsMesh.material = this.inkMat
    r.setRenderTarget(this.inkedRT)
    r.render(this.fsScene, this.fsCam)

    this.fsMesh.material = this.postMat
    r.setRenderTarget(null)
    r.render(this.fsScene, this.fsCam)
  }

  dispose() {
    this.beautyRT.dispose()
    this.worldRT.dispose()
    this.mainDepthRT.dispose()
    this.inkedRT.dispose()
    this.quadGeo.dispose()
  }
}
