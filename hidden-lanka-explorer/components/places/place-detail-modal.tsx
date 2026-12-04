"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import {
  X,
  MapPin,
  Navigation,
  Star,
  Heart,
  Bookmark,
  BadgeCheck,
  TriangleAlert,
  ShieldCheck,
  Lightbulb,
} from "lucide-react";

export type PlaceDetail = {
  id: string;
  name: string;
  slug?: string | null;
  category?: string | null;
  district?: string | null;
  nearest_town?: string | null;
  address?: string | null;
  image?: string | null;
  hero_image_url?: string | null;
  image_url?: string | null;
  short_description?: string | null;
  description?: string | null;
  hidden_tips?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  difficulty?: string | null;
  season?: string | null;
  best_season?: string | null;
  best_time?: string | null;
  visit_duration?: string | null;
  entrance_fee?: string | null;
  opening_hours?: string | null;
  distance?: string | null;
  distance_from_colombo?: number | null;
  accessibility?: string | null;
  transport?: string[] | string | null;
  road_condition?: string | null;
  activities?: string[] | string | null;
  safety_level?: string | null;
  safety_tips?: string | null;
  warnings?: string | null;
  is_verified?: boolean | null;
  rating?: number | null;
  reviews?: number | null;
  likes?: number | null;
  rating_avg?: number | null;
  rating_count?: number | null;
  like_count?: number | null;
  created_at?: string | null;
};

type PlaceDetailModalProps = {
  place: PlaceDetail | null;
  isOpen: boolean;
  onClose: () => void;
  onLike?: () => void;
  onTripToggle?: () => void;
  isLiked?: boolean;
  inTrip?: boolean;
};

function formatList(value: unknown): string[] {
  if (!value) return [];
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (typeof value === "string") {
    return value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [String(value)];
}

/** Splits multi-line text into clean bullet items (strips "-", "•", "*", "1." prefixes) */
function toBullets(value?: string | null): string[] {
  if (!value) return [];
  return value
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-•*]|\d+[.)])\s*/, "").trim())
    .filter(Boolean);
}

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5 marker:text-black">
      {items.map((item, i) => (
        <li key={i} className="pl-1">
          {item}
        </li>
      ))}
    </ul>
  );
}

/** One label + value pair used in the facts list */
function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="py-3 sm:px-4 sm:first:pl-0">
      <dt className="text-base text-neutral-900">{label}</dt>
      <dd className="mt-0.5 text-base font-semibold text-black">{value}</dd>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h3 className="text-lg font-bold text-black">{title}</h3>
      <div className="mt-2">{children}</div>
    </section>
  );
}

export default function PlaceDetailModal({
  place,
  isOpen,
  onClose,
  onLike,
  onTripToggle,
  isLiked = false,
  inTrip = false,
}: PlaceDetailModalProps) {
  const closeRef = useRef<HTMLButtonElement>(null);

  // Escape to close, lock page scroll, move focus into the dialog
  useEffect(() => {
    if (!isOpen) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    closeRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [isOpen, onClose]);

  if (!isOpen || !place) return null;

  const rawImage = place.hero_image_url || place.image_url || place.image || null;
  const hasImage = typeof rawImage === "string" && rawImage.trim().length > 0;

  const rating = place.rating ?? place.rating_avg ?? null;
  const reviewCount = place.reviews ?? place.rating_count ?? 0;

  const hasCoords = place.latitude != null && place.longitude != null;
  const googleMapsUrl = hasCoords
    ? `https://www.google.com/maps?q=${place.latitude},${place.longitude}`
    : null;

  const locationLine = [
    place.nearest_town,
    place.district ? `${place.district} District` : null,
    place.distance_from_colombo
      ? `${place.distance_from_colombo} km from Colombo`
      : place.distance,
  ]
    .filter(Boolean)
    .join(", ");

  const activities = formatList(place.activities);
  const transport = formatList(place.transport);

  const facts = [
    { label: "Best Season", value: place.best_season || place.season || "Year-round" },
    { label: "Best time of day", value: place.best_time || "Morning or afternoon" },
    { label: "Time needed", value: place.visit_duration || "1 to 3 hours" },
    { label: "Road", value: place.road_condition || "Accessible" },
  ];

  const hasSafety = place.safety_level || place.safety_tips || place.warnings;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-place-title"
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6"
    >
      <div
        className="fixed inset-0 bg-black/60"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:max-h-[90vh] sm:rounded-2xl">
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-3 z-20 flex h-11 w-11 items-center justify-center rounded-full bg-white text-black shadow-md hover:bg-neutral-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-green-700"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="overflow-y-auto">
          {/* Photo (only if one was uploaded) */}
          {hasImage && (
            <div className="relative aspect-[16/9] w-full max-h-[340px] bg-neutral-200">
              <Image
                src={rawImage!}
                alt={place.name}
                fill
                priority
                unoptimized
                className="object-cover"
              />
            </div>
          )}

          <div className="px-5 pb-8 pt-6 sm:px-8">
            {/* Title block */}
            <div className={hasImage ? "" : "pr-12"}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-green-100 px-2.5 py-1 text-sm font-semibold text-black">
                  {place.category || "Hidden gem"}
                </span>
                {place.is_verified && (
                  <span className="inline-flex items-center gap-1 text-sm font-semibold text-black">
                    <BadgeCheck size={18} className="text-green-700" />
                    Verified
                  </span>
                )}
              </div>

              <h2
                id="modal-place-title"
                className="mt-3 text-3xl font-bold leading-tight text-black sm:text-4xl"
              >
                {place.name}
              </h2>

              {locationLine && (
                <p className="mt-2 flex items-start gap-1.5 text-base text-black">
                  <MapPin size={18} className="mt-0.5 shrink-0 text-green-700" />
                  {locationLine}
                </p>
              )}

              {(rating || place.difficulty) && (
                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-base text-black">
                  {rating ? (
                    <span className="inline-flex items-center gap-1.5">
                      <Star size={18} className="fill-amber-400 text-amber-500" />
                      <strong>{rating}</strong>
                      <span>({reviewCount} reviews)</span>
                    </span>
                  ) : null}
                  {place.difficulty && (
                    <span>
                      Difficulty: <strong>{place.difficulty}</strong>
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Quick facts: one panel, divided, not four separate boxes */}
            <dl className="mt-6 grid grid-cols-2 divide-neutral-300 rounded-xl bg-neutral-100 px-4 sm:grid-cols-4 sm:divide-x sm:px-4">
              {facts.map((f) => (
                <Fact key={f.label} label={f.label} value={f.value} />
              ))}
            </dl>

            <div className="mt-8 space-y-8">
              <Section title="About this place">
                <p className="whitespace-pre-line text-base leading-7 text-black">
                  {place.description ||
                    place.short_description ||
                    "A quiet, lesser-known place in Sri Lanka with natural beauty and local heritage."}
                </p>
              </Section>

              {place.hidden_tips && (
                <div className="flex gap-3 rounded-xl border-l-4 border-green-700 bg-green-50 p-4">
                  <Lightbulb size={22} className="mt-0.5 shrink-0 text-green-800" />
                  <div>
                    <h3 className="text-base font-bold text-black">Local Tip</h3>
                    <div className="mt-2 text-base leading-7 text-black">
                      <BulletList items={toBullets(place.hidden_tips)} />
                    </div>
                  </div>
                </div>
              )}

              {(place.entrance_fee || place.opening_hours) && (
                <Section title="Visiting">
                  <dl className="grid gap-3 text-base text-black sm:grid-cols-2">
                    {place.entrance_fee && (
                      <div>
                        <dt className="text-sm text-neutral-700">Entrance Fee</dt>
                        <dd className="font-semibold">{place.entrance_fee}</dd>
                      </div>
                    )}
                    {place.opening_hours && (
                      <div>
                        <dt className="text-base text-neutral-700">Opening Hours</dt>
                        <dd className="font-semibold">{place.opening_hours}</dd>
                      </div>
                    )}
                  </dl>
                </Section>
              )}

              {(place.address || hasCoords || place.accessibility) && (
                <Section title="Getting there">
                  <dl className="grid gap-x-6 gap-y-3 text-base text-black sm:grid-cols-2">
                    {place.address && (
                      <div>
                        <dt className="text-base text-neutral-700">Address</dt>
                        <dd className="font-semibold">{place.address}</dd>
                      </div>
                    )}
                    {place.nearest_town && (
                      <div>
                        <dt className="text-base text-neutral-700">Nearest Town</dt>
                        <dd className="font-semibold">{place.nearest_town}</dd>
                      </div>
                    )}
                    {hasCoords && (
                      <div>
                        <dt className="text-base text-neutral-700">Coordinates</dt>
                        <dd className="font-semibold">
                          {place.latitude!.toFixed(5)}, {place.longitude!.toFixed(5)}
                        </dd>
                      </div>
                    )}
                    {place.accessibility && (
                      <div>
                        <dt className="text-base text-neutral-700">Accessibility</dt>
                        <dd className="font-semibold">{place.accessibility}</dd>
                      </div>
                    )}
                  </dl>

                  {transport.length > 0 && (
                    <p className="mt-3 text-base text-black">
                      <span className="text-neutral-700">Suitable Transport: </span>
                      <strong>{transport.join(", ")}</strong>
                    </p>
                  )}
                </Section>
              )}

              {activities.length > 0 && (
                <Section title="Things to do">
                  <ul className="flex flex-wrap gap-2">
                    {activities.map((activity) => (
                      <li
                        key={activity}
                        className="rounded-full border border-neutral-400 px-3 py-1 text-base text-black"
                      >
                        {activity}
                      </li>
                    ))}
                  </ul>
                </Section>
              )}

              {hasSafety && (
                <Section title="Safety">
                  <div className="space-y-3 text-base leading-7 text-black">
                    {place.safety_level && (
                      <p className="flex items-start gap-2">
                        <ShieldCheck
                          size={20}
                          className="mt-1 shrink-0 text-green-700"
                        />
                        <span>
                          Safety level: <strong>{place.safety_level}</strong>
                        </span>
                      </p>
                    )}
                    {place.safety_tips && (
                      <p className="whitespace-pre-line">{place.safety_tips}</p>
                    )}
                    {place.warnings && (
                      <div className="flex items-start gap-2 rounded-xl border-l-4 border-amber-500 bg-amber-30 p-4">
                        <TriangleAlert
                          size={20}
                          className="mt-1 shrink-0 text-amber-700"
                        />
                        <div>
                          <strong>Warning</strong>
                          <div className="mt-1.5">
                            <BulletList items={toBullets(place.warnings)} />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </Section>
              )}
            </div>
          </div>
        </div>

        {/* Action bar stays visible while the content scrolls */}
        {(onLike || onTripToggle || googleMapsUrl) && (
          <div className="flex flex-wrap items-center gap-2 border-t border-neutral-300 bg-white px-5 py-3 sm:px-8">
            {onTripToggle && (
              <button
                type="button"
                onClick={onTripToggle}
                aria-pressed={inTrip}
                className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-base font-semibold focus:outline-none focus-visible:ring-4 focus-visible:ring-green-700/50 ${
                  inTrip
                    ? "bg-green-800 text-white hover:bg-green-900"
                    : "bg-green-700 text-white hover:bg-green-900"
                }`}
              >
                <Bookmark size={18} fill={inTrip ? "currentColor" : "none"} />
                {inTrip ? "Saved to trip" : "Save to trip"}
              </button>
            )}

            {onLike && (
              <button
                type="button"
                onClick={onLike}
                aria-pressed={isLiked}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-neutral-400 px-4 text-base font-semibold text-black hover:bg-neutral-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-green-700/50"
              >
                <Heart
                  size={18}
                  className={isLiked ? "text-rose-600" : ""}
                  fill={isLiked ? "currentColor" : "none"}
                />
                {isLiked ? "Liked" : "Like"}
              </button>
            )}

            {googleMapsUrl && (
              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-neutral-400 px-4 text-base font-semibold text-black hover:bg-neutral-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-green-700/50 sm:ml-auto"
              >
                <Navigation size={18} />
                Open in Google Maps
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}