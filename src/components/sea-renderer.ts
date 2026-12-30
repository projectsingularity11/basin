import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import type { Species } from './sea-window';
import { anglerfish } from './anglerfish';

const root = '/reference-assets/';
const lightField = `
uniform float clock;
uniform float deep;
varying vec2 v;
float hash(vec2 p){return fract(sin(dot(p,vec2(17.3,73.7)))*4321.78);}
float noise(vec2 p){
 vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
}
void main(){
 float t=clock*.13;
 float x=(v.x-.69)/(1.38-v.y);
 float rays=.18*noise(vec2(37.*x,t))+.38*noise(vec2(12.*x-.2*t,t))+.1*noise(vec2(140.*x,3.*t));
 float cloud=noise(v*vec2(12.,4.)+t*.18);
 float sea=pow(v.y,1.7)*exp(-abs(x)*2.8);
 vec3 color=mix(vec3(.002,.013,.026),vec3(.006,.153,.20),.28*cloud+v.y*.52);
 color+=sea*(.35+rays)*vec3(.10,.6,.59);
 color+=pow(v.y,7.)*vec3(.23,.52,.52)*noise(vec2(x*58.,v.y*35.+t));
 color=mix(color,vec3(.001,.004,.012)+color*.075,deep);
 gl_FragColor=vec4(color,1.);
 #include <colorspace_fragment>
}`;
function release(group: T.Object3D) {
  group.traverse((obj) => {
    if (obj instanceof T.Mesh || obj instanceof T.Points) {
      obj.geometry.dispose();
      for (const mat of [obj.material].flat()) {
        mat.map?.dispose();
        mat.dispose();
      }
      if (obj instanceof T.SkinnedMesh) obj.skeleton.dispose();
    }
  });
}
export function createOcean(
  node: HTMLDivElement,
  species: Species,
  paused: () => boolean,
  ready: () => void,
) {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'low-power',
  });
  const gl = renderer.getContext();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const software =
    info && /swiftshader|llvmpipe/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  node.appendChild(renderer.domElement);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(34, 1, 0.1, 80);
  const deep = species === 'angler';
  scene.fog = new T.FogExp2(deep ? 0x01101a : 0x095064, deep ? 0.037 : 0.047);
  const clock = { value: 0 };
  const back = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: { clock, deep: { value: +deep } },
      depthTest: false,
      depthWrite: false,
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}',
      fragmentShader: lightField,
    }),
  );
  back.frustumCulled = false;
  back.renderOrder = -100;
  scene.add(back);
  scene.add(new T.HemisphereLight(0xc2fdff, 0x154263, deep ? 0.67 : 1.6));
  const key = new T.DirectionalLight(0xb6faff, deep ? 1.6 : 2.4);
  key.position.set(-4, 8, 2);
  scene.add(key);
  const rim = new T.DirectionalLight(0x72d8ff, 3.3);
  rim.position.set(2, 5, -5);
  scene.add(rim);
  const main = new T.Group();
  scene.add(main);
  const draco = new DRACOLoader().setDecoderPath('/decoders/').setWorkerLimit(1);
  const loader = new GLTFLoader().setDRACOLoader(draco);
  const textures = new KTX2Loader()
    .setTranscoderPath('/decoders/')
    .setWorkerLimit(1)
    .detectSupport(renderer);
  const jobs: ((time: number, delta: number) => void)[] = [];
  let disposed = false,
    visible = false,
    frame = 0,
    last = 0,
    time = 0,
    progress = 0,
    mouseX = 0,
    mouseY = 0;
  let seed = 1245;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const dust = new T.BufferGeometry();
  dust.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      Array.from({ length: 900 }, () => [
        (random() - 0.5) * 48,
        (random() - 0.5) * 17,
        random() * 21 - 14,
      ]).flat(),
      3,
    ),
  );
  const particles = new T.Points(
    dust,
    new T.PointsMaterial({
      size: 0.026,
      transparent: true,
      opacity: 0.4,
      color: 0xbbf3ff,
      depthWrite: false,
    }),
  );
  scene.add(particles);
  async function animal(name: string, texture: string, school = false) {
    const [model, map] = await Promise.all([
      loader.loadAsync(root + 'models/' + name + '.glb'),
      textures.loadAsync(root + 'images/' + texture + '.ktx2'),
    ]);
    if (disposed) {
      release(model.scene);
      map.dispose();
      return;
    }
    map.flipY = false;
    map.colorSpace = T.SRGBColorSpace;
    const material = new T.MeshStandardMaterial({
      map,
      roughness: 0.58,
      metalness: 0.06,
      side: T.DoubleSide,
    });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.tide = clock;
      shader.vertexShader =
        'varying vec3 pointOnBody; uniform float tide;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
 ${school ? 'transformed.x+=.034*pow(max(0.,.5-position.z*3.25),2.)*sin(tide*5.+instanceMatrix[3].y*4.+position.z*14.);' : ''}
 pointOnBody=transformed;
 #include <project_vertex>`,
        );
      shader.fragmentShader =
        'varying vec3 pointOnBody; uniform float tide;\n' +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
 #include <map_fragment>
 float w=sin(pointOnBody.z*6.+tide+sin(pointOnBody.y*7.+tide*.35))+sin(pointOnBody.x*4.-tide*.6+pointOnBody.y*4.);
 diffuseColor.rgb*=vec3(.70,.96,1.)*(.91+.25*exp(-w*w*24.));
 `,
        );
    };
    material.customProgramCacheKey = () => (school ? 'shoal' : 'cetacean');
    if (school) {
      const fish = model.scene.children[0] as T.Mesh;
      const swarm = new T.InstancedMesh(fish.geometry, material, 86);
      scene.add(swarm);
      const routes = Array.from({ length: swarm.count }, () => ({
        x: random() * 29,
        y: (random() - 0.5) * 4,
        z: random() * 6,
        k: 1 + random() * 1.4,
      }));
      const pose = new T.Object3D();
      jobs.push((t) => {
        routes.forEach((f, i) => {
          const x = ((f.x + t * 1.14) % 29) - 12;
          pose.position.set(x, f.y + Math.sin(x * 0.46 + t * 0.3) * 0.7, -f.z - 1.4);
          pose.rotation.set(
            0.13 * Math.sin(t + i),
            Math.PI * 0.5 + Math.cos(t * 0.7 + f.y) * 0.26,
            0.18 * Math.cos(x * 0.46 + t * 0.3),
          );
          pose.scale.setScalar(f.k);
          pose.updateMatrix();
          swarm.setMatrixAt(i, pose.matrix);
        });
        swarm.instanceMatrix.needsUpdate = true;
      });
      return;
    }
    model.scene.traverse((child) => {
      if (child instanceof T.Mesh) {
        child.material = material;
        child.frustumCulled = false;
      }
    });
    const mixer = new T.AnimationMixer(model.scene);
    for (const clip of model.animations) mixer.clipAction(clip).play();
    const size = new T.Box3().setFromObject(model.scene).getSize(new T.Vector3());
    const scale = (species === 'manta' ? 7.4 : 9.2) / Math.max(size.x, size.y, size.z);
    model.scene.scale.multiplyScalar(scale);
    main.add(model.scene);
    jobs.push((_, dt) => mixer.update(dt * 0.72));
    ready();
  }
  if (deep) {
    const fish = anglerfish();
    main.add(fish.group);
    jobs.push(fish.animate);
    ready();
  } else {
    void animal('mpa/' + species, species === 'whale' ? 'mpa/whale' : 'mpa/whaleshark-manta').catch(
      () => {},
    );
    void animal('shared/mackerel', 'shared/fish-atlas', true).catch(() => {});
  }
  function resize() {
    const w = node.clientWidth,
      h = node.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(software ? 0.75 : Math.min(devicePixelRatio, 1.45));
    renderer.setSize(w, h);
  }
  function point(e: PointerEvent) {
    mouseX = e.clientX / innerWidth - 0.5;
    mouseY = e.clientY / innerHeight - 0.5;
  }
  function tick(now: number) {
    if (disposed || !visible || document.hidden) return;
    frame = requestAnimationFrame(tick);
    if (paused() || now - last < (software ? 65 : 32)) return;
    const dt = Math.min(0.08, (now - last) / 1000);
    last = now;
    time += dt;
    clock.value = time;
    progress = T.MathUtils.damp(
      progress,
      Math.max(0, -node.getBoundingClientRect().top / node.clientHeight),
      6,
      dt,
    );
    const narrow = camera.aspect < 1.6;
    const width = Math.min(1.35, camera.aspect / 2.5);
    main.scale.setScalar(width);
    main.position.set(
      (narrow ? 0.45 : camera.aspect * 1.65) +
        width * (0.84 * Math.sin(time * 0.25) - progress * 3.5),
      (narrow ? 1.4 : -0.25) + Math.sin(time * 0.52) * 0.22 + progress * 1.5,
      0.6 + Math.sin(time * 0.22) * 0.7,
    );
    main.rotation.set(
      0.08 * Math.cos(time * 0.37),
      deep ? 0.26 : -1.12 + 0.24 * Math.sin(time * 0.25) + 0.42 * progress,
      0.08 * Math.sin(time * 0.32),
    );
    camera.position.x = T.MathUtils.damp(camera.position.x, mouseX * 1.3, 4, dt);
    camera.position.y = T.MathUtils.damp(camera.position.y, mouseY * 0.65 - progress, 4, dt);
    camera.position.z = 12 - progress * 2;
    camera.lookAt(0, 0, 0);
    particles.position.y = Math.sin(time * 0.1) * 1.5;
    particles.rotation.z = Math.sin(time * 0.07) * 0.08;
    for (const job of jobs) job(time, dt);
    renderer.render(scene, camera);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (visible && !document.hidden) frame = requestAnimationFrame(tick);
  }
  const intersection = new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    sync();
  });
  const observer = new ResizeObserver(resize);
  observer.observe(node);
  intersection.observe(node);
  resize();
  window.addEventListener('pointermove', point);
  document.addEventListener('visibilitychange', sync);
  return () => {
    disposed = true;
    cancelAnimationFrame(frame);
    intersection.disconnect();
    observer.disconnect();
    document.removeEventListener('visibilitychange', sync);
    window.removeEventListener('pointermove', point);
    release(scene);
    textures.dispose();
    draco.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}
