"use client";
import { Canvas, useThree, useFrame } from "@react-three/fiber";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import * as T from "three";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Build, Model } from "./manifest";
import { construct } from "./geometry";
import { apply, weave } from "./materials";
export type Shot = () => HTMLCanvasElement;
export type Props = {
  model: Model;
  build: Build;
  stage: string;
  view: string;
  reset: number;
  quality: string;
  spin: boolean;
  stop: () => void;
  fail: () => void;
  shot: (fn: Shot | null) => void;
  loaded: () => void;
};
const positions: Record<string, number[]> = {
  "Front three-quarter": [0.72, 0.27, 1],
  "Rear three-quarter": [-0.78, 0.32, 1],
  Front: [1, 0.15, 0],
  Rear: [-1, 0.15, 0],
  Left: [0, 0.13, -1],
  Right: [0, 0.13, 1],
  Top: [0.001, 1, 0],
  Wheel: [0.38, 0.15, 1],
  Engine: [0, 0.2, 1],
  Cockpit: [-0.7, 0.67, 0.1],
};
function setEnvironment(scene: T.Scene, texture: T.Texture | null) {
  scene.environment = texture;
  scene.environmentIntensity = 0.54;
}
function gradient() {
  const el = document.createElement("canvas");
  el.width = el.height = 128;
  const c = el.getContext("2d")!,
    g = c.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, "#000f");
  g.addColorStop(0.55, "#000b");
  g.addColorStop(1, "#0000");
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(el);
}
function Scene(props: Props & { low: boolean }) {
  const {
    model,
    low,
    view,
    reset,
    spin,
    stage,
    build,
    quality,
    stop,
    shot,
    fail,
    loaded,
  } = props;
  const { gl, camera, scene, size, invalidate } = useThree();
  const shadow = useMemo(() => gradient(), []);
  useEffect(() => () => shadow.dispose(), [shadow]);
  const vehicle = useMemo(() => construct(model, low), [model, low]);
  const texture = useMemo(() => weave(), []);
  const transition = useRef<
    { material: T.MeshPhysicalMaterial; target: T.Color }[]
  >([]);
  const rig = useRef<OrbitControls | null>(null),
    sent = useRef(false),
    frames = useRef(0),
    slow = useRef(0);
  const destination = useRef<T.Vector3 | null>(null);
  const white = stage === "Pure White",
    garage = stage === "Race Garage";
  const length = vehicle.userData.length as number;
  useLayoutEffect(() => {
    const controls = new OrbitControls(camera, gl.domElement);
    rig.current = controls;
    controls.enablePan = false;
    controls.maxPolarAngle = Math.PI * 0.493;
    controls.minDistance = length * 0.32;
    controls.maxDistance = length * 5;
    const start = () => {
      destination.current = null;
      stop();
    };
    const change = () => invalidate();
    controls.addEventListener("change", change);
    controls.addEventListener("start", start);
    const context = (event: Event) => {
      event.preventDefault();
      fail();
    };
    gl.domElement.addEventListener("webglcontextlost", context);
    const wake = () => {
      if (!document.hidden) invalidate();
    };
    document.addEventListener("visibilitychange", wake);
    shot(() => {
      for (const { material, target } of transition.current)
        material.color.copy(target);
      transition.current = [];
      gl.render(scene, camera);
      return gl.domElement;
    });
    return () => {
      controls.dispose();
      rig.current = null;
      gl.domElement.removeEventListener("webglcontextlost", context);
      document.removeEventListener("visibilitychange", wake);
      shot(null);
    };
  }, [gl, scene, camera, length, invalidate, stop, fail, shot]);
  useLayoutEffect(() => {
    const controls = rig.current!;
    const zoom = view === "Wheel" || view === "Cockpit" || view === "Engine";
    const focus: Record<string, number[]> = {
      Wheel: model.bike ? [0.715, 0.326, 0] : [1.36, 0.375, 0.86],
      Cockpit: [0.23, 0.923, 0],
      Engine: [-0.093, 0.416, 0.1],
    };
    controls.minDistance = length * (zoom ? 0.32 : 0.64);
    controls.target.fromArray(focus[view] || [0, model.bike ? 0.54 : 0.617, 0]);
    const aspect = size.width / Math.max(1, size.height);
    const distance =
      length *
      (zoom ? 0.51 : Math.max(1.11, (model.bike ? 1.8 : 1.91) / aspect));
    const goal = new T.Vector3()
      .fromArray(positions[view])
      .normalize()
      .multiplyScalar(distance)
      .add(controls.target);
    if (
      !sent.current ||
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      zoom ||
      camera.position.distanceTo(goal) > distance * 1.5
    ) {
      camera.position.copy(goal);
      destination.current = null;
    } else destination.current = goal;
    controls.update();
    invalidate();
  }, [view, reset, size.width, size.height, length, camera, model, invalidate]);

  useLayoutEffect(() => {
    const old = vehicle.children.map((o) =>
      (
        o as T.Mesh<T.BufferGeometry, T.MeshPhysicalMaterial>
      ).material.color.clone(),
    );
    apply(vehicle, build, texture);
    transition.current = [];
    if (
      sent.current &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      vehicle.children.forEach((o, i) => {
        const material = (o as T.Mesh<T.BufferGeometry, T.MeshPhysicalMaterial>)
          .material;
        if (!old[i].equals(material.color)) {
          transition.current.push({ material, target: material.color.clone() });
          material.color.copy(old[i]);
        }
      });
    }
    invalidate();
  }, [vehicle, build, texture, invalidate]);
  useEffect(
    () => () => {
      vehicle.children.forEach((o) => {
        const mesh = o as T.Mesh<T.BufferGeometry, T.Material>;
        mesh.geometry.dispose();
        mesh.material.dispose();
      });
    },
    [vehicle],
  );
  useEffect(() => () => texture.dispose(), [texture]);
  useLayoutEffect(() => {
    const room = new RoomEnvironment(),
      pmrem = new T.PMREMGenerator(gl);
    const env = pmrem.fromScene(room, 0.035, 0.1, 100, {
      size: low ? 64 : 128,
    });
    setEnvironment(scene, env.texture);
    room.dispose();
    pmrem.dispose();
    invalidate();
    return () => {
      setEnvironment(scene, null);
      env.dispose();
    };
  }, [gl, scene, low, invalidate]);
  useLayoutEffect(() => {
    invalidate();
  }, [spin, invalidate]);
  useFrame((state, dt) => {
    if (document.hidden) return;
    const c = rig.current;
    if (!c) return;
    if (destination.current) {
      camera.position.lerp(
        destination.current,
        1 - Math.exp(-Math.min(0.07, dt) * 10),
      );
      if (camera.position.distanceTo(destination.current) < 0.005) {
        camera.position.copy(destination.current);
        destination.current = null;
      }
      invalidate();
    }
    c.autoRotate = spin;
    c.autoRotateSpeed = 1.95;
    c.update(Math.min(dt, 0.055));
    if (spin) invalidate();
    if (
      spin &&
      quality === "Auto" &&
      dt > 0.05 &&
      dt < 0.35 &&
      ++slow.current === 16
    )
      state.setDpr(0.8);
    if (transition.current.length) {
      transition.current = transition.current.filter(({ material, target }) => {
        material.color.lerp(target, 1 - Math.exp(-Math.min(0.04, dt) * 18));
        const a = material.color;
        if (
          Math.abs(a.r - target.r) +
            Math.abs(a.g - target.g) +
            Math.abs(a.b - target.b) <
          0.002
        ) {
          a.copy(target);
          return false;
        }
        return true;
      });
      if (transition.current.length) invalidate();
    }
    gl.render(scene, camera);
    const canvas = gl.domElement;
    if (!sent.current) {
      sent.current = true;
      requestAnimationFrame(() => {
        if (canvas.isConnected) loaded();
      });
    }
    if (frames.current++ % 12 === 0 || !spin) {
      canvas.setAttribute(
        "data-stats",
        JSON.stringify({
          frame: gl.info.render.frame,
          time: performance.now(),
          triangles: gl.info.render.triangles,
          calls: gl.info.render.calls,
          ...gl.info.memory,
          pieces: vehicle.userData.pieces,
          paint: (
            vehicle.getObjectByName("paint") as T.Mesh<
              T.BufferGeometry,
              T.MeshPhysicalMaterial
            >
          ).material.color.getHexString(),
          turbine: vehicle.getObjectByName("turbine")?.visible,
        }),
      );
    }
  }, 1);
  const floor = white ? "#e1e2e6" : garage ? "#373941" : "#20222a";
  const bg = white ? "#f4f5f7" : garage ? "#242730" : "#12141c";
  return (
    <>
      <color attach="background" args={[bg]} />
      <fog attach="fog" args={[bg, length * 1.4, length * 4.1]} />
      <ambientLight intensity={white ? 0.7 : 0.27} />
      <directionalLight position={[4, 7, 4]} intensity={white ? 1.42 : 1.6} />
      <directionalLight
        position={[-3, 3, -4]}
        intensity={2.1}
        color={garage ? "#ff5843" : "#bbd9ff"}
      />
      <primitive object={vehicle} dispose={null} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.006, 0]}>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial
          color={floor}
          roughness={0.8}
          metalness={0.025}
          envMapIntensity={0.14}
        />
      </mesh>
      <mesh position={[0, -0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry
          args={[length * 1.37, length * (model.bike ? 0.39 : 0.84)]}
        />
        <meshBasicMaterial map={shadow} transparent depthWrite={false} />
      </mesh>
      {[-1, 1].flatMap((s) =>
        (model.bike ? [0] : [-0.84, 0.84]).map((z) => (
          <mesh
            key={s + ":" + z}
            position={[s * (model.bike ? 0.715 : 1.36), -0.002, z]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <planeGeometry
              args={[model.bike ? 0.51 : 0.93, model.bike ? 0.32 : 0.72]}
            />
            <meshBasicMaterial map={shadow} transparent depthWrite={false} />
          </mesh>
        )),
      )}
      {garage && (
        <group>
          {[-1, 1].map((s) => (
            <group key={s}>
              <mesh position={[0, 1.85, s * length * 1.5]}>
                <boxGeometry args={[24, 3.7, 0.18]} />
                <meshStandardMaterial color="#393a40" />
              </mesh>
              {[0.35, 0.49, 2.9].map((y) => (
                <mesh key={y} position={[0, y, s * (length * 1.5 - 0.095)]}>
                  <boxGeometry args={[24, 0.065, 0.025]} />
                  <meshBasicMaterial color={y > 1 ? "white" : "#ff2a26"} />
                </mesh>
              ))}
              {[-4, -2, 0, 2, 4].map((x) => (
                <mesh key={x} position={[x, 1.85, s * (length * 1.5 - 0.17)]}>
                  <boxGeometry args={[0.12, 3.7, 0.24]} />
                  <meshStandardMaterial color="#181b22" />
                </mesh>
              ))}
              <mesh position={[0, 0.001, s * length * 0.36]}>
                <boxGeometry args={[length * 1.42, 0.002, 0.026]} />
                <meshBasicMaterial color="#f04435" />
              </mesh>
            </group>
          ))}
        </group>
      )}
    </>
  );
}
export default function VehicleCanvas(props: Props) {
  const [mobile] = useState(() => innerWidth < 780);
  const low = props.quality === "Low" || (props.quality === "Auto" && mobile);
  const dpr = low ? 1 : props.quality === "High" ? 2 : 1.35;
  return (
    <Canvas
      key={props.quality}
      frameloop="demand"
      dpr={[0.75, dpr]}
      camera={{ fov: 36, near: 0.025, far: 90 }}
      gl={{
        antialias: !low,
        powerPreference: "default",
        preserveDrawingBuffer: false,
      }}
    >
      <Scene {...props} low={low} />
    </Canvas>
  );
}
