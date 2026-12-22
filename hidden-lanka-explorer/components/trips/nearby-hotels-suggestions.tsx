"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BedDouble,
  ExternalLink,
  MapPin,
  Star,
  Loader2,
  Building2,
  Maximize2,
  Minimize2,
  X,
  Search,
} from "lucide-react";
import {
  AccommodationTier,
  HotelSuggestion,
  PlaceRecord,
} from "@/lib/trip-planner/types";
import { formatDistance, formatDuration } from "@/lib/trip-planner/distance";
import {
  buildBookingSearchUrl,
  fetchNearbyHotels,
} from "@/lib/trip-planner/hotels";

export type HotelInputPlace = Pick<
  PlaceRecord,
  "id" | "name" | "district" | "latitude" | "longitude"
>;

interface NearbyHotelsSuggestionsProps {
  places: HotelInputPlace[];
  tier?: AccommodationTier;
  checkin?: string | null;
  checkout?: string | null;
  travelers?: number;
  title?: string;
  subtitle?: string;
  variant?: "compact" | "full";
  maxItems?: number;
  className?: string;
}

type HotelSortKey = "recommended" | "distance" | "rating";

const TIER_LABELS: Record<AccommodationTier, string> = {
  budget: "Budget",
  mid_range: "Mid-range",
  luxury: "Luxury",
};

const RADIUS_OPTIONS = [
  { label: "10 km", value: 10000 },
  { label: "15 km", value: 15000 },
  { label: "25 km", value: 25000 },
  { label: "40 km", value: 40000 },
];

export default function NearbyHotelsSuggestions({
  places,
  tier = "mid_range",
  checkin = null,
  checkout = null,
  travelers = 2,
  title = "Nearby Hotels & Stays",
  subtitle,
  variant = "full",
  maxItems,
  className = "",
}: NearbyHotelsSuggestionsProps) {
  const [hotels, setHotels] = useState<HotelSuggestion[]>([]);
  const [areaBookingUrl, setAreaBookingUrl] = useState<string | null>(null);
  const [source, setSource] = useState<string>("none");
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [tierFilter, setTierFilter] = useState<AccommodationTier | "all">("all");
  const [maximized, setMaximized] = useState(false);
  const [radiusMeters, setRadiusMeters] = useState(15000);
  const [sortBy, setSortBy] = useState<HotelSortKey>("recommended");
  const [searchQuery, setSearchQuery] = useState("");

  const validPlaces = useMemo(
    () =>
      places.filter(
        (p) =>
          Number.isFinite(p.latitude) &&
          Number.isFinite(p.longitude) &&
          Math.abs(p.latitude) > 0.001 &&
          Math.abs(p.longitude) > 0.001
      ),
    [places]
  );

  // Stable key so we only refetch when place set, coords, dates, travelers, or radius change
  const placesKey = useMemo(
    () =>
      validPlaces
        .map(
          (p) =>
            `${p.id}:${p.latitude.toFixed(3)},${p.longitude.toFixed(3)}`
        )
        .join("|"),
    [validPlaces]
  );

  useEffect(() => {
    if (!placesKey) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      setLoading(true);
      setFetchError(null);

      fetchNearbyHotels({
        places: validPlaces,
        tier,
        radiusMeters,
        limit: 20,
        checkin,
        checkout,
        travelers,
        signal: controller.signal,
      })
        .then((res) => {
          if (controller.signal.aborted) return;
          setHotels(res.hotels);
          setAreaBookingUrl(res.areaBookingUrl);
          setSource(res.source);
          setNotice(res.notice ?? null);
        })
        .catch((err) => {
          if (controller.signal.aborted) return;
          console.warn("Failed to load nearby hotels:", err);
          setFetchError("Could not load nearby hotels right now.");
          const fallbackPlace = validPlaces[validPlaces.length - 1];
          if (fallbackPlace) {
            setAreaBookingUrl(
              buildBookingSearchUrl({
                query: fallbackPlace.district || fallbackPlace.name,
                district: fallbackPlace.district,
                checkin,
                checkout,
                travelers,
              })
            );
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placesKey, tier, radiusMeters, checkin, checkout, travelers]);

  // Close maximized view on Escape key
  useEffect(() => {
    if (!maximized) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMaximized(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [maximized]);

  const filteredHotels = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = hotels.filter((h) => {
      if (tierFilter !== "all" && h.tier !== tierFilter) return false;
      if (!query) return true;
      return (
        h.name.toLowerCase().includes(query) ||
        (h.address || "").toLowerCase().includes(query) ||
        h.nearestPlaceName.toLowerCase().includes(query) ||
        h.category.toLowerCase().includes(query)
      );
    });

    if (sortBy === "distance") {
      return [...list].sort((a, b) => a.distanceKm - b.distanceKm);
    }
    if (sortBy === "rating") {
      return [...list].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    }
    return list;
  }, [hotels, tierFilter, searchQuery, sortBy]);

  if (validPlaces.length === 0) {
    return null;
  }

  const limitCount = maxItems ?? (variant === "compact" ? 4 : 8);
  const visibleHotels = filteredHotels.slice(0, limitCount);

  const fallbackBookingHref =
    areaBookingUrl ||
    buildBookingSearchUrl({
      query:
        validPlaces[validPlaces.length - 1]?.district ||
        validPlaces[validPlaces.length - 1]?.name ||
        "Sri Lanka",
      district: validPlaces[validPlaces.length - 1]?.district,
      checkin,
      checkout,
      travelers,
    });

  const renderMaximizedModal = () => {
    if (!maximized) return null;

    return (
      <div
        className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-3 sm:p-6"
        role="dialog"
        aria-modal="true"
        aria-labelledby="maximized-hotels-title"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) setMaximized(false);
        }}
      >
        <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-[#e3e6ea] bg-white shadow-2xl">
          {/* Modal header */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#e3e6ea] px-5 py-4 sm:px-7 sm:py-5">
            <div className="min-w-0">
              <h3
                id="maximized-hotels-title"
                className="flex items-center gap-2.5 text-xl font-bold text-[#16181d]"
              >
                <BedDouble className="w-6 h-6 text-[#a77a2f] shrink-0" />
                <span>{title}</span>
                {hotels.length > 0 && (
                  <span className="rounded-full bg-[#f1f2f4] px-2.5 py-0.5 text-xs font-bold text-[#16181d]">
                    {filteredHotels.length} stays
                  </span>
                )}
              </h3>
              <p className="mt-1 text-sm text-[#5b616b]">
                {subtitle ||
                  `Showing stays near ${validPlaces
                    .slice(0, 3)
                    .map((p) => p.name)
                    .join(", ")}${
                    validPlaces.length > 3
                      ? ` +${validPlaces.length - 3} more`
                      : ""
                  }`}
                {checkin && checkout ? ` · ${checkin} to ${checkout}` : ""}
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <a
                href={fallbackBookingHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#003580] px-4 py-2 text-xs font-bold text-white hover:bg-[#00265c] transition-colors"
              >
                Search All on Booking.com
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={() => setMaximized(false)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#d3d7dd] bg-white px-3 py-2 text-xs font-bold text-[#16181d] hover:border-[#16181d] transition-colors"
                aria-label="Minimize nearby hotels"
              >
                <Minimize2 className="w-4 h-4" />
                <span className="hidden sm:inline">Minimize</span>
              </button>
              <button
                type="button"
                onClick={() => setMaximized(false)}
                className="rounded-lg p-2 text-[#5b616b] hover:bg-[#f1f2f4] hover:text-[#16181d]"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Controls bar */}
          <div className="flex flex-wrap items-center gap-3 border-b border-[#e3e6ea] bg-[#f8f9fa] px-5 py-3.5 sm:px-7">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5b616b]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search hotel name, town, or stop..."
                className="w-full rounded-lg border border-[#d3d7dd] bg-white py-2 pl-9 pr-3 text-sm text-[#16181d] focus:border-[#a77a2f] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(["all", "budget", "mid_range", "luxury"] as const).map((opt) => {
                const active = tierFilter === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setTierFilter(opt)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${
                      active
                        ? "border-[#16181d] bg-[#16181d] text-white"
                        : "border-[#d3d7dd] bg-white text-[#5b616b] hover:border-[#16181d] hover:text-[#16181d]"
                    }`}
                  >
                    {opt === "all" ? "All tiers" : TIER_LABELS[opt]}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <select
                value={radiusMeters}
                onChange={(e) => setRadiusMeters(Number(e.target.value))}
                aria-label="Search radius"
                className="rounded-lg border border-[#d3d7dd] bg-white px-3 py-2 text-xs font-bold text-[#16181d] focus:border-[#a77a2f] focus:outline-none"
              >
                {RADIUS_OPTIONS.map((r) => (
                  <option key={r.value} value={r.value}>
                    Within {r.label}
                  </option>
                ))}
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as HotelSortKey)}
                aria-label="Sort hotels"
                className="rounded-lg border border-[#d3d7dd] bg-white px-3 py-2 text-xs font-bold text-[#16181d] focus:border-[#a77a2f] focus:outline-none"
              >
                <option value="recommended">Recommended</option>
                <option value="distance">Nearest first</option>
                <option value="rating">Highest rated</option>
              </select>
            </div>
          </div>

          {/* Scrollable grid body */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-7">
            {notice && (
              <p className="mb-4 rounded-lg bg-[#f5f6f7] px-3.5 py-2.5 text-xs text-[#5b616b]">
                {notice}
              </p>
            )}

            {loading ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <div
                    key={i}
                    className="h-64 rounded-xl bg-[#f1f2f4] animate-pulse"
                  />
                ))}
              </div>
            ) : filteredHotels.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#d3d7dd] p-10 text-center">
                <p className="text-sm font-medium text-[#5b616b]">
                  {fetchError ||
                    "No stays matched your filters. Try expanding the radius or searching directly on Booking.com."}
                </p>
                <a
                  href={fallbackBookingHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#003580] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#00265c] transition-colors"
                >
                  Open Booking.com Search
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredHotels.map((hotel) => (
                  <article
                    key={hotel.id}
                    className="flex flex-col justify-between overflow-hidden rounded-xl border border-[#e3e6ea] bg-white shadow-sm hover:border-[#c4c9d0] transition-colors"
                  >
                    <div>
                      <div className="relative h-40 w-full bg-[#f1f2f4]">
                        {hotel.photoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={hotel.photoUrl}
                            alt={hotel.name}
                            className="h-full w-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-[#5b616b]">
                            <Building2 className="h-9 w-9" />
                            <span className="text-xs font-medium">
                              {hotel.category}
                            </span>
                          </div>
                        )}

                        <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-bold text-[#16181d] shadow-sm">
                          {TIER_LABELS[hotel.tier]}
                        </span>

                        {hotel.rating !== null && (
                          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-amber-50/95 px-2.5 py-0.5 text-xs font-bold text-[#a77a2f] border border-amber-200 shadow-sm">
                            <Star className="w-3 h-3 fill-current" />
                            {hotel.rating.toFixed(1)}
                            {hotel.userRatingCount ? (
                              <span className="text-[11px] font-normal text-[#5b616b]">
                                ({hotel.userRatingCount})
                              </span>
                            ) : null}
                          </span>
                        )}
                      </div>

                      <div className="p-4">
                        <h4 className="text-base font-bold text-[#16181d] line-clamp-1">
                          {hotel.name}
                        </h4>
                        <p className="mt-1 text-xs text-[#5b616b]">
                          {formatDistance(hotel.distanceKm)} (~
                          {formatDuration(hotel.estimatedDriveMinutes)} drive) from{" "}
                          <strong className="font-semibold text-[#16181d]">
                            {hotel.nearestPlaceName}
                          </strong>
                        </p>
                        {hotel.address && (
                          <p className="mt-1.5 flex items-start gap-1 text-xs text-[#5b616b] line-clamp-2">
                            <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span>{hotel.address}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 border-t border-[#e3e6ea] bg-[#fbfbfc] p-3.5">
                      <a
                        href={hotel.bookingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#003580] px-3 py-2 text-xs font-bold text-white hover:bg-[#00265c] transition-colors"
                      >
                        Check on Booking.com
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <a
                        href={hotel.googleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#d3d7dd] bg-white px-3 py-2 text-xs font-bold text-[#16181d] hover:border-[#16181d] transition-colors"
                      >
                        Maps
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  if (variant === "compact") {
    return (
      <>
        <div
          className={`rounded-xl border border-[#e3e6ea] bg-white p-4 ${className}`}
        >
          <div className="flex items-start justify-between gap-2 mb-3">
            <div className="min-w-0">
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#16181d]">
                <BedDouble className="w-4 h-4 text-[#a77a2f] shrink-0" />
                <span className="truncate">{title}</span>
              </h3>
              {subtitle && (
                <p className="text-xs text-[#5b616b] mt-0.5">{subtitle}</p>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {loading && (
                <Loader2 className="w-4 h-4 animate-spin text-[#a77a2f]" />
              )}
              <button
                type="button"
                onClick={() => setMaximized(true)}
                title="Maximize nearby hotels"
                aria-label="Maximize nearby hotels"
                className="inline-flex items-center gap-1 rounded-md border border-[#d3d7dd] bg-white px-2 py-1 text-[11px] font-bold text-[#16181d] hover:border-[#a77a2f] hover:text-[#a77a2f] transition-colors"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Expand</span>
              </button>
            </div>
          </div>

          {loading && visibleHotels.length === 0 ? (
            <div className="space-y-2">
              {[0, 1].map((i) => (
                <div
                  key={i}
                  className="h-14 rounded-lg bg-[#f1f2f4] animate-pulse"
                />
              ))}
            </div>
          ) : visibleHotels.length > 0 ? (
            <div className="space-y-2.5">
              {visibleHotels.map((hotel) => (
                <div
                  key={hotel.id}
                  className="rounded-lg border border-[#e3e6ea] bg-[#fbfbfc] p-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-bold text-[#16181d] line-clamp-1">
                      {hotel.name}
                    </p>
                    {hotel.rating !== null && (
                      <span className="inline-flex items-center gap-0.5 shrink-0 text-[11px] font-bold text-[#a77a2f]">
                        <Star className="w-3 h-3 fill-current" />
                        {hotel.rating.toFixed(1)}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#5b616b] line-clamp-1">
                    {formatDistance(hotel.distanceKm)} from{" "}
                    {hotel.nearestPlaceName}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <a
                      href={hotel.bookingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-md bg-[#003580] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#00265c] transition-colors"
                    >
                      Booking.com
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href={hotel.googleMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1 rounded-md border border-[#d3d7dd] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#16181d] hover:border-[#16181d] transition-colors"
                    >
                      Map
                    </a>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#5b616b]">
              {fetchError || "No nearby hotels found within 15 km."}
            </p>
          )}

          <div className="mt-3 flex flex-col gap-2">
            {filteredHotels.length > limitCount && (
              <button
                type="button"
                onClick={() => setMaximized(true)}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#d3d7dd] bg-white px-3 py-2 text-xs font-bold text-[#16181d] hover:border-[#16181d] transition-colors"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                View all {filteredHotels.length} nearby hotels
              </button>
            )}

            <a
              href={fallbackBookingHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#003580]/25 bg-[#003580]/5 px-3 py-2 text-xs font-bold text-[#003580] hover:bg-[#003580]/10 transition-colors"
            >
              Browse all stays on Booking.com
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
        {renderMaximizedModal()}
      </>
    );
  }

  return (
    <>
      <section
        className={`rounded-xl border border-[#e3e6ea] bg-white p-5 sm:p-6 ${className}`}
        aria-label={title}
      >
        <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
          <div>
            <h4 className="flex items-center gap-2 text-lg font-bold text-[#16181d]">
              <BedDouble className="w-5 h-5 text-[#a77a2f]" />
              {title}
              {hotels.length > 0 && (
                <span className="rounded-full bg-[#f1f2f4] px-2.5 py-0.5 text-xs font-bold text-[#16181d]">
                  {filteredHotels.length}
                </span>
              )}
            </h4>
            <p className="text-sm text-[#5b616b] mt-1">
              {subtitle ||
                "Automatically suggested near your selected stops via Google Places & Booking.com."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMaximized(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#d3d7dd] bg-white px-3.5 py-2 text-xs font-bold text-[#16181d] hover:border-[#a77a2f] hover:text-[#a77a2f] transition-colors"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Maximize
            </button>
            <a
              href={fallbackBookingHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg bg-[#003580] px-4 py-2 text-xs font-bold text-white hover:bg-[#00265c] transition-colors"
            >
              Search Area on Booking.com
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {/* Tier filter pills */}
        <div className="flex flex-wrap items-center gap-2 mb-4">
          {(["all", "budget", "mid_range", "luxury"] as const).map((opt) => {
            const active = tierFilter === opt;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => setTierFilter(opt)}
                className={`rounded-full border px-3 py-1 text-xs font-bold transition-colors ${
                  active
                    ? "border-[#16181d] bg-[#16181d] text-white"
                    : "border-[#d3d7dd] bg-white text-[#5b616b] hover:border-[#16181d] hover:text-[#16181d]"
                }`}
              >
                {opt === "all" ? "All stays" : TIER_LABELS[opt]}
              </button>
            );
          })}
          {source !== "none" && !loading && (
            <span className="ml-auto text-xs text-[#5b616b]">
              {source.startsWith("google")
                ? "Live via Google Places + Booking.com"
                : "Via OpenStreetMap + Booking.com"}
            </span>
          )}
        </div>

        {notice && (
          <p className="mb-4 rounded-lg bg-[#f5f6f7] px-3 py-2 text-xs text-[#5b616b]">
            {notice}
          </p>
        )}

        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-32 rounded-xl bg-[#f1f2f4] animate-pulse"
              />
            ))}
          </div>
        ) : visibleHotels.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#d3d7dd] p-6 text-center">
            <p className="text-sm text-[#5b616b]">
              {fetchError ||
                "No hotels matched this filter near your selected places. Try 'All stays' or maximize to expand search radius."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {visibleHotels.map((hotel) => (
              <div
                key={hotel.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-[#e3e6ea] bg-[#fbfbfc] p-4 hover:border-[#c4c9d0] transition-colors"
              >
                <div className="flex items-start gap-3">
                  {hotel.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={hotel.photoUrl}
                      alt={hotel.name}
                      className="h-24 w-24 shrink-0 rounded-lg object-cover border border-[#e3e6ea]"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-lg bg-[#f1f2f4] text-[#5b616b]">
                      <Building2 className="w-7 h-7" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h5 className="text-sm font-bold text-[#16181d] line-clamp-2">
                        {hotel.name}
                      </h5>
                      {hotel.rating !== null && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-bold text-[#a77a2f] border border-amber-200">
                          <Star className="w-3 h-3 fill-current" />
                          {hotel.rating.toFixed(1)}
                          {hotel.userRatingCount ? (
                            <span className="text-[11px] font-normal text-[#5b616b]">
                              ({hotel.userRatingCount})
                            </span>
                          ) : null}
                        </span>
                      )}
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#5b616b]">
                      <span className="rounded bg-white border border-[#e3e6ea] px-2 py-0.5 font-semibold text-[#16181d]">
                        {TIER_LABELS[hotel.tier]}
                      </span>
                      <span>
                        {formatDistance(hotel.distanceKm)} (~
                        {formatDuration(hotel.estimatedDriveMinutes)}) from{" "}
                        <strong className="font-semibold text-[#16181d]">
                          {hotel.nearestPlaceName}
                        </strong>
                      </span>
                    </div>

                    {hotel.address && (
                      <p className="mt-1.5 flex items-center gap-1 text-xs text-[#5b616b] line-clamp-1">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        {hotel.address}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-[#e3e6ea]">
                  <a
                    href={hotel.bookingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#003580] px-3 py-2 text-xs font-bold text-white hover:bg-[#00265c] transition-colors"
                  >
                    Check on Booking.com
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <a
                    href={hotel.googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#d3d7dd] bg-white px-3 py-2 text-xs font-bold text-[#16181d] hover:border-[#16181d] transition-colors"
                  >
                    Google Maps
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}

        {filteredHotels.length > limitCount && (
          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => setMaximized(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-[#d3d7dd] bg-white px-4 py-2 text-xs font-bold text-[#16181d] hover:border-[#16181d] transition-colors"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Show all {filteredHotels.length} nearby hotels
            </button>
          </div>
        )}
      </section>
      {renderMaximizedModal()}
    </>
  );
}
