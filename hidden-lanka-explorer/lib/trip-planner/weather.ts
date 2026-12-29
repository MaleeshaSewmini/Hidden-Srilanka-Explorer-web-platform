import { calculateHaversineDistance } from "./distance";
import type {
  PlaceRecord,
  PlaceWeatherForecast,
  PlanBAlternative,
} from "./types";

const weatherClientCache = new Map<string, PlaceWeatherForecast>();
const MAX_WEATHER_CACHE = 200;

/**
 * Resolves the planned YYYY-MM-DD date for an itinerary day.
 * Falls back to today + (dayNumber - 1) when the trip has no start_date yet.
 */
export function resolveDayForecastDate(
  startDate?: string | null,
  dayNumber = 1
): string {
  const base =
    startDate && /^\d{4}-\d{2}-\d{2}/.test(startDate)
      ? new Date(`${startDate.slice(0, 10)}T00:00:00Z`)
      : new Date();

  const validBase = Number.isNaN(base.getTime()) ? new Date() : base;
  const target = new Date(validBase);
  target.setUTCDate(target.getUTCDate() + Math.max(0, Math.floor(dayNumber) - 1));
  return target.toISOString().slice(0, 10);
}

/**
 * Fetches live Open-Meteo / regional monsoon risk forecasts for a day's stops,
 * caching results client-side per (placeId, coords, date).
 */
export async function fetchWeatherForStops(params: {
  places: PlaceRecord[];
  date: string;
  signal?: AbortSignal;
}): Promise<Map<string, PlaceWeatherForecast>> {
  const result = new Map<string, PlaceWeatherForecast>();
  const missing: PlaceRecord[] = [];

  for (const place of params.places) {
    if (!Number.isFinite(place.latitude) || !Number.isFinite(place.longitude)) {
      continue;
    }
    const key = `${place.id}:${place.latitude.toFixed(2)},${place.longitude.toFixed(2)}:${params.date}`;
    const cached = weatherClientCache.get(key);
    if (cached) {
      result.set(place.id, cached);
    } else {
      missing.push(place);
    }
  }

  if (missing.length === 0) {
    return result;
  }

  const response = await fetch("/api/weather/forecast", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: params.signal,
    body: JSON.stringify({
      items: missing.map((p) => ({
        placeId: p.id,
        name: p.name,
        district: p.district,
        latitude: p.latitude,
        longitude: p.longitude,
        date: params.date,
        categoryName: p.category_name ?? null,
        difficulty: p.difficulty ?? null,
        roadCondition: p.road_condition ?? null,
      })),
    }),
  });

  if (!response.ok) {
    throw new Error("Could not load weather forecast.");
  }

  const json = (await response.json()) as {
    forecasts?: PlaceWeatherForecast[];
  };

  for (const forecast of json.forecasts ?? []) {
    result.set(forecast.placeId, forecast);
    const place = missing.find((p) => p.id === forecast.placeId);
    if (place) {
      const key = `${place.id}:${place.latitude.toFixed(2)},${place.longitude.toFixed(2)}:${params.date}`;
      if (weatherClientCache.size >= MAX_WEATHER_CACHE) {
        const oldest = weatherClientCache.keys().next().value;
        if (oldest) weatherClientCache.delete(oldest);
      }
      weatherClientCache.set(key, forecast);
    }
  }

  return result;
}

/**
 * Scores how rain-safe / weather-resilient a candidate Plan-B destination is.
 * Higher score = safer alternative during rain or monsoon conditions.
 */
function scoreWeatherResilience(place: PlaceRecord): {
  score: number;
  tags: string[];
} {
  const cat = (place.category_name || "").toLowerCase();
  const diff = (place.difficulty || "").toLowerCase();
  const road = (place.road_condition || "").toLowerCase();
  const name = place.name.toLowerCase();

  let score = 50;
  const tags: string[] = [];

  if (
    cat.includes("temple") ||
    cat.includes("culture") ||
    cat.includes("ruin") ||
    cat.includes("food") ||
    cat.includes("village")
  ) {
    score += 30;
    tags.push("Sheltered / cultural stop");
  }

  if (diff.includes("easy") || diff.includes("light")) {
    score += 15;
    tags.push("Easy footing");
  } else if (diff.includes("hard") || diff.includes("challenging")) {
    score -= 25;
  }

  if (road.includes("paved") || road.includes("good") || road.includes("carpeted")) {
    score += 10;
    tags.push("Good road access");
  } else if (
    road.includes("unpaved") ||
    road.includes("rough") ||
    road.includes("4x4")
  ) {
    score -= 20;
  }

  if (cat.includes("waterfall") || name.includes("falls") || name.includes("ella")) {
    score -= 30;
  }
  if (cat.includes("mountain") || cat.includes("peak") || cat.includes("cave")) {
    score -= 18;
  }

  return { score: Math.min(100, Math.max(0, score)), tags };
}

/**
 * Ranks nearby destinations that are both close and safer in rainy/monsoon weather.
 * Excludes stops already present in the trip so swaps never duplicate stops.
 */
export function findRainSafePlanBAlternatives(
  targetPlace: PlaceRecord,
  allPlaces: PlaceRecord[],
  excludePlaceIds: string[],
  maxRadiusKm = 40,
  limit = 3
): PlanBAlternative[] {
  const excluded = new Set([targetPlace.id, ...excludePlaceIds]);

  const candidates = allPlaces
    .filter(
      (p) =>
        !excluded.has(p.id) &&
        Number.isFinite(p.latitude) &&
        Number.isFinite(p.longitude)
    )
    .map((place) => {
      const distanceKm = calculateHaversineDistance(
        targetPlace.latitude,
        targetPlace.longitude,
        place.latitude,
        place.longitude
      );
      const resilience = scoreWeatherResilience(place);
      const ratingBoost = (place.rating_avg ?? 4) * 3;
      const proximityScore = Math.max(0, 40 - distanceKm);
      const combined = resilience.score + proximityScore + ratingBoost;

      const reasonParts = [
        `${distanceKm.toFixed(1)} km away`,
        ...resilience.tags.slice(0, 2),
      ];

      return {
        place: { ...place, distance_km: distanceKm },
        distanceKm,
        shelterScore: resilience.score,
        combined,
        reason: reasonParts.join(" · "),
      };
    })
    .filter((c) => c.distanceKm <= maxRadiusKm)
    .sort((a, b) => b.combined - a.combined);

  return candidates.slice(0, limit).map(({ place, distanceKm, shelterScore, reason }) => ({
    place,
    distanceKm,
    shelterScore,
    reason,
  }));
}

