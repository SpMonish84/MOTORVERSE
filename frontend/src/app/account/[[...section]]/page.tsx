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
  if (!["overview", "garage", "builds", "settings"].includes(view)) notFound();
  const jar = await cookies();
  if (!jar.has("mv_session") && !jar.has("__Host-mv_session"))
    redirect("/login");
  return <Account view={view} />;
}
