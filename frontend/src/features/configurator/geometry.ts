import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Model } from "./manifest";
import { validate } from "./manifest";
import { coupe } from "./gt";
import { motorcycle } from "./sport";
export type Point = [number, number, number];
export type Section = [number, number, number, number];
const pi = Math.PI;
export function construct(model: Model, low: boolean) {
  const buckets = new Map<string, T.BufferGeometry[]>();
  function add(
    k: string,
    g: T.BufferGeometry,
    p: Point = [0, 0, 0],
    rot: Point = [0, 0, 0],
  ) {
    g.rotateX(rot[0]);
    g.rotateY(rot[1]);
    g.rotateZ(rot[2]);
    g.translate(...p);
    const all = buckets.get(k) || [];
    all.push(g);
    buckets.set(k, all);
  }
  function box(
    k: string,
    p: Point,
    size: Point,
    r = 0.01,
    rot: Point = [0, 0, 0],
  ) {
    add(k, new RoundedBoxGeometry(...size, low ? 1 : 2, r), p, rot);
  }
  function bar(
    k: string,
    a: Point,
    b: Point,
    r: number,
    r2 = r,
    segments = low ? 8 : 16,
  ) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b),
      dir = end.clone().sub(start);
    const g = new T.CylinderGeometry(r2, r, dir.length(), segments);
    g.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        dir.normalize(),
      ),
    );
    add(k, g, start.lerp(end, 0.5).toArray());
  }
  function ring(
    k: string,
    p: Point,
    r: number,
    thick: number,
    arc = pi * 2,
    angle = 0,
  ) {
    add(k, new T.TorusGeometry(r, thick, low ? 6 : 10, low ? 36 : 64, arc), p, [
      0,
      0,
      angle,
    ]);
  }
  function panel(
    k: string,
    pts: number[][],
    z: number,
    depth: number,
    bevel = 0.009,
  ) {
    const shape = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y)));
    add(
      k,
      new T.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: low ? 1 : 3,
      }),
      [0, 0, z - depth / 2],
    );
  }
  // Cross sections in metres: station, sill, crown, half beam.
  function hull(k: string, sections: Section[], power = 0.65, arch = false) {
    const positions: number[] = [],
      idx: number[] = [],
      uv: number[] = [],
      n = low ? 24 : 48;
    const curves = [1, 2, 3].map(
      (j) =>
        new T.CatmullRomCurve3(
          sections.map((s) => new T.Vector3(s[0], s[j], 0)),
          false,
          "catmullrom",
          0.38,
        ),
    );
    const rows = (sections.length - 1) * (low ? 3 : 6);
    const stretch = (v: number) => Math.sign(v) * Math.abs(v) ** power;
    for (let i = 0; i <= rows; i++) {
      const [a, b, c] = curves.map((curve) => curve.getPoint(i / rows));
      for (let j = 0; j <= n; j++) {
        const t = (j * 2 * pi) / n,
          x = a.x,
          z = c.y * stretch(Math.cos(t)),
          s = stretch(Math.sin(t));
        let y = a.y + ((b.y - a.y) * (1 + s)) / 2;
        if (arch) {
          const d = Math.abs(Math.abs(x) - 1.36);
          const h = d < 0.44 ? 0.37 + Math.sqrt(0.44 ** 2 - d * d) : 0.14;
          y = Math.max(
            y,
            Math.min(h, b.y - 0.035) * Math.min(1, Math.abs(z) / 0.7),
          );
        }
        positions.push(x, y, z);
        uv.push(i / rows, j / n);
        const v = i * (n + 1) + j;
        if (i && j) idx.push(v - n - 2, v - n - 1, v, v - n - 2, v, v - 1);
      }
    }
    for (const i of [0, rows * (n + 1)])
      for (let j = 1; j < n - 1; j++) idx.push(i, i + j, i + j + 1);
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    add(k, g);
  }
  const bike = model.bike;
  function wheel(x: number, z: number, sign: number, front: boolean) {
    const y = bike ? 0.325 : 0.375,
      r = bike ? 0.233 : 0.277,
      w = bike ? (front ? 0.065 : 0.093) : 0.148;
    const rim = z + sign * w * 0.86;
    const tyre = new T.LatheGeometry(
      [
        new T.Vector2(r, -w),
        new T.Vector2(y - 0.04, -w),
        new T.Vector2(y - 0.008, -w * 0.74),
        new T.Vector2(y, 0),
        new T.Vector2(y - 0.008, w * 0.74),
        new T.Vector2(y - 0.04, w),
        new T.Vector2(r, w),
      ],
      low ? 40 : 80,
    );
    add("rubber", tyre, [x, y, z], [pi / 2, 0, 0]);
    for (const dir of [-1, 1]) {
      ring("rim", [x, y, z + dir * w * 0.91], r, 0.012);
      ring("rubber", [x, y, z + dir * w], r + 0.026, 0.004);
      ring("rubber", [x, y, z + dir * w * 0.35], y - 0.006, 0.003);
    }
    ring("alloy", [x, y, rim], r - 0.009, 0.004);
    bar("hub", [x, y, z - w], [x, y, z + w], 0.055);
    const rotor = bike ? z + w + 0.009 : rim - sign * 0.06,
      rad = bike ? 0.147 : 0.185;
    bar(
      "steel",
      [x, y, rotor - 0.006],
      [x, y, rotor + 0.006],
      rad,
      rad,
      low ? 28 : 56,
    );
    ring("hub", [x, y, rotor + sign * 0.007], rad * 0.63, 0.016);
    for (let i = 0; i < (low ? 12 : 28); i++) {
      const t = (i * pi * 2) / (low ? 12 : 28);
      bar(
        "hub",
        [
          x + Math.cos(t) * rad * 0.84,
          y + Math.sin(t) * rad * 0.84,
          rotor - 0.007,
        ],
        [
          x + Math.cos(t) * rad * 0.84,
          y + Math.sin(t) * rad * 0.84,
          rotor + 0.007,
        ],
        0.005,
        0.005,
        5,
      );
    }
    box(
      "brakes",
      [x - rad + 0.022, y + 0.058, rotor],
      [0.065, 0.132, 0.048],
      0.017,
      [0, 0, -0.35],
    );
    for (const side of bike ? [-1, 1] : [sign]) {
      const face = z + side * w * 0.82;
      for (const count of [5, 11])
        for (let i = 0; i < count; i++) {
          const t = (i * pi * 2) / count,
            twist = count === 5 ? 0.1 : 0.26;
          const point = (
            radius: number,
            ang: number,
            offset: number,
          ): Point => [
            x + radius * Math.cos(ang),
            y + radius * Math.sin(ang),
            face + offset * side,
          ];
          bar(
            count === 5 ? "wheels" : "turbine",
            point(0.038, t, -0.023),
            point(r, t + twist, 0),
            count === 5 ? 0.024 : 0.014,
            0.011,
            6,
          );
          if (count === 5)
            bar(
              "wheels",
              point(0.103, t + 0.03, -0.014),
              point(r, t - 0.18, 0),
              0.014,
              0.008,
              6,
            );
          if (count === 5)
            bar(
              "alloy",
              point(0.034, t, 0.006),
              point(0.034, t, 0.017),
              0.006,
              0.006,
              6,
            );
        }
      bar("rim", [x, y, face], [x, y, face + 0.016 * side], 0.05);
      bar(
        "hub",
        [x, y, face + 0.016 * side],
        [x, y, face + 0.02 * side],
        0.021,
      );
    }
  }
  const tools = { bar, box, panel, ring, hull, wheel };
  if (bike) motorcycle(tools);
  else coupe(tools);
  const missing = validate(model, new Set(buckets.keys()));
  if (missing.length) throw Error("Missing nodes " + missing.join());
  const group = new T.Group();
  let pieces = 0;
  for (const [key, geos] of buckets) {
    pieces += geos.length;
    const parts = geos.map((g) => (g.index ? g.toNonIndexed() : g));
    const geometry = mergeGeometries(parts);
    for (const g of new Set([...parts, ...geos])) g.dispose();
    if (!geometry) throw Error("Invalid geometry");
    const mat = new T.MeshPhysicalMaterial({ side: T.DoubleSide });
    const mesh = new T.Mesh(geometry, mat);
    mesh.name = key;
    mat.name = key;
    group.add(mesh);
  }
  const bounds = new T.Box3().setFromObject(group),
    length = bounds.max.x - bounds.min.x;
  if (
    !Number.isFinite(length) ||
    length < (bike ? 1.8 : 4) ||
    length > (bike ? 2.5 : 5)
  )
    throw Error("Invalid scale");
  group.userData = { pieces, length };
  return group;
}
export type Tools = {
  box: (k: string, p: Point, size: Point, r?: number, rot?: Point) => void;
  bar: (
    k: string,
    a: Point,
    b: Point,
    r: number,
    r2?: number,
    segments?: number,
  ) => void;
  ring: (
    k: string,
    p: Point,
    r: number,
    t: number,
    arc?: number,
    angle?: number,
  ) => void;
  panel: (
    k: string,
    pts: number[][],
    z: number,
    d: number,
    bevel?: number,
  ) => void;
  wheel: (x: number, z: number, s: number, front: boolean) => void;
  hull: (k: string, s: Section[], power?: number, arch?: boolean) => void;
};
