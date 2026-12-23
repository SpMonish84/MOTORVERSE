import Finder from "@/features/discovery/Finder";
import { metadataFor } from "@/features/discovery/meta";
export const metadata = metadataFor(
  "/discover",
  "Find my machine",
  "Explore car and motorcycle recommendations by category, use and budget.",
);
export default function Page() {
  return <Finder />;
}
