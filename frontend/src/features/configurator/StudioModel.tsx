"use client";
import { Component, Suspense, useEffect, useMemo, type ReactNode } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import {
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
function Vehicle({ src, fail }: { src: string; fail: () => void }) {
  const { scene: vehicle } = useGLTF(src, false, false);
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
      <Environment map={env.texture} />
      <Bounds fit clip observe margin={1.2} maxDuration={0}>
        <Center top>
          <primitive object={vehicle} />
        </Center>
      </Bounds>
      <ContactShadows frames={1} scale={10} opacity={0.55} blur={2} far={3} />
      <OrbitControls
        makeDefault
        enablePan={false}
        minDistance={1}
        maxDistance={16}
        maxPolarAngle={Math.PI / 2}
      />
    </>
  );
}
function Unsupported({ fail }: { fail: () => void }) {
  useEffect(() => {
    fail();
  }, [fail]);
  return null;
}
export default function StudioModel({
  src,
  camera,
  fail,
}: {
  src: string;
  camera: string;
  fail: () => void;
}) {
  const x = camera === "Profile" ? 0 : camera === "Rear quarter" ? -4 : 4;
  return (
    <ModelBoundary fail={fail}>
      <Canvas
        fallback={<Unsupported fail={fail} />}
        key={camera}
        frameloop="demand"
        dpr={[1, 1.5]}
        camera={{ position: [x, 2, 6], fov: 38 }}
      >
        <Suspense fallback={null}>
          <Vehicle src={src} fail={fail} />
        </Suspense>
      </Canvas>
    </ModelBoundary>
  );
}
