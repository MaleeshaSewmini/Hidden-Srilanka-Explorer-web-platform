import { NextResponse } from "next/server";
import { createAdminContext } from "@/lib/auth/admin-gate";
import { createAdminDataClient } from "@/lib/supabase/admin-data";

function getErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error) return error.message;
  if (!error || typeof error !== "object") return fallback;

  const code = "code" in error && typeof error.code === "string"
    ? error.code
    : undefined;
  if (code === "PGRST205" || code === "42P01") {
    return "The messages table is missing in Supabase. Apply migration 020_dashboard_messages.sql and reload the schema.";
  }

  const message = "message" in error && typeof error.message === "string"
    ? error.message
    : "";
  const details = "details" in error && typeof error.details === "string"
    ? error.details
    : "";
  const hint = "hint" in error && typeof error.hint === "string"
    ? error.hint
    : "";
  return [message, details, hint].filter(Boolean).join(" ") || fallback;
}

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
    const message = getErrorMessage(error, "Unable to load messages.");
    console.error("ADMIN_LOAD_MESSAGES_ERROR", { message, error });
    return NextResponse.json(
      { error: message },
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
    const message = getErrorMessage(error, "Unable to update message.");
    console.error("ADMIN_UPDATE_MESSAGE_ERROR", { message, error });
    return NextResponse.json(
      { error: message },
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
    const message = getErrorMessage(error, "Unable to delete message.");
    console.error("ADMIN_DELETE_MESSAGE_ERROR", { message, error });
    return NextResponse.json(
      { error: message },
      { status: 500 },
    );
  }
}
