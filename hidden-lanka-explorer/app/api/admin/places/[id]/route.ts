import { NextResponse } from "next/server";
import { createAdminContext } from "@/lib/auth/admin-gate";
import { createAdminDataClient } from "@/lib/supabase/admin-data";
import {
  DEFAULT_DUPLICATE_RADIUS_METERS,
  findNearbyPlaceDuplicates,
  validateSriLankaCoordinates,
} from "@/lib/geo/sri-lanka-boundary";

export const runtime = "nodejs";

function toNullableText(value: unknown, maxLength = 5000): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLength) : null;
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: placeId } = await context.params;
  if (!placeId) {
    return NextResponse.json({ error: "Missing place ID." }, { status: 400 });
  }

  const { response } = await createAdminContext();
  if (response) return response;

  let body: {
    action?: "status" | "edit";
    status?: "approved" | "rejected";
    confirmDuplicates?: boolean;
    duplicateRadiusMeters?: unknown;
    payload?: Record<string, unknown>;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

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

  const parsedRadius = Number(body.duplicateRadiusMeters);
  const duplicateRadiusMeters =
    Number.isFinite(parsedRadius) && parsedRadius >= 10 && parsedRadius <= 5000
      ? Math.round(parsedRadius)
      : DEFAULT_DUPLICATE_RADIUS_METERS;

  if (body.action === "status") {
    if (body.status !== "approved" && body.status !== "rejected") {
      return NextResponse.json({ error: "Invalid review status." }, { status: 400 });
    }

    if (body.status === "approved") {
      const { data: existing, error: fetchError } = await supabase
        .from("places")
        .select("id, latitude, longitude")
        .eq("id", placeId)
        .maybeSingle();

      if (fetchError || !existing) {
        return NextResponse.json({ error: "Place not found." }, { status: 404 });
      }

      const coordCheck = validateSriLankaCoordinates(
        existing.latitude,
        existing.longitude
      );
      if (!coordCheck.valid) {
        return NextResponse.json(
          {
            error: `Cannot approve: ${coordCheck.error}`,
            code: coordCheck.code,
          },
          { status: 422 }
        );
      }

      const duplicates = await findNearbyPlaceDuplicates(supabase, {
        latitude: coordCheck.latitude,
        longitude: coordCheck.longitude,
        radiusMeters: duplicateRadiusMeters,
        excludePlaceId: placeId,
      });

      if (duplicates.length > 0 && body.confirmDuplicates !== true) {
        return NextResponse.json(
          {
            error: `Found ${duplicates.length} nearby place(s) within ${duplicateRadiusMeters} m. Review duplicates before approving.`,
            code: "DUPLICATE_DETECTED",
            duplicates,
            duplicateRadiusMeters,
          },
          { status: 409 }
        );
      }
    }

    const { data, error } = await supabase
      .from("places")
      .update({
        status: body.status,
        is_verified: body.status === "approved",
      })
      .eq("id", placeId)
      .select("id")
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: error.message || "Status update failed." },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "No place was updated. Check that you have review access." },
        { status: 403 }
      );
    }

    return NextResponse.json({ updated: data });
  }

  if (body.action === "edit" && body.payload) {
    const p = body.payload;
    const name = toNullableText(p.name, 200);
    const slug = toNullableText(p.slug, 240);
    const district = toNullableText(p.district, 100);
    const categoryId = toNullableText(p.category_id, 100);
    const description = toNullableText(p.description, 10000);

    if (!name || !slug || !district || !categoryId || !description) {
      return NextResponse.json(
        { error: "Place name, slug, district, category, and full description are required." },
        { status: 400 }
      );
    }

    let validatedLat: number | null = null;
    let validatedLng: number | null = null;
    const hasLat = p.latitude !== null && p.latitude !== undefined && String(p.latitude).trim() !== "";
    const hasLng = p.longitude !== null && p.longitude !== undefined && String(p.longitude).trim() !== "";

    if (hasLat || hasLng) {
      const coordCheck = validateSriLankaCoordinates(p.latitude, p.longitude);
      if (!coordCheck.valid) {
        return NextResponse.json(
          { error: coordCheck.error, code: coordCheck.code },
          { status: 422 }
        );
      }
      validatedLat = coordCheck.latitude;
      validatedLng = coordCheck.longitude;
    }

    let distanceFromColombo: number | null = null;
    const rawDist = p.distance_from_colombo;
    if (rawDist !== null && rawDist !== undefined && String(rawDist).trim() !== "") {
      const parsed = Number(rawDist);
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1000) {
        return NextResponse.json(
          { error: "Distance from Colombo must be between 0 and 1000 km." },
          { status: 400 }
        );
      }
      distanceFromColombo = parsed;
    }

    const activities = Array.isArray(p.activities)
      ? p.activities
          .filter((a): a is string => typeof a === "string" && a.trim().length > 0)
          .map((a) => a.trim())
      : typeof p.activities === "string"
      ? p.activities
          .split(",")
          .map((a) => a.trim())
          .filter(Boolean)
      : [];

    const { data, error } = await supabase
      .from("places")
      .update({
        name,
        slug,
        district,
        category_id: categoryId,
        nearest_town: toNullableText(p.nearest_town, 160),
        address: toNullableText(p.address, 400),
        short_description: toNullableText(p.short_description, 500),
        description,
        latitude: validatedLat,
        longitude: validatedLng,
        difficulty: toNullableText(p.difficulty, 60),
        best_season: toNullableText(p.best_season, 160),
        best_time: toNullableText(p.best_time, 160),
        visit_duration: toNullableText(p.visit_duration, 160),
        entrance_fee: toNullableText(p.entrance_fee, 160),
        opening_hours: toNullableText(p.opening_hours, 160),
        distance_from_colombo: distanceFromColombo,
        accessibility: toNullableText(p.accessibility, 300),
        transport: toNullableText(p.transport, 300),
        road_condition: toNullableText(p.road_condition, 160),
        activities,
        safety_level: toNullableText(p.safety_level, 60),
        safety_tips: toNullableText(p.safety_tips, 2000),
        warnings: toNullableText(p.warnings, 2000),
        hero_image_url: toNullableText(p.hero_image_url, 1000),
        hidden_tips: toNullableText(p.hidden_tips, 2000),
      })
      .eq("id", placeId)
      .select("id")
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: error.message || "Unable to save place changes." },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "No place was updated. Check that you have edit permissions." },
        { status: 403 }
      );
    }

    return NextResponse.json({ updated: data });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}

