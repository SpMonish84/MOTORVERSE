import {
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  Object3D,
  Vector3,
} from "three";
import type { Surface } from "./buildConfig";

// Measured in the viewer's +X-forward, +Y-up frame. Coordinates in mm.
// x, vertical centre (Z for top panels), width, height, minimum outward depth.
type Patch = [number, number, number, number, number];
type Mounts = {
  side: Patch;
  glass: Patch;
  bonnet?: Patch;
  roof?: Patch;
  tank?: Patch;
  tail?: Patch;
};
const panels: Record<string, Mounts> = {
  "porsche-911-carrera-4s": {
    side: [-100, -120, 1650, 620, 610],
    glass: [0, 400, 1060, 300, 210],
    bonnet: [1460, 15, 990, 960, 110],
    roof: [-354, 15, 1030, 960, 470],
  },
  "bugatti-chiron": {
    side: [170, 395, 1040, 330, 490],
    glass: [0, 690, 750, 178, 350],
    bonnet: [1180, 0, 550, 720, 290],
    roof: [110, 0, 550, 770, 720],
  },
  "lamborghini-revuelto": {
    side: [160, 467, 1180, 470, 600],
    glass: [0, 867, 1060, 290, 380],
    bonnet: [1630, 0, 740, 940, 400],
    roof: [-60, 0, 780, 1040, 950],
  },
  "yamaha-r1m-2025": {
    side: [602, 729, 397, 140, 118],
    glass: [0, 1060, 210, 162, 380],
    tank: [92, -118, 308, 95, 795],
    tail: [-601, -130, 152, 68, 830],
  },
  "bmw-s1000rr-local-pilot": {
    side: [601, 621, 337, 121, 115],
    glass: [0, 1060, 225, 176, 410],
    tank: [-97, 0, 175, 94, 867],
    tail: [-650, -131, 190, 68, 840],
  },
  "motorverse-sport-motorcycle": {
    side: [606, 641, 420, 150, 85],
    glass: [0, 1018, 193, 125, 510],
    tank: [-36, 0, 300, 218, 848],
    tail: [-850, 0, 216, 101, 762],
  },
};

export function patchGeometry(root: Object3D, slug: string, surface: Surface) {
  const panelsForModel = panels[slug];
  const side = surface === "Right" || surface === "Left",
    glass = surface === "Windscreen";
  const top = !side && !glass;
  const [x, y, w, h, depth] = side
    ? panelsForModel.side
    : glass
      ? panelsForModel.glass
      : panelsForModel[
          surface.toLowerCase() as "roof" | "tank" | "bonnet" | "tail"
        ]!;
  const sign = surface === "Left" ? -1 : 1;
  const vertices: number[] = [],
    uv: number[] = [];
  const inverse = root.parent?.matrixWorld.clone().invert();
  const point = new Vector3();
  root.traverse((obj) => {
    if (!(obj instanceof Mesh)) return;
    const name = obj.material.name;
    if (
      glass
        ? !["MV_WINDOW_TINT", "MV_WINDSCREEN"].includes(name)
        : !(
            name === "MV_PAINT_BODY" ||
            (side && name === "MV_PAINT_FAIRING") ||
            (surface === "Roof" && name === "MV_PAINT_SECONDARY") ||
            name === "MV_PAINT_" + surface.toUpperCase()
          )
    )
      return;
    const geom = obj.geometry,
      p = geom.attributes.position,
      index = geom.index;
    const local = new Float32Array(p.count * 3),
      coords = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      point.fromBufferAttribute(p, i).applyMatrix4(obj.matrixWorld);
      if (inverse) point.applyMatrix4(inverse);
      point.toArray(local, 3 * i);
      coords[i * 3] =
        0.5 +
        (((glass ? -point.z : point.x) * 1000 - x) * (side ? sign : 1)) / w;
      coords[i * 3 + 1] =
        0.5 + ((top ? point.z : -point.y) * 1000 + (top ? -y : y)) / h;
      coords[i * 3 + 2] =
        (top ? point.y : glass ? point.x : point.z * sign) * 1000;
    }
    for (let j = 0; j < (index?.count ?? p.count); j += 3) {
      const a = (index ? index.getX(j) : j) * 3,
        b = (index ? index.getX(j + 1) : j + 1) * 3,
        c = (index ? index.getX(j + 2) : j + 2) * 3;
      if (Math.max(coords[a + 2], coords[b + 2], coords[c + 2]) < depth)
        continue;
      if (
        Math.max(coords[a], coords[b], coords[c]) < 0 ||
        Math.min(coords[a], coords[b], coords[c]) > 1 ||
        Math.max(coords[a + 1], coords[b + 1], coords[c + 1]) < 0 ||
        Math.min(coords[a + 1], coords[b + 1], coords[c + 1]) > 1
      )
        continue;
      // Keep outward faces. V increases down the design canvas.
      if (
        (coords[b] - coords[a]) * (coords[c + 1] - coords[a + 1]) >=
        (coords[c] - coords[a]) * (coords[b + 1] - coords[a + 1])
      )
        continue;
      for (const i of [a, b, c]) {
        vertices.push(local[i], local[i + 1], local[i + 2]);
        uv.push(coords[i], coords[i + 1]);
      }
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return geometry;
}
