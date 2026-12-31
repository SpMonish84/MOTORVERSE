export type Placement = {
  current: ((surface: Surface, x: number, y: number) => void) | null;
};
export type Surface =
  "Right" | "Left" | "Tank" | "Tail" | "Windscreen" | "Bonnet" | "Roof";
export type Layer = {
  surface?: Surface | null;
  opacity?: number;
  kind: "text" | "number" | "diamond" | "stripe" | "upload";
  text: string;
  colour: string;
  x: number;
  y: number;
  rotation: number;
  scale: number;
  pixels?: string;
  permission?: boolean;
};
export type Config = {
  version: 1;
  asset_version: string;
  materials: Record<string, string>;
  components: Record<string, string>;
  decals: Layer[];
  zoom: number;
  photo: string;
  environment: "garage" | "studio";
};
export type Draft = {
  id: string;
  vehicle_id: string | null;
  studio_slug?: string | null;
  revision: number;
  name: string;
  config: Config;
};
export type Asset = {
  localPilot?: boolean;
  pilot?: string;
  modules?: Record<string, string[]>;
  surfaces?: Surface[];
  forwardX?: boolean;
  note?: string;
  version: string;
  src: string;
  credit: string;
  licence: string;
  source: string;
  components: Record<
    string,
    {
      mount: string;
      factory: string[];
      choices: Record<string, { src: string; label: string }>;
    }
  >;
  materials: Record<
    string,
    {
      mesh?: string;
      additional?: string[];
      material: string;
      choices: Record<
        string,
        {
          label: string;
          colour: string;
          metalness: number;
          roughness: number;
          opacity?: number;
          map?: string;
        }
      >;
    }
  >;
  artwork?: {
    project?: boolean;
    mesh: string;
    uv: number;
    atlas?: [number, number, number];
  };
};
export function factory(asset?: Asset): Config {
  return {
    version: 1,
    asset_version: asset?.version ?? "photo-v1",
    components: {},
    materials: {},
    decals: [],
    zoom: 1,
    photo: "",
    environment: "garage",
  };
}
export function draw(canvas: HTMLCanvasElement, layers: Layer[]) {
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (const l of layers) {
    ctx.save();
    ctx.globalAlpha = (l.opacity ?? 100) / 100;
    ctx.translate((canvas.width * l.x) / 100, (canvas.height * l.y) / 100);
    ctx.rotate((l.rotation * Math.PI) / 180);
    const scale = ((l.scale / 100) * canvas.width) / 768;
    ctx.scale(scale, scale);
    ctx.fillStyle = l.colour;
    if (l.kind === "stripe") ctx.fillRect(-384, -16, 768, 32);
    else if (l.kind === "diamond") {
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-48, -48, 96, 96);
    } else if (l.kind === "upload" && l.pixels) {
      const tile = document.createElement("canvas");
      tile.width = tile.height = 96;
      const data = new ImageData(96, 96);
      data.data.set(Uint8Array.from(atob(l.pixels), (c) => c.charCodeAt(0)));
      tile.getContext("2d")!.putImageData(data, 0, 0);
      ctx.drawImage(tile, -48, -48);
    } else {
      ctx.font =
        l.kind === "number"
          ? "italic 900 144px sans-serif"
          : "bold 60px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(l.text, 0, 0, 640);
    }
    ctx.restore();
  }
}
