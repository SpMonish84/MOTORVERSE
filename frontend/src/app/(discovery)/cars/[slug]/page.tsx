import {
  renderVehicle,
  vehicleMetadata,
  type Props,
} from "@/features/showroom/server";
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: Props) {
  return vehicleMetadata("car", (await params).slug);
}
export default async function Page({ params }: Props) {
  return renderVehicle("car", (await params).slug);
}
