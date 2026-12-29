import { archive } from "./archive";
import { machine } from "@/services/catalog";
import { z } from "zod";
export const entry = z.object({
  vehicle: machine,
  archive: archive.nullable(),
  sheets: z.array(
    z.object({
      market: z.string(),
      variant: z.string().nullable(),
      published: z.string().nullable(),
      conflict: z.string().nullable(),
      status: z.enum(["partial", "context"]),
      title: z.string(),
      source: z.url({ protocol: /^https$/ }),
      checked: z.string(),
      year: z.number().nullable(),
      fields: z.record(z.string(), z.union([z.string(), z.number()])),
    }),
  ),
});
export type Entry = z.infer<typeof entry>;
