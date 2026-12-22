import type { Metadata } from "next";
import { Syne, Plus_Jakarta_Sans, Roboto } from "next/font/google";

import "leaflet/dist/leaflet.css";
import "./globals.css";

import { TripProvider } from "@/lib/trip-context";
import Preloader from "@/components/Home/preloader";
import Navbar from "@/components/layout/navbar";
import Breadcrumbs from "@/components/layout/breadcrumbs";
import Footer from "@/components/layout/footer";
import AccessibilityWidget from "@/components/ui/accessibility-widget";
import RecommendationBot from "@/components/ai/recommendation-bot";

const display = Syne({
  subsets: ["latin"],
  variable: "--font-display",
});
const outfit = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-outfit",
});
const roboto = Roboto({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-roboto",
});

export const metadata: Metadata = {
  title: "CeylonTrail",
  description:
    "Discover Sri Lanka's untold places, hidden beaches, waterfalls, temples, villages and wild landscapes.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${display.variable} ${outfit.variable} ${roboto.variable}`}>
      <body>
        <TripProvider>
          <Preloader />
          <Navbar />
          <Breadcrumbs />
          <main>{children}</main>
          <Footer />
          <RecommendationBot />
          <AccessibilityWidget />
        </TripProvider>
      </body>
    </html>
  );
}
