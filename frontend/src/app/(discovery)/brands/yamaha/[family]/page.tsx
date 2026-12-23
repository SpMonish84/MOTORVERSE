import { collection, type Filters } from "@/features/showroom/collection";
export default async function Page({
  params,
  searchParams,
}: {
  searchParams: Filters;
  params: Promise<{ family: string }>;
}) {
  return collection((await params).family, searchParams, true);
}
