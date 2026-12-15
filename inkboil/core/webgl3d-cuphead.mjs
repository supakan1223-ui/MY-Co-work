// 100% Pure-Code 3D WebGL2 Raymarched SDF + Cuphead Watercolor & Dip-Pen Ink Shader Engine
// Zero AI images, zero 2D Canvas drawing, zero external assets.

const QUAD_VS = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`

const RAYMARCH_FS = `#version 300 es
precision highp float;

in vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
uniform float uDuration;

layout(location = 0) out vec4 oBeauty;
layout(location = 1) out vec4 oGeom;

#define MAX_STEPS 96
#define MAX_DIST 28.0
#define SURF_DIST 0.0018

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm2(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * noise2(p);
    p = rot * p * 2.03;
    a *= 0.5;
  }
  return v;
}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float smax(float a, float b, float k) {
  return -smin(-a, -b, k);
}

vec2 uMin(vec2 a, vec2 b) {
  return (a.x < b.x) ? a : b;
}

vec2 uSmin(vec2 a, vec2 b, float k) {
  float h = clamp(0.5 + 0.5 * (b.x - a.x) / k, 0.0, 1.0);
  float d = mix(b.x, a.x, h) - k * h * (1.0 - h);
  return vec2(d, (a.x < b.x) ? a.y : b.y);
}

mat2 rot2(float a) {
  float s = sin(a), c = cos(a);
  return mat2(c, -s, s, c);
}

float sdCapsule(vec3 p, vec3 a, vec3 b, float r) {
  vec3 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

float sdRoundCone(vec3 p, vec3 a, vec3 b, float r1, float r2) {
  vec3 ba = b - a;
  float l2 = dot(ba, ba);
  float rr = r1 - r2;
  float a2 = l2 - rr * rr;
  float il2 = 1.0 / l2;
  vec3 pa = p - a;
  float y = dot(pa, ba);
  float z = y - l2;
  float x2 = dot(pa * l2 - ba * y, pa * l2 - ba * y);
  float y2 = y * y * l2;
  float z2 = z * z * l2;
  float k = sign(rr) * rr * rr * x2;
  if (sign(z) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2;
  if (sign(y) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1;
  return (sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}

float sdEllipsoid(vec3 p, vec3 r) {
  float k0 = length(p / r);
  float k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 1e-5);
}

float sdBox(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}

float sdTorus(vec3 p, vec2 t) {
  vec2 q = vec2(length(p.xz) - t.x, p.y);
  return length(q) - t.y;
}

float sdCurveLimb(vec3 p, vec3 a, vec3 m, vec3 b, float r1, float r2) {
  float d1 = sdRoundCone(p, a, m, r1, mix(r1, r2, 0.5));
  float d2 = sdRoundCone(p, m, b, mix(r1, r2, 0.5), r2);
  return smin(d1, d2, 0.055);
}

vec2 voronoi(vec2 x) {
  vec2 n = floor(x);
  vec2 f = fract(x);
  float md = 8.0;
  float id = 0.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = vec2(hash21(n + g), hash21(n + g + 17.3));
      vec2 r = g + (0.2 + 0.6 * o) - f;
      float d = dot(r, r);
      if (d < md) {
        md = d;
        id = hash21(n + g + 31.7);
      }
    }
  }
  return vec2(sqrt(md), id);
}

float pathCenterX(float z) {
  return sin(z * 0.42) * 0.45 - max(0.0, -z - 1.8) * 0.12;
}

float terrainHeight(vec2 xz) {
  float hill = sin(xz.x * 0.35 + 0.4) * cos(xz.y * 0.25) * 0.14;
  float farRise = smoothstep(-2.5, -10.0, xz.y) * (0.48 + 0.32 * sin(xz.x * 0.42));
  float pc = pathCenterX(xz.y);
  float pathMask = 1.0 - smoothstep(0.45, 0.95, abs(xz.x - pc));
  return mix(hill + farRise, farRise * 0.65, pathMask) - 0.18;
}

vec3 getOrbPos(float t) {
  float floatY = sin(t * 2.6) * 0.07;
  return vec3(-0.92, 1.58 + floatY, 0.36);
}

// 3D Sculpted 1930s Cuphead Gojo Satoru
vec2 mapGojo(vec3 p, float t) {
  float floatY = sin(t * 2.6) * 0.07;
  vec3 q = p - vec3(0.0, floatY, 0.0);
  q.xy = rot2(sin(t * 1.9) * 0.03) * q.xy;

  float bound = length(q - vec3(-0.06, 1.25, 0.08)) - 1.75;
  if (bound > 0.12) return vec2(bound + 0.05, 0.0);

  vec2 res = vec2(100.0, 0.0);

  // 1. Athletic V-Tapered Jujutsu Jacket + Flared Coat Skirt + High Collar (mat 2)
  float chest = sdRoundCone(q, vec3(0.0, 1.06, 0.0), vec3(0.0, 1.50, 0.02), 0.145, 0.225);
  float shoulders = sdEllipsoid(q - vec3(0.0, 1.48, 0.01), vec3(0.255, 0.095, 0.15));
  float coatSkirt = sdRoundCone(q, vec3(0.0, 0.72, -0.01), vec3(0.0, 1.08, 0.0), 0.265, 0.145);
  float coatUpper = smin(smin(chest, shoulders, 0.04), coatSkirt, 0.03);

  float collar = sdRoundCone(q, vec3(0.0, 1.50, 0.02), vec3(0.0, 1.68, 0.03), 0.155, 0.172);
  float collarHole = length((q - vec3(0.0, 1.66, 0.03)).xz) - 0.125;
  collar = smax(collar, -max(collarHole, -(q.y - 1.53)), 0.015);
  float coat = smin(coatUpper, collar, 0.02);
  res = uMin(res, vec2(coat, 2.0));

  // Gold Swirl Button gleaming cleanly on front of collar (mat 8)
  float btn = sdEllipsoid(q - vec3(0.055, 1.60, 0.202), vec3(0.044, 0.044, 0.024));
  res = uMin(res, vec2(btn, 8.0));

  // 2. Rubber-Hose Legs (mat 2) & 1930s Spat Boots
  float legR = sdCurveLimb(q, vec3(-0.11, 0.80, 0.0), vec3(-0.22, 0.44, 0.08), vec3(-0.22, 0.12, 0.12), 0.068, 0.056);
  float legL = sdCurveLimb(q, vec3(0.12, 0.80, 0.0), vec3(0.40, 0.62, 0.05), vec3(0.28, 0.34, -0.04), 0.068, 0.056);
  res = uSmin(res, vec2(min(legR, legL), 2.0), 0.03);

  vec3 bRp = q - vec3(-0.22, 0.05, 0.19);
  bRp.xz = rot2(-0.18) * bRp.xz;
  float spatR = sdRoundCone(bRp, vec3(0.0, 0.03, -0.04), vec3(0.0, 0.13, -0.05), 0.088, 0.075);
  float shoeR = sdEllipsoid(bRp - vec3(0.0, -0.02, 0.04), vec3(0.115, 0.078, 0.18));
  float soleR = sdEllipsoid(bRp - vec3(0.0, -0.075, 0.04), vec3(0.122, 0.028, 0.188));
  res = uMin(res, vec2(spatR, 6.0));
  res = uMin(res, vec2(shoeR, 5.0));
  res = uMin(res, vec2(soleR, 7.0));

  vec3 bLp = q - vec3(0.30, 0.27, 0.02);
  bLp.yz = rot2(0.36) * bLp.yz;
  bLp.xz = rot2(0.24) * bLp.xz;
  float spatL = sdRoundCone(bLp, vec3(0.0, 0.03, -0.04), vec3(0.0, 0.13, -0.05), 0.084, 0.072);
  float shoeL = sdEllipsoid(bLp - vec3(0.0, -0.02, 0.04), vec3(0.110, 0.075, 0.172));
  float soleL = sdEllipsoid(bLp - vec3(0.0, -0.072, 0.04), vec3(0.118, 0.026, 0.180));
  res = uMin(res, vec2(spatL, 6.0));
  res = uMin(res, vec2(shoeL, 5.0));
  res = uMin(res, vec2(soleL, 7.0));

  // 3. Rubber-Hose Arms (mat 2) & White 4-Finger Gloves (mat 4)
  float armR = sdCurveLimb(q, vec3(-0.22, 1.48, 0.02), vec3(-0.56, 1.16, 0.14), vec3(-0.84, 1.38, 0.30), 0.056, 0.048);
  float armL = sdCurveLimb(q, vec3(0.22, 1.48, 0.02), vec3(0.58, 1.44, 0.10), vec3(0.38, 1.98, 0.20), 0.056, 0.048);
  res = uSmin(res, vec2(min(armR, armL), 2.0), 0.035);

  vec3 gRp = q - vec3(-0.86, 1.40, 0.33);
  gRp.xy = rot2(0.22) * gRp.xy;
  float cuffR = sdTorus((gRp - vec3(0.02, -0.035, -0.02)).xzy, vec2(0.064, 0.025));
  float palmR = sdEllipsoid(gRp, vec3(0.112, 0.042, 0.085));
  float thumbR = sdCapsule(gRp, vec3(0.04, 0.01, 0.04), vec3(0.12, 0.07, 0.06), 0.030);
  res = uMin(res, vec2(smin(smin(cuffR, palmR, 0.018), thumbR, 0.018), 4.0));

  vec3 gLp = q - vec3(0.35, 2.02, 0.24);
  float cuffL = sdTorus((gLp - vec3(0.035, -0.045, 0.0)).xzy, vec2(0.060, 0.024));
  float palmL = sdEllipsoid(gLp, vec3(0.085, 0.078, 0.064));
  float finger1 = sdCapsule(gLp, vec3(-0.04, 0.03, 0.03), vec3(-0.12, 0.05, 0.05), 0.025);
  float finger2 = sdCapsule(gLp, vec3(-0.02, 0.05, 0.01), vec3(-0.07, 0.15, 0.01), 0.023);
  float finger3 = sdCapsule(gLp, vec3(0.03, 0.04, -0.01), vec3(0.06, 0.14, -0.01), 0.023);
  float glvL = smin(smin(cuffL, palmL, 0.018), min(finger1, min(finger2, finger3)), 0.018);
  res = uMin(res, vec2(glvL, 4.0));

  // 4. Neck, Sculpted 3D Head, Ears, Nose & Clean Recessed 1930s Smile (mat 3 skin, mat 4 teeth)
  float neck = sdCapsule(q, vec3(0.0, 1.62, 0.02), vec3(0.0, 1.92, 0.04), 0.070);
  vec3 hp = q - vec3(0.0, 2.06, 0.06);
  float head = sdEllipsoid(hp, vec3(0.235, 0.255, 0.225));
  float chin = sdEllipsoid(hp - vec3(0.0, -0.14, 0.04), vec3(0.145, 0.105, 0.15));
  head = smin(head, chin, 0.055);
  float earL = sdEllipsoid(hp - vec3(0.238, -0.02, -0.02), vec3(0.048, 0.065, 0.034));
  float earR = sdEllipsoid(hp - vec3(-0.238, -0.02, -0.02), vec3(0.048, 0.065, 0.034));
  float nose = sdEllipsoid(hp - vec3(0.0, -0.025, 0.232), vec3(0.028, 0.022, 0.030));
  float headSkin = smin(smin(neck, head, 0.04), min(earL, earR), 0.025);
  headSkin = smin(headSkin, nose, 0.018);

  // Carve recessed smile pocket & place smooth recessed cartoon teeth inside!
  float smileCav = sdEllipsoid(hp - vec3(0.0, -0.115, 0.218), vec3(0.135, 0.050, 0.065));
  headSkin = smax(headSkin, -smileCav, 0.012);
  float teeth = sdEllipsoid(hp - vec3(0.0, -0.115, 0.175), vec3(0.125, 0.042, 0.045));
  res = uMin(res, vec2(headSkin, 3.0));
  res = uMin(res, vec2(teeth, 4.0));

  // 5. Glowing Sky-Blue Six-Eyes Eye peeking cleanly under lifted blindfold (mat 10)
  float eyeSix = sdEllipsoid(hp - vec3(0.088, 0.045, 0.206), vec3(0.052, 0.062, 0.038));
  res = uMin(res, vec2(eyeSix, 10.0));

  // 6. Wrapped Black Cloth Blindfold lifted dynamically on +X side (mat 9)
  vec3 bp = hp - vec3(-0.01, 0.068, 0.02);
  bp.y -= smoothstep(-0.04, 0.22, bp.x) * 0.092;
  float blindOuter = sdEllipsoid(bp, vec3(0.255, 0.092, 0.242));
  float blindCutTop = -(bp.y + 0.082);
  float blindCutBot = (bp.y - 0.088);
  float blindfold = smax(blindOuter, max(blindCutTop, blindCutBot), 0.015);
  res = uMin(res, vec2(blindfold, 9.0));

  // 7. Fuller Layered 3D Spiky Snow-White Hair Crown (mat 11)
  vec3 hrp = hp - vec3(0.0, 0.145, -0.02);
  float hairCap = sdEllipsoid(hrp, vec3(0.245, 0.155, 0.235));
  float sp1 = sdRoundCone(hrp, vec3(-0.15, 0.04, 0.03), vec3(-0.33, 0.20, 0.01), 0.105, 0.016);
  float sp2 = sdRoundCone(hrp, vec3(-0.11, 0.08, 0.02), vec3(-0.25, 0.34, 0.00), 0.108, 0.016);
  float sp3 = sdRoundCone(hrp, vec3(-0.04, 0.10, 0.03), vec3(-0.10, 0.42, 0.02), 0.115, 0.016);
  float sp4 = sdRoundCone(hrp, vec3(0.05, 0.10, 0.03), vec3(0.10, 0.43, 0.02), 0.115, 0.016);
  float sp5 = sdRoundCone(hrp, vec3(0.12, 0.08, 0.02), vec3(0.27, 0.35, 0.00), 0.108, 0.016);
  float sp6 = sdRoundCone(hrp, vec3(0.15, 0.04, 0.03), vec3(0.34, 0.18, 0.01), 0.102, 0.016);
  float sp7 = sdRoundCone(hrp, vec3(-0.08, 0.06, -0.08), vec3(-0.22, 0.30, -0.18), 0.105, 0.016);
  float sp8 = sdRoundCone(hrp, vec3(0.08, 0.06, -0.08), vec3(0.22, 0.30, -0.18), 0.105, 0.016);
  // Swept temple hair bangs hugging sides cleanly
  float bangL = sdRoundCone(hrp, vec3(-0.12, 0.04, 0.16), vec3(-0.22, -0.06, 0.12), 0.068, 0.015);
  float bangR = sdRoundCone(hrp, vec3(0.10, 0.05, 0.16), vec3(0.21, -0.02, 0.14), 0.064, 0.015);
  float hair = smin(hairCap, min(min(sp1, sp2), min(sp3, sp4)), 0.055);
  hair = smin(hair, min(min(sp5, sp6), min(sp7, sp8)), 0.055);
  hair = smin(hair, min(bangL, bangR), 0.045);
  res = uMin(res, vec2(hair, 11.0));

  return res;
}

// 3D Inkwell Isle Storybook World
vec2 mapWorld(vec3 p, float t) {
  float th = terrainHeight(p.xz);
  float pc = pathCenterX(p.z);
  float onPath = step(abs(p.x - pc), 0.72);
  float stoneBump = 0.0;
  float matGround = 20.0;
  if (onPath > 0.5 && p.z > -9.0) {
    vec2 v = voronoi(p.xz * vec2(2.6, 3.0));
    float edge = smoothstep(0.0, 0.18, 0.52 - v.x);
    stoneBump = edge * 0.022;
    matGround = 21.0 + floor(v.y * 2.99) * 0.1;
  }
  vec2 res = vec2(p.y - (th + stoneBump), matGround);

  // Crooked 3D Storybook Cottage tucked cleanly in Left Midground (-2.65, -0.05, -5.2)
  vec3 cp = p - vec3(-2.65, -0.05, -5.2);
  if (length(cp - vec3(0.0, 1.4, 0.0)) < 3.4) {
    cp.xz = rot2(0.32) * cp.xz;
    cp.xy = rot2(0.035) * cp.xy;
    float wall = sdBox(cp - vec3(0.0, 0.72, 0.0), vec3(0.84, 0.72, 0.72)) - 0.04;
    vec3 rp = cp - vec3(0.0, 1.48, 0.0);
    rp.xy = vec2(abs(rp.x), rp.y);
    float roof = sdBox(vec3(rp.x * 0.72 + rp.y * 0.68 - 0.35, rp.y * 0.72 - rp.x * 0.68, rp.z), vec3(0.88, 0.11, 0.90)) - 0.04;
    float chim = sdBox(cp - vec3(0.42, 1.98, -0.18), vec3(0.17, 0.42, 0.17)) - 0.02;
    float win = sdEllipsoid(cp - vec3(0.0, 1.44, 0.74), vec3(0.16, 0.22, 0.06));
    float door = sdBox(cp - vec3(0.0, 0.48, 0.74), vec3(0.20, 0.44, 0.06)) - 0.03;
    res = uMin(res, vec2(wall, 22.0));
    res = uMin(res, vec2(roof, 23.0));
    res = uMin(res, vec2(chim, 24.0));
    res = uMin(res, vec2(win, 26.0));
    res = uMin(res, vec2(door, 27.0));
    for (int s = 0; s < 3; s++) {
      float fs = float(s);
      float sm = length(cp - vec3(0.45 + fs * 0.15, 2.55 + fs * 0.34 + sin(t * 2.0 + fs) * 0.04, -0.18)) - (0.13 + fs * 0.05);
      res = uMin(res, vec2(sm, 25.0));
    }
  }

  // Gnarled 3D Storybook Oak Tree on Right Midground (2.15, -0.1, -3.6)
  vec3 tp = p - vec3(2.15, -0.1, -3.65);
  if (length(tp - vec3(0.0, 1.7, 0.0)) < 2.55) {
    vec3 tw = tp;
    tw.x += sin(tw.y * 1.4) * 0.12;
    float trunk = sdRoundCone(tw, vec3(0.0, 0.0, 0.0), vec3(-0.08, 1.95, 0.0), 0.34, 0.17);
    float br1 = sdRoundCone(tw, vec3(-0.04, 1.45, 0.0), vec3(-0.72, 2.25, 0.15), 0.13, 0.065);
    float br2 = sdRoundCone(tw, vec3(-0.02, 1.65, 0.0), vec3(0.65, 2.35, -0.10), 0.13, 0.065);
    float wood = smin(trunk, min(br1, br2), 0.08);
    res = uMin(res, vec2(wood, 28.0));

    float f1 = sdEllipsoid(tp - vec3(-0.15, 2.65, 0.0), vec3(0.95, 0.72, 0.85));
    float f2 = sdEllipsoid(tp - vec3(-0.78, 2.32, 0.22), vec3(0.58, 0.48, 0.55));
    float f3 = sdEllipsoid(tp - vec3(0.68, 2.42, -0.12), vec3(0.62, 0.50, 0.58));
    float f4 = sdEllipsoid(tp - vec3(0.12, 3.12, 0.05), vec3(0.68, 0.52, 0.62));
    float canopy = smin(smin(f1, f2, 0.18), smin(f3, f4, 0.18), 0.18);
    canopy += (fbm2(tp.xy * 2.2) - 0.5) * 0.08;
    res = uMin(res, vec2(canopy, 29.0));
  }

  return res;
}

vec2 mapScene(vec3 p, float t) {
  return uMin(mapWorld(p, t), mapGojo(p, t));
}

vec3 calcNormal(vec3 p, float t) {
  vec2 e = vec2(0.0028, 0.0);
  return normalize(vec3(
    mapScene(p + e.xyy, t).x - mapScene(p - e.xyy, t).x,
    mapScene(p + e.yxy, t).x - mapScene(p - e.yxy, t).x,
    mapScene(p + e.yyx, t).x - mapScene(p - e.yyx, t).x
  ));
}

float calcSoftShadow(vec3 ro, vec3 rd, float mint, float maxt, float k, float tTime) {
  float res = 1.0;
  float t = mint;
  for (int i = 0; i < 18; i++) {
    float h = mapScene(ro + rd * t, tTime).x;
    res = min(res, k * h / t);
    t += clamp(h, 0.04, 0.35);
    if (res < 0.01 || t > maxt) break;
  }
  return clamp(res, 0.0, 1.0);
}

float calcAO(vec3 pos, vec3 nor, float tTime) {
  float occ = 0.0;
  float sca = 1.0;
  for (int i = 0; i < 4; i++) {
    float h = 0.04 + 0.14 * float(i);
    float d = mapScene(pos + h * nor, tTime).x;
    occ += (h - d) * sca;
    sca *= 0.72;
  }
  return clamp(1.0 - 1.5 * occ, 0.22, 1.0);
}

vec3 getSkyColor(vec3 rd, float t) {
  float h = clamp(rd.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 horizon = vec3(0.97, 0.80, 0.63);
  vec3 mid = vec3(0.92, 0.70, 0.67);
  vec3 top = vec3(0.69, 0.55, 0.69);
  vec3 col = mix(horizon, mid, smoothstep(0.42, 0.68, h));
  col = mix(col, top, smoothstep(0.68, 0.95, h));

  if (rd.y > 0.02) {
    vec2 cuv = rd.xz / (rd.y + 0.25) * 1.4 + vec2(t * 0.02, 0.0);
    float cl = smoothstep(0.46, 0.68, fbm2(cuv));
    float clShade = fbm2(cuv + vec2(0.15, 0.25));
    vec3 clCol = mix(vec3(0.99, 0.96, 0.90), vec3(0.86, 0.70, 0.68), clShade);
    col = mix(col, clCol, cl * 0.75 * smoothstep(0.02, 0.22, rd.y));
  }
  return col;
}

vec3 getMaterialAlbedo(float matId, vec3 p, float t) {
  float wc = fbm2(p.xy * 1.8 + p.xz * 1.3);
  if (matId < 2.5) {
    return mix(vec3(0.13, 0.16, 0.28), vec3(0.22, 0.26, 0.42), wc);
  } else if (matId < 3.5) {
    return mix(vec3(0.94, 0.76, 0.62), vec3(0.99, 0.86, 0.73), wc);
  } else if (matId < 4.5) {
    return mix(vec3(0.93, 0.90, 0.84), vec3(1.0, 0.99, 0.96), wc);
  } else if (matId < 5.5) {
    return mix(vec3(0.34, 0.14, 0.17), vec3(0.50, 0.22, 0.25), wc);
  } else if (matId < 6.5) {
    return mix(vec3(0.86, 0.80, 0.68), vec3(0.96, 0.91, 0.80), wc);
  } else if (matId < 7.5) {
    return vec3(0.11, 0.08, 0.09);
  } else if (matId < 8.5) {
    return vec3(0.96, 0.78, 0.28);
  } else if (matId < 9.5) {
    return mix(vec3(0.08, 0.09, 0.14), vec3(0.16, 0.18, 0.26), wc);
  } else if (matId < 10.5) {
    // Glowing Sky-Blue Six-Eyes Pie-Cut Eye!
    float floatY = sin(t * 2.6) * 0.07;
    vec3 ep = p - vec3(0.088, 2.105 + floatY, 0.266);
    float r = length(ep.xy);
    if (r < 0.023) {
      float ang = atan(ep.y, ep.x);
      if (ang > 0.35 && ang < 1.15) return vec3(0.98, 0.99, 1.0);
      return vec3(0.04, 0.12, 0.26);
    }
    if (r < 0.040) return vec3(0.28, 0.86, 1.0);
    return vec3(0.97, 0.99, 1.0);
  } else if (matId < 11.5) {
    return mix(vec3(0.86, 0.91, 0.98), vec3(1.0, 1.0, 1.0), wc * 0.7 + 0.3);
  } else if (matId < 20.5) {
    return mix(vec3(0.32, 0.48, 0.22), vec3(0.56, 0.68, 0.32), wc);
  } else if (matId < 21.5) {
    float tint = fract(matId) * 10.0;
    vec3 stoneA = mix(vec3(0.62, 0.53, 0.42), vec3(0.76, 0.67, 0.53), wc);
    return mix(stoneA, vec3(0.54, 0.47, 0.39), tint * 0.25);
  } else if (matId < 22.5) {
    return mix(vec3(0.86, 0.77, 0.61), vec3(0.96, 0.90, 0.77), wc);
  } else if (matId < 23.5) {
    return mix(vec3(0.62, 0.25, 0.18), vec3(0.84, 0.42, 0.27), wc);
  } else if (matId < 24.5) {
    return mix(vec3(0.56, 0.26, 0.20), vec3(0.74, 0.38, 0.28), wc);
  } else if (matId < 25.5) {
    return vec3(0.95, 0.90, 0.82);
  } else if (matId < 26.5) {
    return vec3(1.0, 0.88, 0.45);
  } else if (matId < 27.5) {
    return vec3(0.36, 0.21, 0.13);
  } else if (matId < 28.5) {
    float bark = fbm2(vec2(p.x * 8.0, p.y * 2.0));
    return mix(vec3(0.30, 0.19, 0.12), vec3(0.52, 0.36, 0.23), bark);
  }
  return mix(vec3(0.24, 0.42, 0.20), vec3(0.64, 0.75, 0.34), wc);
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  float prog = clamp(uTime / max(0.1, uDuration), 0.0, 1.0);
  float ease = prog * prog * (3.0 - 2.0 * prog);

  // Real 3D Orbiting & Push-In Camera (correct right-handed basis: +X right, -X left!)
  float orbitAngle = mix(-0.22, 0.20, ease);
  float camDist = mix(6.35, 5.15, ease);
  vec3 target = vec3(-0.14, 1.24 + 0.08 * ease, 0.05);
  vec3 ro = target + vec3(sin(orbitAngle) * camDist, 0.20 - 0.10 * ease, cos(orbitAngle) * camDist);

  vec3 f = normalize(target - ro);
  vec3 r = normalize(cross(f, vec3(0.0, 1.0, 0.0)));
  vec3 u = cross(r, f);
  vec3 rd = normalize(f * 1.32 + r * uv.x + u * uv.y);

  // Volumetric 3D Hollow Purple Plasma + Rotating Torus Rings accumulated smoothly along ray!
  vec3 orbPos = getOrbPos(uTime);
  float tHit = 0.0;
  float matId = 0.0;
  float orbGlow = 0.0;
  float ringGlow = 0.0;

  for (int i = 0; i < MAX_STEPS; i++) {
    vec3 p = ro + rd * tHit;
    vec3 op = p - orbPos;
    float dOrb = length(op);
    if (dOrb < 1.2) {
      orbGlow += exp(-dOrb * 4.2) * 0.18;
      vec3 r1 = op; r1.xy = rot2(uTime * 2.3) * r1.xy; r1.yz = rot2(0.75) * r1.yz;
      float dt1 = sdTorus(r1, vec2(0.28, 0.015));
      vec3 r2 = op; r2.xz = rot2(-uTime * 2.7) * r2.xz; r2.xy = rot2(-0.85) * r2.xy;
      float dt2 = sdTorus(r2, vec2(0.33, 0.013));
      ringGlow += exp(-min(dt1, dt2) * 34.0) * 0.34;
    }

    vec2 h = mapScene(p, uTime);
    if (h.x < SURF_DIST) {
      matId = h.y;
      break;
    }
    tHit += h.x * 0.65;
    if (tHit > MAX_DIST) break;
  }

  vec3 col = getSkyColor(rd, uTime);
  vec3 viewNorm = vec3(0.0, 0.0, 1.0);
  float normDepth = 1.0;

  if (tHit < MAX_DIST) {
    vec3 p = ro + rd * tHit;
    vec3 n = calcNormal(p, uTime);
    viewNorm = vec3(dot(n, r), dot(n, u), -dot(n, f));
    normDepth = clamp(tHit / MAX_DIST, 0.0, 1.0);

    vec3 albedo = getMaterialAlbedo(matId, p, uTime);
    vec3 sunDir = normalize(vec3(-0.35, 0.65, 0.68));
    float diff = max(dot(n, sunDir), 0.0);
    float celDiff = smoothstep(0.0, 0.62, diff) * 0.72 + diff * 0.28;
    float sh = calcSoftShadow(p + n * 0.014, sunDir, 0.05, 8.0, 6.0, uTime);
    float ao = calcAO(p, n, uTime);

    vec3 sunCol = vec3(1.06, 0.95, 0.80);
    vec3 ambCol = mix(vec3(0.46, 0.40, 0.52), vec3(0.70, 0.64, 0.74), n.y * 0.5 + 0.5);
    col = albedo * (ambCol * ao + sunCol * celDiff * sh * 0.82);

    float rim = pow(clamp(1.0 - max(dot(n, -rd), 0.0), 0.0, 1.0), 3.2);
    col += vec3(0.95, 0.78, 0.58) * rim * 0.20 * ao;

    vec3 toOrb = orbPos - p;
    float orbDist = length(toOrb);
    float orbLight = max(dot(n, normalize(toOrb)), 0.0) / (1.0 + orbDist * orbDist * 1.35);
    col += vec3(0.76, 0.34, 1.0) * orbLight * 1.20 * (0.88 + 0.12 * sin(uTime * 8.0));

    if (matId > 9.5 && matId < 10.5) {
      col = mix(col, albedo * 1.35, 0.78);
    } else if (matId > 25.5 && matId < 26.5) {
      col = albedo * 1.25;
    }

    float fog = smoothstep(5.5, 18.0, tHit);
    col = mix(col, getSkyColor(rd, uTime), fog * 0.50);
  }

  // Vivid non-clipping Hollow Purple plasma core + cyan rings!
  float coreHit = clamp(orbGlow, 0.0, 1.0);
  vec3 purpleHalo = mix(vec3(0.48, 0.10, 0.90), vec3(0.88, 0.55, 1.0), smoothstep(0.15, 0.75, coreHit));
  col = mix(col, purpleHalo, clamp(coreHit * 0.95, 0.0, 0.94));
  col += vec3(0.94, 0.98, 1.0) * smoothstep(0.65, 1.0, coreHit) * 0.95;
  col += vec3(0.62, 0.92, 1.0) * min(ringGlow, 0.90);

  oBeauty = vec4(clamp(col, 0.0, 1.0), 1.0);
  oGeom = vec4(viewNorm * 0.5 + 0.5, normDepth);
}
`

const INK_POST_FS = `#version 300 es
precision highp float;

in vec2 vUv;
uniform sampler2D uBeauty;
uniform sampler2D uGeom;
uniform vec2 uRes;
uniform float uTime;

out vec4 oColor;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 r = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 3; i++) {
    v += a * noise2(p);
    p = r * p * 2.03;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 px = 1.0 / uRes;
  // 10fps On-Twos Cuphead line boil subtle UV wobble
  float boilTick = floor(uTime * 10.0);
  vec2 boilOff = (vec2(
    noise2(vUv * 42.0 + boilTick * 3.7),
    noise2(vUv * 42.0 + boilTick * 7.1 + 19.0)
  ) - 0.5) * px * 1.25;

  vec2 uv = vUv + boilOff;
  vec3 beauty = texture(uBeauty, uv).rgb;
  vec4 gC = texture(uGeom, uv);
  float depth = gC.a;

  // 3D Normal + Depth Sobel Edge Detection for crisp Dip-Pen Ink Outlines
  vec2 stepUv = px * 1.45;
  vec4 gL = texture(uGeom, uv - vec2(stepUv.x, 0.0));
  vec4 gR = texture(uGeom, uv + vec2(stepUv.x, 0.0));
  vec4 gD = texture(uGeom, uv - vec2(0.0, stepUv.y));
  vec4 gU = texture(uGeom, uv + vec2(0.0, stepUv.y));

  float dEdge = abs(gL.a - gR.a) + abs(gD.a - gU.a);
  vec3 nL = gL.rgb * 2.0 - 1.0;
  vec3 nR = gR.rgb * 2.0 - 1.0;
  vec3 nD = gD.rgb * 2.0 - 1.0;
  vec3 nU = gU.rgb * 2.0 - 1.0;
  float nEdge = length(nL - nR) + length(nD - nU);

  float nearFade = 1.0 - smoothstep(0.18, 0.65, depth);
  float inkAmt = clamp((smoothstep(0.010, 0.036, dEdge) * 0.95 + smoothstep(0.75, 1.45, nEdge) * 0.65) * (0.30 + 0.70 * nearFade), 0.0, 1.0);
  if (depth > 0.96) inkAmt = 0.0;

  vec3 bL = texture(uBeauty, uv - vec2(px.x * 2.2, 0.0)).rgb;
  vec3 bR = texture(uBeauty, uv + vec2(px.x * 2.2, 0.0)).rgb;
  float colEdge = clamp(length(bL - bR) * 1.5, 0.0, 0.22);

  vec3 col = beauty * (1.0 - colEdge * 0.30);
  vec3 inkCol = vec3(0.11, 0.07, 0.06);
  col = mix(col, inkCol, inkAmt * 0.90);

  // Cold-press watercolor paper tooth & subtle 35mm film grain
  vec2 paperUv = vUv * vec2(uRes.x / uRes.y, 1.0) * 180.0;
  float tooth = fbm(paperUv);
  float grain = hash21(gl_FragCoord.xy + boilTick * 13.7);
  col *= 0.94 + tooth * 0.10 + (grain - 0.5) * 0.032;

  // Warm 1930s vintage corner vignette
  vec2 d = vUv - vec2(0.5, 0.48);
  float vig = smoothstep(0.40, 0.84, length(d));
  col = mix(col, vec3(0.10, 0.05, 0.04), vig * 0.44);

  // Classic 1930s Iris-In Opening (0..0.42s)
  if (uTime < 0.42) {
    float k = 1.0 - pow(1.0 - clamp(uTime / 0.42, 0.0, 1.0), 3.0);
    vec2 pUv = (vUv - vec2(0.5, 0.54)) * vec2(uRes.x / uRes.y, 1.0);
    float dist = length(pUv);
    float rad = mix(0.02, 0.95, k);
    if (dist > rad) col = vec3(0.03, 0.02, 0.03);
    else if (abs(dist - rad) < 0.005) col = vec3(0.96, 0.92, 0.82);
  }

  oColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`

function compileShader(gl, type, src) {
  const sh = gl.createShader(type)
  gl.shaderSource(sh, src)
  gl.compileShader(sh)
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error(`Shader compile error: ${gl.getShaderInfoLog(sh)}`)
  }
  return sh
}

function linkProgram(gl, vsSrc, fsSrc) {
  const prog = gl.createProgram()
  gl.attachShader(prog, compileShader(gl, gl.VERTEX_SHADER, vsSrc))
  gl.attachShader(prog, compileShader(gl, gl.FRAGMENT_SHADER, fsSrc))
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(`Program link error: ${gl.getProgramInfoLog(prog)}`)
  }
  return prog
}

export function initWebGL3DCuphead(canvas) {
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false })
  if (!gl) throw new Error('WebGL2 unavailable')

  const progMarch = linkProgram(gl, QUAD_VS, RAYMARCH_FS)
  const progPost = linkProgram(gl, QUAD_VS, INK_POST_FS)

  const quad = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, quad)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)

  let fbo = null, texBeauty = null, texGeom = null, fboW = 0, fboH = 0

  function ensureFbo(w, h) {
    if (fbo && fboW === w && fboH === h) return
    if (fbo) { gl.deleteFramebuffer(fbo); gl.deleteTexture(texBeauty); gl.deleteTexture(texGeom) }
    fboW = w; fboH = h
    const mkTex = () => {
      const t = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      return t
    }
    texBeauty = mkTex()
    texGeom = mkTex()
    fbo = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texBeauty, 0)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, texGeom, 0)
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1])
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error('FBO incomplete')
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }

  return function renderFrame(t, duration = 4.0, w = 1080, h = 1920) {
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    ensureFbo(w, h)

    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    gl.viewport(0, 0, w, h)
    gl.useProgram(progMarch)
    const locM = gl.getAttribLocation(progMarch, 'aPos')
    gl.bindBuffer(gl.ARRAY_BUFFER, quad)
    gl.enableVertexAttribArray(locM)
    gl.vertexAttribPointer(locM, 2, gl.FLOAT, false, 0, 0)
    gl.uniform2f(gl.getUniformLocation(progMarch, 'uRes'), w, h)
    gl.uniform1f(gl.getUniformLocation(progMarch, 'uTime'), t)
    gl.uniform1f(gl.getUniformLocation(progMarch, 'uDuration'), duration)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, w, h)
    gl.useProgram(progPost)
    const locP = gl.getAttribLocation(progPost, 'aPos')
    gl.enableVertexAttribArray(locP)
    gl.vertexAttribPointer(locP, 2, gl.FLOAT, false, 0, 0)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, texBeauty)
    gl.uniform1i(gl.getUniformLocation(progPost, 'uBeauty'), 0)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, texGeom)
    gl.uniform1i(gl.getUniformLocation(progPost, 'uGeom'), 1)
    gl.uniform2f(gl.getUniformLocation(progPost, 'uRes'), w, h)
    gl.uniform1f(gl.getUniformLocation(progPost, 'uTime'), t)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    gl.finish()
  }
}
