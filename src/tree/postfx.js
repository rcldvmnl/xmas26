// ============================================================================
//  Real-Time WebGL 1.0 Cinema Post-Processing Pipeline (Zero Dependencies)
//  Engineered for iPhone 11 Pro Max Safari (TBDR-friendly RGBA8 mip chain):
//    1. Depth-of-Field (9-tap Poisson bokeh gather from 88x74 depthMap)
//    2. Bright + Emissive extraction -> Dual-Kawase Bloom (1/2 -> 1/4 -> 1/8)
//    3. 35mm Film Halation (warm red-amber chromatic outer rim bleed)
//    4. Anamorphic Star Streak Flare + Translucent Optical Lens Ghost Rings
//    5. Filmic ACES Tonemap + Fine Anti-Banding Grain
// ============================================================================

const VERT_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

// Pass 1: Depth-of-Field + Bright/Emissive Pre-filter
const PREFILTER_FRAG = `
precision mediump float;
varying vec2 v_uv;
uniform sampler2D u_scene;
uniform sampler2D u_aux;
uniform vec2 u_texel;
uniform float u_dofStrength;
uniform float u_focusDepth;

void main() {
  vec2 aux = texture2D(u_aux, v_uv).rg;
  float depth = aux.r;
  float em = aux.g;

  float coc = smoothstep(0.08, 0.72, abs(depth - u_focusDepth)) * u_dofStrength;
  vec3 col = texture2D(u_scene, v_uv).rgb;

  if (coc > 0.02) {
    vec2 r = u_texel * (1.2 + coc * 7.5);
    col = col * 0.24;
    col += texture2D(u_scene, v_uv + vec2( r.x,  0.0)).rgb * 0.11;
    col += texture2D(u_scene, v_uv + vec2(-r.x,  0.0)).rgb * 0.11;
    col += texture2D(u_scene, v_uv + vec2( 0.0,  r.y)).rgb * 0.11;
    col += texture2D(u_scene, v_uv + vec2( 0.0, -r.y)).rgb * 0.11;
    col += texture2D(u_scene, v_uv + vec2( r.x * 0.7,  r.y * 0.7)).rgb * 0.08;
    col += texture2D(u_scene, v_uv + vec2(-r.x * 0.7,  r.y * 0.7)).rgb * 0.08;
    col += texture2D(u_scene, v_uv + vec2( r.x * 0.7, -r.y * 0.7)).rgb * 0.08;
    col += texture2D(u_scene, v_uv + vec2(-r.x * 0.7, -r.y * 0.7)).rgb * 0.08;
  }

  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  float soft = max(0.0, lum - 0.32) / max(0.001, lum);
  vec3 bright = col * (soft * 0.78 + em * 1.15);
  gl_FragColor = vec4(clamp(bright, 0.0, 1.0), 1.0);
}
`;

// Dual-Kawase 5-tap Downsample
const KAWASE_DOWN_FRAG = `
precision mediump float;
varying vec2 v_uv;
uniform sampler2D u_tex;
uniform vec2 u_halfpixel;

void main() {
  vec4 sum = texture2D(u_tex, v_uv) * 4.0;
  sum += texture2D(u_tex, v_uv - u_halfpixel);
  sum += texture2D(u_tex, v_uv + u_halfpixel);
  sum += texture2D(u_tex, v_uv + vec2(u_halfpixel.x, -u_halfpixel.y));
  sum += texture2D(u_tex, v_uv + vec2(-u_halfpixel.x, u_halfpixel.y));
  gl_FragColor = sum / 8.0;
}
`;

// Dual-Kawase Tent Upsample
const KAWASE_UP_FRAG = `
precision mediump float;
varying vec2 v_uv;
uniform sampler2D u_tex;
uniform vec2 u_halfpixel;

void main() {
  vec4 sum = texture2D(u_tex, v_uv + vec2(-u_halfpixel.x * 2.0, 0.0));
  sum += texture2D(u_tex, v_uv + vec2(-u_halfpixel.x, u_halfpixel.y)) * 2.0;
  sum += texture2D(u_tex, v_uv + vec2(0.0, u_halfpixel.y * 2.0));
  sum += texture2D(u_tex, v_uv + vec2(u_halfpixel.x, u_halfpixel.y)) * 2.0;
  sum += texture2D(u_tex, v_uv + vec2(u_halfpixel.x * 2.0, 0.0));
  sum += texture2D(u_tex, v_uv + vec2(u_halfpixel.x, -u_halfpixel.y)) * 2.0;
  sum += texture2D(u_tex, v_uv + vec2(0.0, -u_halfpixel.y * 2.0));
  sum += texture2D(u_tex, v_uv + vec2(-u_halfpixel.x, -u_halfpixel.y)) * 2.0;
  gl_FragColor = sum / 12.0;
}
`;

// Final Filmic Composite: DoF Scene + Bloom + 35mm Halation + Anamorphic Flare + Lens Ghosts + ACES + Grain
const COMPOSITE_FRAG = `
precision mediump float;
varying vec2 v_uv;
uniform sampler2D u_scene;
uniform sampler2D u_aux;
uniform sampler2D u_bloomTight;
uniform sampler2D u_bloomWide;
uniform vec2 u_texel;
uniform vec2 u_starPos;
uniform float u_starIntensity;
uniform float u_starFlash;
uniform float u_dofStrength;
uniform float u_focusDepth;
uniform float u_time;
uniform float u_beatPulse;
uniform float u_supernova;
uniform float u_ambientMix;

vec3 aces(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

void main() {
  // Note: flip Y for star position because WebGL v_uv.y=1 is top
  vec2 starUv = vec2(u_starPos.x, 1.0 - u_starPos.y);
  vec2 aux = texture2D(u_aux, v_uv).rg;
  float depth = aux.r;
  float coc = smoothstep(0.08, 0.72, abs(depth - u_focusDepth)) * u_dofStrength;

  // Sharp focal-plane ASCII + smooth bokeh gather out of focus
  vec3 base = texture2D(u_scene, v_uv).rgb;
  if (coc > 0.025) {
    vec2 rad = u_texel * (1.2 + coc * (7.5 + u_ambientMix * 10.0));
    vec3 blur = base * 0.22;
    blur += texture2D(u_scene, v_uv + vec2( rad.x,  0.0)).rgb * 0.12;
    blur += texture2D(u_scene, v_uv + vec2(-rad.x,  0.0)).rgb * 0.12;
    blur += texture2D(u_scene, v_uv + vec2( 0.0,  rad.y)).rgb * 0.12;
    blur += texture2D(u_scene, v_uv + vec2( 0.0, -rad.y)).rgb * 0.12;
    blur += texture2D(u_scene, v_uv + vec2( rad.x * 0.71,  rad.y * 0.71)).rgb * 0.075;
    blur += texture2D(u_scene, v_uv + vec2(-rad.x * 0.71,  rad.y * 0.71)).rgb * 0.075;
    blur += texture2D(u_scene, v_uv + vec2( rad.x * 0.71, -rad.y * 0.71)).rgb * 0.075;
    blur += texture2D(u_scene, v_uv + vec2(-rad.x * 0.71, -rad.y * 0.71)).rgb * 0.075;
    base = mix(base, blur, clamp(coc * 1.15, 0.0, 1.0));
  }

  // Dual-Kawase optical bloom layers
  vec3 bloomTight = texture2D(u_bloomTight, v_uv).rgb;
  vec3 bloomWide = texture2D(u_bloomWide, v_uv).rgb;

  // 35mm film halation: warm red-amber outer bleed around strong highlights
  float halR = texture2D(u_bloomWide, v_uv + vec2(0.004, 0.0)).r;
  float halG = texture2D(u_bloomWide, v_uv).g;
  float halB = texture2D(u_bloomWide, v_uv - vec2(0.003, 0.0)).b;
  vec3 halation = max(vec3(0.0), vec3(halR, halG, halB) - 0.14) * vec3(1.25, 0.34, 0.12);

  // Subtle horizontal anamorphic streak flare centered on the tree-topper star
  vec3 flare = vec3(0.0);
  if (u_starIntensity > 0.01) {
    vec2 d = v_uv - starUv;
    float flarePower = u_starIntensity * (0.55 + u_starFlash * 1.15 + u_beatPulse * 0.28 + u_supernova * 1.25);

    // Wide horizontal cinema streak
    float hStreak = exp(-abs(d.y) * (58.0 - u_starFlash * 18.0)) * exp(-abs(d.x) * (3.2 - u_starFlash * 1.1));
    // Soft radial star halo
    float coreHalo = exp(-length(vec2(d.x * 0.78, d.y)) * (6.2 - u_supernova * 2.2));
    // Gentle 45-degree diffraction spikes
    float diag1 = exp(-abs(d.x - d.y) * 52.0) * exp(-length(d) * 7.5);
    float diag2 = exp(-abs(d.x + d.y) * 52.0) * exp(-length(d) * 7.5);

    vec3 streakCol = mix(vec3(0.32, 0.62, 1.0), vec3(1.0, 0.86, 0.56), exp(-abs(d.x) * 4.5));
    flare += streakCol * hStreak * 0.42 * flarePower;
    flare += vec3(1.0, 0.84, 0.48) * coreHalo * (0.28 + u_starFlash * 0.24) * flarePower;
    flare += vec3(1.0, 0.9, 0.68) * (diag1 + diag2) * 0.18 * flarePower;

    // 3 Translucent optical lens ghost rings opposite the star across optical center
    vec2 axis = vec2(0.5, 0.5) - starUv;
    vec2 g1 = vec2(0.5) + axis * 0.55;
    vec2 g2 = vec2(0.5) + axis * 1.05;
    vec2 g3 = vec2(0.5) + axis * 1.55;

    float d1 = length(vec2((v_uv.x - g1.x) * 0.76, v_uv.y - g1.y));
    float d2 = length(vec2((v_uv.x - g2.x) * 0.76, v_uv.y - g2.y));
    float d3 = length(vec2((v_uv.x - g3.x) * 0.76, v_uv.y - g3.y));

    float ring1 = smoothstep(0.052, 0.028, abs(d1 - 0.044)) * 0.055;
    float disc2 = smoothstep(0.064, 0.0, d2) * 0.042;
    float ring3 = smoothstep(0.082, 0.044, abs(d3 - 0.068)) * 0.036;

    flare += vec3(0.95, 0.72, 0.42) * ring1 * flarePower;
    flare += vec3(0.42, 0.72, 1.0) * disc2 * flarePower;
    flare += vec3(0.96, 0.52, 0.65) * ring3 * flarePower;
  }

  // Combine optics while preserving crisp ASCII character contrast and rich blacks
  vec3 color = base
    + bloomTight * (0.44 + u_beatPulse * 0.1 + u_supernova * 0.16)
    + bloomWide * (0.28 + u_ambientMix * 0.24 + u_supernova * 0.14)
    + halation * 0.38
    + flare * 0.88;

  // Filmic ACES tonemap with subtle exposure lift on supernova
  color = aces(color * (1.06 + u_supernova * 0.12));

  // Soft edge vignette keeping full-bleed sky & snow luminous edge-to-edge
  vec2 vigUv = v_uv - 0.5;
  float vig = 1.0 - dot(vigUv * vec2(0.82, 0.72), vigUv * vec2(0.82, 0.72)) * 0.44;
  color *= clamp(vig, 0.76, 1.0);

  // Fine anti-banding 35mm film grain for deep OLED blacks on iPhone 11 Pro Max
  float grain = (hash(v_uv * vec2(1232.0, 1628.0) + fract(u_time) * 19.0) - 0.5) * 0.018;
  color = clamp(color + grain, 0.0, 1.0);

  gl_FragColor = vec4(color, 1.0);
}
`;

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(s) || "Shader compile error");
  }
  return s;
}

function createProgram(gl, fragSrc) {
  const p = gl.createProgram();
  gl.attachShader(p, compileShader(gl, gl.VERTEX_SHADER, VERT_SRC));
  gl.attachShader(p, compileShader(gl, gl.FRAGMENT_SHADER, fragSrc));
  gl.bindAttribLocation(p, 0, "a_pos");
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(p) || "Program link error");
  }
  return p;
}

function createFbo(gl, w, h) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { fbo, tex, w, h };
}

function createTexture(gl, flipY = true) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flipY ? 1 : 0);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}

export function createPostFX(canvas, width, height, auxCols, auxRows) {
  let gl = null;
  try {
    gl =
      canvas.getContext("webgl", { alpha: false, antialias: false, preserveDrawingBuffer: false }) ||
      canvas.getContext("experimental-webgl", { alpha: false, antialias: false });
  } catch {
    gl = null;
  }
  if (!gl) return null;

  let progPre;
  let progDown;
  let progUp;
  let progComp;

  try {
    progPre = createProgram(gl, PREFILTER_FRAG);
    progDown = createProgram(gl, KAWASE_DOWN_FRAG);
    progUp = createProgram(gl, KAWASE_UP_FRAG);
    progComp = createProgram(gl, COMPOSITE_FRAG);
  } catch (err) {
    console.warn("WebGL PostFX unavailable, falling back to 2D Canvas:", err);
    return null;
  }

  // Fullscreen triangle quad
  const quadBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW
  );
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const sceneTex = createTexture(gl, true);
  const auxTex = createTexture(gl, true);

  // Dual-Kawase pyramid (clamped mobile-friendly sizes)
  const w1 = Math.max(128, width >> 1);
  const h1 = Math.max(128, height >> 1);
  const w2 = Math.max(64, width >> 2);
  const h2 = Math.max(64, height >> 2);
  const w3 = Math.max(32, width >> 3);
  const h3 = Math.max(32, height >> 3);

  const fboDown1 = createFbo(gl, w1, h1);
  const fboDown2 = createFbo(gl, w2, h2);
  const fboDown3 = createFbo(gl, w3, h3);
  const fboUp2 = createFbo(gl, w2, h2);
  const fboUp1 = createFbo(gl, w1, h1);

  // Cache uniform locations
  const uPre = {
    scene: gl.getUniformLocation(progPre, "u_scene"),
    aux: gl.getUniformLocation(progPre, "u_aux"),
    texel: gl.getUniformLocation(progPre, "u_texel"),
    dof: gl.getUniformLocation(progPre, "u_dofStrength"),
    focus: gl.getUniformLocation(progPre, "u_focusDepth"),
  };
  const uDown = {
    tex: gl.getUniformLocation(progDown, "u_tex"),
    half: gl.getUniformLocation(progDown, "u_halfpixel"),
  };
  const uUp = {
    tex: gl.getUniformLocation(progUp, "u_tex"),
    half: gl.getUniformLocation(progUp, "u_halfpixel"),
  };
  const uComp = {
    scene: gl.getUniformLocation(progComp, "u_scene"),
    aux: gl.getUniformLocation(progComp, "u_aux"),
    tight: gl.getUniformLocation(progComp, "u_bloomTight"),
    wide: gl.getUniformLocation(progComp, "u_bloomWide"),
    texel: gl.getUniformLocation(progComp, "u_texel"),
    starPos: gl.getUniformLocation(progComp, "u_starPos"),
    starInt: gl.getUniformLocation(progComp, "u_starIntensity"),
    starFlash: gl.getUniformLocation(progComp, "u_starFlash"),
    dof: gl.getUniformLocation(progComp, "u_dofStrength"),
    focus: gl.getUniformLocation(progComp, "u_focusDepth"),
    time: gl.getUniformLocation(progComp, "u_time"),
    beat: gl.getUniformLocation(progComp, "u_beatPulse"),
    sup: gl.getUniformLocation(progComp, "u_supernova"),
    amb: gl.getUniformLocation(progComp, "u_ambientMix"),
  };

  let sceneAllocated = false;
  let auxAllocated = false;

  function drawQuad() {
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function render(
    sceneCanvas,
    auxBytes,
    {
      starX = 0.5,
      starY = 0.14,
      starIntensity = 0,
      starFlash = 0,
      dofStrength = 0.52,
      focusDepth = 0.5,
      time = 0,
      beatPulse = 0,
      supernova = 0,
      ambientMix = 0,
    } = {}
  ) {
    // 1. Upload ASCII scene & 88x74 depth/emissive auxiliary texture
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sceneTex);
    if (!sceneAllocated) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sceneCanvas);
      sceneAllocated = true;
    } else {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, sceneCanvas);
    }

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, auxTex);
    if (!auxAllocated) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, auxCols, auxRows, 0, gl.RGBA, gl.UNSIGNED_BYTE, auxBytes);
      auxAllocated = true;
    } else {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, auxCols, auxRows, gl.RGBA, gl.UNSIGNED_BYTE, auxBytes);
    }

    // 2. Pass 1: Prefilter (DoF + bright/emissive extraction) -> 1/2
    gl.bindFramebuffer(gl.FRAMEBUFFER, fboDown1.fbo);
    gl.viewport(0, 0, w1, h1);
    gl.useProgram(progPre);
    gl.uniform1i(uPre.scene, 0);
    gl.uniform1i(uPre.aux, 1);
    gl.uniform2f(uPre.texel, 1 / width, 1 / height);
    gl.uniform1f(uPre.dof, dofStrength);
    gl.uniform1f(uPre.focus, focusDepth);
    drawQuad();

    // 3. Dual-Kawase Downsample: 1/2 -> 1/4 -> 1/8
    gl.useProgram(progDown);
    gl.uniform1i(uDown.tex, 2);

    gl.bindFramebuffer(gl.FRAMEBUFFER, fboDown2.fbo);
    gl.viewport(0, 0, w2, h2);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, fboDown1.tex);
    gl.uniform2f(uDown.half, 0.5 / w1, 0.5 / h1);
    drawQuad();

    gl.bindFramebuffer(gl.FRAMEBUFFER, fboDown3.fbo);
    gl.viewport(0, 0, w3, h3);
    gl.bindTexture(gl.TEXTURE_2D, fboDown2.tex);
    gl.uniform2f(uDown.half, 0.5 / w2, 0.5 / h2);
    drawQuad();

    // 4. Dual-Kawase Upsample: 1/8 -> 1/4 -> 1/2
    gl.useProgram(progUp);
    gl.uniform1i(uUp.tex, 2);

    gl.bindFramebuffer(gl.FRAMEBUFFER, fboUp2.fbo);
    gl.viewport(0, 0, w2, h2);
    gl.bindTexture(gl.TEXTURE_2D, fboDown3.tex);
    gl.uniform2f(uUp.half, 0.5 / w3, 0.5 / h3);
    drawQuad();

    gl.bindFramebuffer(gl.FRAMEBUFFER, fboUp1.fbo);
    gl.viewport(0, 0, w1, h1);
    gl.bindTexture(gl.TEXTURE_2D, fboUp2.tex);
    gl.uniform2f(uUp.half, 0.5 / w2, 0.5 / h2);
    drawQuad();

    // 5. Final Composite to Screen
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.useProgram(progComp);

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, fboUp1.tex);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, fboUp2.tex);

    gl.uniform1i(uComp.scene, 0);
    gl.uniform1i(uComp.aux, 1);
    gl.uniform1i(uComp.tight, 2);
    gl.uniform1i(uComp.wide, 3);
    gl.uniform2f(uComp.texel, 1 / width, 1 / height);
    gl.uniform2f(uComp.starPos, starX, starY);
    gl.uniform1f(uComp.starInt, starIntensity);
    gl.uniform1f(uComp.starFlash, starFlash);
    gl.uniform1f(uComp.dof, dofStrength);
    gl.uniform1f(uComp.focus, focusDepth);
    gl.uniform1f(uComp.time, time);
    gl.uniform1f(uComp.beat, beatPulse);
    gl.uniform1f(uComp.sup, supernova);
    gl.uniform1f(uComp.amb, ambientMix);
    drawQuad();
  }

  return { render, isWebGL: true };
}
