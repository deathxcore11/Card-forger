// Shared by the WebGL last pass and tools/blit2godot.mjs. Work on scene colour
// before glow and warnings. Never soften the HUD, the mask or encoded depth.
export const EDGES = `
  if (uPortrait > 0.5) {
    // The live rider is drawn on a second 3D stage. Give it breathing room
    // with a soft focus falloff behind the feet, leaving the board sharp.
    float defocus = smoothstep(0.14,0.56,vUv.y);
    vec2 radiusF = vec2(px.y / px.x,1.0) * (0.0018 + 0.0065 * defocus);
    if (uGlow > 0.0) {
      vec2 rx = radiusF * vec2(0.9,0.25);
      vec2 ry = radiusF * vec2(-0.25,0.9);
      vec3 arcA = texture(tScene,uvS+rx).rgb + texture(tScene,uvS-rx).rgb +
                  texture(tScene,uvS+ry).rgb + texture(tScene,uvS-ry).rgb;
      vec2 ox = radiusF * vec2(0.33,0.57);
      vec2 oy = radiusF * vec2(-0.57,0.33);
      vec3 arcB = texture(tScene,uvS+ox).rgb + texture(tScene,uvS-ox).rgb +
                  texture(tScene,uvS+oy).rgb + texture(tScene,uvS-oy).rgb;
      c = c*.14 + arcA*.085 + arcB*.13;
    }
    float lowF = smoothstep(0.11,0.49,vUv.y);
    vec3 amber = mix(vec3(.53,.26,.28),vec3(.99,.68,.49),lowF);
    vec3 veil = mix(amber,vec3(.29,.23,.42),smoothstep(.43,.96,vUv.y));
    c = mix(c, veil, 0.31+0.36*defocus);
  } else if (uGlow > 0.0 && uTBh < 0.5 && uImpact < 0.5) {
    vec2 dx = vec2(1.0 / px.x, 0.0), dy = vec2(0.0, 1.0 / px.y);
    vec3 east = texture(tScene, uvS + dx).rgb;
    vec3 west = texture(tScene, uvS - dx).rgb;
    vec3 north = texture(tScene, uvS + dy).rgb;
    vec3 south = texture(tScene, uvS - dy).rgb;
    vec3 weights = vec3(0.25, 0.625, 0.125);
    vec2 lx = vec2(dot(east, weights), dot(west, weights));
    vec2 ly = vec2(dot(north, weights), dot(south, weights));
    float l = dot(c, weights);
    vec2 gradient = abs(vec2(lx.x - lx.y, ly.x - ly.y));
    vec2 span = max(abs(lx - l), abs(ly - l));
    float rangeL = max(span.x, span.y);
    // Mix along an edge. A one-pixel glint stays bright and a staircase corner
    // takes a little coverage from each adjacent step.
    vec2 along = (gradient.yx + 0.025) / (gradient.x + gradient.y + 0.05);
    vec3 neighbours = ((east + west) * along.x + (north + south) * along.y) * 0.5;
    float corner = abs(dot(neighbours,weights) - l);
    c = mix(c, neighbours, smoothstep(0.035,0.19,rangeL) *
      (0.405 - 0.185 * smoothstep(0.22,0.5,corner)));
  }
`;

// Keep blacks a deep plum and roll sunlit sand gently into pale gold. The
// cinematic flash, Tablebreak strokes and isolated impact frames come later.
export const LIGHT = `
  if (uTBh < 0.5 && uImpact < 0.5) {
    float valueF = dot(c, vec3(0.25, 0.625, 0.125));
    float shadeF = 1.0 - smoothstep(0.0, 0.63, valueF);
    c = mix(vec3(valueF), c, 0.966);
    c = c * vec3(1.01,0.995,0.99) + vec3(0.015,0.012,0.054)*shadeF;
    c += vec3(0.012,-0.008,0.006)*smoothstep(0.48,0.88,valueF);
    vec3 overF = max(c - vec3(0.89), vec3(0.0));
    c -= overF * overF / (overF + 0.28);
    vec2 lens = (vUv-0.5)*vec2(1.3,1.05);
    c *= 1.0 - smoothstep(0.09,0.75,dot(lens,lens))*0.083;
  }
`;
