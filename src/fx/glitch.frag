#version 300 es
precision highp float;

uniform sampler2D uPhoto;
// CSS object-fit: cover, as a scale and offset into the photo.
uniform vec2 uCoverScale;
uniform vec2 uCoverOffset;
// 0 is the untouched photo, 1 is full interference.
uniform float uIntensity;
uniform float uTime;
// xy is the pointer in vUv space, z fades its influence in and out.
uniform vec3 uMouse;
uniform float uAspect;
uniform float uLineHeight;
uniform vec3 uDark;
uniform vec3 uSignal;
uniform vec3 uLight;

in vec2 vUv;
out vec4 outColor;

// The picture jumps 2.4 times a second, below the 3 Hz photosensitivity limit.
const float JUMP_RATE = 2.4;
const float GRAIN_RATE = 24.0;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

vec3 photo(vec2 uv) {
  return texture(uPhoto, uCoverOffset + clamp(uv, 0.0, 1.0) * uCoverScale).rgb;
}

void main() {
  vec2 toMouse = (vUv - uMouse.xy) * vec2(uAspect, 1.0);
  float near = uMouse.z * exp(-dot(toMouse, toMouse) * 16.0);
  float amount = clamp(uIntensity * (1.0 + 0.9 * near), 0.0, 1.0);

  // Horizontal strips at two sizes. Only some move, so the face stays recognisable.
  float jump = floor(uTime * JUMP_RATE);
  float wide = floor(vUv.y * 11.0);
  float thin = floor(vUv.y * 47.0);
  float wideMoves = step(1.0 - 0.45 * amount, hash(vec2(wide, jump)));
  float thinMoves = step(1.0 - 0.3 * amount, hash(vec2(thin, jump + 7.0)));
  float shift = wideMoves * (hash(vec2(wide, jump + 3.0)) - 0.5) * 0.16
              + thinMoves * (hash(vec2(thin, jump + 5.0)) - 0.5) * 0.07;
  vec2 uv = vec2(vUv.x + shift * amount, vUv.y);

  // Colour channels drift apart.
  float split = (0.004 + 0.012 * wideMoves + 0.006 * near) * amount;
  vec3 color = vec3(photo(uv + vec2(split, 0.0)).r, photo(uv).g, photo(uv - vec2(split, 0.0)).b);

  // Fewer tones, from dark to light. Only the strips that moved carry the signal colour.
  float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
  float stepped = mix(luma, floor(luma * 7.0 + 0.5) / 7.0, 0.6);
  vec3 mono = mix(uDark, uLight, smoothstep(0.02, 0.98, stepped));
  vec3 signal = stepped < 0.5
    ? mix(uDark, uSignal * 0.8, stepped * 2.0)
    : mix(uSignal * 0.8, uLight, stepped * 2.0 - 1.0);
  float broken = max(wideMoves * 0.75, thinMoves);
  vec3 toned = mix(mono, signal, clamp(0.06 + 0.7 * broken + 0.35 * near, 0.0, 1.0));
  color = mix(color, toned, smoothstep(0.0, 0.3, amount));

  float line = step(0.5, fract(gl_FragCoord.y / uLineHeight));
  color *= 1.0 - 0.3 * line * amount;
  float grain = hash(gl_FragCoord.xy + floor(uTime * GRAIN_RATE)) - 0.5;
  color += grain * 0.14 * amount;

  outColor = vec4(color, 1.0);
}
