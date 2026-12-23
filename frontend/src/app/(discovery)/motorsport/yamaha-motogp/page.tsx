import { collection, type Filters } from "@/features/showroom/collection";
export default function Page({ searchParams }: { searchParams: Filters }) {
  return collection("motogp", searchParams);
}
