import { notFound } from "next/navigation";
import Link from "next/link";
import Builder from "@/features/configurator/Builder";
import "@/features/configurator/builder.css";
export const metadata = {
  title: "Build a concept | MOTORVERSE Studio",
  description:
    "Configure your own MOTORVERSE concept and save a personal build.",
};
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (slug === "r-sport" || slug === "gt")
    return <Builder key={slug} slug={slug} />;
  if (!/^[a-z0-9-]{1,90}$/.test(slug)) notFound();
  const res = await fetch(
    (process.env.MOTORVERSE_API_ORIGIN || "http://127.0.0.1:8000") +
      "/api/v1/vehicles/" +
      slug,
    { signal: AbortSignal.timeout(5000) },
  ).catch(() => null);
  if (res?.status === 404) notFound();
  return (
    <section className="notice">
      <h1>{res?.ok ? "Model unavailable" : "Catalogue unavailable"}</h1>
      <p>No approved studio model is available here.</p>
      <Link href="/configurator">Explore original concepts →</Link>
    </section>
  );
}
