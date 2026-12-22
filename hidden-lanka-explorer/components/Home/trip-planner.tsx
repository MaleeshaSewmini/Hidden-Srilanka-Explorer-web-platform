"use client";

import Link from "next/link";
import { MapPinned, X } from "lucide-react";
import { useEffect, useState } from "react";

import { useTrip } from "@/lib/trip-context";
import { createClient } from "@/lib/supabase/client";
import NearbyHotelsSuggestions, {
  HotelInputPlace,
} from "@/components/trips/nearby-hotels-suggestions";

export default function TripPlanner() {
  const { placeIds, clear } = useTrip();
  const [open, setOpen] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [selectedPlaces, setSelectedPlaces] = useState<HotelInputPlace[]>([]);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      setIsSignedIn(Boolean(data.user));
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsSignedIn(Boolean(session?.user));
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!isSignedIn || placeIds.length === 0) {
      return;
    }

    let cancelled = false;
    const supabase = createClient();
    supabase
      .from("places")
      .select("id, name, district, latitude, longitude")
      .in("id", placeIds)
      .then(({ data }) => {
        if (cancelled || !data) return;
        const formatted: HotelInputPlace[] = data
          .map((p) => ({
            id: String(p.id),
            name: String(p.name || "Place"),
            district: String(p.district || "Sri Lanka"),
            latitude:
              typeof p.latitude === "number"
                ? p.latitude
                : parseFloat(String(p.latitude)),
            longitude:
              typeof p.longitude === "number"
                ? p.longitude
                : parseFloat(String(p.longitude)),
          }))
          .filter(
            (p) => Number.isFinite(p.latitude) && Number.isFinite(p.longitude)
          );
        setSelectedPlaces(formatted);
      });

    return () => {
      cancelled = true;
    };
  }, [isSignedIn, placeIds]);

  // Only display trip planner for signed-in users with saved destinations
  if (!isSignedIn || placeIds.length === 0) {
    return null;
  }

  const activeSelectedPlaces = selectedPlaces.filter((p) =>
    placeIds.includes(p.id)
  );

  return (
    <>
      <div className="fixed bottom-5 left-1/2 z-40 w-[calc(100%-24px)] max-w-xl -translate-x-1/2">
        <div className="flex items-center gap-3 rounded-2xl bg-[#0b2417] p-3 text-white shadow-2xl">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#c99a43] text-[#0b2417]">
            <MapPinned size={20} />
          </div>

          <div className="min-w-0 flex-1">
            <div className="font-semibold">
              {placeIds.length} place{placeIds.length !== 1 ? "s" : ""} in trip
            </div>

            <div className="text-xs text-white/70">
              Saved in account · Click View for nearby hotels
            </div>
          </div>

          <button
            type="button"
            onClick={() => setOpen(true)}
            className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-[#0b2417]"
          >
            View
          </button>
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 sm:items-center">
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-[#f6f1e8] p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-3xl text-[#0b2417]">
                Your trip
              </h2>

              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full p-2 hover:bg-black/5"
              >
                <X />
              </button>
            </div>

            <p className="mt-2 text-sm text-[#718078]">
              {placeIds.length} place
              {placeIds.length !== 1 ? "s" : ""} selected.
            </p>

            {activeSelectedPlaces.length > 0 && (
              <div className="mt-4">
                <NearbyHotelsSuggestions
                  places={activeSelectedPlaces}
                  title="Nearby Hotels & Booking.com"
                  subtitle="Suggested stays near your selected places"
                  variant="compact"
                  maxItems={3}
                />
              </div>
            )}

            <Link
              href="/trips"
              onClick={() => setOpen(false)}
              className="mt-6 block rounded-2xl bg-[#0b2417] px-5 py-4 text-center font-semibold text-white"
            >
              Open Trip Planner
            </Link>

            <button
              type="button"
              onClick={() => {
                clear();
                setOpen(false);
              }}
              className="mt-3 w-full rounded-2xl border border-[#0b2417]/10 px-5 py-4 text-sm font-semibold"
            >
              Clear trip
            </button>
          </div>
        </div>
      )}
    </>
  );
}