"use client";
import { Component, Suspense, useEffect, useMemo, type ReactNode } from "react";
import { useRef } from "react";
import { draw, type Asset, type Config } from "./buildConfig";
import {
  CanvasTexture,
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
  Center,
  ContactShadows,
  Environment,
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
  componentDidCatch() {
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
};

function CameraRig({ camera, reset }: { camera: string; reset: number }) {
  const vector = useRef<Vector3 | null>(null);
  const initial = useRef(0);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const directions: Record<string, number[]> = {
      "Front quarter": [4, 2, 6],
      Front: [1, 0.12, 0],
      Profile: [0, 0.13, 1],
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
    if (!initial.current)
      initial.current = cam.position.distanceTo(controls.target);
    const goal = vector.current
      .clone()
      .multiplyScalar(initial.current)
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

function Modular({ asset, config }: Props) {
  const base = useGLTF(asset.src, false, true);
  const parts = Object.entries(config.components).map(([slot, id]) => ({
    slot: asset.components[slot],
    choice: asset.components[slot].choices[id],
  }));
  const loaded = useGLTF(
    parts.map((p) => p.choice.src),
    false,
    true,
  );
  const maps = Object.entries(config.materials).flatMap(([key, id]) => {
    const file = asset.materials[key].choices[id].map;
    return file ? [file] : [];
  });
  const textures = useLoader(TextureLoader, maps);
  const result = useMemo(() => {
    const root = base.scene.clone(true);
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
    for (const [key, id] of Object.entries(config.materials)) {
      const slot = asset.materials[key],
        choice = slot.choices[id],
        obj = node(slot.mesh);
      if (
        !(obj instanceof Mesh) ||
        !(obj.material instanceof MeshStandardMaterial) ||
        obj.material.name !== slot.material
      )
        throw Error("Material mismatch");
      const mat = obj.material.clone();
      owned.push(mat);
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
    if (asset.artwork && config.decals.length) {
      const target = node(asset.artwork.mesh),
        channel = asset.artwork.uv;
      if (
        !(target instanceof Mesh) ||
        !target.geometry.getAttribute(channel ? "uv" + channel : "uv")
      )
        throw Error("UV mismatch");
      const canvas = document.createElement("canvas");
      canvas.width = 1024;
      canvas.height = 512;
      draw(canvas, config.decals);
      const map = new CanvasTexture(canvas);
      map.flipY = false;
      map.colorSpace = SRGBColorSpace;
      map.channel = channel;
      const mat = new MeshStandardMaterial({
        roughness: 0.42,
        metalness: 0,
        map,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
      target.add(new Mesh(target.geometry, mat));
      owned.push(map, mat);
    }
    return { root, owned };
  }, [base, asset, config, parts, loaded, maps, textures]);
  useEffect(() => () => result.owned.forEach((x) => x.dispose()), [result]);
  return <primitive object={result.root} dispose={null} />;
}

function Vehicle(props: Props) {
  const { fail, config } = props;
  const gl = useThree((state) => state.gl);
  const env = useMemo(() => {
    const room = new RoomEnvironment(),
      generator = new PMREMGenerator(gl);
    const target = generator.fromScene(room);
    room.dispose();
    generator.dispose();
    return target;
  }, [gl]);
  useEffect(() => () => env.dispose(), [env]);
  useEffect(() => {
    gl.domElement.addEventListener("webglcontextlost", fail);
    return () => gl.domElement.removeEventListener("webglcontextlost", fail);
  }, [gl, fail]);
  return (
    <>
      <color
        attach="background"
        args={[config.environment === "studio" ? "#c8c8c8" : "#101115"]}
      />
      <Environment
        map={env.texture}
        environmentIntensity={config.environment === "studio" ? 1.25 : 0.68}
      />
      <Bounds fit clip observe margin={1.2} maxDuration={0}>
        <Center top>
          <Modular {...props} />
        </Center>
      </Bounds>
      <ContactShadows
        key={JSON.stringify(config.components)}
        frames={1}
        scale={10}
        opacity={0.55}
        blur={2}
        far={3}
      />
      <CameraRig camera={props.camera} reset={props.reset} />
    </>
  );
}
function Unsupported({ fail }: { fail: () => void }) {
  useEffect(() => {
    fail();
  }, [fail]);
  return null;
}
export default function StudioModel(props: Props) {
  const { fail } = props;
  return (
    <ModelBoundary fail={fail}>
      <Canvas
        fallback={<Unsupported fail={fail} />}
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
