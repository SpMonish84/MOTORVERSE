import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/jetbrains-mono";
import "@/styles/globals.css";
import RoutePending from "@/components/RoutePending";
import type { Metadata } from "next";
export const metadata: Metadata = {
  ...(process.env.MOTORVERSE_SITE_ORIGIN
    ? {
        metadataBase: new URL(process.env.MOTORVERSE_SITE_ORIGIN),
        openGraph: { images: ["/images/backgrounds/opengraph-image.jpg"] },
      }
    : {}),
  title: "MOTORVERSE | Two Wheels. Four Wheels. One Passion.",
  description:
    "Explore performance cars, motorcycles and motorsport. Compare machines and build your personal shortlist.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <RoutePending />
        {children}
      </body>
    </html>
  );
}
