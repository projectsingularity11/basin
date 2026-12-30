'use client';
import { useMemo, Suspense, useEffect, Component, type ReactNode } from 'react';
import { Canvas, useThree, useLoader } from '@react-three/fiber';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import * as THREE from 'three';
import { terrain, patchCells, type Scenario, type Frame } from '@/engine/model';
import { terrainHeightScale } from '@/lib/terrain-display';
import { pilotTexture } from '@/lib/geo/pilot';
type Props = {
  scenario: Scenario;
  frame?: Pick<Frame, 'depths'>;
  selected?: number;
  onSelect?: (n: number) => void;
  water?: boolean;
  wire?: boolean;
  view?: 'iso' | 'top' | '2d';
  cameraKey?: number;
  natural?: boolean;
  scientific?: boolean;
  contours?: boolean;
};
const vertexShader = `
attribute float depth;
attribute float elevation;
varying vec2 coord;
varying float h;
varying float d;
varying vec3 norm;
varying vec3 sight;
void main(){
 coord=uv; h=elevation; d=depth; norm=normal;
 sight=cameraPosition-position;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
// Hillshade changes illumination only. Depth and elevation come from the same
// center samples and triangulation used to position the surface.
const fragmentShader = `
varying vec2 coord;
varying float h;
varying float d;
varying vec3 norm;
varying vec3 sight;
uniform float relief, interval, cells;
uniform bool contours, grid, scientific, shaded;
uniform sampler2D shade, sites;
float isoline(float x){
 float distanceToLine=abs(fract(x-.5)-.5);
 float w=max(fwidth(x),.0001);
 return (1.-smoothstep(.0,1.05,distanceToLine/w))*(1.-smoothstep(.3,.7,w));
}
void main(){
 vec3 n=normalize(norm);
 vec3 light=normalize(vec3(-.8,.56,-.4));
 float t=clamp(h/relief,0.,1.);
 vec3 ground=mix(vec3(.012,.083,.087),vec3(.105,.31,.235),smoothstep(.0,.5,t));
 ground=mix(ground,vec3(.51,.51,.32),smoothstep(.42,1.,t));
 ground*=.42+max(dot(n,light),.0)*1.2;
 if(shaded) ground*=pow(texture2D(shade,coord).r/.765,2.);
 float line=isoline(h/interval);
 float bold=isoline(h/(5.*interval));
 if(contours) ground=mix(ground,vec3(.79,.94,.78),.19*line+.25*bold);
 float wet=smoothstep(.0,.002,d);
 float level=clamp(d/.25,0.,1.);
 // Equal legend spacing for 0, 50 and 250 mm. Interpolate in display sRGB.
 vec3 shallow=vec3(184.,248.,242.),middle=vec3(33.,158.,194.),dark=vec3(16.,50.,121.);
 vec3 ramp=d<.05?mix(shallow,middle,d/.05):mix(middle,dark,clamp((d-.05)/.2,0.,1.));
 vec3 water=sRGBTransferEOTF(vec4(ramp/255.,1.)).rgb;
 if(!scientific){
   float fresnel=pow(1.-clamp(dot(n,normalize(sight)),0.,1.),4.);
   float spec=pow(max(dot(n,normalize(light+normalize(sight))),0.),52.);
   water=mix(vec3(.028,.44,.5),vec3(.004,.048,.18),sqrt(level));
   water+=vec3(.5,.81,1.)*(fresnel*.68+spec*.55);
   wet*=.4+.6*smoothstep(0.,.055,d);
 }
 vec3 ink=mix(ground,water,wet);
 vec2 cell=vec2(coord.x,1.-coord.y)*cells;
 float border=max(isoline(cell.x),isoline(cell.y));
 if(grid) ink=mix(ink,vec3(.79,.94,.91),.34*border);
 vec3 flag=texture2D(sites,cell/cells).rgb;
 if(flag.r>.5||flag.g>.5)ink=mix(ink,flag.r>.5?vec3(.98,.52,.12):vec3(.43,.98,.24),.34+.56*border);
 if(flag.b>.5)ink=mix(ink,vec3(1.,.86,.39),.45+.55*border);
 gl_FragColor=vec4(ink,1.);
 #include <colorspace_fragment>
}`;
function depthColor(d: number) {
  const t = Math.min(1, d < 0.05 ? d / 0.05 : (d - 0.05) / 0.2);
  const mid = [33, 158, 194],
    a = d < 0.05 ? [184, 248, 242] : mid,
    b = d < 0.05 ? mid : [16, 50, 121];
  return 'rgb(' + a.map((start, i) => Math.round(start + t * (b[i] - start))).join(',') + ')';
}
function Shaded({ url, ...p }: Props & { url: string }) {
  const texture = useLoader(THREE.TextureLoader, url);
  return <Surface {...p} shade={texture} />;
}
function Surface({
  scenario: s,
  selected,
  onSelect,
  frame,
  water = true,
  wire = false,
  natural = false,
  scientific = false,
  contours = true,
  shade,
}: Props & { shade?: THREE.Texture }) {
  const n = s.size,
    z = useMemo(() => terrain(s), [s]),
    low = Math.min(...z),
    relief = Math.max(0.001, Math.max(...z) - low);
  const scale = (natural ? 1 : terrainHeightScale(s)) / s.cellSize;
  const sites = useMemo(() => {
    const flags = new Uint8Array(n * n * 4);
    for (const it of s.interventions)
      for (const i of patchCells(s, it.cell, it.radius))
        flags[4 * i + (it.kind === 'detention' ? 0 : 1)] = 255;
    if (selected !== undefined) flags[4 * selected + 2] = 255;
    const texture = new THREE.DataTexture(flags, n, n);
    texture.needsUpdate = true;
    return texture;
  }, [n, s, selected]);
  useEffect(() => () => sites.dispose(), [sites]);
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry(),
      vertices: number[] = [],
      depths: number[] = [],
      elevations: number[] = [],
      uv: number[] = [],
      indices: number[] = [];
    // Duplicate outer samples to the domain edge. Each cell center is an exact node.
    for (let y = 0; y < n + 2; y++)
      for (let x = 0; x < n + 2; x++) {
        const i =
          THREE.MathUtils.clamp(y - 1, 0, n - 1) * n + THREE.MathUtils.clamp(x - 1, 0, n - 1);
        const u = THREE.MathUtils.clamp(x - 0.5, 0, n),
          v = THREE.MathUtils.clamp(y - 0.5, 0, n);
        const d = water ? (frame?.depths[i] ?? 0) : 0;
        vertices.push(u - n / 2, (z[i] - low + d) * scale, v - n / 2);
        uv.push(u / n, 1 - v / n);
        depths.push(d);
        elevations.push(z[i] - low);
        const a = y * (n + 2) + x,
          b = a + n + 2;
        if (x <= n && y <= n) indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    g.setIndex(indices);
    for (const [key, values, itemSize] of [
      ['position', vertices, 3],
      ['uv', uv, 2],
      ['depth', depths, 1],
      ['elevation', elevations, 1],
    ] as const)
      g.setAttribute(key, new THREE.Float32BufferAttribute(values, itemSize));
    g.computeVertexNormals();
    return g;
  }, [z, low, frame, n, water, scale]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <group>
      <SectionEdges surface={geometry} n={n} />
      <mesh
        geometry={geometry}
        onClick={(e) => {
          if (e.delta > 4 || !e.uv) return;
          const x = Math.min(n - 1, Math.floor(e.uv.x * n)),
            y = Math.min(n - 1, Math.floor((1 - e.uv.y) * n));
          onSelect?.(y * n + x);
        }}
      >
        <shaderMaterial
          vertexShader={vertexShader}
          fragmentShader={fragmentShader}
          side={THREE.DoubleSide}
          uniforms={{
            relief: { value: relief },
            interval: { value: Math.max(0.01, relief / 32) },
            cells: { value: n },
            contours: { value: contours && relief > 0.001 },
            grid: { value: wire },
            scientific: { value: scientific },
            shade: { value: shade ?? null },
            shaded: { value: !!shade },
            sites: { value: sites },
          }}
        />
      </mesh>
    </group>
  );
}
// Clip the cutaway to the exact perimeter samples, including corners.
function SectionEdges({ surface, n }: { surface: THREE.BufferGeometry; n: number }) {
  const section = useMemo(() => {
    const points = surface.getAttribute('position'),
      width = n + 2;
    const g = new THREE.BufferGeometry(),
      edge: number[] = [],
      pos: number[] = [],
      colors: number[] = [],
      indices: number[] = [];
    for (let i = 0; i < width - 1; i++) edge.push(i);
    for (let i = 0; i < width - 1; i++) edge.push((i + 1) * width - 1);
    for (let i = 0; i < width - 1; i++) edge.push(width ** 2 - i - 1);
    for (let i = 0; i < width - 1; i++) edge.push((width - 1 - i) * width);
    edge.forEach((id, k) => {
      const x = points.getX(id),
        y = points.getY(id),
        z = points.getZ(id);
      pos.push(x, y, z, x, -0.047 * n, z, x, -0.05 * n, z);
      colors.push(0.055, 0.175, 0.17, 0.007, 0.037, 0.055, 0.12, 0.34, 0.35);
      const a = k * 3,
        b = ((k + 1) % edge.length) * 3;
      indices.push(a, a + 1, b, a + 1, b + 1, b, a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
    });
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.setIndex(indices);
    return g;
  }, [surface, n]);
  useEffect(() => () => section.dispose(), [section]);
  return (
    <mesh geometry={section} raycast={() => {}}>
      <meshBasicMaterial side={THREE.DoubleSide} vertexColors />
    </mesh>
  );
}
function Camera({ scenario: s, view, cameraKey, natural }: Props) {
  const { camera, size, invalidate, gl } = useThree();
  const z = terrain(s),
    height =
      ((Math.max(...z) - Math.min(...z)) * (natural ? 1 : terrainHeightScale(s))) / s.cellSize;
  const target = height * 0.28,
    n = s.size;
  useEffect(() => {
    const distance =
      Math.max((n * 1.27 * size.height) / size.width, n * (view === 'top' ? 1.02 : 0.97)) * 1.8;
    const direction =
      view === 'top' ? new THREE.Vector3(0, 1, 0.0001) : new THREE.Vector3(0.6, 0.65, 1);
    camera.position.copy(
      direction
        .normalize()
        .multiplyScalar(distance)
        .add(new THREE.Vector3(0, target, 0)),
    );
    camera.lookAt(0, target, 0);
    camera.updateProjectionMatrix();
    invalidate();

    const controls = new OrbitControls(camera, gl.domElement);
    controls.target.set(0, target, 0);
    controls.enablePan = false;
    controls.minDistance = n * 0.15;
    controls.maxDistance = Math.max(n * 5, distance);
    controls.maxPolarAngle = Math.PI / 2.12;
    controls.update();
    const refresh = () => invalidate();
    controls.addEventListener('change', refresh);
    return () => {
      controls.removeEventListener('change', refresh);
      controls.dispose();
    };
  }, [n, camera, target, view, cameraKey, size.width, size.height, invalidate, gl]);
  return null;
}
class Boundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
function Flat(p: Props) {
  const z = terrain(p.scenario),
    n = p.scenario.size,
    min = Math.min(...z),
    max = Math.max(Math.max(...z) - min, 0.001),
    patches = p.scenario.interventions.flatMap((i) => patchCells(p.scenario, i.cell, i.radius));
  return (
    <svg
      className="terrain-flat"
      viewBox={`-2 -2 ${n + 4} ${n + 4}`}
      role="img"
      aria-label="Selectable 2D terrain. Lighter cells are higher; blue cells contain simulated water."
    >
      {z.map((h, i) => {
        const d = p.water !== false ? (p.frame?.depths[i] ?? 0) : 0;
        return (
          <rect
            key={i}
            x={i % n}
            y={Math.floor(i / n)}
            width=".98"
            height=".98"
            fill={d > 0.00001 ? depthColor(d) : `hsl(162 34% ${16 + ((h - min) / max) * 48}%)`}
            stroke={p.selected === i ? '#f5d59c' : patches.includes(i) ? '#95cdf2' : 'none'}
            strokeWidth=".1"
            onClick={() => p.onSelect?.(i)}
          />
        );
      })}
    </svg>
  );
}
export default function Terrain(p: Props) {
  const supported = useMemo(() => {
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl2');
      const ok = !!gl;
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
      return ok;
    } catch {
      return false;
    }
  }, []);
  const url = pilotTexture(p.scenario.geographic);
  const fallback = <Flat {...p} />;
  if (p.view === '2d' || supported === false) return fallback;
  return (
    <Boundary fallback={fallback}>
      <Canvas
        frameloop="demand"
        camera={{ position: [30, 24, 32], fov: 39 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true }}
        role="img"
        aria-label="Interactive watershed terrain. Drag to orbit; scroll to zoom."
      >
        <Suspense fallback={<Surface {...p} />}>
          {url ? <Shaded {...p} url={url} /> : <Surface {...p} />}
        </Suspense>
        <Camera {...p} />
      </Canvas>
    </Boundary>
  );
}
