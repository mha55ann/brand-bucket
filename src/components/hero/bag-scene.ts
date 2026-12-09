import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

// Rings of varying width and depth form the gathered sides and the dipped mouth.
function shell(height: number, angle: number) {
  const belly = Math.sin(Math.PI * height);
  const pleat = (0.06 + 0.08 * height) * Math.cos(28 * angle + 0.45 * Math.sin(height * 3));
  const x = Math.cos(angle),
    z = Math.sin(angle);
  return new THREE.Vector3(
    (1.16 + 0.49 * belly - 0.1 * height + pleat) * x,
    -1.06 + 1.82 * height - 0.24 * z * z * height ** 3,
    (0.48 + 0.33 * belly - 0.14 * height + pleat) * z,
  );
}

function makeBag() {
  const bag = new THREE.Group();
  const leather = new THREE.MeshStandardMaterial({
    color: 0x74283c,
    roughness: 0.42,
    metalness: 0.13,
    side: THREE.DoubleSide,
  });
  const gold = new THREE.MeshStandardMaterial({ color: 0xe3b776, metalness: 0.93, roughness: 0.24 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x401825, roughness: 0.37 });
  const positions: number[] = [],
    indices: number[] = [];
  const slices = 224,
    rings = 36;
  for (let j = 0; j <= rings; j++) {
    for (let i = 0; i < slices; i++) {
      positions.push(...shell(j / rings, (i / slices) * Math.PI * 2).toArray());
      if (j === rings) continue;
      const a = j * slices + i,
        b = j * slices + ((i + 1) % slices);
      indices.push(a, a + slices, b, b, a + slices, b + slices);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  bag.add(new THREE.Mesh(geometry, leather));
  function pipe(points: THREE.Vector3[], width: number, material: THREE.Material, closed = false) {
    const path = new THREE.CatmullRomCurve3(points, closed);
    bag.add(new THREE.Mesh(new THREE.TubeGeometry(path, closed ? slices : 80, width, 10, closed), material));
  }
  for (const h of [0, 1]) {
    pipe(
      Array.from({ length: slices }, (_, i) => shell(h, (2 * Math.PI * i) / slices)),
      0.029,
      trim,
      true,
    );
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 16), trim);
    cap.scale.set(h ? 1.07 : 1.19, 0.08, h ? 0.35 : 0.49);
    cap.position.y = h ? 0.51 : -1.05;
    bag.add(cap);
  }
  for (const side of [-1, 1]) {
    const z = side * 0.22;
    const handle = Array.from({ length: 51 }, (_, i) => {
      const a = (i * Math.PI) / 50;
      return new THREE.Vector3(0.86 * Math.cos(a), 0.82 + 1.05 * Math.sin(a), z + side * 0.05 * Math.sin(a));
    });
    pipe(handle, 0.048, gold);
    for (const x of [-0.86, 0.86]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.025, 12, 32), gold);
      ring.position.set(x, 0.77, z);
      bag.add(ring);
    }
  }
  return bag;
}

export function mountBag(canvas: HTMLCanvasElement, model?: THREE.Group) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  const scene = new THREE.Scene();
  const generator = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = generator.fromScene(room, 0.04);
  room.dispose();
  generator.dispose();
  scene.environment = environment.texture;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
  const bag = model ? new THREE.Group() : makeBag();
  if (model) {
    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    const scale = 3 / Math.max(size.x, size.y, size.z, 0.001);
    model.position.sub(bounds.getCenter(new THREE.Vector3()));
    bag.add(model);
    bag.scale.setScalar(scale);
    bag.position.y = 0.28;
  }
  bag.rotation.y = -0.38;
  scene.add(bag);
  const key = new THREE.DirectionalLight(0xffeddf, 3.4);
  key.position.set(-3, 4, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffc5ac, 2);
  rim.position.set(3, 2, -2);
  scene.add(rim);
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  function draw() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.set(0, 1.45, Math.max(6.1, 6.4 / camera.aspect));
    camera.lookAt(0, 0.28, 0);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  const resize = new ResizeObserver(draw);
  resize.observe(canvas);
  draw();
  return {
    rotate(angle: number) {
      bag.rotation.y += angle;
      renderer.render(scene, camera);
    },
    dispose() {
      resize.disconnect();
      const materials = new Set<THREE.Material>();
      bag.traverse((node) => {
        if (node instanceof THREE.Mesh) {
          node.geometry.dispose();
          for (const material of [node.material].flat()) materials.add(material);
        }
      });
      materials.forEach((material) => {
        for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose();
        material.dispose();
      });
      environment.dispose();
      renderer.dispose();
    },
  };
}

export async function readStudioModel(url: string, signal: AbortSignal) {
  const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error("Model unavailable");
  const data = await response.arrayBuffer();
  signal.throwIfAborted();
  const manager = new THREE.LoadingManager();
  manager.setURLModifier((resource) => {
    if (/^(blob:|data:)/.test(resource)) return resource;
    throw new Error("Use a self-contained GLB");
  });
  return (await new GLTFLoader(manager).parseAsync(data, "")).scene;
}
