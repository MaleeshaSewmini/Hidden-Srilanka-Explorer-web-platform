import { calculateHaversineDistance } from "./distance";
import type {
  AccommodationTier,
  HotelSearchAnchor,
  HotelSuggestion,
  PlaceRecord,
} from "./types";

export type NearbyHotelsResponse = {
  hotels: HotelSuggestion[];
  source: "google_places" | "google_places_legacy" | "openstreetmap" | "none";
  areaBookingUrl: string | null;
  notice?: string | null;
};

/**
 * Builds a Booking.com search URL pre-filled with property or destination name,
 * Sri Lanka location context, optional check-in/check-out dates, and guest count.
 */
export function buildBookingSearchUrl(params: {
  query: string;
  district?: string | null;
  checkin?: string | null;
  checkout?: string | null;
  travelers?: number;
}): string {
  const url = new URL("https://www.booking.com/searchresults.html");
  const queryParts = [params.query.trim()];
  if (
    params.district &&
    !params.query.toLowerCase().includes(params.district.toLowerCase())
  ) {
    queryParts.push(params.district.trim());
  }
  if (!queryParts.join(" ").toLowerCase().includes("sri lanka")) {
    queryParts.push("Sri Lanka");
  }

  url.searchParams.set("ss", queryParts.filter(Boolean).join(", "));

  if (params.checkin && /^\d{4}-\d{2}-\d{2}$/.test(params.checkin)) {
    url.searchParams.set("checkin", params.checkin);
  }
  if (params.checkout && /^\d{4}-\d{2}-\d{2}$/.test(params.checkout)) {
    url.searchParams.set("checkout", params.checkout);
  }

  const adults =
    typeof params.travelers === "number" && Number.isFinite(params.travelers)
      ? Math.min(30, Math.max(1, Math.round(params.travelers)))
      : 2;
  url.searchParams.set("group_adults", String(adults));
  url.searchParams.set("no_rooms", String(Math.max(1, Math.ceil(adults / 2))));
  url.searchParams.set("selected_currency", "LKR");

  return url.toString();
}

/**
 * Computes YYYY-MM-DD check-in and check-out dates for a given itinerary day.
 */
export function computeTripDayDateRange(
  startDate?: string | null,
  dayNumber = 1
): { checkin: string | null; checkout: string | null } {
  if (!startDate || !/^\d{4}-\d{2}-\d{2}/.test(startDate)) {
    return { checkin: null, checkout: null };
  }

  const base = new Date(`${startDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(base.getTime())) {
    return { checkin: null, checkout: null };
  }

  const offsetDays = Math.max(0, Math.floor(dayNumber) - 1);
  const checkinDate = new Date(base);
  checkinDate.setUTCDate(checkinDate.getUTCDate() + offsetDays);

  const checkoutDate = new Date(checkinDate);
  checkoutDate.setUTCDate(checkoutDate.getUTCDate() + 1);

  return {
    checkin: checkinDate.toISOString().slice(0, 10),
    checkout: checkoutDate.toISOString().slice(0, 10),
  };
}

/**
 * Groups nearby places so we query hotels once per geographic cluster (up to 4 anchors)
 * instead of firing redundant requests for places right next to each other.
 */
export function buildHotelSearchAnchors(
  places: Array<Pick<PlaceRecord, "id" | "name" | "district" | "latitude" | "longitude">>,
  clusterRadiusKm = 10,
  maxAnchors = 4
): HotelSearchAnchor[] {
  const valid = places.filter(
    (p) =>
      Number.isFinite(p.latitude) &&
      Number.isFinite(p.longitude) &&
      Math.abs(p.latitude) > 0.001 &&
      Math.abs(p.longitude) > 0.001
  );

  // Reverse order prioritizes the later stops (where travelers finish the day)
  const ordered = [...valid].reverse();
  const anchors: HotelSearchAnchor[] = [];

  for (const place of ordered) {
    const alreadyCovered = anchors.some(
      (anchor) =>
        calculateHaversineDistance(
          anchor.latitude,
          anchor.longitude,
          place.latitude,
          place.longitude
        ) <= clusterRadiusKm
    );

    if (!alreadyCovered) {
      anchors.push({
        id: place.id,
        name: place.name,
        district: place.district,
        latitude: place.latitude,
        longitude: place.longitude,
      });
    }

    if (anchors.length >= maxAnchors) break;
  }

  return anchors;
}

const clientHotelsCache = new Map<string, NearbyHotelsResponse>();
const MAX_CLIENT_HOTELS_CACHE = 80;

export async function fetchNearbyHotels(params: {
  places: Array<Pick<PlaceRecord, "id" | "name" | "district" | "latitude" | "longitude">>;
  tier?: AccommodationTier;
  radiusMeters?: number;
  limit?: number;
  checkin?: string | null;
  checkout?: string | null;
  travelers?: number;
  signal?: AbortSignal;
}): Promise<NearbyHotelsResponse> {
  const anchors = buildHotelSearchAnchors(params.places);
  if (anchors.length === 0) {
    return { hotels: [], source: "none", areaBookingUrl: null };
  }

  const tier = params.tier ?? "mid_range";
  const radiusMeters = params.radiusMeters ?? 15000;
  const limit = params.limit ?? 8;
  const checkin = params.checkin ?? null;
  const checkout = params.checkout ?? null;
  const travelers = params.travelers ?? 2;

  const cacheKey = JSON.stringify({
    anchors: anchors.map(
      (a) => `${a.id}:${a.latitude.toFixed(3)},${a.longitude.toFixed(3)}`
    ),
    tier,
    radiusMeters,
    limit,
    checkin,
    checkout,
    travelers,
  });

  const cached = clientHotelsCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const response = await fetch("/api/hotels/nearby", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: params.signal,
    body: JSON.stringify({
      places: anchors,
      tier,
      radiusMeters,
      limit,
      checkin,
      checkout,
      travelers,
    }),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(text || "Could not load nearby hotels.");
  }

  const data = (await response.json()) as NearbyHotelsResponse;
  if (clientHotelsCache.size >= MAX_CLIENT_HOTELS_CACHE) {
    const oldest = clientHotelsCache.keys().next().value;
    if (oldest) clientHotelsCache.delete(oldest);
  }
  clientHotelsCache.set(cacheKey, data);

  return data;
}

