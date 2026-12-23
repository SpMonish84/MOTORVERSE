import { Shell } from "@/features/discovery/Shared";
import "@/styles/discovery.css";
export default function Layout({ children }: { children: React.ReactNode }) {
  return <Shell>{children}</Shell>;
}
