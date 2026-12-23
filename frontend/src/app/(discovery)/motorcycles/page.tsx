import Catalogue from "@/features/discovery/Catalogue";
import { metadataFor } from "@/features/discovery/meta";
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  return metadataFor(
    "/motorcycles",
    "Motorcycles",
    "Explore motorcycles by manufacturer, class, technical specifications and track eligibility.",
    Object.keys(await searchParams).length > 0,
  );
}
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  await searchParams;
  return <Catalogue kind="bike" />;
}
