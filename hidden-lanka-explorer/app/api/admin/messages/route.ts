import { NextResponse } from "next/server";
import { createAdminContext } from "@/lib/auth/admin-gate";
import { createAdminDataClient } from "@/lib/supabase/admin-data";

export async function GET() {
  const { response } = await createAdminContext();
  if (response) return response;

  try {
    const { data, error } = await createAdminDataClient()
      .from("messages")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;

    return NextResponse.json(
      { messages: data ?? [] },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("ADMIN_LOAD_MESSAGES_ERROR", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to load messages." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  const { response } = await createAdminContext();
  if (response) return response;

  let body: { id?: unknown; is_read?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (
    !body ||
    typeof body !== "object" ||
    typeof body.id !== "string" ||
    typeof body.is_read !== "boolean"
  ) {
    return NextResponse.json(
      { error: "A message ID and read state are required." },
      { status: 400 },
    );
  }

  try {
    const { data, error } = await createAdminDataClient()
      .from("messages")
      .update({ is_read: body.is_read })
      .eq("id", body.id)
      .select("id")
      .maybeSingle();
    if (error) throw error;
    if (!data) return NextResponse.json({ error: "Message not found." }, { status: 404 });

    return NextResponse.json({ updated: data });
  } catch (error) {
    console.error("ADMIN_UPDATE_MESSAGE_ERROR", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to update message." },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  const { response } = await createAdminContext();
  if (response) return response;

  let body: { id?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || typeof body.id !== "string") {
    return NextResponse.json({ error: "A message ID is required." }, { status: 400 });
  }

  try {
    const { data, error } = await createAdminDataClient()
      .from("messages")
      .delete()
      .eq("id", body.id)
      .select("id")
      .maybeSingle();
    if (error) throw error;
    if (!data) return NextResponse.json({ error: "Message not found." }, { status: 404 });

    return NextResponse.json({ deleted: data });
  } catch (error) {
    console.error("ADMIN_DELETE_MESSAGE_ERROR", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to delete message." },
      { status: 500 },
    );
  }
}
