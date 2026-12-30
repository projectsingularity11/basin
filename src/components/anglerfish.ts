import * as T from 'three';

// A continuous open-mouthed body tapering to the caudal peduncle.
// The first ring is also the attachment curve for lips, throat and teeth.
export function anglerfish() {
  const group = new T.Group(),
    skin = new T.MeshStandardMaterial({
      color: 0x46515b,
      roughness: 0.66,
      side: T.DoubleSide,
      vertexColors: true,
    });
  const lip = new T.MeshStandardMaterial({ color: 0x5f4849, roughness: 0.42 });
  const dark = new T.MeshStandardMaterial({ color: 0x180f1b, side: T.DoubleSide });
  const ivory = new T.MeshStandardMaterial({ color: 0xe6daca, roughness: 0.36 });
  const membrane = new T.MeshStandardMaterial({
    color: 0x3d4b54,
    side: T.DoubleSide,
    transparent: true,
    opacity: 0.76,
  });
  const glow = new T.MeshBasicMaterial({ color: 0xb7fff8 });
  const V = T.Vector3;
  function add(g: T.BufferGeometry, m: T.Material, parent = group) {
    const mesh = new T.Mesh(g, m);
    parent.add(mesh);
    return mesh;
  }
  function ball(p: T.Vector3, r: number, m: T.Material) {
    const b = add(new T.SphereGeometry(r, 24, 16), m);
    b.position.copy(p);
    return b;
  }
  function strand(points: T.Vector3[], radius: number, m: T.Material, parent = group) {
    return add(
      new T.TubeGeometry(new T.CatmullRomCurve3(points), Math.max(8, points.length * 2), radius, 6),
      m,
      parent,
    );
  }
  function mouth(a: number) {
    return new V(
      -2.15 + 0.48 * Math.sin(a),
      -0.18 + 1.08 * Math.sin(a),
      0.94 * Math.cos(a) * (1 - 0.24 * Math.sin(a)),
    );
  }
  function sheet(
    rows: number,
    cols: number,
    place: (u: number, v: number) => T.Vector3,
    mat: T.Material,
    parent = group,
  ) {
    const g = new T.PlaneGeometry(1, 1, cols, rows),
      pos = g.attributes.position,
      colors = [];
    for (let i = 0; i < pos.count; i++) {
      const u = (i % (cols + 1)) / cols,
        v = Math.floor(i / (cols + 1)) / rows,
        p = place(u, v);
      pos.setXYZ(i, p.x, p.y, p.z);
      const c =
        0.65 +
        0.21 * Math.sin(u * 283 + Math.sin(v * 52)) * 0.5 +
        0.15 * Math.cos(123 * v + Math.sin(148 * u));
      colors.push(c, c, c);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return add(g, mat, parent);
  }
  const body = sheet(
    96,
    160,
    (u, v) => {
      const a = 2 * Math.PI * u,
        r = (1 - v) * (0.91 + 1.05 * Math.sin(5 * v) * Math.exp(-v * 2.7)) + 0.09;
      const rough = 0.013 * Math.sin(a * 31 + v * 29) * Math.sin(v * 84 + a * 3);
      return mouth(a).lerp(
        new V(
          -2.15 + 5.3 * v,
          Math.sin(a) * (r * 1.39 + rough) + 0.2 * v,
          Math.cos(a) * (r + rough),
        ),
        Math.min(1, v * 6),
      );
    },
    skin,
  );
  const points = Array.from({ length: 81 }, (_, i) => mouth((Math.PI * i) / 40));
  strand(points, 0.085, lip);
  sheet(18, 96, (u, v) => mouth(2 * Math.PI * u).lerp(new V(-0.78, -0.24, 0), v), dark);
  for (let i = 0; i < 62; i++) {
    const a = ((i + 0.2) * Math.PI) / 31,
      p = mouth(a);
    const length = (0.27 + 0.36 * Math.sin(a) ** 2) * (0.78 + 0.21 * Math.sin(i * 5.1));
    const direction = new V(0.28, -Math.sin(a), -0.57 * Math.cos(a)).normalize();
    const tip = p.clone().addScaledVector(direction, length);
    tip.x += 0.16;
    sheet(
      6,
      6,
      (u, v) =>
        p
          .clone()
          .lerp(tip, v)
          .add(
            new V(
              0.04 * Math.cos(6.283 * u) * (1 - v) - 0.08 * Math.sin(v * Math.PI),
              0,
              0.038 * Math.sin(6.283 * u) * (1 - v),
            ),
          ),
      ivory,
    );
  }
  const fins: T.Group[] = [];
  for (const side of [-1, 1]) {
    const p = new V(-1.32, 1.01, side * 0.79);
    ball(p, 0.255, lip);
    ball(
      p.clone().add(new V(-0.09, 0.02, 0.08 * side)),
      0.223,
      new T.MeshPhysicalMaterial({ color: 0x0c171c, clearcoat: 1 }),
    );
    ball(p.clone().add(new V(-0.22, 0.13, 0.216 * side)), 0.033, glow);
    for (let i = 0; i < 5; i++)
      strand(
        [
          new V(-0.8 + i * 0.135, 0.85, 1.09 * side),
          new V(-0.48 + i * 0.13, 0.03, 1.27 * side),
          new V(-0.77 + i * 0.14, -0.65, 1.12 * side),
        ],
        0.028,
        lip,
      );
    const fin = new T.Group();
    group.add(fin);
    fins.push(fin);
    fin.position.set(-0.35, -0.12, side * 1.12);
    const shape = (u: number, v: number) =>
      new V(
        v * (0.42 + u * 1.1),
        v * (-0.8 + u * 0.89),
        side * v * (0.72 + 0.23 * Math.sin(u * Math.PI)),
      );
    sheet(6, 32, shape, membrane, fin);
    for (let i = 0; i <= 11; i++)
      strand([shape(i / 11, 0), shape(i / 11, 0.5), shape(i / 11, 1)], 0.012, lip, fin);
  }
  const tail = new T.Group();
  group.add(tail);
  tail.position.set(3.14, 0.2, 0);
  const ray = (u: number, v: number) =>
    new V(
      (1 + 0.35 * Math.sin(u * Math.PI)) * v,
      (u - 0.5) * (0.15 + 1.42 * v),
      0.04 * Math.sin(u * 48) * v,
    );
  sheet(8, 44, ray, membrane, tail);
  for (let i = 0; i < 16; i++)
    strand([ray(i / 15, 0), ray(i / 15, 0.5), ray(i / 15, 1)], 0.014, lip, tail);
  const rod = new T.Group();
  group.add(rod);
  rod.position.set(-1.08, 1.24, 0);
  const tip = new V(-2.15, 0.23, 0);
  strand(
    [new V(), new V(-0.26, 0.84, 0), new V(-1.13, 1.23, 0), new V(-1.92, 0.9, 0), tip],
    0.036,
    lip,
    rod,
  );
  const lure = add(new T.SphereGeometry(0.135, 28, 16), glow, rod);
  lure.position.copy(tip);
  const lamp = new T.PointLight(0x81fdfa, 9, 6, 1.7);
  lamp.position.copy(tip);
  rod.add(lamp);
  const pos = body.geometry.attributes.position,
    base = pos.array.slice();
  return {
    group,
    animate: (t: number) => {
      const bend = 0.24 * Math.sin(t * 1.6);
      for (let i = 0; i < pos.count; i++)
        pos.setZ(i, base[3 * i + 2] + bend * Math.max(0, base[3 * i] / 3.14) ** 2);
      pos.needsUpdate = true;
      tail.position.z = bend;
      tail.rotation.y = -bend * 1.45;
      for (const fin of fins) fin.rotation.y = 0.22 * Math.sin(t * 1.9);
      rod.rotation.z = 0.09 * Math.sin(t * 1.37);
      lamp.intensity = 8 + 1.5 * Math.sin(t * 2.2);
    },
  };
}
