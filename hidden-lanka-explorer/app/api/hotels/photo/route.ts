import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const photoName = searchParams.get("name");
  const photoRef = searchParams.get("ref");

  const apiKey =
    process.env.GOOGLE_PLACES_API_KEY ||
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ||
    "";

  if (!apiKey) {
    return new NextResponse("Missing API key", { status: 404 });
  }

  const referer =
    request.headers.get("origin") ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "http://localhost:3000/";

  let targetUrl: string | null = null;

  if (photoName && /^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/.test(photoName)) {
    targetUrl = `https://places.googleapis.com/v1/${photoName}/media?maxWidthPx=600&key=${encodeURIComponent(
      apiKey
    )}`;
  } else if (photoRef && /^[A-Za-z0-9_-]+$/.test(photoRef)) {
    targetUrl = `https://maps.googleapis.com/maps/api/place/photo?maxwidth=600&photo_reference=${encodeURIComponent(
      photoRef
    )}&key=${encodeURIComponent(apiKey)}`;
  }

  if (!targetUrl) {
    return new NextResponse("Invalid photo identifier", { status: 400 });
  }

  try {
    const res = await fetch(targetUrl, {
      headers: { Referer: referer },
    });
    if (!res.ok) {
      return new NextResponse("Photo unavailable", { status: res.status });
    }

    const contentType = res.headers.get("content-type") || "image/jpeg";
    const buffer = await res.arrayBuffer();

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch {
    return new NextResponse("Photo fetch failed", { status: 502 });
  }
}

