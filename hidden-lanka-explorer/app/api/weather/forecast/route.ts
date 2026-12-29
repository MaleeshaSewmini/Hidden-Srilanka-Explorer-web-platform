import { NextResponse } from "next/server";
import type {
  MonsoonZone,
  PlaceWeatherForecast,
  WeatherRiskLevel,
} from "@/lib/trip-planner/types";

export const runtime = "nodejs";

type WeatherRequestItem = {
  placeId: string;
  name: string;
  district?: string | null;
  latitude: number;
  longitude: number;
  date: string;
  categoryName?: string | null;
  difficulty?: string | null;
  roadCondition?: string | null;
};

type OpenMeteoDaily = {
  time?: string[];
  weather_code?: number[];
  temperature_2m_max?: number[];
  temperature_2m_min?: number[];
  precipitation_sum?: number[];
  precipitation_probability_max?: Array<number | null>;
  wind_speed_10m_max?: number[];
};

type CachedOpenMeteo = {
  daily: OpenMeteoDaily;
  expiresAt: number;
};

const FORECAST_CACHE_TTL_MS = 3 * 60 * 60 * 1000;
const openMeteoCache = new Map<string, CachedOpenMeteo>();

const SOUTHWEST_DISTRICTS = new Set([
  "colombo",
  "gampaha",
  "kalutara",
  "galle",
  "matara",
  "ratnapura",
  "kegalle",
]);

const HIGHLAND_DISTRICTS = new Set(["kandy", "matale", "nuwara eliya"]);

const NORTHEAST_DISTRICTS = new Set([
  "jaffna",
  "kilinochchi",
  "mullaitivu",
  "mannar",
  "vavuniya",
  "trincomalee",
  "batticaloa",
  "ampara",
  "anuradhapura",
  "polonnaruwa",
]);

function getSriLankaMonsoonZone(district?: string | null, lng = 80.5): MonsoonZone {
  const d = (district || "").trim().toLowerCase();
  if (HIGHLAND_DISTRICTS.has(d)) return "central_highlands";
  if (SOUTHWEST_DISTRICTS.has(d)) return "southwest_yala";
  if (NORTHEAST_DISTRICTS.has(d)) return "northeast_maha";
  if (d === "badulla" || d === "monaragala" || d === "hambantota") {
    return "uva_transition";
  }
  return lng >= 80.8 ? "northeast_maha" : "southwest_yala";
}

function getMonsoonSeasonAssessment(zone: MonsoonZone, month: number): {
  label: string;
  baseRisk: number;
  summary: string;
} {
  if (month >= 5 && month <= 9) {
    if (zone === "southwest_yala" || zone === "central_highlands") {
      return {
        label: "Southwest (Yala) Monsoon",
        baseRisk: 52,
        summary: "Active Southwest monsoon season in this region",
      };
    }
    return {
      label: "Dry East Coast Season",
      baseRisk: 14,
      summary: "Generally dry season outside the Southwest monsoon belt",
    };
  }

  if (month === 10 || month === 11) {
    return {
      label: "Inter-Monsoon Rain Peak",
      baseRisk: 56,
      summary: "Peak inter-monsoon period with widespread afternoon rain & thunder",
    };
  }

  if (month === 12 || month <= 2) {
    if (zone === "northeast_maha" || zone === "uva_transition") {
      return {
        label: "Northeast (Maha) Monsoon",
        baseRisk: 48,
        summary: "Active Northeast monsoon period in North/East/Uva",
      };
    }
    if (zone === "central_highlands") {
      return {
        label: "Maha Hill Mist & Showers",
        baseRisk: 28,
        summary: "Cool highland season with occasional eastern showers",
      };
    }
    return {
      label: "Dry Southwest Season",
      baseRisk: 12,
      summary: "Peak dry season for western and southern Sri Lanka",
    };
  }

  return {
    label: "First Inter-Monsoon",
    baseRisk: 24,
    summary: "Warm days with occasional evening convection showers",
  };
}

function describeWmoCode(code: number | null): string {
  if (code === null) return "Seasonal forecast";
  if (code === 0) return "Clear sky";
  if (code <= 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if (code === 45 || code === 48) return "Mist / hill fog";
  if (code >= 51 && code <= 57) return "Drizzle";
  if (code >= 61 && code <= 65) return code >= 65 ? "Heavy rain" : "Rain showers";
  if (code >= 80 && code <= 82) return code === 82 ? "Violent rain showers" : "Passing rain showers";
  if (code >= 95) return "Thunderstorm";
  return "Mixed weather";
}

function computeTerrainExposureBoost(item: WeatherRequestItem): {
  boost: number;
  hazards: string[];
} {
  const cat = (item.categoryName || "").toLowerCase();
  const diff = (item.difficulty || "").toLowerCase();
  const road = (item.roadCondition || "").toLowerCase();
  const name = item.name.toLowerCase();

  let boost = 0;
  const hazards: string[] = [];

  if (cat.includes("waterfall") || name.includes("falls") || name.includes("ella")) {
    boost += 18;
    hazards.push("slippery waterfall rocks & flash-runoff risk");
  }
  if (
    cat.includes("mountain") ||
    cat.includes("hike") ||
    cat.includes("cave") ||
    diff.includes("hard") ||
    diff.includes("challenging")
  ) {
    boost += 15;
    hazards.push("muddy trails, leeches & low visibility");
  }
  if (
    road.includes("unpaved") ||
    road.includes("gravel") ||
    road.includes("rough") ||
    road.includes("off-road") ||
    road.includes("4x4")
  ) {
    boost += 12;
    hazards.push("waterlogged unpaved access road");
  }
  if (cat.includes("temple") || cat.includes("culture") || cat.includes("ruins") || cat.includes("food")) {
    boost -= 8;
  }

  return { boost, hazards };
}

function scoreToRiskLevel(score: number): WeatherRiskLevel {
  if (score >= 76) return "severe";
  if (score >= 54) return "high";
  if (score >= 30) return "moderate";
  return "low";
}

async function fetchOpenMeteoDaily(
  lat: number,
  lng: number
): Promise<OpenMeteoDaily | null> {
  const cacheKey = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  const cached = openMeteoCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.daily;
  }

  try {
    const url = new URL("https://api.open-meteo.com/v1/forecast");
    url.searchParams.set("latitude", lat.toFixed(4));
    url.searchParams.set("longitude", lng.toFixed(4));
    url.searchParams.set(
      "daily",
      "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max"
    );
    url.searchParams.set("timezone", "Asia/Colombo");
    url.searchParams.set("forecast_days", "16");

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(url.toString(), { signal: controller.signal });
    clearTimeout(timeout);

    if (!res.ok) return null;
    const json = (await res.json()) as { daily?: OpenMeteoDaily };
    if (!json.daily?.time) return null;

    if (openMeteoCache.size >= 300) {
      const oldest = openMeteoCache.keys().next().value;
      if (oldest) openMeteoCache.delete(oldest);
    }
    openMeteoCache.set(cacheKey, {
      daily: json.daily,
      expiresAt: Date.now() + FORECAST_CACHE_TTL_MS,
    });
    return json.daily;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  let body: { items?: WeatherRequestItem[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const rawItems = Array.isArray(body.items) ? body.items : [];
  const items = rawItems
    .map((item) => ({
      ...item,
      latitude: Number(item?.latitude),
      longitude: Number(item?.longitude),
    }))
    .filter(
      (item) =>
        item &&
        typeof item.placeId === "string" &&
        typeof item.name === "string" &&
        typeof item.date === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(item.date) &&
        Number.isFinite(item.latitude) &&
        Number.isFinite(item.longitude)
    )
    .slice(0, 20);

  if (items.length === 0) {
    return NextResponse.json({ forecasts: [] });
  }

  const uniqueCoords = new Map<string, { lat: number; lng: number }>();
  for (const item of items) {
    const key = `${item.latitude.toFixed(2)},${item.longitude.toFixed(2)}`;
    if (!uniqueCoords.has(key)) {
      uniqueCoords.set(key, { lat: item.latitude, lng: item.longitude });
    }
  }

  const dailyByCoordKey = new Map<string, OpenMeteoDaily | null>();
  await Promise.all(
    Array.from(uniqueCoords.entries()).map(async ([key, coords]) => {
      const daily = await fetchOpenMeteoDaily(coords.lat, coords.lng);
      dailyByCoordKey.set(key, daily);
    })
  );

  const forecasts: PlaceWeatherForecast[] = items.map((item) => {
    const coordKey = `${item.latitude.toFixed(2)},${item.longitude.toFixed(2)}`;
    const daily = dailyByCoordKey.get(coordKey) ?? null;
    const zone = getSriLankaMonsoonZone(item.district, item.longitude);
    const month = Number(item.date.slice(5, 7)) || new Date().getMonth() + 1;
    const monsoon = getMonsoonSeasonAssessment(zone, month);
    const exposure = computeTerrainExposureBoost(item);

    const idx = daily?.time ? daily.time.indexOf(item.date) : -1;

    if (daily && idx !== -1) {
      const weatherCode = daily.weather_code?.[idx] ?? null;
      const tempMaxC = daily.temperature_2m_max?.[idx] ?? null;
      const tempMinC = daily.temperature_2m_min?.[idx] ?? null;
      const precipMm = daily.precipitation_sum?.[idx] ?? 0;
      const precipProb = daily.precipitation_probability_max?.[idx] ?? null;
      const windMaxKmh = daily.wind_speed_10m_max?.[idx] ?? null;

      let rainScore = 0;
      if (precipMm >= 25) rainScore += 58;
      else if (precipMm >= 12) rainScore += 45;
      else if (precipMm >= 4) rainScore += 30;
      else if (precipMm >= 1) rainScore += 16;

      if (precipProb !== null) {
        if (precipProb >= 75) rainScore += 24;
        else if (precipProb >= 55) rainScore += 16;
        else if (precipProb >= 35) rainScore += 8;
      }

      if (weatherCode !== null) {
        if (weatherCode >= 95) rainScore += 20;
        else if (weatherCode >= 63 || weatherCode === 81 || weatherCode === 82) {
          rainScore += 12;
        }
      }

      if (windMaxKmh !== null && windMaxKmh >= 40) {
        rainScore += 10;
      }

      const hasRainSignal =
        precipMm >= 2 || (precipProb !== null && precipProb >= 45) || (weatherCode ?? 0) >= 51;
      const combinedScore = Math.min(
        100,
        Math.max(
          0,
          Math.round(
            rainScore +
              monsoon.baseRisk * 0.2 +
              (hasRainSignal ? exposure.boost : Math.min(0, exposure.boost))
          )
        )
      );

      const riskLevel = scoreToRiskLevel(combinedScore);
      const shouldTriggerPlanB = riskLevel === "high" || riskLevel === "severe";
      const conditionLabel = describeWmoCode(weatherCode);

      const advisoryParts: string[] = [];
      if (shouldTriggerPlanB) {
        advisoryParts.push(
          `${conditionLabel} (${precipMm.toFixed(1)} mm${
            precipProb !== null ? `, ${precipProb}% chance` : ""
          })`
        );
        if (exposure.hazards.length > 0) {
          advisoryParts.push(exposure.hazards.join(" & "));
        }
      } else if (riskLevel === "moderate") {
        advisoryParts.push(
          `Possible showers (${precipMm.toFixed(1)} mm${
            precipProb !== null ? `, ${precipProb}% chance` : ""
          }); keep rain gear handy.`
        );
      } else {
        advisoryParts.push(`Favorable forecast (${conditionLabel.toLowerCase()}).`);
      }

      return {
        placeId: item.placeId,
        date: item.date,
        source: "open_meteo_live",
        monsoonZone: zone,
        monsoonLabel: monsoon.label,
        weatherCode,
        conditionLabel,
        tempMinC: tempMinC !== null ? Math.round(tempMinC) : null,
        tempMaxC: tempMaxC !== null ? Math.round(tempMaxC) : null,
        precipitationMm: Math.round(precipMm * 10) / 10,
        precipitationProbability: precipProb,
        windMaxKmh: windMaxKmh !== null ? Math.round(windMaxKmh) : null,
        riskLevel,
        riskScore: combinedScore,
        shouldTriggerPlanB,
        advisory: advisoryParts.join(" — "),
      };
    }

    const seasonalScore = Math.min(
      95,
      Math.max(5, Math.round(monsoon.baseRisk + (monsoon.baseRisk >= 45 ? exposure.boost : 0)))
    );
    const riskLevel = scoreToRiskLevel(seasonalScore);
    const shouldTriggerPlanB = riskLevel === "high" || riskLevel === "severe";

    return {
      placeId: item.placeId,
      date: item.date,
      source: "monsoon_climatology",
      monsoonZone: zone,
      monsoonLabel: monsoon.label,
      weatherCode: null,
      conditionLabel: monsoon.label,
      tempMinC: null,
      tempMaxC: null,
      precipitationMm: null,
      precipitationProbability: null,
      windMaxKmh: null,
      riskLevel,
      riskScore: seasonalScore,
      shouldTriggerPlanB,
      advisory: shouldTriggerPlanB
        ? `${monsoon.summary}${
            exposure.hazards.length > 0 ? ` (${exposure.hazards.join(", ")})` : ""
          }. Plan-B backup recommended.`
        : `${monsoon.summary}.`,
    };
  });

  return NextResponse.json({ forecasts });
}

