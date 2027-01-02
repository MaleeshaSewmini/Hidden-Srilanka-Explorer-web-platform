import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  DEFAULT_DUPLICATE_RADIUS_METERS,
  findNearbyPlaceDuplicates,
  validateSriLankaCoordinates,
} from "@/lib/geo/sri-lanka-boundary";

export const runtime = "nodejs";

function asNullableText(value: unknown, maxLength = 5000): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLength) : null;
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const name = asNullableText(body.name, 200);
  const slug = asNullableText(body.slug, 240);
  const categoryId = asNullableText(body.category_id, 100);
  const district = asNullableText(body.district, 100);
  const description = asNullableText(body.description, 10000);

  if (!name || !slug || !categoryId || !district || !description) {
    return NextResponse.json(
      { error: "Name, slug, category, district, and description are required." },
      { status: 400 }
    );
  }

  // Server-side coordinate manipulation protection & Sri Lanka polygon boundary validation
  const coordCheck = validateSriLankaCoordinates(body.latitude, body.longitude);
  if (!coordCheck.valid) {
    return NextResponse.json({ error: coordCheck.error }, { status: 422 });
  }

  const distanceRaw = body.distance_from_colombo;
  let distanceFromColombo: number | null = null;
  if (distanceRaw !== null && distanceRaw !== undefined && distanceRaw !== "") {
    const parsed = Number(distanceRaw);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1000) {
      return NextResponse.json(
        { error: "Distance from Colombo must be a valid number between 0 and 1000 km." },
        { status: 400 }
      );
    }
    distanceFromColombo = parsed;
  }

  const supabase = await createClient();

  // Duplicate detection within configurable radius (default 100 m)
  const duplicates = await findNearbyPlaceDuplicates(supabase, {
    latitude: coordCheck.latitude,
    longitude: coordCheck.longitude,
    radiusMeters: DEFAULT_DUPLICATE_RADIUS_METERS,
  });

  if (duplicates.length > 0) {
    const closest = duplicates[0];
    return NextResponse.json(
      {
        error: `A place already exists nearby ("${closest.name}", ${closest.distanceMeters} m away). Duplicate submissions within ${DEFAULT_DUPLICATE_RADIUS_METERS} m are blocked.`,
        duplicates,
      },
      { status: 409 }
    );
  }

  const {
  data: { user },
  error: authError,
} = await supabase.auth.getUser();

if (authError || !user) {
  return NextResponse.json(
    { error: "Unauthorized. Please sign in to submit a place." },
    { status: 401 }
  );
}

  const activities = Array.isArray(body.activities)
    ? body.activities
        .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
        .map((item) => item.trim())
        .slice(0, 30)
    : [];

  // Force moderation defaults on the server so clients cannot self-approve
  const placeRow = {
    category_id: categoryId,
    slug,
    name,
    district,
    nearest_town: asNullableText(body.nearest_town, 160),
    address: asNullableText(body.address, 400),
    short_description: asNullableText(body.short_description, 500),
    description,
    latitude: coordCheck.latitude,
    longitude: coordCheck.longitude,
    difficulty: asNullableText(body.difficulty, 60) || "Moderate",
    best_season: asNullableText(body.best_season, 160),
    best_time: asNullableText(body.best_time, 160),
    visit_duration: asNullableText(body.visit_duration, 160),
    entrance_fee: asNullableText(body.entrance_fee, 160),
    opening_hours: asNullableText(body.opening_hours, 160),
    distance_from_colombo: distanceFromColombo,
    accessibility: asNullableText(body.accessibility, 300),
    transport: asNullableText(body.transport, 300),
    road_condition: asNullableText(body.road_condition, 160),
    activities,
    safety_level: asNullableText(body.safety_level, 60) || "Moderate",
    safety_tips: asNullableText(body.safety_tips, 2000),
    warnings: asNullableText(body.warnings, 2000),
    hero_image_url: asNullableText(body.hero_image_url, 1000),
    hidden_tips: asNullableText(body.hidden_tips, 2000),
    created_by: user?.id ?? null,
    status: "pending",
    is_verified: false,
    view_count: 0,
    like_count: 0,
    rating_avg: 0,
    rating_count: 0,
  };

  const { data, error } = await supabase
    .from("places")
    .insert(placeRow)
    .select("id, slug, status")
    .maybeSingle();

  if (error) {
    console.error("SERVER_PLACE_SUBMIT_ERROR:", error.code, error.message);
    return NextResponse.json(
      { error: error.message || "Failed to save place submission." },
      { status: 500 }
    );
  }

  return NextResponse.json({ place: data }, { status: 201 });
}

