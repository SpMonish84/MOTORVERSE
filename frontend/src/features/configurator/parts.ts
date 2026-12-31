import {
  DoubleSide,
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three";
import type { Asset, Config } from "./buildConfig";

// Axles in the aligned GLB frame, millimetres. Separate centres retain steering lock.
type Axle = [number, number, number, number, number, number?, number?]; // x,y,z,radius,width, opposite x,z
type Car = {
  front: Axle;
  rear: Axle;
  yaw?: number;
  deck: number[];
  floor: number[];
};
type Bike = {
  front: Axle;
  rear: Axle;
  mirror: [number, number, number];
  screen: number;
  fin?: number[];
};
const carrera = "porsche-911-carrera-4s";
const mounts: Record<string, Car | Bike> = {
  [carrera]: {
    front: [1221, -304, 812, 262, 210, 1326, -774],
    rear: [-1167, -304, 819, 262, 255, -1167, -788],
    yaw: -0.349,
    deck: [-1765, 208, 416, 15],
    floor: [2007, -477, 820, -478, -1855, -431, 15],
  },
  "yamaha-r1m-2025": {
    front: [737, 299, 0, 221, 135],
    rear: [-700, 316, 0, 228, 184],
    mirror: [658, 950, 88],
    screen: 945,
    fin: [545, 625, 230],
  },
  "bugatti-chiron": {
    front: [951, 254, 562, 211, 273, 952, -560],
    rear: [-917, 255, 559, 213, 275, -916, -560],
    deck: [-1360, 602, 320, 0],
    floor: [1344, 116, 667, 155, -1242, 149, 0],
  },
  "lamborghini-revuelto": {
    front: [1226, 316, 812, 264, 300],
    rear: [-1341, 347, 796, 284, 324],
    deck: [-1781, 817, 424, 0],
    floor: [1986, 135, 940, 200, -1871, 244, 0],
  },
  "bmw-s1000rr-local-pilot": {
    front: [734, 304, 0, 224, 132],
    rear: [-707, 323, -4, 224, 171],
    mirror: [611, 1008, 112],
    screen: 965,
  },
  "motorverse-sport-motorcycle": {
    front: [725, 300, 0, 226, 122],
    rear: [-700, 322, 0, 226, 173],
    mirror: [544, 1020, 229],
    screen: 925,
    fin: [550, 555, 145],
  },
};

type Resource = { dispose: () => void };
export function fitParts(
  root: Object3D,
  asset: Asset,
  config: Pick<Config, "components" | "materials">,
  owned: Resource[],
) {
  const variant = asset.pilot!,
    mount = mounts[variant],
    parts = config.components;
  const group = new Group();
  group.scale.setScalar(0.001);
  const metal = (color: string, roughness = 0.32, metalness = 0.72) => {
    const m = new MeshStandardMaterial({ color, roughness, metalness });
    owned.push(m);
    return m;
  };
  const graphite = metal("#242932"),
    edge = metal("#9097a1");
  function attach(
    parent: Object3D,
    shape: BufferGeometry,
    mat: MeshStandardMaterial,
    x: number,
    y: number,
    z: number,
  ) {
    const item = new Mesh(shape, mat);
    item.position.set(x, y, z);
    parent.add(item);
    owned.push(shape);
    return item;
  }
  function block(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    material = graphite,
  ) {
    return attach(group, new BoxGeometry(w, h, d), material, x, y, z);
  }
  function blade(
    x: number,
    y: number,
    z: number,
    chord: number,
    span: number,
    thickness: number,
    mat = graphite,
  ) {
    const s = new Shape();
    s.moveTo(-chord * 0.5, thickness * 0.4);
    s.quadraticCurveTo(chord * 0.4, -thickness, chord * 0.5, 0);
    s.quadraticCurveTo(
      chord * 0.55,
      thickness * 0.7,
      -chord * 0.5,
      thickness * 0.4,
    );
    const geom = new ExtrudeGeometry(s, {
      depth: span,
      bevelThickness: 1,
      bevelSize: 1,
      bevelSegments: 2,
    });
    geom.translate(0, 0, -span / 2);
    return attach(group, geom, mat, x, y, z);
  }
  for (const front of [true, false]) {
    const part = front ? "Front" : "Rear",
      design = parts[part + " wheel"];
    if (!design) continue;
    const rim = part + " rim",
      id = config.materials[rim];
    const finish = asset.materials[rim].choices[id];
    const paint = finish
      ? metal(finish.colour, finish.roughness, finish.metalness)
      : metal("#9ca6b4");
    const [cx, y, cz, r, width, ox, oz] = front ? mount.front : mount.rear;
    const bike = "screen" in mount;
    const yaw = front && !bike ? (mount.yaw ?? 0) : 0;
    root.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      if (
        variant === carrera &&
        o.name === (front ? "Cylinder001_1" : "Cylinder000_1")
      )
        o.visible = false;
      if (
        variant === "lamborghini-revuelto" &&
        o.name.startsWith(front ? "Wheel_F" : "Wheel_B") &&
        o.material.name === "Logo"
      )
        o.visible = false;
      if (o.material.name !== asset.materials[rim].material) return;
      o.visible = false;
      if (variant !== carrera) return;
      // The inboard islands on this specific indexed mesh are drilled brake rotors.
      const geo = o.geometry,
        index = geo.index,
        keep: number[] = [],
        v = new Vector3();
      const p = geo.attributes.position,
        inside = new Uint8Array(p.count);
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i)
          .applyMatrix4(o.matrixWorld)
          .multiplyScalar(1000);
        const side = v.z > 0 ? 1 : -1;
        const axial =
          (v.x - (side > 0 ? cx : ox!)) * Math.sin(yaw) +
          (v.z - (side > 0 ? cz : oz!)) * Math.cos(yaw);
        if (side * axial < -32) inside[i] = 1;
      }
      for (let i = 0; i < index.count; i += 3) {
        const a = index.getX(i),
          b = index.getX(i + 1),
          c = index.getX(i + 2);
        if (inside[a] && inside[b] && inside[c]) keep.push(a, b, c);
      }
      const disc = geo.clone();
      disc.setIndex(keep);
      disc.applyMatrix4(o.matrixWorld);
      disc.scale(1000, 1000, 1000);
      attach(group, disc, edge, 0, 0, 0);
    });
    for (const side of bike ? [1] : [1, -1]) {
      const wheel = new Group();
      group.add(wheel);
      wheel.position.set(
        side > 0 ? cx : (ox ?? cx),
        y,
        side > 0 ? cz : (oz ?? -cz),
      );
      wheel.rotation.y = yaw + (side < 0 ? Math.PI : 0);
      const face = bike
        ? 0
        : variant === carrera
          ? front
            ? 67
            : 76
          : width * 0.47;
      const inset = bike ? 0 : face - width / 2;
      const ring = attach(
        wheel,
        new CylinderGeometry(r * 0.957, r * 0.957, width, 64, 1, true),
        paint,
        0,
        0,
        inset,
      );
      paint.side = DoubleSide;
      ring.rotation.x = Math.PI / 2;
      for (const z of [inset - width * 0.48, inset + width * 0.48])
        attach(
          wheel,
          new TorusGeometry(0.966 * r, 0.038 * r, 10, 64),
          paint,
          0,
          0,
          z,
        );
      const count =
        design === "three"
          ? 3
          : design === "ten"
            ? 10
            : design === "mesh"
              ? 12
              : design === "racing"
                ? 7
                : 5;
      const thickness = bike ? 16 : 24;
      for (let i = 0; i < count; i++) {
        for (const fork of design === "mesh" ? [-1, 1] : [1]) {
          const a = (i * Math.PI * 2) / count;
          const sweep =
            design === "racing" ? 0.18 : design === "mesh" ? 0.24 * fork : 0;
          const start = new Vector3(
            0.105 * r * Math.cos(a),
            0.105 * r * Math.sin(a),
            bike ? 0 : face - 26,
          );
          const end = new Vector3(
            0.966 * r * Math.cos(a + sweep),
            0.966 * r * Math.sin(a + sweep),
            bike ? 0 : face - 8,
          );
          const mid = start.clone().lerp(end, 0.5);
          const spoke = attach(
            wheel,
            new CylinderGeometry(
              (design === "mesh" ? 0.024 : 0.041) * r,
              (design === "mesh" ? 0.03 : design === "three" ? 0.117 : 0.079) *
                r,
              start.distanceTo(end),
              8,
            ),
            paint,
            mid.x,
            mid.y,
            mid.z,
          );
          spoke.scale.z = thickness / (0.135 * r);
          spoke.quaternion.setFromUnitVectors(
            new Vector3(0, 1, 0),
            end.clone().sub(start).normalize(),
          );
        }
      }
      const hub = attach(
        wheel,
        new CylinderGeometry(
          r * 0.176,
          r * 0.176,
          bike ? width * 0.72 : face + 39,
          32,
        ),
        paint,
        0,
        0,
        bike ? 0 : (face - 39) / 2,
      );
      hub.rotation.x = Math.PI / 2;
      for (const sideCap of bike ? [1, -1] : [1]) {
        const cap = attach(
          wheel,
          new CylinderGeometry(r * 0.085, r * 0.085, 7, 24),
          graphite,
          0,
          0,
          bike ? sideCap * width * 0.36 : face,
        );
        cap.rotation.x = Math.PI / 2;
      }
    }
  }
  if ("screen" in mount) {
    if (parts.Mirrors) {
      root.traverse((o) => {
        if (
          o instanceof Mesh &&
          (/^MV_MIRROR/.test(o.name) ||
            o.material.name === "MV_MIRROR_PAINT" ||
            o.material.name === "mirror")
        )
          o.visible = false;
      });
      const finish =
        asset.materials["Mirror housing"].choices[
          config.materials["Mirror housing"]
        ];
      const shell = finish
        ? metal(finish.colour, finish.roughness, finish.metalness)
        : graphite;
      const glass = metal("#b9ccd8", 0.1, 0.92);
      const [x, y, z] = mount.mirror,
        compact = parts.Mirrors === "compact";
      for (const sign of [-1, 1]) {
        const start = new Vector3(x, y, z * sign);
        const end = new Vector3(
          x - 42,
          y + (compact ? 36 : 74),
          sign * (compact ? 295 : 352),
        );
        const mid = start.clone().lerp(end, 0.5);
        const stem = attach(
          group,
          new CylinderGeometry(7, 12, start.distanceTo(end) + 12, 16),
          graphite,
          mid.x,
          mid.y,
          mid.z,
        );
        stem.quaternion.setFromUnitVectors(
          new Vector3(0, 1, 0),
          end.clone().sub(start).normalize(),
        );
        const ry = compact ? 31 : 36,
          rz = compact ? 49 : 73;
        const head = attach(
          group,
          new SphereGeometry(1, 24, 16),
          shell,
          end.x,
          end.y,
          end.z,
        );
        head.scale.set(22, ry, rz);
        const lens = attach(
          group,
          new SphereGeometry(1, 24, 12),
          glass,
          end.x - 17,
          end.y,
          end.z,
        );
        lens.scale.set(6, ry * 0.81, rz * 0.84);
      }
    }
    if (parts.Screen)
      root.traverse((o) => {
        if (!(o instanceof Mesh) || o.material.name !== "MV_WINDSCREEN") return;
        const g = o.geometry.clone(),
          p = g.attributes.position,
          v = new Vector3(),
          inv = o.matrixWorld.clone().invert();
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
          const t = Math.max(0, v.y - mount.screen / 1000);
          v.y += t * (parts.Screen === "touring" ? 0.42 : 0.17);
          v.x -= t * (parts.Screen === "touring" ? 0.21 : 0.06);
          v.applyMatrix4(inv);
          p.setXYZ(i, v.x, v.y, v.z);
        }
        g.computeVertexNormals();
        o.geometry = g;
        owned.push(g);
      });
    if (mount.fin && parts.Winglets) {
      const [x, y, z] = mount.fin;
      for (const sign of [-1, 1]) {
        blade(x, y, sign * (z + 39), 120, 114, 14).rotation.x = sign * 0.12;
        if (parts.Winglets === "race")
          blade(x - 12, y - 35, sign * (z + 32), 98, 100, 12).rotation.x =
            sign * 0.17;
      }
    }
  } else {
    const [x, y, z, mid] = mount.deck,
      [nose, fy, side, sy, rear, ry] = mount.floor;
    const wing = parts["Rear aero"];
    const finish = asset.materials.Spoiler?.choices[config.materials.Spoiler];
    const paint = finish
      ? metal(finish.colour, finish.roughness, finish.metalness)
      : graphite;
    if (wing) {
      const rise = wing === "gt" ? 265 : wing === "sport" ? 156 : 72;
      for (const sign of [-1, 1]) {
        block(x, y + rise / 2 - 14, mid + sign * z, 72, rise + 38, 22);
      }
      const span = z * (wing === "gt" ? 3.92 : 3.35);
      blade(
        x,
        y + rise,
        mid,
        wing === "gt" ? 250 : 185,
        span,
        32,
        paint,
      ).rotation.z = wing === "ducktail" ? -0.42 : -0.09;
      if (wing === "gt")
        for (const sign of [-1, 1])
          block(x, y + rise, mid + (sign * span) / 2, 265, 96, 9).rotation.z =
            -0.09;
    }
    if (parts.Splitter) {
      const lip = new Shape();
      lip.moveTo(-80, -side * 0.98);
      lip.quadraticCurveTo(325, -side * 0.84, 320, 0);
      lip.quadraticCurveTo(325, side * 0.84, -80, side * 0.98);
      lip.closePath();
      const panel = new ExtrudeGeometry(lip, {
        depth: 17,
        bevelThickness: 3,
        bevelSize: 3,
        bevelSegments: 3,
      });
      panel.rotateX(-Math.PI / 2);
      attach(group, panel, graphite, nose, fy - 27, mid);
      block(nose, fy - 6, mid, 115, 19, side * 1.34);
    }
    if (parts["Side skirts"])
      for (const sign of [-1, 1]) {
        block(
          0,
          sy - 9,
          mid + side * sign,
          variant === "bugatti-chiron" ? 1130 : 1610,
          31,
          119,
        );
      }
    if (parts.Diffuser) {
      block(rear, ry - 16, mid, 242, 36, side * 1.25);
      for (let i = -3; i <= 3; i++)
        block(
          rear - 77,
          ry - 46,
          mid + side * i * 0.176,
          336,
          70,
          12,
        ).rotation.z = -0.14;
    }
  }
  return group;
}
