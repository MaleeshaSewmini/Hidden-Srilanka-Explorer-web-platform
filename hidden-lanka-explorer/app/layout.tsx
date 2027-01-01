import type { Metadata } from "next";

import "leaflet/dist/leaflet.css";
import "./globals.css";

import { TripProvider } from "@/lib/trip-context";
import Preloader from "@/components/Home/preloader";
import Navbar from "@/components/layout/navbar";
import Breadcrumbs from "@/components/layout/breadcrumbs";
import Footer from "@/components/layout/footer";
import AccessibilityWidget from "@/components/ui/accessibility-widget";
import RecommendationBot from "@/components/ai/recommendation-bot";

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
    <html lang="en">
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
