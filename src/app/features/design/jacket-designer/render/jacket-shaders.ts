/**
 * GLSL for the jacket renderer.
 * Coordinates: "drawing units" are the pattern units of jacket-geometry (6 per centimetre), y pointing down.
 * Normals use the same frame: x right, y down, z towards the viewer.
 */

export const QUAD_VS = `#version 300 es
in vec2 aPos;
out vec2 vUv;
uniform float uFlip;
void main() {
  vUv = aPos;
  vec2 c = aPos * 2.0 - 1.0;
  gl_Position = vec4(c.x, c.y * uFlip, 0.0, 1.0);
}`;

/** Separable Gaussian blur, used to turn each panel's outline into soft edge and shadow maps. */
export const BLUR_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uTex;
uniform vec2 uStep;
uniform float uSigma;
void main() {
  float sum = 0.0, wsum = 0.0;
  for (int i = -12; i <= 12; i++) {
    float x = float(i);
    float w = exp(-0.5 * x * x / (uSigma * uSigma));
    sum += texture(uTex, vUv + uStep * x).r * w;
    wsum += w;
  }
  o = vec4(sum / wsum);
}`;

/** Packs the three blur levels of one panel into one texture. */
export const PACK_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uA;
uniform sampler2D uB;
uniform sampler2D uC;
void main() {
  o = vec4(texture(uA, vUv).r, texture(uB, vUv).r, texture(uC, vUv).r, 1.0);
}`;

const COMMON = `
uniform vec4 uCam;     // world rect shown: xy top-left, zw size
uniform vec4 uRegion;  // world rect covered by the structure textures
vec2 worldPos(vec2 uv) { return uCam.xy + uv * uCam.zw; }
vec2 regionUv(vec2 p) { return (p - uRegion.xy) / uRegion.zw; }

float hash11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { return 0.5 * vnoise(p) + 0.3 * vnoise(p * 2.03 + 7.1) + 0.2 * vnoise(p * 4.01 + 3.7); }
vec3 toSrgb(vec3 c) { return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)); }
`;

/** Soft shadow that a panel throws on whatever lies beneath it. */
export const SHADOW_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uMask;
uniform vec2 uOffset;
uniform vec2 uStrength;   // x contact, y soft
${COMMON}
void main() {
  vec2 p = worldPos(vUv);
  vec4 near = texture(uMask, regionUv(p - uOffset));
  vec4 far = texture(uMask, regionUv(p - uOffset * 0.4));
  // soft occlusion, never an outline: light cloth must not get a black line round every piece
  float s = 0.62 * uStrength.x * smoothstep(0.1, 1.0, near.g) + 0.85 * uStrength.y * smoothstep(0.04, 0.95, far.b);
  o = vec4(0.0, 0.0, 0.0, clamp(s, 0.0, 0.5));
}`;

/** Studio backdrop and the shadow of the whole garment on it. */
export const BACKDROP_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uMask;
uniform vec3 uBg;
uniform vec3 uGlow;
uniform float uOpaque;
${COMMON}
void main() {
  vec2 p = worldPos(vUv);
  float sh = texture(uMask, regionUv(p - vec2(9.0, 12.0))).b;
  float contact = texture(uMask, regionUv(p - vec2(3.0, 4.0))).g;
  float s = 0.3 * smoothstep(0.0, 1.0, sh) + 0.12 * contact;
  vec2 q = vUv - vec2(0.5, 0.42);
  float vig = 1.0 - 0.1 * dot(q, q) * 2.2;
  float n = (hash21(gl_FragCoord.xy) - 0.5) / 255.0;
  if (uOpaque > 0.5) {
    // a pool of warm light on the wall behind the garment
    vec3 wall = uBg * vig + uGlow * exp(-dot(q * vec2(1.25, 1.0), q * vec2(1.25, 1.0)) * 5.5);
    o = vec4(toSrgb(wall * (1.0 - s)) + n, 1.0);
  } else {
    o = vec4(0.0, 0.0, 0.0, s * 0.9);
  }
}`;

/**
 * One panel of cloth: woven thread by thread, wrapped round the body, lit by a studio key and fill light.
 */
export const CLOTH_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;

uniform sampler2D uMask;      // r outline, g edge blur, b wide blur
uniform sampler2D uVol;       // per row: left and right silhouette of each body volume
uniform sampler2D uDetail;    // r pick stitching, g seams, b embroidery thread
uniform sampler2D uPhoto;
uniform vec2 uMaskPx;         // size of one mask texel in uv
uniform vec2 uDetailPx;
uniform float uVolU;          // column of this panel's volume, or < 0 for a flat panel
uniform vec3 uVolShape;       // x roundness, y profile exponent, z foreshortening
uniform vec3 uGrain;          // x angle (radians), yz pivot
uniform vec4 uRoll;           // roll line a.xy b.xy
uniform vec3 uRollP;          // x side (+1/-1), y amplitude, z radius
uniform vec4 uFold[6];        // xy centre, z angle, w length
uniform vec3 uFoldP[6];       // x width, y amplitude
uniform int uFoldN;
uniform float uEdge;
uniform vec3 uDetailW;
uniform vec3 uThread;         // embroidery / buttonhole thread colour (linear)
uniform float uFlat;          // 1 = macro swatch: no body shaping
uniform float uTint;
uniform float uDrape;

// material
uniform vec3 uBase;
uniform vec3 uAccent;
uniform int uPattern;         // 0 solid 1 twill 2 pinstripe 3 chalkstripe 4 herringbone 5 windowpane 6 birdseye 7 fleck 8 linen 9 satin 10 poplin 11 lining-stripe 12 lining-dot 13 oxford 14 end-on-end 15 bengal 16 gingham
uniform float uD;             // threads per centimetre
uniform float uFuzz;
uniform float uSheen;
uniform float uSpec;
uniform float uGloss;
uniform float uPhotoOn;
uniform float uPhotoCm;
uniform vec3 uLightDir;
${COMMON}

float integ(float x, float p, float w) { return floor(x / p) * w + min(fract(x / p) * p, w); }
/** Box-filtered stripe: the share of [x - fw/2, x + fw/2] covered by stripes w wide every p. */
float pulse(float x, float p, float w, float fw) {
  fw = max(fw, 1e-4);
  return clamp((integ(x + 0.5 * fw, p, w) - integ(x - 0.5 * fw, p, w)) / fw, 0.0, 1.0);
}

struct Surface { vec3 albedo; vec2 tilt; float gloss; };

Surface weave(vec2 uv) {
  Surface s;
  vec2 g = uv * uD;
  // yarns never lie perfectly straight
  g += (vec2(vnoise(uv * vec2(3.0, 11.0)), vnoise(uv * vec2(11.0, 3.0) + 5.0)) - 0.5) * 0.5;
  vec2 fw2 = fwidth(uv * uD);
  float fw = max(fw2.x, fw2.y);
  vec2 id = floor(g), f = fract(g);
  float detail = 1.0 - smoothstep(0.12, 0.34, fw);        // single threads resolved
  float wale = 1.0 - smoothstep(0.55, 1.5, fw);           // twill lines resolved

  bool plain = uPattern == 8 || uPattern == 10 || uPattern >= 13;
  bool satin = uPattern == 9 || uPattern == 11 || uPattern == 12;
  float period = plain ? 2.0 : 4.0;
  float over = plain ? 1.0 : 2.0;
  float dir = 1.0;
  float bandShade = 0.0;
  if (uPattern == 4) {
    float hb = 14.0;
    float band = floor(g.x / hb);
    dir = mod(band, 2.0) < 1.0 ? 1.0 : -1.0;
    // The two twill directions catch the light differently: this is what reads as herringbone from afar.
    float soft = pulse(g.x, hb * 2.0, hb, fw2.x);
    bandShade = (soft - 0.5) * 0.16;
  }
  float topD, diagC;
  // where this cell sits along its float, 0..1 from one interlacing to the next
  float along;
  if (satin) {
    // 5-end satin: long weft floats, the warp shows one thread in five.
    float k = mod(id.x * 2.0 + id.y, 5.0);
    topD = step(k, 0.5);
    diagC = 0.2;
    float kx = mod(id.x + 3.0 * id.y + 2.0, 5.0);   // cells since the weft last dived under a warp
    along = topD > 0.5 ? f.y : (max(kx - 1.0, 0.0) + f.x) / 4.0;
  } else {
    float k = mod(id.x * dir + id.y, period);
    topD = step(k, over - 0.5);
    diagC = pulse(g.x * dir + g.y, period, over, fw2.x + fw2.y);
    float kw = k - over;
    along = topD > 0.5 ? (k + f.y) / over : ((dir > 0.0 ? kw : over - 1.0 - kw) + f.x) / (period - over);
  }
  float top = mix(diagC, topD, detail);
  top = mix(satin ? 0.2 : over / period, top, wale);

  vec3 warp = uBase;
  vec3 weft = uBase;
  if (uPattern == 1) weft = mix(uBase, uAccent, 0.55);
  if (uPattern == 0) weft = mix(uBase, uAccent, 0.35);
  if (uPattern == 4) weft = mix(uBase, uAccent, 0.9);
  if (uPattern == 7) weft = mix(uBase, uAccent, 0.7);
  if (uPattern == 8) weft = mix(uBase, uAccent, 0.5);
  // Shirtings. Oxford: a coloured warp crossed by a white weft. End-on-end: every other warp thread white.
  if (uPattern == 13) weft = uAccent;
  if (uPattern == 14) {
    warp = mix(uBase, uAccent, mix(0.5, mod(id.x, 2.0), detail));
    weft = mix(uBase, uAccent, 0.5);
  }
  if (uPattern == 15) {
    // Bengal stripe: coloured and white stripes of the same width, about 3.5 mm each.
    float p = max(4.0, floor(0.36 * uD));
    warp = mix(uBase, uAccent, pulse(g.x, p * 2.0, p, fw2.x));
    weft = mix(uBase, uAccent, 0.8);
  }
  if (uPattern == 16) {
    // Gingham: the same stripes both ways, so the squares where two colours cross are the deepest.
    float p = max(4.0, floor(0.5 * uD));
    warp = mix(uBase, uAccent, pulse(g.x, p * 2.0, p, fw2.x));
    weft = mix(uBase, uAccent, pulse(g.y, p * 2.0, p, fw2.y));
  }
  if (uPattern == 2) {
    float st = pulse(g.x, floor(1.6 * uD), 2.0, fw2.x);
    warp = mix(warp, uAccent, st * 0.92);
    weft = mix(uBase, uAccent, 0.12);
  }
  if (uPattern == 3) {
    float wob = (vnoise(vec2(floor(g.x / (2.6 * uD)) * 9.0, g.y * 0.35)) - 0.5) * 1.2;
    float st = pulse(g.x + wob, floor(2.6 * uD), 4.0, fw2.x + 1.5);
    float broken = 0.55 + 0.45 * vnoise(g * vec2(0.9, 0.5));
    warp = mix(warp, uAccent, st * 0.8 * broken);
  }
  if (uPattern == 5) {
    float p = floor(6.0 * uD);
    float sx = pulse(g.x, p, 2.0, fw2.x);
    float sy = pulse(g.y, p, 2.0, fw2.y);
    warp = mix(warp, uAccent, sx * 0.85);
    weft = mix(mix(uBase, uAccent, 0.25), uAccent, sy * 0.85);
  }
  if (uPattern == 11) {
    float st = pulse(g.x, floor(1.2 * uD), floor(0.3 * uD), fw2.x);
    warp = mix(uBase, uAccent, st); weft = warp;
  }
  vec3 col = mix(weft, warp, top);
  if (uPattern == 6) {
    // Birdseye: a small diamond of the lighter yarn every four threads.
    vec2 m = mod(id, 4.0) - 1.5;
    float dot4 = step(abs(m.x) + abs(m.y), 1.1);
    float vis = 1.0 - smoothstep(0.12, 0.4, fw);
    col = mix(uBase, uAccent, mix(0.28, dot4, vis) * 0.85);
  }
  if (uPattern == 12) {
    vec2 cell = uv / 1.1;
    vec2 q = fract(cell + vec2(0.5 * mod(floor(cell.y), 2.0), 0.0)) - 0.5;
    float r = length(q) * 1.1;
    float aa = max(fwidth(r), 1e-3);
    col = mix(col, uAccent, 1.0 - smoothstep(0.14 - aa, 0.14 + aa, r));
  }
  float nep = 0.0;
  if (uPattern == 7) {
    // Donegal flecks: knots of coloured wool spun into the yarn.
    vec2 cg = g / 7.0;
    vec2 ci = floor(cg);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 c = ci + vec2(float(i), float(j));
      float r = hash21(c);
      if (r > 0.74) {
        vec2 ctr = c + vec2(hash21(c + 3.1), hash21(c + 8.7));
        vec2 dv = (cg - ctr) * vec2(1.0, 1.6 - hash21(c + 1.3));
        float rad = 0.07 + 0.09 * hash21(c + 5.5);
        float b = 1.0 - smoothstep(rad * 0.5, rad + fw / 7.0, length(dv));
        float k = hash21(c + 12.9);
        vec3 nc = k < 0.25 ? vec3(0.58, 0.26, 0.08) : k < 0.5 ? vec3(0.8, 0.74, 0.58) : k < 0.75 ? vec3(0.2, 0.03, 0.03) : vec3(0.05, 0.15, 0.2);
        col = mix(col, nc, b * 0.75);
        nep = max(nep, b);
      }
    }
  }
  col *= 1.0 + bandShade;

  // Thread relief: each visible float is a little cylinder of twisted fibre.
  float across = mix(f.y, f.x, topD);
  float yarn = topD > 0.5 ? hash11(id.x * 17.0 + 3.0) : hash11(id.y * 31.0 + 11.0);
  // yarn thickness varies a little from thread to thread
  float thick = 0.86 + 0.14 * yarn;
  float c = clamp((across * 2.0 - 1.0) / thick, -1.0, 1.0), e = along * 2.0 - 1.0;
  // a float is a capsule: round across, arching over the yarns it crosses, diving in at both ends
  float arch = sqrt(max(0.0, 1.0 - e * e * e * e));
  float h = sqrt(max(0.0, 1.0 - c * c)) * (0.55 + 0.45 * arch);
  float relief = detail * (1.0 - 0.5 * uFuzz) * (satin ? 0.5 : 1.0);
  float dive = e * e * e * 1.3;
  vec2 tilt = topD > 0.5 ? vec2(c * 1.15, dive) : vec2(dive, c * 1.15);
  float slub = uPattern == 8 ? (vnoise(topD > 0.5 ? vec2(id.x * 7.0, g.y * 0.08) : vec2(g.x * 0.08, id.y * 7.0)) - 0.5) * 0.5 : 0.0;
  // spun fibres wind round the yarn at an angle
  float lenA = topD > 0.5 ? g.y : g.x;
  float twist = sin((lenA * 2.3 + c * 0.9 + yarn * 7.0) * 6.2832);
  float fibres = vnoise(vec2((across + (topD > 0.5 ? id.x : id.y) * 3.7) * 9.0, lenA * 1.3 + yarn * 40.0)) - 0.5;
  float ao = mix(0.34, 1.12, smoothstep(0.0, 0.95, h));
  col *= mix(1.0, ao * (1.0 + (yarn - 0.5) * 0.2 + twist * 0.07 + fibres * 0.22), relief);
  col *= 1.0 + slub * (0.35 + 0.65 * detail);

  // Heathering: fibres of slightly different shade, strongest on flannel and tweed.
  float mel = fbm(uv * vec2(9.0, 7.0)) - 0.5;
  float mel2 = fbm(uv * 2.3 + 11.0) - 0.5;
  col *= 1.0 + mel * (0.03 + 0.3 * uFuzz) + mel2 * (0.0 + 0.07 * uFuzz);
  // Tooth: the grain a lens still catches when single threads are too small to see.
  float lvl = log2(max(fwidth(uv.x) + fwidth(uv.y), 1e-5) * 0.5);
  float l0 = floor(lvl), lf = lvl - l0;
  // band-limited, so it never shows as pixels: soft fibre clumps about three pixels across, stretched along the warp
  vec2 ts = vec2(1.0, 0.45);
  float t0 = vnoise(uv * ts / exp2(l0 + 1.6)), t1 = vnoise(uv * ts / exp2(l0 + 2.6));
  float u0 = vnoise(uv * ts.yx / exp2(l0 + 2.6) + 9.0), u1 = vnoise(uv * ts.yx / exp2(l0 + 3.6) + 9.0);
  float tooth = mix(t0, t1, lf) - 0.5 + 0.7 * (mix(u0, u1, lf) - 0.5);
  col *= 1.0 + tooth * (0.06 + 0.12 * uFuzz) * (1.0 - 0.7 * detail);
  // Nap: loose surface fibres blur the weave and catch light.
  float fibre = vnoise(uv * vec2(260.0, 90.0) + vnoise(uv * 30.0) * 6.0) - 0.5;
  float fineVis = 1.0 - smoothstep(0.2, 0.9, fwidth(uv.x) * 180.0);
  col *= 1.0 + fibre * 0.35 * uFuzz * fineVis;

  s.albedo = col;
  s.tilt = tilt * 0.62 * relief + vec2(tooth, -tooth) * 0.07;
  s.gloss = mix(0.75, 1.0, top) * (1.0 - 0.3 * nep);
  return s;
}

Surface photoCloth(vec2 uv) {
  Surface s;
  vec2 t = uv / uPhotoCm;
  vec3 c = texture(uPhoto, t).rgb;
  c = pow(c, vec3(2.2));
  float d = 0.0025;
  float lx = dot(texture(uPhoto, t + vec2(d, 0)).rgb - texture(uPhoto, t - vec2(d, 0)).rgb, vec3(0.33));
  float ly = dot(texture(uPhoto, t + vec2(0, d)).rgb - texture(uPhoto, t - vec2(0, d)).rgb, vec3(0.33));
  s.albedo = c;
  s.tilt = -vec2(lx, ly) * 1.5;
  s.gloss = 0.9;
  return s;
}

void main() {
  vec2 p = worldPos(vUv);
  vec2 muv = regionUv(p);
  vec4 m = uFlat > 0.5 ? vec4(1.0) : texture(uMask, muv);
  float aa = clamp(fwidth(m.r) * 0.75, 0.004, 0.45);
  float alpha = uFlat > 0.5 ? 1.0 : smoothstep(0.5 - aa, 0.5 + aa, m.r);
  if (alpha < 0.004) discard;

  // --- body volume: an elliptical cylinder fitted to the silhouette on this row ---
  vec3 n0 = vec3(0.0, 0.0, 1.0);
  vec2 fp = p;
  if (uVolU >= 0.0 && uFlat < 0.5) {
    float vy = muv.y;
    vec2 lr = texture(uVol, vec2(uVolU, vy)).rg;
    float dy = 6.0 / uRegion.w;
    vec2 lr1 = texture(uVol, vec2(uVolU, vy + dy)).rg;
    vec2 lr0 = texture(uVol, vec2(uVolU, vy - dy)).rg;
    float hw = max(0.5 * (lr.g - lr.r), 4.0);
    float cx = 0.5 * (lr.g + lr.r);
    float t = clamp((p.x - cx) / hw, -1.0, 1.0);
    float dhw = clamp(0.5 * ((lr1.g - lr1.r) - (lr0.g - lr0.r)) / 12.0, -0.8, 0.8);
    float dcx = clamp(0.5 * ((lr1.g + lr1.r) - (lr0.g + lr0.r)) / 12.0, -0.8, 0.8);
    float nx = sign(t) * pow(abs(t), uVolShape.y) * uVolShape.x;
    float ny = -(dhw * (0.35 + 0.65 * abs(t)) + dcx * t) * 0.22 * uVolShape.x;
    n0 = normalize(vec3(nx, ny, sqrt(max(1.0 - nx * nx, 0.02))));
    // Cloth wraps round the body: the weave closes up towards the silhouette.
    float k = 0.9 * uVolShape.z;
    fp.x = cx + hw * (k > 0.01 ? asin(t * k) / k : t);
  }

  // --- cloth coordinates in centimetres, turned to this panel's grain ---
  vec2 q = fp - uGrain.yz;
  float ca = cos(uGrain.x), sa = sin(uGrain.x);
  vec2 uv = vec2(ca * q.x + sa * q.y, -sa * q.x + ca * q.y) / 6.0 + vec2(53.7, 17.3);

  Surface s;
  if (uPhotoOn > 0.5) s = photoCloth(uv); else s = weave(uv);
  vec2 micro = vec2(ca * s.tilt.x - sa * s.tilt.y, sa * s.tilt.x + ca * s.tilt.y);

  vec2 pert = micro;
  float shade = 1.0;

  if (uFlat < 0.5) {
    // --- turned edge: the cloth rolls over at every edge, which is what gives it thickness ---
    vec2 e1 = uMaskPx * 1.2;
    float gx = texture(uMask, muv + vec2(e1.x, 0)).g - texture(uMask, muv - vec2(e1.x, 0)).g;
    float gy = texture(uMask, muv + vec2(0, e1.y)).g - texture(uMask, muv - vec2(0, e1.y)).g;
    pert += -vec2(gx, gy) * 0.95 * uEdge;

    // --- lapel roll: the cloth curves away from the roll line ---
    if (uRollP.y > 0.0) {
      vec2 ab = normalize(uRoll.zw - uRoll.xy);
      vec2 perp = vec2(-ab.y, ab.x) * uRollP.x;
      float dist = dot(p - uRoll.xy, perp);
      float phi = uRollP.y * exp(-max(dist, 0.0) / uRollP.z);
      pert += -perp * phi;
    }

    // --- folds and the slight unevenness of hanging cloth ---
    for (int i = 0; i < 6; i++) {
      if (i >= uFoldN) break;
      vec2 d = p - uFold[i].xy;
      float fa = uFold[i].z;
      vec2 ax = vec2(cos(fa), sin(fa));
      float al = dot(d, ax), ac = dot(d, vec2(-ax.y, ax.x));
      float win = exp(-pow(al / uFold[i].w, 2.0));
      float w = uFoldP[i].x;
      // derivative of a gaussian ridge across the fold
      float dh = -2.0 * ac / (w * w) * exp(-(ac * ac) / (w * w)) * uFoldP[i].y * win;
      pert += -vec2(-ax.y, ax.x) * dh;
    }
    // hanging cloth is never perfectly flat: long soft drape lines, and a finer ripple from pressing
    vec2 dp = p * vec2(1.0 / 17.0, 1.0 / 95.0) + uGrain.yz * 0.01;
    float drape = fbm(dp + vec2(0.35, 0.0)) - fbm(dp - vec2(0.35, 0.0));
    vec2 rp = p / 9.0;
    vec2 ripple = vec2(fbm(rp + vec2(0.5, 0.0)) - fbm(rp - vec2(0.5, 0.0)), fbm(rp + vec2(0.0, 0.5)) - fbm(rp - vec2(0.0, 0.5)));
    pert += vec2(drape * 0.1, 0.0) * uDrape + ripple * 0.012 * uDrape;
    // seams and edges pucker slightly
    float nearEdge = 1.0 - smoothstep(0.55, 1.0, m.b);
    pert += ripple * 0.04 * nearEdge * uEdge;

    // --- stitching, seams and embroidery ---
    vec2 duv = muv;
    vec4 det = texture(uDetail, duv);
    vec2 e2 = uDetailPx * 1.2;
    vec4 dxp = texture(uDetail, duv + vec2(e2.x, 0)) - texture(uDetail, duv - vec2(e2.x, 0));
    vec4 dyp = texture(uDetail, duv + vec2(0, e2.y)) - texture(uDetail, duv - vec2(0, e2.y));
    // pick stitches sink into the cloth, seams are a shallow groove
    pert += vec2(dxp.r, dyp.r) * 0.55 * uDetailW.x + vec2(dxp.g, dyp.g) * 1.1 * uDetailW.y - vec2(dxp.b, dyp.b) * 1.2 * uDetailW.z;
    shade *= 1.0 - 0.13 * det.r * uDetailW.x - 0.32 * det.g * uDetailW.y;
    float th = smoothstep(0.25, 0.6, det.b) * uDetailW.z;
    if (th > 0.0) {
      float st = 0.82 + 0.18 * sin((p.x * 0.3 + p.y) * 14.0);
      s.albedo = mix(s.albedo, uThread * st, th);
      s.gloss = mix(s.gloss, 1.6, th);
    }
  } else {
    pert += vec2(fbm(p / 60.0) - 0.5, fbm(p / 60.0 + 9.0) - 0.5) * 0.12;
  }

  vec3 N = normalize(n0 + vec3(pert, 0.0));
  vec3 V = vec3(0.0, 0.0, 1.0);
  vec3 L1 = normalize(uLightDir);
  vec3 L2 = normalize(vec3(0.75, -0.05, 0.65));

  float w1 = 0.42;
  float d1 = max((dot(N, L1) + w1) / (1.0 + w1), 0.0);
  float d2 = max((dot(N, L2) + 0.4) / 1.4, 0.0);
  float sky = 0.5 - 0.5 * N.y;
  // the key light is a large softbox above: it falls off down the garment
  float fall = uFlat > 0.5 ? 1.0 : mix(1.03, 0.93, smoothstep(90.0, 560.0, p.y));
  vec3 light = (vec3(1.0, 0.99, 0.97) * 0.9 * d1 + vec3(0.92, 0.96, 1.0) * 0.2 * d2 + vec3(0.14) * mix(0.6, 1.25, sky)) * fall;
  if (uPattern == 99 && uFlat < 0.5) {
    // Not cloth: a pencil drawing on paper. The outline of every piece and every seam is a pencil line, with a
    // little hatching where the form turns away from the light.
    vec4 dk = texture(uDetail, muv);
    float outline = 1.0 - smoothstep(0.55, 0.88, m.g);
    float seams = max(smoothstep(0.2, 0.6, dk.g) * 0.8, smoothstep(0.2, 0.6, dk.r) * 0.45);
    float tooth = 0.8 + 0.4 * hash21(floor(p * 1.7));
    float turn = smoothstep(0.38, 0.05, d1);
    float hatch = turn * smoothstep(0.35, 0.65, 0.5 + 0.5 * sin((p.x + p.y * 0.8) * 1.15)) * 0.22;
    float pencil = clamp(max(outline, seams) * tooth + hatch * tooth, 0.0, 1.0);
    vec3 paper = vec3(0.975, 0.972, 0.955) * (0.985 + 0.03 * fbm(p / 5.0));
    vec3 drawn = mix(paper, vec3(0.17, 0.17, 0.2), pencil * 0.9);
    o = vec4(drawn * alpha, alpha);
    return;
  }
  s.albedo *= uTint;
  vec3 col = s.albedo * light * shade;

  // Sheen: the fuzz of the cloth lights up where the surface turns away from the eye.
  float nv = clamp(N.z, 0.0, 1.0);
  float rim = pow(1.0 - nv, 4.5);
  vec3 sheenCol = mix(s.albedo, vec3(1.0), 0.25) * 0.8 + vec3(0.012);
  col += sheenCol * uSheen * rim * (0.35 + 0.65 * d1) * shade;

  // Broad highlight from the key light.
  vec3 H = normalize(L1 + V);
  float nh = max(dot(N, H), 0.0);
  float spec = pow(nh, mix(4.0, 90.0, uGloss)) * uSpec * s.gloss;
  col += vec3(spec) * shade * mix(vec3(1.0), s.albedo * 3.0 + 0.2, 0.5);

  // gentle shoulder so highlights never clip
  col = col / (1.0 + max(col - 0.85, 0.0) * 0.9);
  vec3 sr = toSrgb(col);
  // print contrast: deepen the shadows, keep the highlights, and hold the dye's saturation
  sr = mix(sr, sr * sr * (3.0 - 2.0 * sr), 0.22);
  float lum = dot(sr, vec3(0.299, 0.587, 0.114));
  sr = clamp(mix(vec3(lum), sr, 1.06), 0.0, 1.0);
  vec3 outc = sr + (hash21(gl_FragCoord.xy) - 0.5) / 255.0;
  o = vec4(outc * alpha, alpha);
}`;

/** A sewn-on button: turned rim, dished face, four holes and the thread through them. */
export const BUTTON_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform vec3 uCentre;     // xy centre, z radius
uniform vec2 uSquash;     // x horizontal squash (side view), y seed
uniform vec3 uBase;
uniform vec3 uRim;
uniform vec3 uThread;
uniform float uShadow;    // 1 = draw the shadow pass
uniform float uStyle;     // 0 horn, 1 plain (corozo, resin, bone), 2 mother-of-pearl, 3 metal
uniform float uPhotoOn;   // 1 = the shop's own photo of this button is drawn
uniform sampler2D uPhoto;
uniform vec3 uPhotoFit;   // where the button is in its photo: centre (xy) and radius (z), as fractions of the image
uniform vec4 uPhotoBg;    // the photo's plain background colour (rgb); w = 1 when there is one to remove
${COMMON}

float holes(vec2 q) {
  float d = 1e3;
  for (int i = 0; i < 4; i++) {
    vec2 c = vec2(i < 2 ? -0.2 : 0.2, mod(float(i), 2.0) < 0.5 ? -0.2 : 0.2);
    d = min(d, length(q - c));
  }
  return d;
}
float height(vec2 q) {
  float r = length(q);
  float edge = -0.5 * smoothstep(0.9, 1.04, r);
  // A metal button is a shallow dome on a shank, with no holes.
  if (uStyle > 2.5) return 0.22 * (1.0 - r * r) + 0.1 * smoothstep(0.7, 0.82, r) * (1.0 - smoothstep(0.86, 1.0, r)) + edge;
  float rim = smoothstep(0.62, 0.8, r) * (1.0 - smoothstep(0.86, 1.02, r)) * 0.22;
  float dish = -0.1 * (1.0 - smoothstep(0.0, 0.66, r));
  float hole = -0.3 * (1.0 - smoothstep(0.07, 0.12, holes(q)));
  return rim + dish + edge + hole;
}
void main() {
  vec2 p = worldPos(vUv);
  float R = uCentre.z;
  if (uShadow > 0.5) {
    vec2 q = (p - uCentre.xy - vec2(0.16, 0.24) * R) / R;
    q.x /= uSquash.x;
    float s = 1.0 - smoothstep(0.75, 1.5, length(q));
    o = vec4(0.0, 0.0, 0.0, s * 0.55);
    return;
  }
  vec2 q = (p - uCentre.xy) / R;
  q.x /= uSquash.x;
  float r = length(q);
  float aa = max(fwidth(r), 1e-3);
  float alpha = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, r);
  if (alpha < 0.004) discard;
  if (uPhotoOn > 0.5) {
    // The shop's photograph of the real button, cut to a circle. It already carries its own holes, grain and
    // shine, so it is only darkened a little at the rim to sit on the cloth.
    vec4 shot = texture(uPhoto, uPhotoFit.xy + q * uPhotoFit.z);
    // Whatever is background in the photo (see-through, or its plain backdrop colour) is not button: at the
    // edge it is left out, and through the holes it shows the dark of the cloth behind.
    float back = max(1.0 - smoothstep(0.35, 0.65, shot.a), uPhotoBg.w * (1.0 - smoothstep(0.05, 0.11, distance(shot.rgb, uPhotoBg.rgb))));
    vec3 ph = pow(shot.rgb, vec3(2.2));
    ph *= 1.0 - 0.3 * smoothstep(0.86, 1.0, r);
    ph += vec3(1.0) * pow(max(1.0 - length(q - vec2(-0.32, -0.38)) * 1.5, 0.0), 3.0) * 0.06;
    ph = mix(ph, vec3(0.012), back);
    alpha *= 1.0 - back * smoothstep(0.8, 0.9, r);
    if (alpha < 0.004) discard;
    o = vec4(toSrgb(ph) * alpha, alpha);
    return;
  }
  float e = 0.04;
  float hx = height(q + vec2(e, 0)) - height(q - vec2(e, 0));
  float hy = height(q + vec2(0, e)) - height(q - vec2(0, e));
  vec3 N = normalize(vec3(-hx / (2.0 * e), -hy / (2.0 * e), 1.0));

  // horn: streaks of the darker colour drawn through the lighter one
  float ang = uSquash.y * 6.28;
  vec2 g = vec2(cos(ang) * q.x + sin(ang) * q.y, -sin(ang) * q.x + cos(ang) * q.y);
  float streak = fbm(vec2(g.x * 1.6 + uSquash.y * 20.0, g.y * 7.0 + vnoise(g * 3.0) * 1.5));
  float horn = uStyle < 0.5 ? 0.75 : uStyle < 1.5 ? 0.16 : 0.0;
  vec3 alb = mix(uBase, uRim, smoothstep(0.35, 0.8, streak) * horn);
  alb = mix(alb, uRim, smoothstep(0.84, 0.98, r) * 0.5);
  if (uStyle > 1.5 && uStyle < 2.5) {
    // mother-of-pearl: soft bands of colour that shift across the shell
    float band = fbm(g * vec2(2.2, 5.0) + uSquash.y * 9.0);
    alb = mix(alb, alb * (0.75 + 0.5 * cos(6.28 * (band + vec3(0.0, 0.33, 0.67)))), 0.22);
  }
  if (uStyle > 2.5) alb *= 0.78 + 0.22 * sin(atan(q.y, q.x) * 40.0 + r * 30.0) * 0.5;

  // thread: two stitches across each pair of holes
  float hd = holes(q);
  vec2 aq = abs(q);
  float sewn = uStyle > 2.5 ? 0.0 : 1.0;
  float bar = (1.0 - smoothstep(0.045, 0.075, abs(aq.y - 0.2))) * step(aq.x, 0.2) * sewn;
  float thr = max(bar, 0.0);
  float inHole = (1.0 - smoothstep(0.07, 0.11, hd)) * sewn;
  alb = mix(alb, vec3(0.012), inHole * (1.0 - thr));
  alb = mix(alb, uThread * (0.8 + 0.2 * sin(q.x * 90.0)), thr);
  if (thr > 0.5) N = normalize(vec3(0.0, (aq.y - 0.2) * 9.0 * sign(q.y), 1.0));

  vec3 L1 = normalize(vec3(-0.5, -0.62, 0.6));
  vec3 L2 = normalize(vec3(0.75, -0.05, 0.65));
  vec3 V = vec3(0.0, 0.0, 1.0);
  float d1 = max(dot(N, L1), 0.0), d2 = max(dot(N, L2), 0.0);
  vec3 col = alb * (0.95 * d1 + 0.25 * d2 + 0.24);
  vec3 H = normalize(L1 + V);
  float gloss = (thr > 0.5 ? 0.12 : 1.0) * (uStyle > 2.5 ? 2.4 : uStyle > 1.5 ? 1.6 : uStyle > 0.5 ? 0.7 : 1.0);
  col += vec3(1.0) * pow(max(dot(N, H), 0.0), 55.0) * 0.6 * gloss * (1.0 - inHole);
  col += vec3(0.9, 0.95, 1.0) * pow(max(dot(N, normalize(L2 + V)), 0.0), 30.0) * 0.12 * gloss * (1.0 - inHole);
  col += pow(1.0 - N.z, 3.0) * 0.12 * gloss;
  o = vec4(toSrgb(col) * alpha, alpha);
}`;

