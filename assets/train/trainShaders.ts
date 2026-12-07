/**
 * Original El Último Tren (v0.6.3.11.2) GLSL shaders adapted cleanly for Three.js
 * ShaderMaterial (sharing the single WebGLRenderer with Visor 3D de Pedro).
 *
 * Preserves:
 * - Procedural 4-channel surface shading (wood planks, ballast stones, sleeper fibers,
 *   2-octave ocote/oak bark, ocoxal needles, moss, stump rings, weathered paint/steel)
 * - Botanical alpha-cutout foliage cards with backlit translucency & white wildflower petals
 * - 4-species unified Sierra wind sway (grass/ferns, ocote, encino/aile/shrub, oyamel)
 * - Exterior morning Sierra daylight + contact AO + solid train ground shadow + hollow mist
 * - Warm 3-lamp cabin & wagon interior lighting + emissive bulbs + window daylight bounce
 * - ACES-style filmic tone curve + procedural Sierra morning sky dome with sun disk & clouds
 */

export const TRAIN_SUN_DIR: readonly [number, number, number] = (() => {
  const x = -0.77;
  const y = 0.42;
  const z = 0.62;
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
})();

export const TRAIN_FILL_DIR: readonly [number, number, number] = (() => {
  const x = 0.75;
  const y = 0.38;
  const z = -0.82;
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
})();

export const TRAIN_MORNING_HAZE: readonly [number, number, number] = [0.565, 0.654, 0.723];

export const TRAIN_WORLD_VS = /* glsl */ `
attribute vec3 aColor;
attribute float aSpec;

uniform vec3 uLight;
uniform vec3 uFillLight;
uniform vec3 uHalfVec;
uniform float uInteriorMode;
uniform float uWindTime;
uniform float uWindAmp;
uniform vec3 uWindVec;
uniform float uCanopyLight;
uniform vec2 uMaterialRange;
uniform vec2 uFogCenter;
uniform float uSceneScale;
uniform vec3 uHighlightTint;

varying vec3 vColor;
varying vec3 vWorldPos;
varying vec3 vDirectLight;
varying vec4 vSurface;
varying vec4 vSurfaceWeights;

vec2 mapMaterial(vec3 p, vec3 n, float material) {
  vec3 a = abs(n);
  vec2 face = a.y >= max(a.x, a.z) ? p.xz : (a.z >= a.x ? p.xy : p.zy);
  if (material < 1.5) return p.xz * 0.625;
  if (material > 23.5) return face;
  if (material < 2.5) {
    return a.y > 0.68
      ? vec2((p.x + p.z) * 0.72, (p.x - p.z) * 1.18)
      : vec2((a.x > a.z ? p.z : p.x) * 1.38, p.y * 0.50);
  }
  if (material < 3.5) return face * 1.18;
  if (material < 4.5) return p.xz;
  if (material < 5.5) return vec2(face.y * 1.56, face.x * 0.46);
  if (material < 6.5) return vec2(p.x * 2.0, p.z * 0.50 + (1.0 - a.y) * p.y * 0.26);
  if (material < 7.5) return face * vec2(1.53, 0.96);
  if (material < 8.5) return face * vec2(0.78, 1.18);
  if (material < 9.5) return face * 1.32;
  if (material < 10.5) return face * 2.8;
  if (material < 11.5) {
    return a.y > 0.68
      ? vec2((p.x + p.z) * 0.66, (p.x - p.z) * 1.24)
      : vec2((a.x > a.z ? p.z : p.x) * 1.48, p.y * 0.46);
  }
  if (material < 12.5) return face * 1.46;
  if (material < 13.5) return p.xz * 0.625;
  if (material < 14.5) return face * 1.28;
  return face * 2.1;
}

vec4 surfaceWeights(float id) {
  if (id < 1.5) return vec4(0.86, 0.0, 0.0, 0.24);
  if (id < 2.5) return vec4(0.0, 0.14, 1.34, 0.28);
  if (id < 3.5) return vec4(0.0, 0.52, 0.0, 0.68);
  if (id < 4.5) return vec4(0.0, 1.30, 0.0, 0.27);
  if (id < 5.5) return vec4(0.0, 0.0, 0.92, 0.26);
  if (id < 6.5) return vec4(0.0, 0.0, 1.23, 0.26);
  if (id < 7.5) return vec4(0.14, 0.0, 0.09, 0.43);
  if (id < 8.5) return vec4(0.14, 0.0, 0.07, 0.29);
  if (id < 9.5) return vec4(0.24, 0.48, 0.0, 0.42);
  if (id < 10.5) return vec4(0.23, 0.0, 0.38, 0.0);
  if (id < 11.5) return vec4(0.0, 0.0, 1.48, 0.34);
  if (id < 12.5) return vec4(0.58, 0.24, 0.0, 0.36);
  if (id < 13.5) return vec4(1.16, 0.16, 0.0, 0.32);
  if (id < 14.5) return vec4(0.18, 0.44, 0.0, 0.48);
  return vec4(0.0, 0.0, 0.65, 0.22);
}

void main() {
  float material = floor(aSpec * 0.25);
  float surfaceGloss = aSpec - material * 4.0;
  float isCard = step(15.5, material) * (1.0 - step(23.5, material));
  float isFoliageVert = max(step(surfaceGloss, 0.02), isCard * step(surfaceGloss, 0.024));

  // World position in native El Último Tren meters (undoing uniform root scale)
  vec4 worldScaled = modelMatrix * vec4(position, 1.0);
  vec3 p = worldScaled.xyz / max(uSceneScale, 0.001);
  vec3 n = isCard > 0.5
    ? vec3(0.0, 1.0, 0.0)
    : normalize(mat3(modelMatrix) * normal);

  if (uWindAmp > 0.001) {
    float isFoliage = step(surfaceGloss, 0.02);
    float wx = p.x;
    float wz = p.z;
    float gust = uWindVec.z;
    vec2 wDir = uWindVec.xy;
    vec2 wPerp = vec2(-wDir.y, wDir.x);
    float treePhase = wx * 0.23 + wz * 0.19 + sin(wx * 0.07 - wz * 0.09) * 2.3 + position.y * 0.16;
    float ph1 = uWindTime * (1.18 + gust * 0.92) + treePhase;
    float ph2 = uWindTime * (2.05 + gust * 1.05) - wx * 0.14 + wz * 0.27 + position.y * 0.34;

    float isGrass = 1.0 - smoothstep(0.001, 0.003, surfaceGloss);
    float isOcote = smoothstep(0.002, 0.004, surfaceGloss) * (1.0 - smoothstep(0.007, 0.009, surfaceGloss));
    float isEncino = smoothstep(0.007, 0.009, surfaceGloss) * (1.0 - smoothstep(0.012, 0.014, surfaceGloss));
    float isOyamel = smoothstep(0.012, 0.014, surfaceGloss);

    float grassH = smoothstep(-0.18, 0.86, position.y) * (1.0 - smoothstep(1.25, 2.20, position.y));
    float grassLean = (0.018 + gust * 0.078) * grassH * isGrass;
    float grassOsc = (sin(ph1 * 1.12) * 0.65 + cos(ph2 * 1.32) * 0.35) * (0.012 + gust * 0.034) * grassH * isGrass;
    float ocoteH = smoothstep(2.0, 11.2, position.y);
    float encinoH = smoothstep(1.1, 7.8, position.y);
    float oyamelH = smoothstep(1.8, 11.5, position.y);
    float canopyAmp = (0.022 + gust * 0.105) * ocoteH * isOcote
                    + (0.013 + gust * 0.058) * encinoH * isEncino
                    + (0.008 + gust * 0.036) * oyamelH * isOyamel;
    float oscA = sin(ph1) * 0.68 + cos(ph2) * 0.32;
    float oscB = cos(ph1 * 0.84 + 0.65) * 0.62 + sin(ph2 * 0.92) * 0.38;
    vec2 disp = wDir * (grassLean + canopyAmp * 0.30 + grassOsc * 0.75 + canopyAmp * oscA)
              + wPerp * (grassOsc * 0.32 + canopyAmp * 0.40 * oscB);
    disp *= uWindAmp * isFoliage;
    p.x += disp.x;
    p.z += disp.y;
  }

  float hemi = isCard > 0.5 ? clamp(normal.z, 0.0, 1.0) : (n.y * 0.5 + 0.5);
  vDirectLight = vec3(0.0);

  if (uInteriorMode > 0.5) {
    if (surfaceGloss > 1.5) {
      vColor = aColor * 1.26;
    } else {
      vec3 l1 = vec3(-6.35, 3.04, 0.0) - p;
      vec3 l2 = vec3(-3.33, 3.04, 0.0) - p;
      vec3 l3 = vec3(1.38, 3.08, 0.0) - p;
      float d1 = length(l1);
      float d2 = length(l2);
      float d3 = length(l3);
      float att1 = 1.0 / (1.0 + 0.15 * d1 * d1);
      float att2 = 1.0 / (1.0 + 0.15 * d2 * d2);
      float att3 = 1.0 / (1.0 + 0.18 * d3 * d3);
      float n1 = max(dot(n, l1 / max(d1, 0.001)), 0.0) * 0.72 + 0.28;
      float n2 = max(dot(n, l2 / max(d2, 0.001)), 0.0) * 0.72 + 0.28;
      float n3 = max(dot(n, l3 / max(d3, 0.001)), 0.0) * 0.72 + 0.28;
      vec3 warm = vec3(1.18, 0.92, 0.63) * (att1 * n1 + att2 * n2 + att3 * n3) * 0.78;
      float cabWindowBoost = smoothstep(0.05, 0.80, p.x) * 0.16;
      float sideDay = (1.0 - abs(n.y)) * 0.15 + max(n.y, 0.0) * 0.09 + max(-n.y, 0.0) * 0.06 + cabWindowBoost;
      vec3 dayFill = vec3(0.76, 0.86, 0.82) * (sideDay * uCanopyLight);
      vec3 ambInt = mix(vec3(0.32, 0.34, 0.36), vec3(0.45, 0.42, 0.38), hemi) * 0.80;
      float specInt = pow(max(dot(n, uHalfVec), 0.0), 18.0) * surfaceGloss * 0.26;
      vColor = aColor * (ambInt + warm + dayFill) + vec3(1.0, 0.90, 0.72) * specInt;
    }
  } else if (isCard > 0.5) {
    float cSun = clamp(normal.z, 0.22, 1.0);
    vec3 ambientLeaf = aColor * mix(vec3(0.29, 0.35, 0.37), vec3(0.54, 0.65, 0.58), cSun);
    vec3 sunLeaf = aColor * vec3(1.27, 1.13, 0.88) * (cSun * cSun * 0.76);
    vColor = ambientLeaf + sunLeaf;
    vDirectLight = sunLeaf;
  } else {
    float ndl = dot(n, uLight);
    float sun = max(ndl, 0.0);
    float wrapSun = clamp((ndl + 0.36) / 1.36, 0.0, 1.0);
    float fill = max(dot(n, uFillLight), 0.0);
    vec3 ambient = mix(vec3(0.36, 0.43, 0.54), vec3(0.66, 0.75, 0.83), hemi);
    float isBark = step(1.5, material) * (1.0 - step(2.5, material))
                 + step(10.5, material) * (1.0 - step(11.5, material));
    float barkRim = isBark * (1.0 - abs(n.y)) * wrapSun * wrapSun * 0.12;
    float effSun = mix(sun, wrapSun * 0.76 + sun * 0.20, isFoliageVert);
    vec3 translucency = vec3(0.16, 0.17, 0.065) * (wrapSun * wrapSun * hemi * isFoliageVert);
    float polished = step(24.5, material);
    float spec = pow(max(dot(n, uHalfVec), 0.0), mix(29.0, 46.0, polished)) * surfaceGloss * mix(0.27, 0.44, polished);
    vec3 direct = aColor * (vec3(1.46, 1.20, 0.91) * (effSun * 1.06) + translucency + vec3(1.18, 0.92, 0.62) * barkRim)
                + vec3(1.0, 0.92, 0.78) * spec;
    vColor = aColor * (ambient * 0.62 + vec3(0.54, 0.67, 0.75) * (fill * 0.19)) + direct;
    vDirectLight = direct;
  }

  vColor += uHighlightTint;

  vSurface = vec4(0.0);
  vSurfaceWeights = vec4(0.0);
  if (isCard > 0.5) {
    float cardIdx = material - 16.0;
    float tileCol = mod(cardIdx, 4.0);
    float tileRow = floor(cardIdx * 0.25);
    vec2 cardUv = vec2(
      (tileCol + clamp(normal.x, 0.015, 0.985)) * 0.25,
      (tileRow + clamp(normal.y, 0.015, 0.985)) * 0.5
    );
    float cardTag = material > 20.5 && material < 21.5 ? -11.0 : -10.0;
    vSurface = vec4(cardUv, cardTag, 1.0);
  } else if (material > 0.5) {
    float distanceToView = distance(p.xz, uFogCenter);
    float patternStrength = 1.0 - smoothstep(uMaterialRange.x * 0.46, uMaterialRange.x, distanceToView);
    if (material < 1.5) patternStrength *= max(0.76, uMaterialRange.y);
    float weather = 0.0;
    if (material < 1.5) weather = -1.0;
    else if (material < 2.5) weather = -6.0;
    else if (material > 3.5 && material < 4.5) weather = -8.0;
    else if (material > 5.5 && material < 6.5) weather = -7.0;
    else if (material > 6.5 && material < 8.5) weather = (material < 7.5 ? 1.0 : 0.64) * (0.29 + 0.85 * (1.0 - smoothstep(1.62, 2.23, p.y)));
    else if (material > 10.5 && material < 11.5) weather = -3.0;
    else if (material > 12.5 && material < 13.5) weather = -2.0;
    else if (material > 13.5 && material < 14.5) weather = -4.0;
    else if (material > 14.5 && material < 15.5) weather = -5.0;
    else if (material > 23.5 && material < 24.5) weather = uInteriorMode < 0.5 ? -9.0 : 0.0;
    else if (material > 24.5) weather = 0.18;
    vSurface = vec4(mapMaterial(position, normal, material), weather, patternStrength);
    vSurfaceWeights = surfaceWeights(material);
  }

  vWorldPos = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p * uSceneScale, 1.0);
}
`;

export const TRAIN_WORLD_FS = /* glsl */ `
precision highp float;

uniform vec2 uFogCenter;
uniform float uFogMode;
uniform float uFogStart;
uniform float uFogEnd;
uniform vec3 uAtmosParams;
uniform float uInteriorMode;
uniform vec3 uLight;
uniform sampler2D uSurfaceMap;
uniform sampler2D uFoliageMap;

varying vec3 vColor;
varying vec3 vWorldPos;
varying vec3 vDirectLight;
varying vec4 vSurface;
varying vec4 vSurfaceWeights;

vec3 filmicTone(vec3 c) {
  vec3 x = pow(max(c, 0.0), vec3(1.13)) * 1.11;
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

vec3 materialColor(vec3 color, float dView) {
  float tag = vSurface.z;
  float w = vSurface.w;
  vec2 uv = vSurface.xy;
  if (tag < -8.5) {
    float board = floor(uv.y * 6.45);
    float row = fract(uv.y * 6.45);
    vec4 grain = texture2D(uSurfaceMap, vec2(uv.y * 3.17 + board * 0.271, uv.x * 0.116 + board * 0.113));
    float smoothing = min(0.086, 0.020 + dView * 0.0033);
    float edge = 1.0 - smoothstep(0.012, 0.035 + smoothing, min(row, 1.0 - row) + (grain.b - 0.5) * 0.012);
    float lightEdge = smoothstep(0.024, 0.049, row) * (1.0 - smoothstep(0.055, 0.104, row));
    float rough = (grain.b - 0.50) * 0.63 + (fract(board * 0.618 + 0.42) - 0.50) * 0.21 + (row - 0.5) * 0.065;
    float grime = smoothstep(0.42, 0.71, grain.a) * (1.0 - smoothstep(1.58, 2.05, vWorldPos.y));
    float eaves = smoothstep(2.93, 3.28, vWorldPos.y);
    float boardRead = 1.0 - smoothstep(12.0, 35.0, dView);
    vec3 wood = color * (1.0 + w * (rough - edge * (0.20 + boardRead * 0.25) + lightEdge * 0.12 - grime * 0.23 - eaves * 0.32));
    return wood + vec3(0.075, 0.027, 0.006) * (max(grain.b - 0.47, 0.0) * w);
  }
  if (tag < -7.5) {
    vec4 large = texture2D(uSurfaceMap, uv * vec2(0.375, 0.43));
    vec4 small = texture2D(uSurfaceMap, uv * vec2(0.875, 0.96) + vec2(0.32, 0.21));
    float chippings = mix(large.g, small.g, 0.34);
    float tieDist = abs(fract((uv.x + 24.0) / 0.96) - 0.5) * 0.96;
    float tieShadow = (1.0 - smoothstep(0.13, 0.27, tieDist)) * (1.0 - smoothstep(1.20, 1.43, abs(uv.y)));
    vec3 coarse = color * (0.37 + chippings * 0.96) + vec3(0.093, 0.085, 0.074) * max(chippings - 0.42, 0.0);
    return mix(color, coarse * (1.0 - 0.40 * tieShadow), w);
  }
  if (tag < -6.5) {
    vec4 fibers = texture2D(uSurfaceMap, uv);
    float split = smoothstep(0.43, 0.76, 1.0 - fibers.b) * smoothstep(0.36, 0.67, fibers.a);
    return color * (1.0 + w * ((fibers.b - 0.52) * 0.74 - split * 0.39));
  }
  vec4 maps = texture2D(uSurfaceMap, uv);
  float grain = dot(maps - vec4(0.49, 0.49, 0.48, 0.48), vSurfaceWeights);
  vec3 outCol = color * (1.0 + grain * w);
  if (tag > 0.0) {
    float wear = tag * max(maps.a - 0.54, 0.0);
    vec3 patina = vec3(0.18, 0.096, 0.047) - color * 0.44;
    return outCol + w * (patina * wear);
  }
  if (tag < -5.5) {
    vec4 hi = texture2D(uSurfaceMap, vec2(vSurface.x * 2.45, vSurface.y * 1.60));
    float barkVal = maps.b * 0.64 + hi.b * 0.36;
    float furrow = 1.0 - smoothstep(0.26, 0.50, barkVal);
    float deepCrack = 1.0 - smoothstep(0.16, 0.34, hi.b);
    float ridge = smoothstep(0.54, 0.82, barkVal);
    float baseMoss = (1.0 - smoothstep(0.0, 1.45, vWorldPos.y + 0.25)) * smoothstep(0.46, 0.78, maps.g) * 0.34;
    outCol = mix(outCol, outCol * vec3(0.32, 0.26, 0.23), clamp(furrow * 0.62 + deepCrack * 0.30, 0.0, 0.84) * w);
    outCol += vec3(0.095, 0.062, 0.034) * (ridge * w);
    outCol = mix(outCol, vec3(0.20, 0.30, 0.16), baseMoss * w);
    return outCol;
  }
  if (tag < -4.5) {
    vec2 rc = fract(vSurface.xy * 0.5 + 0.5) - 0.5;
    float rad = length(rc) * 18.0 + (maps.b - 0.5) * 1.4;
    float ring = sin(rad * 6.283) * 0.5 + 0.5;
    float barkRim = smoothstep(4.2, 5.6, rad);
    outCol *= mix(0.84, 1.08, ring);
    outCol = mix(outCol, outCol * vec3(0.56, 0.48, 0.42), barkRim * 0.65 * w);
    return outCol;
  }
  if (tag < -3.5) {
    vec4 hi = texture2D(uSurfaceMap, vSurface.xy * 2.6);
    float tuft = smoothstep(0.36, 0.78, maps.g * 0.48 + maps.a * 0.24 + hi.r * 0.28);
    return outCol + w * vec3(-0.01, 0.115, -0.035) * (tuft - 0.36);
  }
  if (tag < -2.5) {
    vec4 hi = texture2D(uSurfaceMap, vec2(vSurface.x * 2.30, vSurface.y * 1.55));
    float barkVal = maps.b * 0.62 + hi.b * 0.38;
    float furrow = 1.0 - smoothstep(0.25, 0.49, barkVal);
    float deepCrack = 1.0 - smoothstep(0.15, 0.33, hi.b);
    float plate = smoothstep(0.43, 0.75, barkVal * 0.68 + hi.g * 0.32) * smoothstep(0.28, 0.70, maps.a);
    float scaleCrack = smoothstep(0.42, 0.59, 1.0 - hi.g) * smoothstep(0.37, 0.72, 1.0 - maps.a);
    outCol *= mix(vec3(1.0), vec3(0.61, 0.55, 0.50), scaleCrack * w * 0.48);
    float baseMoss = (1.0 - smoothstep(0.0, 1.25, vWorldPos.y + 0.25)) * smoothstep(0.50, 0.80, maps.g) * 0.26;
    outCol = mix(outCol, outCol * vec3(0.26, 0.20, 0.18), clamp(furrow * 0.68 + deepCrack * 0.28, 0.0, 0.88) * w);
    outCol += vec3(0.125, 0.084, 0.045) * (plate * w);
    outCol = mix(outCol, vec3(0.19, 0.29, 0.15), baseMoss * w);
    return outCol;
  }
  if (tag < -0.5) {
    vec4 macro = texture2D(uSurfaceMap, uv * 0.20 + vec2(0.21, 0.37));
    vec4 needles = texture2D(uSurfaceMap, uv * 1.9 + vec2(0.13, 0.29));
    float micro = 1.0 - smoothstep(5.0, 22.0, dView);
    float duff = smoothstep(0.25, 0.72, macro.a);
    float moss = smoothstep(0.47, 0.70, macro.g) * (1.0 - duff) * step(-1.5, tag);
    float fleck = max(needles.r - 0.49, 0.0);
    float crevice = smoothstep(0.45, 0.70, 1.0 - needles.r);
    vec3 base = outCol * mix(vec3(0.54, 0.45, 0.37), vec3(0.86, 0.72, 0.58), duff);
    base = mix(base, outCol * vec3(0.58, 0.82, 0.56), moss * 0.62);
    vec3 relief = base * (1.0 - crevice * (0.15 + 0.23 * micro)) + vec3(0.36, 0.23, 0.135) * fleck * (0.61 + 0.62 * micro);
    return mix(color, relief, max(0.64, w));
  }
  return outCol;
}

float softRectangle(vec2 spot, vec2 center, vec2 halfSize, float edge) {
  vec2 delta = abs(spot - center) - halfSize;
  return 1.0 - smoothstep(-edge, edge, max(delta.x, delta.y));
}

float solidTrainShadow(vec3 p, vec2 slope) {
  if (p.y > 0.45 || p.x < -12.5 || p.x > 13.0 || abs(p.z) > 7.0) return 0.0;
  vec2 atDeck = p.xz + (1.38 - p.y) * slope;
  vec2 atRoof = p.xz + (3.12 - p.y) * slope;
  float chassis = softRectangle(atDeck, vec2(-0.72, 0.0), vec2(8.5, 1.22), 0.24);
  float wagon = softRectangle(atRoof, vec2(-4.84, 0.0), vec2(3.84, 1.23), 0.40);
  float engine = softRectangle(atRoof, vec2(2.96, 0.0), vec2(2.84, 0.84), 0.42);
  return max(chassis, max(wagon, engine) * 0.87);
}

float trainContact(vec3 p) {
  if (p.x < -11.1 || p.x > 8.3 || p.y > 1.9 || abs(p.z) > 2.1) return 1.0;
  float reach = softRectangle(p.xz, vec2(-0.84, 0.0), vec2(8.40, 1.17), 0.65);
  return 1.0 - reach * mix(0.55, 0.20, smoothstep(0.35, 1.5, p.y));
}

void main() {
  float fog = 0.0;
  vec3 baseCol = vColor;
  float sunAlign = 0.0;
  float daylight = 1.0;
  float isExtTrain = (uFogMode > 1.5 && uFogMode < 2.5 && uInteriorMode < 0.5) ? 1.0 : 0.0;
  float dView = distance(vWorldPos.xz, uFogCenter);

  if (uFogMode < 1.5 || isExtTrain > 0.5 || uFogMode > 2.5) {
    vec2 toVert = vWorldPos.xz - uFogCenter;
    float scattering = dot(toVert / max(dView, 0.001), normalize(uLight.xz));
    sunAlign = max(0.0, scattering);
  }

  if (vSurface.z < -9.5) {
    vec4 leafTex = texture2D(uFoliageMap, vSurface.xy);
    float alphaCut = mix(0.48, 0.29, smoothstep(16.0, 85.0, dView));
    if (leafTex.a < alphaCut) discard;
    float tipMask = smoothstep(0.54, 0.88, leafTex.g);
    vec3 leafGrade = mix(vec3(0.80, 0.87, 0.91), vec3(1.10, 0.99, 0.88), tipMask);
    vec3 painted = baseCol * (leafTex.rgb * leafGrade);
    float leafValue = dot(painted, vec3(0.26, 0.62, 0.12));
    painted = mix(painted, leafValue * vec3(0.79, 0.90, 0.72), 0.22);
    float backLit = pow(sunAlign, 1.75) * smoothstep(0.28, 0.90, leafTex.g);
    painted += vec3(0.16, 0.13, 0.038) * (backLit * 0.56);
    if (vSurface.z < -10.5) {
      float petal = smoothstep(0.76, 0.90, leafTex.b) * smoothstep(0.82, 0.94, leafTex.r);
      painted = mix(painted, vec3(0.96, 0.94, 0.86), petal * 0.88);
    }
    baseCol = painted;
  } else if (vSurface.w > 0.002) {
    baseCol = materialColor(baseCol, dView);
  }

  if ((uFogMode < 1.5 || isExtTrain > 0.5) && uInteriorMode < 0.5) {
    vec2 slope = uLight.xz / uLight.y;
    float blocked = 0.0;
    if (uFogMode < 1.5) blocked = solidTrainShadow(vWorldPos, slope);
    daylight = 1.0 - blocked;
    vec3 sunShare = clamp(vDirectLight / max(vColor, vec3(0.025)), 0.0, 1.0);
    baseCol *= vec3(1.0) - sunShare * (blocked * mix(0.83, 0.92, uAtmosParams.y));
    if (uFogMode < 1.5) {
      baseCol *= trainContact(vWorldPos);
    } else {
      float chassis = smoothstep(0.42, 1.56, vWorldPos.y);
      baseCol *= mix(0.54, 1.0, chassis);
    }
  }

  if (uFogMode < 0.5) {
    float wx = vWorldPos.x;
    float wz = vWorldPos.z;
    float midDepth = smoothstep(18.0, uFogEnd * 0.79, dView);
    float luma = dot(baseCol, vec3(0.299, 0.587, 0.114));
    vec3 mistTone = mix(vec3(luma), vec3(0.43, 0.52, 0.61), 0.56);
    baseCol = mix(baseCol, mistTone, midDepth * 0.47);
    float baseFog = smoothstep(uFogStart * 0.62, uFogEnd, dView);
    float drift = uAtmosParams.z * 0.022;
    float pocket = (sin(wx * 0.049 + wz * 0.036 + drift) * 0.5 + 0.5)
                 * (cos(wx * 0.036 - wz * 0.057 + 1.05) * 0.5 + 0.5);
    float hollow = (1.0 - smoothstep(0.08, 3.5, vWorldPos.y)) * smoothstep(9.0, 31.0, dView);
    float lowMist = (1.0 - smoothstep(0.25, 5.8, vWorldPos.y)) * smoothstep(10.0, uFogEnd * 0.58, dView) * 0.46;
    float localMist = pocket * hollow * 0.26 * uAtmosParams.x;
    float combinedMist = clamp(lowMist + localMist, 0.0, 0.80);
    fog = clamp(baseFog + combinedMist * (1.0 - baseFog), 0.0, 1.0);
  } else if (uFogMode < 1.5) {
    float adx = abs(vWorldPos.x - uFogCenter.x);
    fog = smoothstep(42.0, 74.0, adx);
  }

  vec3 coolMist = mix(vec3(0.395, 0.485, 0.566), vec3(0.582, 0.672, 0.745), fog * 0.78);
  vec3 warmMist = vec3(0.925, 0.852, 0.695);
  vec3 fogCol = mix(coolMist, warmMist, pow(sunAlign, 1.55) * 0.56);
  fogCol = mix(fogCol, vec3(0.81, 0.75, 0.63), daylight * sunAlign * 0.11);
  vec3 outRgb = mix(baseCol, fogCol, fog);
  if (uFogMode < 1.5 || isExtTrain > 0.5 || uFogMode > 2.5) outRgb = filmicTone(outRgb);
  gl_FragColor = vec4(outRgb, 1.0);
}
`;

export const TRAIN_SKY_VS = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 mv = viewMatrix * modelMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
}
`;

export const TRAIN_SKY_FS = /* glsl */ `
precision highp float;

uniform vec3 uSun;
uniform sampler2D uSkyAtlas;
varying vec3 vDir;

vec3 filmicSky(vec3 c) {
  vec3 x = pow(max(c, 0.0), vec3(1.13)) * 1.11;
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

void main() {
  vec3 ray = normalize(vDir);
  float bearing = atan(ray.z, ray.x);
  vec2 uv = vec2(bearing * 0.15915494 + 0.5, clamp((ray.y + 0.14) / 1.14, 0.002, 0.998));
  vec3 sky = texture2D(uSkyAtlas, uv).rgb;
  float sunCos = clamp(dot(ray, uSun), 0.0, 1.0);
  float aureole = pow(sunCos, 32.0) * 0.19 + pow(sunCos, 158.0) * 0.23;
  sky += vec3(1.0, 0.82, 0.56) * aureole;
  float sunGap = length(ray - uSun);
  float disk = 1.0 - smoothstep(0.009, 0.017, sunGap);
  sky = mix(sky, vec3(1.23, 1.09, 0.77), disk);
  gl_FragColor = vec4(filmicSky(sky), 1.0);
}
`;
