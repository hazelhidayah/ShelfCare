import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import "@fontsource-variable/lora";
import "@fontsource-variable/sora";
import "./globals.css";
import { AppProviders } from "./providers";

export async function generateMetadata(): Promise<Metadata> {
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") || headerList.get("host") || "localhost:3000";
  const protocol = headerList.get("x-forwarded-proto") || (host.includes("localhost") ? "http" : "https");
  const origin = `${protocol}://${host}`;
  return {
    title: "ShelfCare — Your beauty shelf, cared for",
    description: "Track makeup and skincare freshness, routines, expiry dates, and shelf health in one calm daily companion.",
    openGraph: {
      title: "ShelfCare — Your beauty shelf, cared for",
      description: "A calm daily companion for your makeup, skincare, and routines.",
      images: [{ url: `${origin}/og.png`, width: 1200, height: 630, alt: "ShelfCare Today screen with check-in and shelf health" }],
    },
    twitter: { card: "summary_large_image", images: [`${origin}/og.png`] },
    icons: { icon: "/favicon.svg" },
    manifest: "/manifest.webmanifest",
    appleWebApp: { capable: true, statusBarStyle: "default", title: "ShelfCare" },
  };
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#fcfbfa" };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body><AppProviders>{children}</AppProviders></body>
    </html>
  );
}
