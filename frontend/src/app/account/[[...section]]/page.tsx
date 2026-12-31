import { HistoryPage } from "@/features/appointments/Booking";
import Account from "@/features/account/Account";
import { cookies } from "next/headers";
import { redirect, notFound } from "next/navigation";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
}: {
  params: Promise<{ section?: string[] }>;
}) {
  const view = (await params).section?.join("/") ?? "overview";
  if (view === "builds") redirect("/account/garage");
  const history = /^bookings(\/[a-f0-9-]{36})?$/.test(view);
  if (!history && !["overview", "garage", "settings"].includes(view))
    notFound();
  const jar = await cookies();
  if (!jar.has("mv_session") && !jar.has("__Host-mv_session"))
    redirect("/login");
  if (history) return <HistoryPage id={view.split("/")[1]} />;
  return <Account view={view} />;
}
