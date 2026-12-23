import { Details } from "@/features/discovery/Shared";
import { metadataFor } from "@/features/discovery/meta";
import { notFound } from "next/navigation";
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  return metadataFor(
    "/motorcycles/" + encodeURIComponent(slug),
    slug.replaceAll("-", " "),
    "Review motorcycles specifications, evidence and similar machines.",
  );
}
export default async function Page({ params }: Props) {
  const { slug } = await params;
  if (!/^[a-z0-9-]{1,100}$/.test(slug)) notFound();
  return <Details kind="bike" slug={slug} />;
}
