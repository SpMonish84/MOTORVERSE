import { notFound } from "next/navigation";
import Showroom from "@/features/configurator/Showroom";

export const metadata = { title: "Vehicle | MOTORVERSE Studio" };
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (slug === "r-sport" || slug === "gt") {
    const { default: Builder } =
      await import("@/features/configurator/Builder");
    return <Builder key={slug} slug={slug} />;
  }
  if (!/^[a-z0-9-]{1,100}$/.test(slug)) notFound();
  if (
    slug === "porsche-911-carrera-4s" ||
    slug === "bmw-s1000rr-local-pilot" ||
    slug === "motorverse-sport-motorcycle"
  )
    return <Showroom />;
  const res = await fetch(
    (process.env.MOTORVERSE_API_ORIGIN || "http://127.0.0.1:8000") +
      "/api/v1/vehicles/" +
      slug,
    { signal: AbortSignal.timeout(5000) },
  ).catch(() => null);
  if (res?.status === 404) notFound();
  return <Showroom />;
}
