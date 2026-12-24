import { Booking } from "@/features/appointments/Booking";
import { notFound } from "next/navigation";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ slot?: string; move?: string }>;
}) {
  const { slug } = await params;
  if (!/^[a-z0-9-]{1,100}$/.test(slug)) notFound();
  const { slot, move } = await searchParams;
  const valid = (id?: string) =>
    typeof id === "string" && /^[a-f0-9-]{36}$/.test(id) ? id : "";
  return <Booking slug={slug} initial={valid(slot)} move={valid(move)} />;
}
