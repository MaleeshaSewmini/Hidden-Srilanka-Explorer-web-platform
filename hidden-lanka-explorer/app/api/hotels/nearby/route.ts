import { NextResponse } from "next/server";
import {
  calculateHaversineDistance,
  estimateTravelMinutes,
} from "@/lib/trip-planner/distance";
import { buildBookingSearchUrl } from "@/lib/trip-planner/hotels";
import type {
  AccommodationTier,
  HotelSearchAnchor,
  HotelSuggestion,
} from "@/lib/trip-planner/types";

export const runtime = "nodejs";

type RawHotelItem = {
  id: string;
  name: string;
  category: string;
  address: string | null;
  latitude: number;
  longitude: number;
  rating: number | null;
  userRatingCount: number | null;
  priceLevel: string | null;
  tier: AccommodationTier;
  photoUrl: string | null;
  googleMapsUrl: string;
  source: "google_places" | "google_places_legacy" | "openstreetmap";
};

type CacheEntry = {
  items: RawHotelItem[];
  source: RawHotelItem["source"];
  expiresAt: number;
};

const CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const anchorCache = new Map<string, CacheEntry>();

function inferTierFromPriceLevel(
  priceLevel?: string | number | null,
  category?: string
): AccommodationTier {
  if (typeof priceLevel === "string") {
    if (
      priceLevel === "PRICE_LEVEL_FREE" ||
      priceLevel === "PRICE_LEVEL_INEXPENSIVE"
    ) {
      return "budget";
    }
    if (
      priceLevel === "PRICE_LEVEL_EXPENSIVE" ||
      priceLevel === "PRICE_LEVEL_VERY_EXPENSIVE"
    ) {
      return "luxury";
    }
    if (priceLevel === "PRICE_LEVEL_MODERATE") {
      return "mid_range";
    }
  }

  if (typeof priceLevel === "number") {
    if (priceLevel <= 1) return "budget";
    if (priceLevel >= 3) return "luxury";
    return "mid_range";
  }

  const lower = (category || "").toLowerCase();
  if (lower.includes("hostel") || lower.includes("guest")) return "budget";
  if (lower.includes("resort") || lower.includes("villa")) return "luxury";
  return "mid_range";
}

function getCache(key: string): CacheEntry | null {
  const entry = anchorCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    anchorCache.delete(key);
    return null;
  }
  return entry;
}

function setCache(key: string, entry: CacheEntry) {
  if (anchorCache.size >= 400) {
    const firstKey = anchorCache.keys().next().value;
    if (firstKey) anchorCache.delete(firstKey);
  }
  anchorCache.set(key, entry);
}

async function queryGooglePlacesNew(
  anchor: HotelSearchAnchor,
  radiusMeters: number,
  apiKey: string,
  referer: string
): Promise<{ items: RawHotelItem[]; ok: boolean; reason?: string }> {
  try {
    const res = await fetch(
      "https://places.googleapis.com/v1/places:searchNearby",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": apiKey,
          "X-Goog-FieldMask":
            "places.id,places.displayName,places.formattedAddress,places.shortFormattedAddress,places.location,places.rating,places.userRatingCount,places.priceLevel,places.googleMapsUri,places.photos,places.primaryTypeDisplayName",
          Referer: referer,
        },
        body: JSON.stringify({
          includedTypes: ["lodging"],
          maxResultCount: 10,
          rankPreference: "POPULARITY",
          locationRestriction: {
            circle: {
              center: {
                latitude: anchor.latitude,
                longitude: anchor.longitude,
              },
              radius: radiusMeters,
            },
          },
        }),
      }
    );

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return {
        items: [],
        ok: false,
        reason: `Places API New returned ${res.status}: ${errText.slice(0, 180)}`,
      };
    }

    const data = (await res.json()) as {
      places?: Array<{
        id?: string;
        displayName?: { text?: string };
        formattedAddress?: string;
        shortFormattedAddress?: string;
        location?: { latitude?: number; longitude?: number };
        rating?: number;
        userRatingCount?: number;
        priceLevel?: string;
        googleMapsUri?: string;
        primaryTypeDisplayName?: { text?: string };
        photos?: Array<{ name?: string }>;
      }>;
    };

    const items: RawHotelItem[] = (data.places ?? [])
      .filter(
        (p) =>
          p.displayName?.text &&
          typeof p.location?.latitude === "number" &&
          typeof p.location?.longitude === "number"
      )
      .map((p) => {
        const category = p.primaryTypeDisplayName?.text || "Hotel & Stay";
        const photoName = p.photos?.[0]?.name;
        const lat = p.location!.latitude!;
        const lng = p.location!.longitude!;

        return {
          id: p.id || `gp-${lat}-${lng}`,
          name: p.displayName!.text!,
          category,
          address: p.shortFormattedAddress || p.formattedAddress || null,
          latitude: lat,
          longitude: lng,
          rating: typeof p.rating === "number" ? p.rating : null,
          userRatingCount:
            typeof p.userRatingCount === "number" ? p.userRatingCount : null,
          priceLevel: p.priceLevel ?? null,
          tier: inferTierFromPriceLevel(p.priceLevel, category),
          photoUrl: photoName
            ? `/api/hotels/photo?name=${encodeURIComponent(photoName)}`
            : null,
          googleMapsUrl:
            p.googleMapsUri ||
            `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
              `${p.displayName!.text!} ${lat},${lng}`
            )}`,
          source: "google_places" as const,
        };
      });

    return { items, ok: true };
  } catch (err) {
    return {
      items: [],
      ok: false,
      reason: err instanceof Error ? err.message : "Places API New failed",
    };
  }
}

async function queryGooglePlacesLegacy(
  anchor: HotelSearchAnchor,
  radiusMeters: number,
  apiKey: string,
  referer: string
): Promise<{ items: RawHotelItem[]; ok: boolean; reason?: string }> {
  try {
    const url = new URL(
      "https://maps.googleapis.com/maps/api/place/nearbysearch/json"
    );
    url.searchParams.set("location", `${anchor.latitude},${anchor.longitude}`);
    url.searchParams.set("radius", String(radiusMeters));
    url.searchParams.set("type", "lodging");
    url.searchParams.set("key", apiKey);

    const res = await fetch(url.toString(), {
      headers: { Referer: referer },
    });

    if (!res.ok) {
      return {
        items: [],
        ok: false,
        reason: `Legacy Places HTTP ${res.status}`,
      };
    }

    const data = (await res.json()) as {
      status?: string;
      error_message?: string;
      results?: Array<{
        place_id?: string;
        name?: string;
        vicinity?: string;
        geometry?: { location?: { lat?: number; lng?: number } };
        rating?: number;
        user_ratings_total?: number;
        price_level?: number;
        photos?: Array<{ photo_reference?: string }>;
      }>;
    };

    if (data.status !== "OK" && data.status !== "ZERO_RESULTS") {
      return {
        items: [],
        ok: false,
        reason: `${data.status || "ERROR"}: ${data.error_message || ""}`.trim(),
      };
    }

    const items: RawHotelItem[] = (data.results ?? [])
      .filter(
        (r) =>
          r.name &&
          typeof r.geometry?.location?.lat === "number" &&
          typeof r.geometry?.location?.lng === "number"
      )
      .slice(0, 10)
      .map((r) => {
        const lat = r.geometry!.location!.lat!;
        const lng = r.geometry!.location!.lng!;
        const photoRef = r.photos?.[0]?.photo_reference;
        const placeId = r.place_id || `gpl-${lat}-${lng}`;

        return {
          id: placeId,
          name: r.name!,
          category: "Hotel & Stay",
          address: r.vicinity || null,
          latitude: lat,
          longitude: lng,
          rating: typeof r.rating === "number" ? r.rating : null,
          userRatingCount:
            typeof r.user_ratings_total === "number"
              ? r.user_ratings_total
              : null,
          priceLevel:
            typeof r.price_level === "number" ? String(r.price_level) : null,
          tier: inferTierFromPriceLevel(r.price_level),
          photoUrl: photoRef
            ? `/api/hotels/photo?ref=${encodeURIComponent(photoRef)}`
            : null,
          googleMapsUrl: r.place_id
            ? `https://www.google.com/maps/place/?q=place_id:${encodeURIComponent(
                r.place_id
              )}`
            : `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
          source: "google_places_legacy" as const,
        };
      });

    return { items, ok: true };
  } catch (err) {
    return {
      items: [],
      ok: false,
      reason: err instanceof Error ? err.message : "Legacy Places failed",
    };
  }
}

async function queryOverpassFallback(
  anchor: HotelSearchAnchor,
  radiusMeters: number
): Promise<RawHotelItem[]> {
  const query = `
    [out:json][timeout:10];
    (
      node["tourism"~"hotel|guest_house|hostel|resort|chalet"]["name"](around:${radiusMeters},${anchor.latitude},${anchor.longitude});
      way["tourism"~"hotel|guest_house|hostel|resort|chalet"]["name"](around:${radiusMeters},${anchor.latitude},${anchor.longitude});
    );
    out center 25;
  `;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    const res = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ data: query }).toString(),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!res.ok) return [];

    const data = (await res.json()) as {
      elements?: Array<{
        type: string;
        id: number;
        lat?: number;
        lon?: number;
        center?: { lat?: number; lon?: number };
        tags?: Record<string, string>;
      }>;
    };

    return (data.elements ?? [])
      .map((el): RawHotelItem | null => {
        const lat = el.lat ?? el.center?.lat;
        const lng = el.lon ?? el.center?.lon;
        const name = el.tags?.name?.trim();
        if (!name || typeof lat !== "number" || typeof lng !== "number") {
          return null;
        }
        const tourism = (el.tags?.tourism || "hotel").replace(/_/g, " ");
        const category = tourism.charAt(0).toUpperCase() + tourism.slice(1);
        const addrParts = [
          el.tags?.["addr:street"],
          el.tags?.["addr:city"] || el.tags?.["addr:town"],
        ].filter(Boolean);

        return {
          id: `osm-${el.type}-${el.id}`,
          name,
          category,
          address: addrParts.length > 0 ? addrParts.join(", ") : null,
          latitude: lat,
          longitude: lng,
          rating: null,
          userRatingCount: null,
          priceLevel: null,
          tier: inferTierFromPriceLevel(null, category),
          photoUrl: null,
          googleMapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
            `${name} ${lat},${lng}`
          )}`,
          source: "openstreetmap",
        };
      })
      .filter((item): item is RawHotelItem => item !== null);
  } catch {
    return [];
  }
}

export async function POST(request: Request) {
  let body: {
    places?: HotelSearchAnchor[];
    tier?: AccommodationTier;
    radiusMeters?: number;
    limit?: number;
    checkin?: string | null;
    checkout?: string | null;
    travelers?: number;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const rawPlaces = Array.isArray(body.places) ? body.places : [];
  const anchors: HotelSearchAnchor[] = rawPlaces
    .filter(
      (p) =>
        p &&
        typeof p.id === "string" &&
        typeof p.name === "string" &&
        typeof p.latitude === "number" &&
        typeof p.longitude === "number" &&
        Number.isFinite(p.latitude) &&
        Number.isFinite(p.longitude)
    )
    .slice(0, 4);

  if (anchors.length === 0) {
    return NextResponse.json({
      hotels: [],
      source: "none",
      areaBookingUrl: null,
    });
  }

  const tier: AccommodationTier =
    body.tier === "budget" || body.tier === "luxury"
      ? body.tier
      : "mid_range";
  const radiusMeters = Math.min(
    50000,
    Math.max(2000, Math.round(body.radiusMeters ?? 15000))
  );
  const limit = Math.min(20, Math.max(1, Math.round(body.limit ?? 8)));
  const travelers =
    typeof body.travelers === "number" && Number.isFinite(body.travelers)
      ? body.travelers
      : 2;

  const apiKey =
    process.env.GOOGLE_PLACES_API_KEY ||
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ||
    "";
  const referer =
    request.headers.get("origin") ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "http://localhost:3000/";

  const collectedRaw: RawHotelItem[] = [];
  let primarySource: RawHotelItem["source"] | "none" = "none";
  let notice: string | null = null;

  for (const anchor of anchors) {
    const cacheKey = `${anchor.latitude.toFixed(2)},${anchor.longitude.toFixed(
      2
    )}:${radiusMeters}:${apiKey ? "g" : "o"}`;
    const cached = getCache(cacheKey);

    if (cached) {
      collectedRaw.push(...cached.items);
      if (primarySource === "none") primarySource = cached.source;
      continue;
    }

    let items: RawHotelItem[] = [];
    let source: RawHotelItem["source"] = "openstreetmap";

    if (apiKey) {
      const newRes = await queryGooglePlacesNew(
        anchor,
        radiusMeters,
        apiKey,
        referer
      );

      if (newRes.ok) {
        items = newRes.items;
        source = "google_places";
      } else {
        const legacyRes = await queryGooglePlacesLegacy(
          anchor,
          radiusMeters,
          apiKey,
          referer
        );
        if (legacyRes.ok) {
          items = legacyRes.items;
          source = "google_places_legacy";
        } else {
          notice =
            "Google Places API did not respond for this key; showing OpenStreetMap stays + Booking.com links.";
          items = await queryOverpassFallback(anchor, radiusMeters);
          source = "openstreetmap";
        }
      }
    } else {
      notice =
        "Google Places API key is not configured; showing OpenStreetMap stays + Booking.com links.";
      items = await queryOverpassFallback(anchor, radiusMeters);
      source = "openstreetmap";
    }

    setCache(cacheKey, {
      items,
      source,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });
    collectedRaw.push(...items);
    if (primarySource === "none") primarySource = source;
  }

  // Deduplicate by place ID or normalized name
  const uniqueMap = new Map<string, RawHotelItem>();
  for (const item of collectedRaw) {
    const dedupKey = `${item.id}:${item.name.toLowerCase().trim()}`;
    if (!uniqueMap.has(dedupKey)) {
      uniqueMap.set(dedupKey, item);
    }
  }

  const enriched: HotelSuggestion[] = Array.from(uniqueMap.values()).map(
    (item) => {
      let nearest = anchors[0];
      let minDistance = calculateHaversineDistance(
        anchors[0].latitude,
        anchors[0].longitude,
        item.latitude,
        item.longitude
      );

      for (let i = 1; i < anchors.length; i++) {
        const d = calculateHaversineDistance(
          anchors[i].latitude,
          anchors[i].longitude,
          item.latitude,
          item.longitude
        );
        if (d < minDistance) {
          minDistance = d;
          nearest = anchors[i];
        }
      }

      return {
        ...item,
        distanceKm: minDistance,
        estimatedDriveMinutes: estimateTravelMinutes(minDistance, "driving"),
        nearestPlaceId: nearest.id,
        nearestPlaceName: nearest.name,
        bookingUrl: buildBookingSearchUrl({
          query: item.name,
          district: nearest.district,
          checkin: body.checkin,
          checkout: body.checkout,
          travelers,
        }),
      };
    }
  );

  enriched.sort((a, b) => {
    const aTierScore = a.tier === tier ? 1 : 0;
    const bTierScore = b.tier === tier ? 1 : 0;
    if (aTierScore !== bTierScore) return bTierScore - aTierScore;

    const aRating = a.rating ?? 0;
    const bRating = b.rating ?? 0;
    if (Math.abs(aRating - bRating) >= 0.3) return bRating - aRating;

    return a.distanceKm - b.distanceKm;
  });

  const primaryAnchor = anchors[0];
  const areaBookingUrl = buildBookingSearchUrl({
    query: primaryAnchor.district || primaryAnchor.name,
    district: primaryAnchor.district,
    checkin: body.checkin,
    checkout: body.checkout,
    travelers,
  });

  return NextResponse.json({
    hotels: enriched.slice(0, limit),
    source: primarySource,
    areaBookingUrl,
    notice,
  });
}

