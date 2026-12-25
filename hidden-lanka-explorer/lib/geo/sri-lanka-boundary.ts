import type { SupabaseClient } from "@supabase/supabase-js";

export const DEFAULT_DUPLICATE_RADIUS_METERS = (() => {
  const parsed = Number(process.env.DUPLICATE_PLACE_RADIUS_METERS);
  return Number.isFinite(parsed) && parsed >= 10 && parsed <= 10000
    ? Math.round(parsed)
    : 100;
})();

/**
 * Exact great-circle distance in meters (unrounded, unlike 0.1 km road estimates).
 */
export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  if (lat1 === lat2 && lon1 === lon2) return 0;
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

/**
 * Multi-polygon approximation of Sri Lanka (mainland + Mannar Island +
 * Jaffna/Kayts/Delft island group) in [longitude, latitude] order.
 * Includes a ~1-2 km coastal margin so beaches, lighthouses, and piers pass
 * while open ocean and neighboring landmasses (e.g. Rameswaram/Palk Strait) fail.
 */
const SRI_LANKA_POLYGONS: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  // 1. Sri Lanka Mainland + Jaffna Peninsula (connected at Elephant Pass)
  [
    [80.245, 9.835], // Point Pedro (North)
    [80.320, 9.750],
    [80.435, 9.615],
    [80.595, 9.475],
    [80.830, 9.275], // Mullaitivu
    [80.985, 9.045],
    [81.100, 8.855],
    [81.255, 8.655],
    [81.280, 8.545], // Trincomalee / Foul Point
    [81.395, 8.430],
    [81.460, 8.210],
    [81.535, 8.010],
    [81.575, 7.915], // Pasikudah
    [81.720, 7.725], // Batticaloa
    [81.835, 7.450], // Kalmunai
    [81.880, 7.180], // Akkaraipattu / Pottuvil north
    [81.895, 7.015], // Sangaman Kanda (Easternmost)
    [81.855, 6.835], // Arugam Bay
    [81.775, 6.655], // Panama / Okanda
    [81.665, 6.465], // Kumana
    [81.535, 6.320], // Yala
    [81.345, 6.205], // Kirinda
    [81.135, 6.110], // Hambantota
    [80.925, 6.035], // Tangalle
    [80.725, 5.950], // Dickwella
    [80.592, 5.910], // Dondra Head (Southernmost)
    [80.460, 5.935], // Weligama / Mirissa
    [80.220, 6.015], // Galle Fort / Unawatuna
    [80.095, 6.135], // Hikkaduwa
    [80.005, 6.350], // Bentota
    [79.940, 6.565], // Kalutara
    [79.885, 6.765], // Panadura / Moratuwa
    [79.835, 6.935], // Colombo
    [79.825, 7.195], // Negombo
    [79.790, 7.415], // Marawila
    [79.775, 7.580], // Chilaw
    [79.805, 7.810], // Mundel
    [79.685, 8.245], // Kalpitiya Peninsula tip
    [79.855, 8.270], // Puttalam Lagoon east
    [79.865, 8.460], // Wilpattu coast
    [79.935, 8.755], // Silavathurai
    [79.905, 8.955], // Mannar causeway approach
    [80.055, 9.155], // Vidattaltivu
    [80.075, 9.355], // Pooneryn south
    [80.175, 9.520], // Pooneryn / Sangupiddy
    [79.985, 9.640], // Jaffna Town west
    [79.935, 9.755], // Vaddukoddai / KKS west
    [80.045, 9.825], // Kankesanthurai
    [80.245, 9.835], // Close ring at Point Pedro
  ],
  // 2. Mannar Island
  [
    [79.690, 9.120], // Talaimannar Pier
    [79.840, 9.095],
    [79.945, 9.020],
    [79.920, 8.955],
    [79.760, 9.025],
    [79.690, 9.120],
  ],
  // 3. Jaffna Offshore Islands (Karaitivu, Kayts, Punkudutivu, Delft/Neduntivu)
  [
    [79.815, 9.775], // Karaitivu
    [79.945, 9.715],
    [79.920, 9.565],
    [79.645, 9.485], // Delft / Neduntivu
    [79.635, 9.555],
    [79.760, 9.695],
    [79.815, 9.775],
  ],
];

function isPointInRing(
  lat: number,
  lng: number,
  ring: ReadonlyArray<readonly [number, number]>
): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];

    const intersects =
      yi > lat !== yj > lat &&
      lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;

    if (intersects) inside = !inside;
  }
  return inside;
}

export function isPointInSriLanka(lat: number, lng: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  return SRI_LANKA_POLYGONS.some((ring) => isPointInRing(lat, lng, ring));
}

export type CoordinateValidationResult =
  | { valid: true; latitude: number; longitude: number }
  | { valid: false; error: string; code: "INVALID_FORMAT" | "OUT_OF_RANGE" | "OUTSIDE_SRI_LANKA" };

/**
 * Strict server-side parser and Sri Lanka polygon boundary check.
 * Rejects NaN, strings, null-island (0,0), out-of-range values, and points outside Sri Lanka.
 */
export function validateSriLankaCoordinates(
  rawLat: unknown,
  rawLng: unknown
): CoordinateValidationResult {
  const latitude =
    typeof rawLat === "number"
      ? rawLat
      : typeof rawLat === "string" && rawLat.trim() !== ""
      ? Number(rawLat)
      : Number.NaN;

  const longitude =
    typeof rawLng === "number"
      ? rawLng
      : typeof rawLng === "string" && rawLng.trim() !== ""
      ? Number(rawLng)
      : Number.NaN;

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return {
      valid: false,
      code: "INVALID_FORMAT",
      error: "Latitude and longitude must be valid finite numbers.",
    };
  }

  if (
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180 ||
    (Math.abs(latitude) < 0.0001 && Math.abs(longitude) < 0.0001)
  ) {
    return {
      valid: false,
      code: "OUT_OF_RANGE",
      error: "Coordinates are out of valid geographic range.",
    };
  }

  if (!isPointInSriLanka(latitude, longitude)) {
    return {
      valid: false,
      code: "OUTSIDE_SRI_LANKA",
      error:
        "Coordinates fall outside the Sri Lanka boundary. Only verified Sri Lankan locations are supported.",
    };
  }

  return {
    valid: true,
    latitude: Number(latitude.toFixed(7)),
    longitude: Number(longitude.toFixed(7)),
  };
}

export type DuplicatePlaceMatch = {
  id: string;
  name: string;
  slug: string | null;
  district: string | null;
  status: string;
  latitude: number;
  longitude: number;
  distanceMeters: number;
};

/**
 * Finds submitted or published places within `radiusMeters` of (latitude, longitude).
 * Uses a fast indexed bounding-box filter before exact Haversine distance in meters.
 */
export async function findNearbyPlaceDuplicates(
  supabase: SupabaseClient,
  params: {
    latitude: number;
    longitude: number;
    radiusMeters?: number;
    excludePlaceId?: string | null;
  }
): Promise<DuplicatePlaceMatch[]> {
  const radiusMeters = Math.min(
    10000,
    Math.max(10, Math.round(params.radiusMeters ?? DEFAULT_DUPLICATE_RADIUS_METERS))
  );

  // ~1 deg lat = 111.32 km; add safety margin for lon scaling near equator (~7 deg N)
  const degMargin = (radiusMeters / 1000) / 110 + 0.002;

  let query = supabase
    .from("places")
    .select("id, name, slug, district, status, latitude, longitude")
    .in("status", ["pending", "approved", "published"])
    .gte("latitude", params.latitude - degMargin)
    .lte("latitude", params.latitude + degMargin)
    .gte("longitude", params.longitude - degMargin)
    .lte("longitude", params.longitude + degMargin)
    .limit(50);

  if (params.excludePlaceId) {
    query = query.neq("id", params.excludePlaceId);
  }

  const { data, error } = await query;
  if (error || !data) {
    console.warn("DUPLICATE_PLACE_QUERY_WARNING:", error?.message);
    return [];
  }

  const matches: DuplicatePlaceMatch[] = [];
  for (const row of data) {
    const rowLat = typeof row.latitude === "number" ? row.latitude : Number(row.latitude);
    const rowLng = typeof row.longitude === "number" ? row.longitude : Number(row.longitude);
    if (!Number.isFinite(rowLat) || !Number.isFinite(rowLng)) continue;

    const distanceMeters = calculateDistanceMeters(
      params.latitude,
      params.longitude,
      rowLat,
      rowLng
    );

    if (distanceMeters <= radiusMeters) {
      matches.push({
        id: String(row.id),
        name: String(row.name || "Untitled place"),
        slug: row.slug ? String(row.slug) : null,
        district: row.district ? String(row.district) : null,
        status: String(row.status || "pending"),
        latitude: rowLat,
        longitude: rowLng,
        distanceMeters,
      });
    }
  }

  return matches.sort((a, b) => a.distanceMeters - b.distanceMeters);
}
