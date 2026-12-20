// Five gates drawn with a single instanced box mesh. Always driven from
// the real park path, including its height. No collision or world writes.
const T = window.THREE;
const PALE = [0xb9fff3,0xffe4a0,0xffdae6], INK = [0x137773,0xab5328,0x8b345e];
const COLOUR = [0x50ffdc,0xffbe52,0xff88ae], STEEL = 0x25203c, GILT = 0xffd188;
const CAP = 420, PI = Math.PI;

export function makeLineView(root) {
  const mesh = new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial(),CAP);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(CAP*3),3);
  mesh.count = 0;
  const box = new T.Object3D(), c = new T.Color();
  root.add(mesh);
  let n = 0;
  function put(x,y,z,sx,sy,sz,colour,yaw,roll) {
    if (n >= CAP) return;
    box.position.set(x,y,z);
    box.rotation.set(0,yaw,roll);
    box.scale.set(sx,sy,sz);
    box.updateMatrix();
    mesh.setMatrixAt(n,box.matrix);
    c.setHex(colour);
    mesh.instanceColor.setXYZ(n,c.r,c.g,c.b);
    n++;
  }
  function beacon(q,cam,L,d,t,pulse) {
    // The winged seal rides the thermals above a line. Far away, match
    // its apparent size to a sky sign. Fold into the first gate up close.
    const k = L.colour, s = Math.min(4,1+d*.005), a = Math.atan2(cam.x-q.x,cam.z-q.z);
    const cs = Math.cos(a), sn = Math.sin(a);
    const y = q.y + 5.5 + Math.min(39,d*.115) + s*(.23*Math.sin(1.7*t+k)+.08*pulse);
    const stamp = (x,h,z,w,b,l,col,r) => put(q.x+s*(x*cs+z*sn),y+h*s,q.z+s*(z*cs-x*sn),w*s,b*s,l*s,col,a,r);
    if (d > 38) {
      const dh = y-q.y-2*s;
      put(q.x,q.y+dh*.5,q.z,.21*s,dh,.21*s,COLOUR[k],0,0);
      for (let j = 0; j < 3; j++) {
        const f = (t*.42+j/3)%1;
        stamp(0,-2-(1-f)*dh/s,0,.44,.44,.44,PALE[k],PI*.25);
      }
    }
    stamp(0,0,0,2.65,2.65,.35,STEEL,PI*.25);
    stamp(0,0,.22,2.35,2.35,.22,COLOUR[k],PI*.25);
    stamp(0,0,.39,1.87,1.87,.16,INK[k],PI*.25);
    stamp(0,0,.50,1.03,1.03,.12,PALE[k],PI*.25);
    for (let j = -1; j <= 1; j+=2) {
      const lift = .11*Math.sin(t*2.3+k);
      stamp(j*2.72,.45+lift,0,2.02,.42,.23,GILT,j*(.32+lift));
      stamp(j*2.21,-.21+lift*.5,0,1.51,.36,.27,COLOUR[k],j*(.4+lift));
    }
  }
  function gate(q,L,j,lit,t,pulse,burst,dt) {
    const k = L.colour, a = Math.atan2(q.dx,q.dz), cs = q.dz, sn = q.dx;
    const bright = lit ? PALE[k] : COLOUR[k];
    const slide = burst ? dt*3.4 : 0, grow = lit ? .08*pulse : 0;
    const size = burst ? 1-dt : 1;
    const mark = (x,h,z,w,b,l,col,r) => put(q.x+x*cs+z*sn,q.y+h+slide,q.z+z*cs-x*sn,w*size,b*size,l*size,col,a,r);
    for (let i = -1; i <= 1; i+=2) {
      const x = i*(4.15+slide*.85);
      if (!burst) {
        mark(x,.15,0,.51,.97,.67,STEEL,0);
        mark(x,.54,0,.65,.15,.71,GILT,0);
        mark(x,1.55,0,.14+grow,2,.14+grow,bright,0);
      }
      mark(x,2.6,0,.58,.58,.5,bright,PI*.25);
      mark(x-i*.49,3.22,0,.2,1.35,.21,lit?GILT:COLOUR[k],i*.82);
      if (lit || burst) {
        mark(x-i*.32,1.69,0,.84,.19,.25,bright,-i*.56);
        mark(x-i*.32,1.27,0,.84,.19,.25,bright,i*.56);
      }
    }
    if (j > 0 && lit && !burst) {
      const h = 4.22 + .13*Math.sin(3*t);
      mark(0,h,0,.75,.75,.19,INK[k],PI*.25);
      mark(0,h,0,.5,.5,.22,PALE[k],PI*.25);
      mark(0,h-.83,0,.3,.3,.2,GILT,PI*.25);
    }
    // In a long line the following post can be below a stair or bank.
    // The lights on each side travel in the direction of the next gate.
    if (j < 4 && lit && !burst) {
      const to = L.marks[j+1], reach = Math.hypot(to.x-q.x,to.z-q.z);
      const N = Math.min(6,Math.floor(reach/4));
      for (let m = 0; m < N; m++) {
        const f = (m+(t*.89)%1)/N, u = .15+.85*Math.sin(PI*f);
        for (let i = -1; i<=1; i+=2) {
          put(q.x+(to.x-q.x)*f+cs*i*2.2,q.y+(to.y-q.y)*f+.84,q.z+(to.z-q.z)*f-sn*i*2.2,
            .18*u,.18*u,.57*u,bright,a,0);
        }
      }
    }
  }
  function update(game,camera,pulse,calm) {
    n = 0;
    const s = game && game.lines78;
    if (s && !game.sky && !game.intro) {
      const cam = camera.position, t = calm ? 0 : game.t;
      for (let i = 0; i < s.routes.length; i++) {
        const L = s.routes[i], active = i === s.active, q = L.marks[0];
        const d = Math.hypot(cam.x-q.x,cam.z-q.z);
        if (d > 735 || s.active >= 0 && !active) continue;
        const dt = (game.t-s.wave)/.48;
        if (!calm && dt >= 0 && dt < 1 && ((active && s.n) || (L.done && s.last === i && s.result === 'banked'))) {
          const j = active ? s.n-1 : 4;
          gate(L.marks[j],L,j,true,t,0,true,dt);
        }
        if (L.done) continue;
        if (!active) beacon(q,cam,L,d,t,pulse);
        if (d > 115 && !active) continue;
        const first = active ? s.n : 0;
        for (let j = first; j < 5 && j < first + (active ? 4 : 2); j++)
          gate(L.marks[j],L,j,j === first,t,pulse,false,0);
      }
    }
    mesh.visible = n > 0;
    mesh.count = n;
    if (n) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  }
  return {update};
}
