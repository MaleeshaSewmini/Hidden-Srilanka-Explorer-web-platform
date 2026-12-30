import { NextResponse } from "next/server";
import { createAdminDataClient } from "@/lib/supabase/admin-data";

export async function GET() {
  try {
    const { count, error } = await createAdminDataClient()
      .from("profiles")
      .select("id", { count: "exact", head: true });

    if (error) throw error;
    if (count === null) throw new Error("The explorer count was not returned.");

    return NextResponse.json(
      { count },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("LOAD_EXPLORER_COUNT_ERROR", error);
    return NextResponse.json(
      { error: "Unable to load the explorer count." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
