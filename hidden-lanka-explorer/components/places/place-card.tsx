"use client";

import Image from "next/image";
import { Heart, MapPin, Plus, Check, Star } from "lucide-react";
import { useState } from "react";

import { useTrip } from "@/lib/trip-context";
import PlaceDetailModal, { PlaceDetail } from "@/components/places/place-detail-modal";

const CATEGORY_EMOJIS: Record<string, string> = {
  nature: "🌿",
  temples: "🛕",
  beaches: "🏝️",
  wildlife: "🐘",
  waterfalls: "💧",
  ruins: "🏛️",
  villages: "🏡",
  caves: "⛰️",
};

export type PlaceCardProps = {
  place: PlaceDetail & {
    image?: string | null;
    rating?: number | null;
    reviews?: number | null;
    likes?: number | null;
    distance?: string | null;
  };
};

export default function PlaceCard({ place }: PlaceCardProps) {
  const {
    placeIds,
    addPlace,
    removePlace,
    isPlaceLiked,
    toggleLike: togglePlaceLike,
  } = useTrip();

  const [showModal, setShowModal] = useState(false);

  const inTrip = placeIds.includes(place.id);
  const liked = isPlaceLiked(place.id);
  const likes = place.likes ?? place.like_count ?? 0;
  const [likeDelta, setLikeDelta] = useState(0);
  const [likePending, setLikePending] = useState(false);
  const [likeError, setLikeError] = useState<string | null>(null);
  const reviews = place.reviews ?? place.rating_count ?? 0;
  const rating = place.rating ?? place.rating_avg;
  const likeCount = Math.max(0, likes + likeDelta);

  async function updateLike() {
    if (likePending) return;

    const wasLiked = liked;
    setLikePending(true);
    setLikeError(null);
    setLikeDelta((delta) => delta + (wasLiked ? -1 : 1));

    try {
      await togglePlaceLike(place.id);
    } catch (error) {
      const failure =
        typeof error === "object" && error !== null
          ? (error as {
              code?: unknown;
              details?: unknown;
              hint?: unknown;
              message?: unknown;
            })
          : null;
      console.error("Failed to update place like:", {
        code: failure?.code,
        details: failure?.details,
        hint: failure?.hint,
        message:
          error instanceof Error
            ? error.message
            : failure?.message ?? String(error),
      });
      setLikeDelta((delta) => delta + (wasLiked ? 1 : -1));
      setLikeError("Like could not be saved.");
    } finally {
      setLikePending(false);
    }
  }

  function toggleLike(e: React.MouseEvent) {
    e.stopPropagation();
    void updateLike();
  }

  function toggleTrip(e: React.MouseEvent) {
    e.stopPropagation();
    if (inTrip) {
      removePlace(place.id);
    } else {
      addPlace(place.id);
    }
  }

  // Only use an image if one was uploaded
  const rawImage = place.hero_image_url || place.image_url || place.image || null;
  const hasImage = typeof rawImage === "string" && rawImage.trim().length > 0;

  const categoryName = place.category || "Hidden gem";
  const categoryEmoji = CATEGORY_EMOJIS[categoryName.toLowerCase()] || "🌿";

  const difficultyText = place.difficulty || "Moderate";
  const seasonText = place.best_season || place.season || "Year-round";

  const locationText = [
    place.district || "Sri Lanka",
    place.distance_from_colombo
      ? `${place.distance_from_colombo} km from Colombo`
      : place.distance,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <>
      <article className="flex h-full flex-col overflow-hidden rounded-xl border border-neutral-300 bg-white shadow-sm">
        {/* Image or simple placeholder */}
        <div className="relative aspect-[4/3] w-full bg-green-100">
          {hasImage ? (
            <Image
              src={rawImage!}
              alt={place.name}
              fill
              sizes="(max-width: 768px) 100vw, 33vw"
              className="object-cover"
              unoptimized
            />
          ) : (
            <div
              className="flex h-full w-full items-center justify-center text-5xl"
              aria-hidden="true"
            >
              {categoryEmoji}
            </div>
          )}

          <span className="absolute left-3 top-3 rounded-md bg-white px-2.5 py-1 text-sm font-semibold text-black shadow-sm">
            {categoryName}
          </span>

          {rating != null && rating > 0 && (
            <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1 text-sm font-semibold text-black shadow-sm">
              <Star size={14} className="fill-amber-400 text-amber-500" />
              {rating.toFixed(1)}
            </span>
          )}
        </div>

        {/* Body */}
        <div className="flex flex-1 flex-col p-3 sm:p-4">
          <p className="flex items-center gap-1.5 text-base text-black">
            <MapPin size={16} className="shrink-0 text-green-700" />
            <span className="line-clamp-1">{locationText}</span>
          </p>

          <h3 className="mt-2 text-2xl font-bold leading-tight text-black">
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="line-clamp-1 w-full rounded text-left hover:underline focus:outline-none focus-visible:ring-4 focus-visible:ring-green-700/50"
            >
              {place.name}
            </button>
          </h3>

          <p className="mt-2 line-clamp-2 text-base leading-6 text-black">
            {place.short_description ||
              place.description ||
              "A quiet, lesser-known place worth exploring."}
          </p>

          <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-neutral-200 pt-4 text-base text-black">
            <div>
              <dt className="text-base text-neutral-700">Difficulty</dt>
              <dd className="font-semibold">{difficultyText}</dd>
            </div>
            <div>
              <dt className="text-base text-neutral-800">Best Season</dt>
              <dd className="font-semibold">{seasonText}</dd>
            </div>
          </dl>

          {/* Actions */}
          <div className="mt-auto pt-5">
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="flex min-h-11 w-full items-center justify-center rounded-lg bg-green-900 px-6 text-base font-semibold text-white hover:bg-green-800 focus:outline-none focus-visible:ring-4 focus-visible:ring-green-800/50"
            >
              View Details
            </button>

            <div className="mt-3 flex items-center justify-between text-base text-black">
              <span>
                {reviews} Review{reviews === 1 ? "" : "s"}
              </span>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label={liked ? "Unlike this place" : "Like this place"}
                  aria-pressed={liked}
                  onClick={toggleLike}
                  disabled={likePending}
                  className="flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg px-2 hover:bg-neutral-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-green-700/50 disabled:opacity-60"
                >
                  <Heart
                    size={20}
                    className={liked ? "text-rose-600" : "text-black"}
                    fill={liked ? "currentColor" : "none"}
                  />
                  <span className="font-semibold">{likeCount}</span>
                </button>

                <button
                  type="button"
                  aria-label={inTrip ? "Remove from trip" : "Add to trip"}
                  aria-pressed={inTrip}
                  onClick={toggleTrip}
                  className={`flex h-9 w-9 items-center justify-center rounded-lg focus:outline-none focus-visible:ring-4 focus-visible:ring-green-700/50 ${
                    inTrip
                      ? "bg-green-800 text-white hover:bg-green-900"
                      : "text-black hover:bg-neutral-100"
                  }`}
                >
                  {inTrip ? <Check size={16} /> : <Plus size={16} />}
                </button>

              </div>
            </div>

            {likeError && (
              <p className="mt-1 text-sm font-medium text-red-700" role="alert">
                {likeError}
              </p>
            )}
          </div>
        </div>
      </article>

      <PlaceDetailModal
        place={{ ...place, rating: rating ?? null, reviews, likes: likeCount }}
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        onLike={() => void updateLike()}
        onTripToggle={() => {
          if (inTrip) removePlace(place.id);
          else addPlace(place.id);
        }}
        isLiked={liked}
        inTrip={inTrip}
      />
    </>
  );
}