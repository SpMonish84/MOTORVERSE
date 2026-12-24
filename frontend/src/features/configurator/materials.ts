import * as T from "three";
import type { Build } from "./manifest";
import { paints } from "./manifest";
export function weave() {
  const pixels = new Uint8Array(32 * 32 * 4);
  for (let i = 0; i < 1024; i++) {
    const x = i % 32,
      y = Math.floor(i / 32),
      h = (Math.floor(x / 8) + Math.floor(y / 8)) % 2;
    const shade = 94 + ((h ? x : y) % 8) * 14 + (h ? 38 : 0);
    pixels.set([shade, shade, shade, 255], i * 4);
  }
  const t = new T.DataTexture(pixels, 32, 32);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(14, 10);
  t.needsUpdate = true;
  return t;
}
export function apply(group: T.Group, b: Build, texture: T.Texture) {
  const body = paints[b.paint],
    rim =
      b.rim === "Titanium"
        ? "#939ba8"
        : b.rim === "Bronze"
          ? "#bd8544"
          : "#242532";
  const colors: Record<string, string> = {
    rubber: "#191a20",
    steel: "#a8abb1",
    alloy: "#646e7d",
    hub: "#20222c",
    gold: "#be863d",
    stripe: b.paint === "Pearl White" ? "#191a22" : "#eceef2",
    glass: "#1d2c40",
    paint: body,
    exhaust: "#9b9da1",
    tip: "#20232a",
    endcap: "#121215",
    rim,
    wheels: rim,
    turbine: rim,
    brakes:
      b.brakes === "Red"
        ? "#ec1b24"
        : b.brakes === "Yellow"
          ? "#ffb806"
          : "#a1a6af",
    seat: b.seat === "Cognac" ? "#a8552f" : "#23252c",
    wing: "#24252d",
    lights: "#e2f6ff",
    tail: "#e41123",
  };
  for (const key of ["guard", "roof", "mirrors"])
    colors[key] = b[key] === "Body" ? body : "#1c1c27";
  group.children.forEach((obj) => {
    const mesh = obj as T.Mesh<T.BufferGeometry, T.MeshPhysicalMaterial>,
      key = mesh.name,
      m = mesh.material;
    const show: Record<string, boolean> = {
      wheels: b.wheels === "Five spoke",
      turbine: b.wheels === "Turbine",
      wing: b.wing === "Track",
      exhaust: b.exhaust === "Brushed",
      tip: b.exhaust !== "Brushed",
      endcap: b.exhaust === "Brushed",
    };
    mesh.visible = show[key] ?? true;
    const painted = key === "paint" || b[key] === "Body",
      carbon = painted && b.finish === "Carbon weave";
    const lamp = key === "lights" || key === "tail";
    m.color.set(colors[key] || "#333743");
    m.emissive.set(lamp && b.lights === "On" ? colors[key] : 0);
    m.emissiveIntensity = 1.9;
    if (lamp && b.lights === "Off") m.color.multiplyScalar(0.15);
    m.roughness = painted
      ? ({
          Gloss: 0.23,
          Matte: 0.84,
          Metallic: 0.29,
          Satin: 0.47,
          "Carbon weave": 0.34,
        }[b.finish] ?? 0.3)
      : key === "glass"
        ? 0.12
        : ["rubber", "seat"].includes(key)
          ? 0.79
          : 0.35;
    m.metalness = painted
      ? b.finish === "Metallic"
        ? 0.82
        : 0.27
      : ["seat", "rubber", "glass"].includes(key)
        ? 0.05
        : 0.66;
    m.clearcoat =
      painted && ["Gloss", "Metallic", "Carbon weave"].includes(b.finish)
        ? 1
        : 0;
    m.clearcoatRoughness = 0.16;
    m.transparent = key === "glass";
    m.opacity = key === "glass" ? (b.glass === "Smoke" ? 0.91 : 0.39) : 1;
    m.depthWrite = !m.transparent;
    m.map = carbon ? texture : null;
    m.needsUpdate = true;
  });
}
