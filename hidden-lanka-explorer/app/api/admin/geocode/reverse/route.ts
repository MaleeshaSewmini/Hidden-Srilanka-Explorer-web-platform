import { NextResponse } from "next/server";
import { createAdminContext } from "@/lib/auth/admin-gate";
import { createAdminDataClient } from "@/lib/supabase/admin-data";
import {
  DEFAULT_DUPLICATE_RADIUS_METERS,
  findNearbyPlaceDuplicates,
  validateSriLankaCoordinates,
} from "@/lib/geo/sri-lanka-boundary";

export const runtime = "nodejs";

type NominatimAddress = {
  road?: string;
  suburb?: string;
  village?: string;
  town?: string;
  city?: string;
  municipality?: string;
  county?: string;
  state_district?: string;
  state?: string;
  postcode?: string;
  country?: string;
  country_code?: string;
};

type NominatimReverseResponse = {
  place_id?: number;
  osm_type?: string;
  osm_id?: number;
  lat?: string;
  lon?: string;
  category?: string;
  type?: string;
  name?: string;
  display_name?: string;
  address?: NominatimAddress;
  error?: string;
};

type CachedGeocode = {
  osm: {
    displayName: string;
    name: string | null;
    category: string | null;
    type: string | null;
    osmType: string | null;
    osmId: number | null;
    countryCode: string | null;
    isSriLankaCountryCode: boolean;
    districtCandidate: string | null;
    locality: string | null;
    province: string | null;
    road: string | null;
    postcode: string | null;
    osmUrl: string;
  };
  expiresAt: number;
};

const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 30;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const geocodeCache = new Map<string, CachedGeocode>();

let lastNominatimCallAt = 0;

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  for (const [k, entry] of rateBuckets) {
    if (entry.resetAt <= now) rateBuckets.delete(k);
  }
  const entry = rateBuckets.get(key);
  if (!entry || entry.resetAt <= now) {
    if (rateBuckets.size >= 2000) {
      const oldest = rateBuckets.keys().next().value;
      if (oldest) rateBuckets.delete(oldest);
    }
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return false;
  }
  if (entry.count >= RATE_LIMIT_MAX) return true;
  entry.count += 1;
  return false;
}

function normalizeDistrict(value?: string | null): string {
  return (value || "")
    .toLowerCase()
    .replace(/\bdistrict\b/g, "")
    .replace(/\bprovince\b/g, "")
    .replace(/[^a-z]/g, "")
    .trim();
}

export async function POST(request: Request) {
  const { response } = await createAdminContext();
  if (response) return response;

  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const rateKey = forwarded || "local";
  if (checkRateLimit(rateKey)) {
    return NextResponse.json(
      { error: "Too many geocoding requests. Please wait a minute and try again." },
      { status: 429 }
    );
  }

  let body: {
    latitude?: unknown;
    longitude?: unknown;
    excludePlaceId?: string | null;
    submittedDistrict?: string | null;
    radiusMeters?: unknown;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  // Server-side coordinate validation & Sri Lanka polygon boundary check
  const coordCheck = validateSriLankaCoordinates(body.latitude, body.longitude);
  if (!coordCheck.valid) {
    return NextResponse.json(
      {
        valid: false,
        inSriLanka: false,
        code: coordCheck.code,
        error: coordCheck.error,
      },
      { status: 422 }
    );
  }

  const { latitude, longitude } = coordCheck;
  const parsedRadius = Number(body.radiusMeters);
  const duplicateRadiusMeters =
    Number.isFinite(parsedRadius) && parsedRadius >= 10 && parsedRadius <= 5000
      ? Math.round(parsedRadius)
      : DEFAULT_DUPLICATE_RADIUS_METERS;

  let supabase: ReturnType<typeof createAdminDataClient>;
  try {
    supabase = createAdminDataClient();
  } catch (error) {
    console.error("ADMIN_DATA_CLIENT_ERROR", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Admin data access is not configured." },
      { status: 500 },
    );
  }

  const duplicates = await findNearbyPlaceDuplicates(supabase, {
    latitude,
    longitude,
    radiusMeters: duplicateRadiusMeters,
    excludePlaceId:
      typeof body.excludePlaceId === "string" ? body.excludePlaceId : null,
  });

  // Check OSM cache first (~1.1 m grid)
  const cacheKey = `${latitude.toFixed(5)},${longitude.toFixed(5)}`;
  const cached = geocodeCache.get(cacheKey);
  let osmResult: CachedGeocode["osm"] | null = null;
  let osmNotice: string | null = null;

  if (cached && cached.expiresAt > Date.now()) {
    osmResult = cached.osm;
  } else {
    // Respect Nominatim fair-use spacing (~1 req/sec)
    const elapsed = Date.now() - lastNominatimCallAt;
    if (elapsed < 1050) {
      await new Promise((resolve) => setTimeout(resolve, 1050 - elapsed));
    }
    lastNominatimCallAt = Date.now();

    try {
      const url = new URL("https://nominatim.openstreetmap.org/reverse");
      url.searchParams.set("format", "jsonv2");
      url.searchParams.set("lat", String(latitude));
      url.searchParams.set("lon", String(longitude));
      url.searchParams.set("zoom", "18");
      url.searchParams.set("addressdetails", "1");

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);

      const res = await fetch(url.toString(), {
        signal: controller.signal,
        headers: {
          "User-Agent": "HiddenLankaExplorer/1.0 (AdminVerification)",
          Accept: "application/json",
          "Accept-Language": "en",
        },
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        const data = (await res.json()) as NominatimReverseResponse;
        if (!data.error && data.display_name) {
          const addr = data.address ?? {};
          const countryCode = addr.country_code?.toLowerCase() ?? null;
          const districtCandidate =
            addr.state_district || addr.county || addr.city || null;
          const locality =
            addr.village ||
            addr.town ||
            addr.city ||
            addr.suburb ||
            addr.municipality ||
            null;

          osmResult = {
            displayName: data.display_name,
            name: data.name || null,
            category: data.category || null,
            type: data.type || null,
            osmType: data.osm_type || null,
            osmId: typeof data.osm_id === "number" ? data.osm_id : null,
            countryCode,
            isSriLankaCountryCode: countryCode === "lk",
            districtCandidate,
            locality,
            province: addr.state || null,
            road: addr.road || null,
            postcode: addr.postcode || null,
            osmUrl: `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=16/${latitude}/${longitude}`,
          };

          if (geocodeCache.size >= 500) {
            const oldest = geocodeCache.keys().next().value;
            if (oldest) geocodeCache.delete(oldest);
          }
          geocodeCache.set(cacheKey, {
            osm: osmResult,
            expiresAt: Date.now() + CACHE_TTL_MS,
          });
        } else {
          osmNotice = data.error || "OpenStreetMap had no address record for this exact coordinate.";
        }
      } else {
        osmNotice = `OpenStreetMap Nominatim returned HTTP ${res.status}.`;
      }
    } catch (err) {
      osmNotice =
        err instanceof Error
          ? `OpenStreetMap lookup unavailable: ${err.message}`
          : "OpenStreetMap lookup timed out.";
    }
  }

  // Secondary country check from OSM Nominatim when available
  const osmRejectedOutsideLK =
    osmResult !== null &&
    osmResult.countryCode !== null &&
    osmResult.countryCode !== "lk";

  if (osmRejectedOutsideLK) {
    return NextResponse.json(
      {
        valid: false,
        inSriLanka: false,
        code: "OUTSIDE_SRI_LANKA",
        error: `OpenStreetMap resolved these coordinates outside Sri Lanka (country code: ${osmResult?.countryCode}).`,
        osm: osmResult,
        duplicates,
        duplicateRadiusMeters,
      },
      { status: 422 }
    );
  }

  const submittedNorm = normalizeDistrict(body.submittedDistrict);
  const osmNorm = normalizeDistrict(osmResult?.districtCandidate);
  const districtMatch =
    !submittedNorm || !osmNorm
      ? null
      : osmNorm.includes(submittedNorm) || submittedNorm.includes(osmNorm);

  return NextResponse.json({
    valid: true,
    inSriLanka: true,
    coordinates: { latitude, longitude },
    osm: osmResult,
    osmNotice,
    districtMatch,
    duplicates,
    duplicateRadiusMeters,
  });
}

