"use client";
import {
  Component,
  Suspense,
  useEffect,
  useState,
  useMemo,
  type ReactNode,
} from "react";
import { useRef } from "react";
import { fitParts } from "./parts";
import { patchGeometry } from "./surfaces";
import {
  draw,
  type Layer,
  type Surface,
  type Placement,
  type Asset,
  type Config,
} from "./buildConfig";
import {
  Box3,
  Float32BufferAttribute,
  CanvasTexture,
  LinearFilter,
  type Object3D,
  Mesh,
  MeshStandardMaterial,
  SRGBColorSpace,
  Vector3,
  TextureLoader,
} from "three";
import { Canvas, useThree, useFrame, useLoader } from "@react-three/fiber";
import {
  AdaptiveDpr,
  Bounds,
  useBounds,
  Center,
  useProgress,
  ContactShadows,
  OrbitControls,
  useGLTF,
} from "@react-three/drei";
import { PMREMGenerator } from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

class ModelBoundary extends Component<{
  fail: () => void;
  children: ReactNode;
}> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error) {
    if (process.env.NODE_ENV === "development") console.warn(error.message);
    this.props.fail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
type Props = {
  asset: Asset;
  config: Config;
  camera: string;
  reset: number;
  fail: () => void;
  place: Placement;
  step: number;
};

function CameraRig({
  camera,
  reset,
  step,
}: Pick<Props, "camera" | "reset" | "step">) {
  const prev = useRef(step);
  const get = useThree((s) => s.get);
  useEffect(() => {
    const { camera: cam, controls, invalidate } = get();
    if (
      controls &&
      "target" in controls &&
      controls.target instanceof Vector3 &&
      prev.current !== step
    ) {
      const offset = cam.position.clone().sub(controls.target);
      offset.setLength(
        Math.max(
          1,
          Math.min(16, offset.length() * Math.pow(0.82, step - prev.current)),
        ),
      );
      cam.position.copy(controls.target).add(offset);
      invalidate();
    }
    prev.current = step;
  }, [step, get]);
  const vector = useRef<Vector3 | null>(null);
  const bounds = useBounds();
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const directions: Record<string, number[]> = {
      "Front quarter": [4, 2, 6],
      Front: [1, 0.12, 0],
      Profile: [0, 0.04, 1],
      Left: [0, 0.04, -1],
      Top: [0, 1, 0.001],
      Windscreen: [1, 0.55, 0],
      Rear: [-1, 0.12, 0],
      "Rear quarter": [-4, 2, 6],
    };
    vector.current = new Vector3().fromArray(directions[camera]).normalize();
    invalidate();
  }, [camera, reset, invalidate]);
  useFrame(({ camera: cam, controls }, dt) => {
    if (
      !vector.current ||
      !controls ||
      !("target" in controls) ||
      !(controls.target instanceof Vector3)
    )
      return;
    const goal = vector.current
      .clone()
      .multiplyScalar(bounds.getSize().distance)
      .add(controls.target);
    const snap =
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      goal.distanceTo(cam.position) < 0.005;
    if (snap) {
      cam.position.copy(goal);
      vector.current = null;
    } else {
      const offset = cam.position.clone().sub(controls.target);
      const t = 1 - Math.exp(-8 * dt);
      const angle = Math.atan2(offset.x, offset.z),
        end = Math.atan2(vector.current.x, vector.current.z);
      const next =
        angle + Math.atan2(Math.sin(end - angle), Math.cos(end - angle)) * t;
      const r = Math.hypot(offset.x, offset.z),
        desired = Math.hypot(
          goal.x - controls.target.x,
          goal.z - controls.target.z,
        );
      const radius = r + (desired - r) * t;
      cam.position.set(
        controls.target.x + Math.sin(next) * radius,
        cam.position.y + (goal.y - cam.position.y) * t,
        controls.target.z + Math.cos(next) * radius,
      );
      invalidate();
    }
    cam.lookAt(controls.target);
  });
  return (
    <OrbitControls
      regress
      makeDefault
      enableDamping
      dampingFactor={0.12}
      zoomSpeed={0.65}
      onStart={() => {
        vector.current = null;
      }}
      enablePan={false}
      minDistance={1}
      maxDistance={16}
      maxPolarAngle={Math.PI / 2}
    />
  );
}

// Project the flat livery onto the broad sides of the painted shell. Source
// texture coordinates stay intact, even for baked or overlapping UV islands.
function sideProjection(targets: Mesh[]) {
  const box = new Box3();
  for (const mesh of targets) box.expandByObject(mesh, true);
  const size = box.getSize(new Vector3());
  const point = new Vector3();
  return targets.map((mesh) => {
    const geometry = mesh.geometry.clone();
    const position = geometry.getAttribute("position");
    const uv = new Float32Array(position.count * 2);
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      uv[2 * i] = (point.x - box.min.x) / size.x;
      uv[2 * i + 1] = (box.max.y - point.y) / size.y;
    }
    geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    return geometry;
  });
}

function PanelArt({
  root,
  slug,
  surface,
  layers,
  place,
}: {
  root: Object3D;
  slug: string;
  surface: Surface;
  layers: Layer[];
  place: Placement;
}) {
  const shape = useMemo(
    () => patchGeometry(root, slug, surface),
    [root, slug, surface],
  );
  useEffect(() => () => shape.dispose(), [shape]);
  const texture = useMemo(() => {
    const sheet = document.createElement("canvas");
    sheet.width = 1024;
    sheet.height = 512;
    draw(
      sheet,
      layers.filter((l) => l.surface === surface),
    );
    const ctx = sheet.getContext("2d")!;
    // Transparent border prevents edge texels extending beyond this panel.
    ctx.clearRect(0, 0, 1024, 3);
    ctx.clearRect(0, 509, 1024, 3);
    ctx.clearRect(0, 0, 3, 512);
    ctx.clearRect(1021, 0, 3, 512);
    const map = new CanvasTexture(sheet);
    map.flipY = false;
    map.colorSpace = SRGBColorSpace;
    map.generateMipmaps = false;
    map.minFilter = LinearFilter;
    return map;
  }, [surface, layers]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh
      geometry={shape}
      renderOrder={5}
      onClick={(e) => {
        if (e.delta > 4 || !e.uv || !place.current) return;
        const { x, y } = e.uv;
        if (x >= 0 && x <= 1 && y >= 0 && y <= 1)
          place.current(surface, Math.round(x * 100), Math.round(y * 100));
      }}
    >
      <meshBasicMaterial
        map={texture}
        transparent
        depthWrite={false}
        polygonOffset
        polygonOffsetFactor={-2}
        polygonOffsetUnits={-2}
        toneMapped={false}
      />
    </mesh>
  );
}
const noLegacy: Layer[] = [];
function Modular({ asset, config, place }: Props) {
  const base = useGLTF(asset.src, false, true);
  const { decals, materials, components } = config;
  const legacy = useMemo(
    () =>
      decals.some((l) => !l.surface)
        ? decals.filter((l) => !l.surface)
        : noLegacy,
    [decals],
  );
  const project = !!asset.artwork?.project && legacy.length > 0;
  const projected = useMemo(() => {
    if (!project) return null;
    const root = base.scene.clone(true);
    if (!asset.forwardX) root.rotation.y = Math.PI / 2;
    root.updateMatrixWorld(true);
    const targets: Mesh[] = [];
    root.traverse((obj) => {
      if (obj instanceof Mesh && obj.material.name === asset.artwork?.mesh)
        targets.push(obj);
    });
    return sideProjection(targets);
  }, [base, asset, project]);
  useEffect(() => () => projected?.forEach((g) => g.dispose()), [projected]);
  const parts = useMemo(
    () =>
      Object.entries(components)
        .filter(([slot]) => asset.components[slot])
        .map(([slot, id]) => ({
          slot: asset.components[slot],
          choice: asset.components[slot].choices[id],
        })),
    [components, asset],
  );
  const loaded = useGLTF(
    parts.map((p) => p.choice.src),
    false,
    true,
  );
  const maps = useMemo(
    () =>
      Object.entries(materials).flatMap(([key, id]) => {
        const file = asset.materials[key].choices[id].map;
        return file ? [file] : [];
      }),
    [materials, asset],
  );
  const textures = useLoader(TextureLoader, maps);
  const result = useMemo(() => {
    const root = base.scene.clone(true);
    if (asset.localPilot && !asset.forwardX) root.rotation.y = Math.PI / 2;
    root.updateMatrixWorld(true);
    function matching(material: string) {
      const targets: Mesh[] = [];
      root.traverse((obj) => {
        if (obj instanceof Mesh && obj.material.name === material)
          targets.push(obj);
      });
      if (!targets.length) throw Error("Missing material group");
      return targets;
    }
    const owned: { dispose: () => void }[] = [];
    function node(name: string) {
      const obj = root.getObjectByName(name);
      if (!obj) throw Error("Model node missing");
      return obj;
    }
    parts.forEach(({ slot }, i) => {
      slot.factory.forEach((name) => {
        node(name).visible = false;
      });
      node(slot.mount).add(loaded[i].scene.clone(true));
    });
    for (const [key, id] of Object.entries(materials)) {
      const slot = asset.materials[key],
        choice = slot.choices[id];
      const targets = slot.mesh
        ? [slot.mesh, ...(slot.additional ?? [])].map(node)
        : matching(slot.material);
      for (const obj of targets) {
        if (
          !(obj instanceof Mesh) ||
          !(obj.material instanceof MeshStandardMaterial) ||
          obj.material.name !== slot.material
        )
          throw Error("Material mismatch");
        const mat = obj.material.clone();
        owned.push(mat);
        if (asset.localPilot) mat.map = null;
        mat.color.set(choice.colour);
        mat.roughness = choice.roughness;
        mat.metalness = choice.metalness;
        if (choice.opacity !== undefined) {
          mat.transparent = choice.opacity < 1;
          mat.opacity = choice.opacity;
        }
        if (choice.map) {
          const map = textures[maps.indexOf(choice.map)].clone();
          map.flipY = false;
          map.colorSpace = SRGBColorSpace;
          map.needsUpdate = true;
          owned.push(map);
          mat.map = map;
        }
        obj.material = mat;
      }
    }
    const modules =
      asset.pilot && Object.keys(components).length
        ? fitParts(root, asset, { materials, components }, owned)
        : null;
    if (asset.artwork && legacy.length) {
      const targets = asset.artwork.project
          ? matching(asset.artwork.mesh)
          : [node(asset.artwork.mesh)],
        channel = asset.artwork.uv;
      const meshes = targets.filter((obj): obj is Mesh => obj instanceof Mesh);
      if (!meshes.length) throw Error("Artwork mesh missing");

      const canvas = document.createElement("canvas");
      canvas.width = 1024;
      canvas.height = 512;
      draw(canvas, legacy);
      const map = new CanvasTexture(canvas);
      map.flipY = false;
      map.colorSpace = SRGBColorSpace;
      map.channel = channel;
      if (asset.artwork.atlas) {
        const [column, row, tiles] = asset.artwork.atlas;
        map.repeat.set(tiles, tiles);
        map.offset.set(-column, -row);
      }
      const mat = new MeshStandardMaterial({
        roughness: 0.42,
        metalness: 0,
        map,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
      meshes.forEach((target, i) => {
        const geometry = projected?.[i] ?? target.geometry;
        if (!geometry.getAttribute(channel ? "uv" + channel : "uv"))
          throw Error("UV mismatch");
        target.add(new Mesh(geometry, mat));
      });
      owned.push(map, mat);
    }
    return { root, owned, modules };
  }, [
    base,
    asset,
    components,
    materials,
    legacy,
    parts,
    loaded,
    maps,
    textures,
    projected,
  ]);
  useEffect(() => () => result.owned.forEach((x) => x.dispose()), [result]);
  return (
    <>
      <primitive object={result.root} dispose={null} />
      {result.modules && <primitive object={result.modules} dispose={null} />}
      {asset.pilot &&
        asset.surfaces
          ?.filter((surface) => decals.some((l) => l.surface === surface))
          .map((surface) => (
            <PanelArt
              key={surface}
              root={result.root}
              slug={asset.pilot!}
              surface={surface}
              layers={decals}
              place={place}
            />
          ))}
    </>
  );
}

function Vehicle(props: Props) {
  const { fail, config } = props;
  const gl = useThree((state) => state.gl);
  const get = useThree((state) => state.get);
  useEffect(() => {
    const room = new RoomEnvironment(),
      generator = new PMREMGenerator(gl);
    const target = generator.fromScene(room);
    room.dispose();
    generator.dispose();
    const { scene, invalidate } = get();
    scene.environment = target.texture;
    invalidate();
    return () => {
      scene.environment = null;
      target.dispose();
    };
  }, [gl, get]);
  useEffect(() => {
    const { scene, invalidate } = get();
    scene.environmentIntensity = config.environment === "studio" ? 1.25 : 0.68;
    invalidate();
  }, [config.environment, get]);
  useEffect(() => {
    gl.domElement.addEventListener("webglcontextlost", fail);
    return () => gl.domElement.removeEventListener("webglcontextlost", fail);
  }, [gl, fail]);
  // Windscreen views look down the length of the model. Leave extra room
  // for the front tyre on pilots with a motorcycle tank.
  let margin = props.asset.localPilot ? 0.7 : 1.2;
  if (props.asset.localPilot && props.camera === "Windscreen")
    margin = props.asset.surfaces?.includes("Tank") ? 1.16 : 0.94;

  return (
    <>
      <color
        attach="background"
        args={[config.environment === "studio" ? "#c8c8c8" : "#101115"]}
      />
      <hemisphereLight intensity={1.3} />
      <directionalLight position={[4, 6, 5]} intensity={2.2} />
      <directionalLight position={[-3, 3, -4]} intensity={3} />
      <Bounds
        fit
        clip
        observe
        margin={margin}
        maxDuration={0}
      >
        <Center top>
          <Modular {...props} />
        </Center>
        <CameraRig
          step={props.step}
          camera={props.camera}
          reset={props.reset}
        />
      </Bounds>
      <ContactShadows
        key={JSON.stringify(config.components)}
        frames={1}
        scale={10}
        opacity={0.55}
        blur={2}
        far={3}
      />
    </>
  );
}
export default function StudioModel(props: Props) {
  const { fail, asset } = props;
  const loading = useProgress((s) => s.active);
  const release = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!asset.localPilot) return;
    window.clearTimeout(release.current);
    return () => {
      // React may immediately remount in development.
      release.current = window.setTimeout(() => useGLTF.clear(asset.src), 0);
    };
  }, [asset.src, asset.localPilot]);
  const [supported] = useState(() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  });
  useEffect(() => {
    if (!supported) fail();
  }, [supported, fail]);
  if (!supported) return null;
  return (
    <ModelBoundary fail={fail}>
      {loading && (
        <span
          style={{ position: "absolute", top: 12, left: 12, zIndex: 1 }}
          role="status"
        >
          Loading 3D...
        </span>
      )}
      <Canvas
        frameloop="demand"
        dpr={[1, 1.5]}
        performance={{ min: 0.75, debounce: 250 }}
        camera={{ position: [4, 2, 6], fov: 38 }}
      >
        <AdaptiveDpr />
        <Suspense fallback={null}>
          <Vehicle {...props} />
        </Suspense>
      </Canvas>
    </ModelBoundary>
  );
}
