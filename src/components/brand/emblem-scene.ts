/**
 * 3D glass Elysium Index emblem (three.js). Loaded lazily by Emblem3D so it
 * never blocks first paint. The geometry is extruded from the same
 * MARK_PATHS as every other usage of the logo, so the proportions match.
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { MARK_PATHS } from "./mark-paths";

export interface EmblemHandle {
  dispose: () => void;
  /** Render one frame of a seamless loop (used for video export). */
  renderAt: (seconds: number, loopSeconds: number) => void;
}

export function mountEmblem(container: HTMLElement, opts: { animate: boolean; onReady: () => void; transparent?: boolean }): EmblemHandle {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  renderer.domElement.style.display = "block";

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(30, 1, 1, 1000);
  camera.position.set(0, 0, 470);

  // A soft cyan glow plane behind the emblem: gives the glass something to refract.
  const glowCanvas = document.createElement("canvas");
  glowCanvas.width = glowCanvas.height = 256;
  const g = glowCanvas.getContext("2d")!;
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, "rgba(0,217,237,0.7)");
  grad.addColorStop(0.3, "rgba(0,140,160,0.28)");
  grad.addColorStop(1, "rgba(0,40,50,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const glowTex = new THREE.CanvasTexture(glowCanvas);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(260, 260),
    new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  glow.position.z = -60;
  scene.add(glow);

  // Geometry: extrude each of the five elements with a generous rounded bevel.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${MARK_PATHS.map((d) => `<path d="${d}"/>`).join("")}</svg>`;
  const data = new SVGLoader().parse(svg);
  const group = new THREE.Group();

  // Deep teal glass: dark body, bright specular edges from the environment.
  const glass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#5ff0ff"),
    metalness: 0.05,
    roughness: 0.14,
    transmission: 1,
    thickness: 22,
    ior: 1.52,
    attenuationColor: new THREE.Color("#00c8dc"),
    attenuationDistance: 60,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    iridescence: 0.35,
    iridescenceIOR: 1.35,
    envMapIntensity: 2.4,
    specularIntensity: 1,
    specularColor: new THREE.Color("#dffcff"),
    emissive: new THREE.Color("#00b4c8"),
    emissiveIntensity: 0.32,
    transparent: true,
    opacity: 0.94,
  });

  for (const p of data.paths) {
    for (const shape of SVGLoader.createShapes(p)) {
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 7,
        bevelEnabled: true,
        bevelThickness: 3.2,
        bevelSize: 2.2,
        bevelSegments: 10,
        curveSegments: 40,
      });
      group.add(new THREE.Mesh(geo, glass));
    }
  }
  // Soft halo: a slightly inflated additive shell behind the glass.
  const halo = new THREE.MeshBasicMaterial({ color: 0x00d9ed, transparent: true, opacity: 0.18, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false });
  for (const m of [...group.children] as THREE.Mesh[]) {
    const shell = new THREE.Mesh(m.geometry, halo);
    shell.scale.setScalar(1.0);
    shell.position.z = -2;
    group.add(shell);
  }
  // SVG space is y-down; flip and center on the emblem.
  group.scale.set(1.9, -1.9, 1.9);
  const box = new THREE.Box3().setFromObject(group);
  const center = box.getCenter(new THREE.Vector3());
  group.position.sub(center);
  const pivot = new THREE.Group();
  pivot.add(group);
  scene.add(pivot);

  // Lights: cool key, bright rim from the upper right, cyan fill from below.
  const key = new THREE.DirectionalLight(0xe6fdff, 2.2);
  key.position.set(-120, 160, 220);
  scene.add(key);
  const rim = new THREE.PointLight(0x9ff6ff, 9000, 0, 1.6);
  rim.position.set(160, 140, 60);
  scene.add(rim);
  const fill = new THREE.PointLight(0x00d9ed, 7000, 0, 1.6);
  fill.position.set(-80, -160, 90);
  scene.add(fill);
  scene.add(new THREE.AmbientLight(0x0a3c46, 0.6));

  const resize = () => {
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  // Pointer parallax (desktop only).
  const target = { x: 0, y: 0 };
  const onMove = (e: PointerEvent) => {
    target.x = (e.clientX / window.innerWidth - 0.5) * 2;
    target.y = (e.clientY / window.innerHeight - 0.5) * 2;
  };
  if (opts.animate) window.addEventListener("pointermove", onMove, { passive: true });

  let visible = true;
  const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
  io.observe(container);

  let raf = 0;
  let readySent = false;
  const clock = new THREE.Clock();
  const cur = { x: 0, y: 0 };
  const frame = () => {
    raf = requestAnimationFrame(frame);
    if (!visible || document.hidden) return;
    const t = clock.getElapsedTime();
    cur.x += (target.x - cur.x) * 0.04;
    cur.y += (target.y - cur.y) * 0.04;
    pivot.rotation.y = Math.sin(t * 0.35) * 0.32 + cur.x * 0.25;
    pivot.rotation.x = -0.12 + Math.sin(t * 0.27) * 0.08 + cur.y * 0.15;
    pivot.rotation.z = Math.sin(t * 0.2) * 0.03;
    pivot.position.y = Math.sin(t * 0.6) * 3;
    rim.position.x = 160 + Math.sin(t * 0.5) * 60;
    renderer.render(scene, camera);
    if (!readySent) {
      readySent = true;
      opts.onReady();
    }
  };

  if (opts.animate) {
    frame();
  } else {
    pivot.rotation.set(-0.12, 0.28, 0);
    renderer.render(scene, camera);
    opts.onReady();
  }

  const renderAt = (sec: number, loop: number) => {
    const a = (2 * Math.PI * sec) / loop;
    pivot.rotation.y = Math.sin(a) * 0.34;
    pivot.rotation.x = -0.12 + Math.sin(2 * a + 0.6) * 0.07;
    pivot.rotation.z = Math.sin(a + 1.2) * 0.03;
    pivot.position.y = Math.sin(2 * a) * 3.5;
    rim.position.x = 160 + Math.sin(a) * 70;
    renderer.render(scene, camera);
  };

  return {
    renderAt,
    dispose: () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      ro.disconnect();
      io.disconnect();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
      glass.dispose();
      halo.dispose();
      glowTex.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
