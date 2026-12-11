// A column of light standing on a chest (round 2 review, item 8: a chest is found by its light, not by a label over the world). Two open tubes, a bright narrow core in a wide faint one,
// drawn added onto the picture so black is nothing: the colour runs from full at the foot to black at the top, so the column fades upward with no texture and no alpha.
const T = window.THREE;
export function lightColumn(h, r, hex) {
  const G = new T.Group(), c = new T.Color(hex), mats = [];
  for (const [rr, k] of [[r, 0.85], [r * 2.2, 0.24]]) {
    const geo = new T.CylinderGeometry(rr * 0.55, rr, h, 10, 6, true), p = geo.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const u = p.getY(i) / h + 0.5, f = k * Math.pow(1 - u, 1.7); col[i * 3] = c.r * f; col[i * 3 + 1] = c.g * f; col[i * 3 + 2] = c.b * f; }
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    const mat = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
    const m = new T.Mesh(geo, mat); m.position.y = h / 2; m.renderOrder = 2; G.add(m); mats.push(mat);
  }
  G.userData.fade = a => { for (const m of mats) m.opacity = a; };       // 0..1: the column thins as you come up to it, so riding into it never blinds
  return G;
}
