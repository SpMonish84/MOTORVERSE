import Admin from "@/features/appointments/Admin";
import { notFound } from "next/navigation";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ section?: string[] }>;
  searchParams: Promise<{ customer?: string }>;
}) {
  const view = (await params).section?.join("/") || "overview";
  if (
    ![
      "overview",
      "vehicles",
      "bookings",
      "slots",
      "users",
      "activity",
    ].includes(view)
  )
    notFound();
  const { customer } = await searchParams;
  return (
    <Admin
      key={view + customer}
      view={view}
      customer={typeof customer === "string" ? customer : ""}
    />
  );
}
