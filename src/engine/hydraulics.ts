/** Local inertia with implicit face friction. SI units. See docs/METHODOLOGY.md. */
export const G = 9.81;
export const COURANT = 0.5;
export const DRY_FACE = 1e-7;

/** Signed discharge per unit width (m²/s). Positive slope descends from a to b. */
export function faceFlux(previous: number, h: number, slope: number, n2: number, dt: number) {
  if (h <= DRY_FACE) return 0;
  const p = previous + G * dt * h * slope;
  // Solve q + k |q| q = p. The rationalized form avoids cancellation near zero.
  const k = (G * dt * n2) / (h * h * Math.cbrt(h));
  return (2 * p) / (1 + Math.sqrt(1 + 4 * k * Math.abs(p)));
}

/** A single router retains the flux history of a single simulation. */
export function createRouter(
  size: number,
  width: number,
  z: number[],
  roughness: number | number[],
  open: boolean,
) {
  const count = size ** 2,
    area = width ** 2;
  const faces = 2 * size * (size - 1) + (open ? 4 * size : 0);
  const left = new Int32Array(faces),
    right = new Int32Array(faces),
    n2 = new Float64Array(faces),
    flux = new Float64Array(faces),
    outgoing = new Float64Array(count),
    delta = new Float64Array(count),
    heads = new Float64Array(count);
  const stats = { limitedFaces: 0, wetFaces: 0 };
  let next = 0;
  function connect(a: number, b: number) {
    left[next] = a;
    right[next] = b;
    const n =
      typeof roughness === 'number' ? roughness : (roughness[a] + roughness[b < 0 ? a : b]) / 2;
    n2[next++] = n * n;
  }
  for (let i = 0; i < count; i++) {
    if (i % size < size - 1) connect(i, i + 1);
    else if (open) connect(i, -1);
    if (i < count - size) connect(i, i + size);
    else if (open) connect(i, -1);
    if (open && i % size === 0) connect(i, -1);
    if (open && i < size) connect(i, -1);
  }
  function advance(v: Float64Array, dt: number) {
    outgoing.fill(0);
    delta.fill(0);
    for (let i = 0; i < count; i++) heads[i] = z[i] + v[i] / area;
    for (let k = 0; k < faces; k++) {
      const a = left[k],
        b = right[k];
      const za = z[a],
        zb = b < 0 ? za : z[b],
        ha = heads[a],
        hb = b < 0 ? za : heads[b];
      // Only the water above the higher bed connects these cells.
      const h = Math.max(ha, hb) - Math.max(za, zb);
      if (h <= DRY_FACE) {
        flux[k] = 0;
        continue;
      }
      stats.wetFaces++;
      let q = faceFlux(flux[k], h, (ha - hb) / width, n2[k], dt);
      const cap = h * Math.sqrt(G * h);
      if (Math.abs(q) > cap) {
        stats.limitedFaces++;
        q = q > 0 ? cap : -cap;
      }
      // Exterior faces are outflow-only. A dry donor cannot supply residual momentum.
      if ((q < 0 && (b < 0 || v[b] === 0)) || (q > 0 && v[a] === 0)) q = 0;
      flux[k] = q;
      outgoing[q < 0 ? b : a] += Math.abs(q) * width * dt;
    }
    let out = 0;
    for (let k = 0; k < faces; k++) {
      if (!flux[k]) continue;
      const a = left[k],
        b = right[k],
        donor = flux[k] > 0 ? a : b;
      if (outgoing[donor] > v[donor]) {
        flux[k] *= v[donor] / outgoing[donor];
      }
      const volume = flux[k] * width * dt;
      delta[a] -= volume;
      if (b < 0) out += volume;
      else delta[b] += volume;
    }
    for (let i = 0; i < count; i++) {
      const value = v[i] + delta[i];
      if (value < -1e-10 || !Number.isFinite(value)) throw Error('Invalid cell volume');
      v[i] = Math.max(0, value);
    }
    return out;
  }
  return { advance, stats };
}
