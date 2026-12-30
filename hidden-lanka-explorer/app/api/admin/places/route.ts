import { NextResponse } from "next/server";
import { createAdminContext } from "@/lib/auth/admin-gate";
import { createAdminDataClient } from "@/lib/supabase/admin-data";

export async function GET() {
  const { response } = await createAdminContext();
  if (response) return response;

  try {
    const supabase = createAdminDataClient();
    const { data: places, error } = await supabase
      .from("places")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;

    const submitterIds = Array.from(
      new Set(
        (places ?? [])
          .map((place) => place.created_by)
          .filter((id): id is string => typeof id === "string" && id.length > 0),
      ),
    );

    let submitters: unknown[] = [];
    if (submitterIds.length > 0) {
      const { data, error: profileError } = await supabase
        .from("profiles")
        .select("id, username, display_name, avatar_url, bio, district, travel_style, experience_level, website_url")
        .in("id", submitterIds);
      if (profileError) throw profileError;
      submitters = data ?? [];
    }

    return NextResponse.json(
      { places: places ?? [], submitters },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("ADMIN_LOAD_PLACES_ERROR", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to load place submissions." },
      { status: 500 },
    );
  }
}
