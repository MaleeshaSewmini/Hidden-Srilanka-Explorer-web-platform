"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AccommodationTier,
  PlaceRecord,
  PlaceWeatherForecast,
  TimeSlot,
  TripDestination,
} from "@/lib/trip-planner/types";
import {
  sceneFor,
  SKY,
  temps,
  WeatherScene,
} from "@/components/trips/weather-scene";
import { findNearbyAlternatives } from "@/lib/trip-planner/recommendations";
import { computeTripDayDateRange } from "@/lib/trip-planner/hotels";
import {
  fetchWeatherForStops,
  findRainSafePlanBAlternatives,
  resolveDayForecastDate,
} from "@/lib/trip-planner/weather";
import {
  createInAppNotification,
  getNotificationPreferences,
} from "@/lib/trip-planner/notifications";
import NearbyHotelsSuggestions from "@/components/trips/nearby-hotels-suggestions";
import {
  Calendar,
  ArrowUp,
  ArrowDown,
  Trash2,
  CheckCircle2,
  Circle,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Plus,
  Minus,
  BedDouble,
  CloudRain,
  CloudSun,
  AlertTriangle,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";

/* ==========================================================================
   ItineraryDayView
   - One card per day. The number of cards always follows `durationDays`,
     the number of days the user chose for the trip.
   - Users can add a day or remove the last day right here. The new length is
     reported through `onChangeDuration`, together with the stops, so the trip
     is saved in one update.
   ========================================================================== */

interface ItineraryDayViewProps {
  tripId?: string;
  destinations: TripDestination[];
  allAvailablePlaces: PlaceRecord[];
  durationDays: number;
  startDate?: string | null;
  travelerCount?: number;
  accommodationTier?: AccommodationTier;
  onUpdateDestinations: (destinations: TripDestination[]) => void;
  onAddDestination: (place: PlaceRecord, dayNumber: number) => void;
  onMarkVisited: (dest: TripDestination) => void;
  /** Called when the user adds or removes a day. Save both values together. */
  onChangeDuration?: (days: number, destinations: TripDestination[]) => void;
}

type AutoSwapBatch = {
  day: number;
  date: string;
  items: Array<{
    destId: string;
    originalPlace: PlaceRecord;
    originalNotes?: string | null;
    replacementPlace: PlaceRecord;
    advisory: string;
  }>;
};

const MAX_DAYS = 60;

const CARD = "bg-white rounded-xl border border-[#e3e6ea] font-Roboto font-size: 18px " ;
const FIELD =
  "w-full rounded-lg border border-[#d3d7dd] bg-white px-3 py-2.5 text-base text-[#16181d] focus:border-[#a77a2f] focus:outline-none";
const BTN_SECONDARY =
  "inline-flex items-center justify-center gap-2 bg-white border border-[#d3d7dd] hover:border-[#16181d] text-[#16181d] font-bold px-4 py-2.5 rounded-lg text-base transition-colors disabled:opacity-50 disabled:cursor-not-allowed";
const BTN_PRIMARY =
  "inline-flex items-center justify-center gap-2 bg-[#a77a2f] hover:bg-[#8f6824] text-white font-bold px-4 py-2.5 rounded-lg text-base transition-colors disabled:opacity-50 disabled:cursor-not-allowed";

export default function ItineraryDayView({
  tripId,
  destinations,
  allAvailablePlaces,
  durationDays,
  startDate = null,
  travelerCount = 2,
  accommodationTier = "mid_range",
  onUpdateDestinations,
  onAddDestination,
  onMarkVisited,
  onChangeDuration,
}: ItineraryDayViewProps) {
  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [expandedAlternativesForPlaceId, setExpandedAlternativesForPlaceId] =
    useState<string | null>(null);
  const [confirmRemoveDay, setConfirmRemoveDay] = useState(false);

  // Live weather, monsoon alerts, and automatic Plan-B swap state
  const [autoSwapEnabled, setAutoSwapEnabled] = useState(false);
  const [weatherExpanded, setWeatherExpanded] = useState(false);
  const [hotelsExpanded, setHotelsExpanded] = useState(false);
  const [forecastDateOverride, setForecastDateOverride] = useState<string | null>(null);
  const [weatherByPlaceId, setWeatherByPlaceId] = useState<
    Record<string, PlaceWeatherForecast>
  >({});
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [lastAutoSwap, setLastAutoSwap] = useState<AutoSwapBatch | null>(null);

  const autoSwappedKeysRef = useRef<Set<string>>(new Set());
  const revertedDestIdsRef = useRef<Set<string>>(new Set());
  const latestPropsRef = useRef({
    destinations,
    allAvailablePlaces,
    onUpdateDestinations,
    autoSwapEnabled,
    tripId,
  });
  useEffect(() => {
    latestPropsRef.current = {
      destinations,
      allAvailablePlaces,
      onUpdateDestinations,
      autoSwapEnabled,
      tripId,
    };
  }, [destinations, allAvailablePlaces, onUpdateDestinations, autoSwapEnabled, tripId]);

  const totalDays = Number.isFinite(durationDays)
    ? Math.max(1, Math.floor(durationDays))
    : 1;

  // The day cards: exactly one per day the user chose
  const daysArray = useMemo(
    () => Array.from({ length: totalDays }, (_, i) => i + 1),
    [totalDays]
  );

  // If the trip gets shorter, never stay on a day that no longer exists
  const activeDay = Math.min(Math.max(selectedDay, 1), totalDays);
  const effectiveDate =
    forecastDateOverride ?? resolveDayForecastDate(startDate, activeDay);

  // Stops planned beyond the last day (old data) are shown on the last day
  const dayOf = (d: TripDestination) =>
    Math.min(Math.max(d.day_number || 1, 1), totalDays);

  // Per-day numbers for the cards
  const dayStats = useMemo(() => {
    const stats = new Map<number, { count: number; visited: number }>();
    daysArray.forEach((day) => stats.set(day, { count: 0, visited: 0 }));
    destinations.forEach((d) => {
      const s = stats.get(dayOf(d));
      if (!s) return;
      s.count += 1;
      if (d.is_visited) s.visited += 1;
    });
    return stats;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [destinations, daysArray, totalDays]);

  const currentDayDestinations = useMemo(() => {
    return destinations
      .filter((d) => dayOf(d) === activeDay)
      .sort((a, b) => a.order_index - b.order_index);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [destinations, activeDay, totalDays]);

  const currentDayStopsKey = useMemo(
    () =>
      currentDayDestinations
        .map((d) => `${d.id}:${d.place_id}:${d.is_visited ? 1 : 0}`)
        .join("|"),
    [currentDayDestinations]
  );

  const handleSwapDestination = (
    destId: string,
    replacementPlace: PlaceRecord,
    reasonNote?: string
  ) => {
    const updated = destinations.map((d) =>
      d.id === destId
        ? {
            ...d,
            place_id: replacementPlace.id,
            place: replacementPlace,
            notes: reasonNote || d.notes,
          }
        : d
    );
    onUpdateDestinations(updated);
  };

  const handleUndoAutoSwap = () => {
    if (!lastAutoSwap) return;
    const byDestId = new Map(lastAutoSwap.items.map((item) => [item.destId, item]));
    lastAutoSwap.items.forEach((item) => {
      revertedDestIdsRef.current.add(item.destId);
    });

    const restored = destinations.map((d) => {
      const orig = byDestId.get(d.id);
      if (!orig) return d;
      return {
        ...d,
        place_id: orig.originalPlace.id,
        place: orig.originalPlace,
        notes: orig.originalNotes ?? null,
      };
    });

    setLastAutoSwap(null);
    onUpdateDestinations(restored);
  };

  const handleSwapAllRainyStops = () => {
    const usedIds = new Set(destinations.map((d) => d.place_id));
    const swapItems: AutoSwapBatch["items"] = [];
    const replacementByDestId = new Map<
      string,
      { place: PlaceRecord; note: string }
    >();

    for (const dest of currentDayDestinations) {
      if (dest.is_visited || !dest.place) continue;
      const forecast = weatherByPlaceId[dest.place.id];
      if (!forecast?.shouldTriggerPlanB) continue;

      const candidates = findRainSafePlanBAlternatives(
        dest.place,
        allAvailablePlaces,
        Array.from(usedIds),
        40,
        1
      );
      const best = candidates[0];
      if (!best) continue;

      usedIds.add(best.place.id);
      const note = `Plan-B swap for ${dest.place.name} (${forecast.conditionLabel})`;
      replacementByDestId.set(dest.id, { place: best.place, note });
      swapItems.push({
        destId: dest.id,
        originalPlace: dest.place,
        originalNotes: dest.notes,
        replacementPlace: best.place,
        advisory: forecast.advisory,
      });
    }

    if (swapItems.length === 0) return;
    const updated = destinations.map((d) => {
      const next = replacementByDestId.get(d.id);
      if (!next) return d;
      return {
        ...d,
        place_id: next.place.id,
        place: next.place,
        notes: next.note,
      };
    });
    setLastAutoSwap({ day: activeDay, date: effectiveDate, items: swapItems });
    onUpdateDestinations(updated);
  };

  useEffect(() => {
    const dayPlaces = currentDayDestinations
      .map((d) => d.place)
      .filter((p): p is PlaceRecord => Boolean(p));

    if (dayPlaces.length === 0) return;

    const controller = new AbortController();
    const timer = setTimeout(() => {
      setWeatherLoading(true);
      setWeatherError(null);

      fetchWeatherForStops({
        places: dayPlaces,
        date: effectiveDate,
        signal: controller.signal,
      })
        .then((forecastMap) => {
          if (controller.signal.aborted) return;

          const record: Record<string, PlaceWeatherForecast> = {};
          forecastMap.forEach((value, key) => {
            record[key] = value;
          });
          setWeatherByPlaceId(record);

          const {
            destinations: latestDests,
            allAvailablePlaces: catalog,
            onUpdateDestinations: saveUpdated,
            autoSwapEnabled: shouldAutoSwap,
            tripId: currentTripId,
          } = latestPropsRef.current;

          const prefs = getNotificationPreferences();
          const dayDests = latestDests
            .filter((d) => dayOf(d) === activeDay)
            .sort((a, b) => a.order_index - b.order_index);

          if (prefs.weatherAlerts) {
            for (const dest of dayDests) {
              if (!dest.place) continue;
              const f = forecastMap.get(dest.place.id);
              if (!f?.shouldTriggerPlanB) continue;

              const alertKey = `weather_alert_sent:${currentTripId || "trip"}:${activeDay}:${dest.place.id}:${effectiveDate}`;
              if (
                typeof window !== "undefined" &&
                !window.sessionStorage.getItem(alertKey)
              ) {
                window.sessionStorage.setItem(alertKey, "1");
                void createInAppNotification({
                  user_id: "",
                  trip_id: currentTripId || null,
                  type: "weather_alert",
                  title: `Rain & Monsoon Alert: ${dest.place.name} (Day ${activeDay})`,
                  message: `${f.monsoonLabel} — ${f.advisory}`,
                  data: {
                    day: activeDay,
                    date: effectiveDate,
                    placeId: dest.place.id,
                    riskLevel: f.riskLevel,
                  },
                  is_read: false,
                });
              }
            }
          }

          if (shouldAutoSwap) {
            const usedIds = new Set(latestDests.map((d) => d.place_id));
            const swapItems: AutoSwapBatch["items"] = [];
            const replacements = new Map<
              string,
              { place: PlaceRecord; note: string }
            >();

            for (const dest of dayDests) {
              if (dest.is_visited || !dest.place) continue;
              if (revertedDestIdsRef.current.has(dest.id)) continue;

              const f = forecastMap.get(dest.place.id);
              if (!f?.shouldTriggerPlanB) continue;

              const swapKey = `${dest.id}:${effectiveDate}`;
              if (autoSwappedKeysRef.current.has(swapKey)) continue;

              const candidates = findRainSafePlanBAlternatives(
                dest.place,
                catalog,
                Array.from(usedIds),
                40,
                1
              );
              const best = candidates[0];
              if (!best) continue;

              autoSwappedKeysRef.current.add(swapKey);
              usedIds.add(best.place.id);

              const note = `Auto Plan-B swap from ${dest.place.name} (${f.conditionLabel})`;
              replacements.set(dest.id, { place: best.place, note });
              swapItems.push({
                destId: dest.id,
                originalPlace: dest.place,
                originalNotes: dest.notes,
                replacementPlace: best.place,
                advisory: f.advisory,
              });
            }

            if (swapItems.length > 0) {
              const updated = latestDests.map((d) => {
                const rep = replacements.get(d.id);
                if (!rep) return d;
                return {
                  ...d,
                  place_id: rep.place.id,
                  place: rep.place,
                  notes: rep.note,
                };
              });
              setLastAutoSwap({
                day: activeDay,
                date: effectiveDate,
                items: swapItems,
              });
              saveUpdated(updated);
            }
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setWeatherError("Live weather forecast is temporarily unavailable.");
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setWeatherLoading(false);
        });
    }, 150);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDay, effectiveDate, currentDayStopsKey, autoSwapEnabled]);

  const activeStats = dayStats.get(activeDay) ?? { count: 0, visited: 0 };

  // ───────── Add / remove a day ─────────
  const handleAddDay = () => {
    if (!onChangeDuration || totalDays >= MAX_DAYS) return;
    const next = totalDays + 1;
    onChangeDuration(next, destinations);
    setSelectedDay(next);
  };

  const lastDayCount = dayStats.get(totalDays)?.count ?? 0;

  const removeLastDay = () => {
    if (!onChangeDuration || totalDays <= 1) return;
    const next = totalDays - 1;
    // Stops on the removed day move to the new last day, nothing is lost
    const moved = destinations.map((d) =>
      dayOf(d) > next
        ? {
            ...d,
            day_number: next,
            order_index:
              destinations.filter((x) => dayOf(x) === next).length +
              destinations
                .filter((x) => dayOf(x) === totalDays)
                .findIndex((x) => x.id === d.id),
          }
        : d
    );
    onChangeDuration(next, moved);
    setConfirmRemoveDay(false);
  };

  const handleRemoveDayClick = () => {
    if (lastDayCount > 0) setConfirmRemoveDay(true);
    else removeLastDay();
  };

  // ───────── Stop editing ─────────
  const handleMove = (index: number, direction: "up" | "down") => {
    const list = [...currentDayDestinations];
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= list.length) return;

    const temp = list[index];
    list[index] = list[targetIndex];
    list[targetIndex] = temp;

    const updatedDayStops = list.map((item, idx) => ({
      ...item,
      day_number: activeDay,
      order_index: idx,
    }));

    const otherDayStops = destinations.filter((d) => dayOf(d) !== activeDay);
    onUpdateDestinations([...otherDayStops, ...updatedDayStops]);
  };

  const handleChangeDay = (destId: string, newDay: number) => {
    const updated = destinations.map((d) =>
      d.id === destId
        ? {
            ...d,
            day_number: newDay,
            // goes to the end of the target day
            order_index: destinations.filter(
              (x) => x.id !== destId && dayOf(x) === newDay
            ).length,
          }
        : d
    );
    onUpdateDestinations(updated);
    setSelectedDay(newDay);
  };

  const handleTimeSlotChange = (destId: string, slot: TimeSlot) => {
    onUpdateDestinations(
      destinations.map((d) => (d.id === destId ? { ...d, visit_time_slot: slot } : d))
    );
  };

  const handleNotesChange = (destId: string, notes: string) => {
    onUpdateDestinations(destinations.map((d) => (d.id === destId ? { ...d, notes } : d)));
  };

  const handleDeleteStop = (destId: string) => {
    onUpdateDestinations(destinations.filter((d) => d.id !== destId));
  };

  return (
    <div className="space-y-8">
      {/* ───────── Day cards ───────── */}
      <section aria-labelledby="itinerary-days-title">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h3 id="itinerary-days-title" className="text-lg font-bold text-[#16181d]">
            {totalDays} Day{totalDays !== 1 ? "s" : ""}
          </h3>

          {onChangeDuration && (
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleAddDay}
                disabled={totalDays >= MAX_DAYS}
                className={BTN_SECONDARY}
              >
                <Plus className="w-5 h-5" />
                Add a Day
              </button>
              <button
                type="button"
                onClick={handleRemoveDayClick}
                disabled={totalDays <= 1}
                className={BTN_SECONDARY}
              >
                <Minus className="w-5 h-5" />
                Remove Day {totalDays}
              </button>
            </div>
          )}
        </div>

        {confirmRemoveDay && (
          <div
            className="mb-4 flex flex-wrap items-center justify-between gap-3 bg-white border border-[#e3e6ea] border-l-4 border-l-[#a77a2f] rounded-lg px-5 py-4"
            role="alert"
          >
            <p className="text-base text-[#16181d]">
              Day {totalDays} has {lastDayCount} stop{lastDayCount !== 1 ? "s" : ""}. They will
              move to day {totalDays - 1}.
            </p>
            <div className="flex gap-3">
              <button type="button" onClick={() => setConfirmRemoveDay(false)} className={BTN_SECONDARY}>
                Keep Day
              </button>
              <button type="button" onClick={removeLastDay} className={BTN_PRIMARY}>
                Remove Day
              </button>
            </div>
          </div>
        )}

        <div
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3"
          role="tablist"
          aria-label="Trip days"
        >
          {daysArray.map((day) => {
            const stats = dayStats.get(day) ?? { count: 0, visited: 0 };
            const isActive = activeDay === day;
            const pct = stats.count > 0 ? (stats.visited / stats.count) * 100 : 0;

            return (
              <button
                key={day}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setSelectedDay(day);
                  setForecastDateOverride(null);
                }}
                className={`text-left rounded-xl border bg-white p-4 transition-colors ${
                  isActive
                    ? "border-[#a77a2f] shadow-[inset_4px_0_0_#a77a2f]"
                    : "border-[#e3e6ea] hover:border-[#c4c9d0]"
                }`}
              >
                <p className={`text-base text-[#16181d] ${isActive ? "font-bold" : "font-bold"}`}>
                  Day {day}
                </p>
                <p className="text-sm text-[#5b616b] mt-1">
                  {stats.count === 0
                    ? "No stops yet"
                    : `${stats.count} ${stats.count === 1 ? "stop" : "stops"}`}
                </p>
                {stats.count > 0 && (
                  <>
                    <div className="h-1.5 bg-[#e9ebee] rounded-full overflow-hidden mt-3">
                      <div
                        className="h-full bg-[#a77a2f] rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="text-sm text-[#5b616b] mt-2">
                      {stats.visited} of {stats.count} visited
                    </p>
                  </>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* ───────── Selected day ───────── */}
      <section aria-live="polite">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <h3 className="text-xl font-bold text-[#16181d]">Day {activeDay}</h3>
          <p className="text-sm text-[#5b616b]">
            {activeStats.count} {activeStats.count === 1 ? "stop" : "stops"},{" "}
            {activeStats.visited} visited
          </p>
        </div>

        {/* Weather stays separate from the place cards and never swaps stops by default. */}
        {currentDayDestinations.length > 0 && (() => {
          const dayForecasts = currentDayDestinations
            .map((d) => (d.place ? weatherByPlaceId[d.place.id] : undefined))
            .filter((f): f is PlaceWeatherForecast => Boolean(f));
          const riskyCount = dayForecasts.filter((f) => f.shouldTriggerPlanB).length;
          const primaryForecast = dayForecasts[0];
          const primaryScene = sceneFor(primaryForecast);
          const primaryTemps = primaryForecast ? temps(primaryForecast) : null;
          const dayAutoSwap =
            lastAutoSwap &&
            lastAutoSwap.day === activeDay &&
            lastAutoSwap.date === effectiveDate
              ? lastAutoSwap
              : null;

          return (
            <div className="mb-5 space-y-3">
              <div
                className={`rounded-xl border p-4 ${
                  riskyCount > 0
                    ? "border-bg-amber-50/70"
                    : " bg-white"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg"
                      style={{ background: SKY[primaryScene] }}
                    >
                      <WeatherScene scene={primaryScene} size={56} />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-2xl font-bold text-[#16181d]">
                          Weather Forecast
                        </span>
                        {primaryForecast && (
                          <span className="rounded-full border border-[#e3e6ea] bg-white px-2.5 py-0.5 text-sm font-bold text-[#16181d]">
                            {primaryForecast.monsoonLabel}
                          </span>
                        )}
                        {primaryForecast && (
                          <span className="text-sm text-[#5b616b]">
                            {primaryForecast.source === "open_meteo_live"
                              ? "Live 16-day forecast"
                              : "Seasonal Monsoon Model"}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-[#5b616b]">
                        {weatherLoading
                          ? `Checking regional weather for ${effectiveDate}…`
                          : weatherError
                          ? weatherError
                          : riskyCount > 0
                          ? `${riskyCount} stop${
                              riskyCount > 1 ? "s" : ""
                            } flagged for high rain/monsoon risk on ${effectiveDate}.`
                          : primaryForecast
                          ? `${primaryForecast.conditionLabel}${
                              primaryTemps ? ` · ${primaryTemps}` : ""
                            }${
                              primaryForecast.precipitationProbability !== null
                                ? ` · ${primaryForecast.precipitationProbability}% rain chance`
                                : ""
                            }`
                          : `Forecast date: ${effectiveDate}`}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setWeatherExpanded((expanded) => !expanded)}
                    aria-expanded={weatherExpanded}
                    className={BTN_SECONDARY}
                  >
                    {weatherExpanded ? "Hide Forecast" : "View Forecast"}
                    {weatherExpanded ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>
                </div>

                {weatherExpanded && (
                  <div className="mt-4 space-y-4 border-t border-[#e3e6ea] pt-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-2 rounded-lg border border-[#d3d7dd] bg-white px-3 py-1.5 text-xs font-bold text-[#16181d]">
                        <span>Forecast Date</span>
                        <input
                          type="date"
                          value={effectiveDate}
                          onChange={(e) =>
                            setForecastDateOverride(e.target.value || null)
                          }
                          className="bg-transparent text-sm font-bold text-[#16181d] focus:outline-none"
                        />
                      </label>

                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#d3d7dd] bg-white px-3 py-1.5 text-sm font-bold text-[#16181d]">
                        <input
                          type="checkbox"
                          checked={autoSwapEnabled}
                          onChange={(e) => setAutoSwapEnabled(e.target.checked)}
                          className="rounded accent-[#a77a2f]"
                        />
                        <span>Automatically Swap High-Risk Stops</span>
                      </label>

                      {riskyCount > 0 && (
                        <button
                          type="button"
                          onClick={handleSwapAllRainyStops}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#252A34] px-3 py-1.5 text-sm font-bold text-white hover:bg-[#8f6824] transition-colors"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Swap All Rainy Stops
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {currentDayDestinations.map((dest) => {
                        const place = dest.place;
                        if (!place) return null;
                        const weather = weatherByPlaceId[place.id];
                        const scene = sceneFor(weather);
                        const temperatureRange = weather ? temps(weather) : null;
                        const planBList =
                          weather &&
                          (weather.riskLevel === "moderate" ||
                            weather.riskLevel === "high" ||
                            weather.riskLevel === "severe")
                            ? findRainSafePlanBAlternatives(
                                place,
                                allAvailablePlaces,
                                destinations.map((d) => d.place_id),
                                40,
                                2
                              )
                            : [];

                        return (
                          <div
                            key={dest.id}
                            className="rounded-lg border border-[#e3e6ea] bg-white p-3.5"
                          >
                            <div className="flex items-center gap-3">
                              <div
                                className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg"
                                style={{ background: SKY[scene] }}
                              >
                                <WeatherScene scene={scene} size={48} />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-bold text-[#16181d]">
                                  {place.name}
                                </p>
                                <p className="mt-1 text-sm text-[#5b616b]">
                                  {weatherLoading && !weather
                                    ? "Loading forecast…"
                                    : weatherError && !weather
                                    ? weatherError
                                    : weather
                                    ? `${weather.conditionLabel}${
                                        temperatureRange
                                          ? ` · ${temperatureRange}`
                                          : ""
                                      }${
                                        weather.precipitationMm !== null
                                          ? ` · ${weather.precipitationMm} mm rain`
                                          : ""
                                      }${
                                        weather.precipitationProbability !== null
                                          ? ` (${weather.precipitationProbability}%)`
                                          : ""
                                      }`
                                    : "Forecast unavailable for this place."}
                                </p>
                              </div>
                              {weather && (
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                           weather.riskLevel === "severe" ||
                           weather.riskLevel === "high"
                           ? "border-[#C8AAA0] bg-[#F1E7E2] text-[#754638]"
                          : weather.riskLevel === "moderate"
                          ? "border-[#C9B99A] bg-[#F2EDE2] text-[#705B35]"
                          : "border-[#B8C6B2] bg-[#E9EEE6] text-[#496044]"
                           }`}
                                >
                                  {weather.riskLevel === "high" ||
                                  weather.riskLevel === "severe" ? (
                                    <AlertTriangle className="h-3.5 w-3.5" />
                                  ) : (
                                    <CloudSun className="h-3.5 w-3.5" />
                                  )}
                                  {weather.riskLevel.toUpperCase()} RAIN RISK
                                </span>
                              )}
                            </div>
                            {weather && planBList.length > 0 && (
                              <div
                                className={`mt-3 rounded-lg border p-3 ${
                                  weather.shouldTriggerPlanB
                                    ? "border-rose-200 bg-rose-50/60"
                                    : "border-amber-200 bg-amber-50/60"
                                }`}
                              >
                                <p className="text-xs font-bold text-[#16181d]">
                                  {weather.advisory}
                                </p>
                                <div className="mt-2 space-y-2">
                                  {planBList.map((alt) => (
                                    <div
                                      key={alt.place.id}
                                      className="flex items-center justify-between gap-2 rounded-lg border border-[#e3e6ea] bg-white p-2"
                                    >
                                      <div className="min-w-0">
                                        <p className="truncate text-sm font-bold text-[#16181d]">
                                          {alt.place.name}
                                        </p>
                                        <p className="truncate text-[15px] text-[#5b616b]">
                                          {alt.reason}
                                        </p>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleSwapDestination(
                                            dest.id,
                                            alt.place,
                                            `Plan-B swap from ${place.name} (${weather.conditionLabel})`
                                          )
                                        }
                                        className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-[#252A34] px-2.5 py-1.5 text-sm font-bold text-white hover:bg-[#252A34] transition-colors"
                                      >
                                        <RefreshCw className="h-3.5 w-3.5" />
                                        Swap
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {weatherExpanded && dayAutoSwap && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-950">
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                    <div>
                      <p className="font-bold">
                        Plan-B weather swap applied for Day {activeDay} ({dayAutoSwap.date})
                      </p>
                      <p className="text-sm text-emerald-900 mt-0.5">
                        {dayAutoSwap.items
                          .map(
                            (i) =>
                              `Replaced "${i.originalPlace.name}" with rain-safer "${i.replacementPlace.name}"`
                          )
                          .join(" · ")}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleUndoAutoSwap}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700/30 bg-white px-3 py-1.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100 transition-colors"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Undo Swap
                  </button>
                </div>
              )}
            </div>
          );
        })()}

        {currentDayDestinations.length === 0 ? (
          <div className={`${CARD} border-dashed p-10 text-center`}>
            <Calendar className="w-10 h-10 mx-auto text-[#c4c9d0] mb-3" />
            <h4 className="text-lg font-bold text-[#16181d]">
              No stops planned for day {activeDay}
            </h4>
            <p className="text-base text-[#5b616b] mt-2 max-w-md mx-auto">
              Add places from Discover places, or move a stop here from another day.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {currentDayDestinations.map((dest, idx) => {
              const place = dest.place;
              if (!place) return null;

              const isFirst = idx === 0;
              const isLast = idx === currentDayDestinations.length - 1;
              const showAlternatives = expandedAlternativesForPlaceId === place.id;
              const alternatives = showAlternatives
                ? findNearbyAlternatives(place, allAvailablePlaces, 30, 2)
                : [];
              return (
                <div
                  key={dest.id}
                  className={`${CARD} p-5 transition-colors ${
                    dest.is_visited ? "border-emerald-300" : "hover:border-[#c4c9d0]"
                  }`}
                >
                  {/* Header: number, name, visited, reorder */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-4 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#f1f2f4] text-sm font-bold text-[#16181d]">
                        {idx + 1}
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-3">
                          <Link
                            href={`/places/${place.slug}`}
                            target="_blank"
                            className="font-bold text-base text-[#16181d] hover:text-[#a77a2f] transition-colors inline-flex items-center gap-2"
                          >
                            {place.name}
                            <ExternalLink className="w-4 h-4 text-[#5b616b]" />
                          </Link>

                          <button
                            type="button"
                            onClick={() => onMarkVisited(dest)}
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold border transition-colors ${
                              dest.is_visited
                                ? "bg-emerald-50 border-emerald-600 text-emerald-800"
                                : "bg-white border-[#d3d7dd] text-[#5b616b] hover:border-emerald-600 hover:text-emerald-800"
                            }`}
                          >
                            {dest.is_visited ? (
                              <>
                                <CheckCircle2 className="w-4 h-4" /> Visited
                              </>
                            ) : (
                              <>
                                <Circle className="w-4 h-4" /> Mark visited
                              </>
                            )}
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#5b616b] mt-2">
                          <span>{place.district}</span>
                          {place.nearest_town && <span>Near {place.nearest_town}</span>}
                          {place.difficulty && (
                            <span className="rounded bg-[#f1f2f4] px-2 py-0.5 text-xs font-bold text-[#16181d]">
                              {place.difficulty}
                            </span>
                          )}
                          {place.entrance_fee && <span>Fee: {place.entrance_fee}</span>}
                        </div>

                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={isFirst}
                        onClick={() => handleMove(idx, "up")}
                        className="rounded-lg p-2.5 text-[#5b616b] hover:bg-[#f1f2f4] hover:text-[#16181d] disabled:opacity-30"
                        title="Move stop earlier"
                        aria-label="Move stop earlier"
                      >
                        <ArrowUp className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        disabled={isLast}
                        onClick={() => handleMove(idx, "down")}
                        className="rounded-lg p-2.5 text-[#5b616b] hover:bg-[#f1f2f4] hover:text-[#16181d] disabled:opacity-30"
                        title="Move stop later"
                        aria-label="Move stop later"
                      >
                        <ArrowDown className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteStop(dest.id)}
                        className="rounded-lg p-2.5 text-[#5b616b] hover:bg-red-50 hover:text-red-600"
                        title="Remove from trip"
                        aria-label="Remove from trip"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </div>

                  {/* Time slot, day, note */}
                  <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3 pt-5 border-t border-[#e3e6ea]">
                    <div>
                      <label
                        htmlFor={`slot-${dest.id}`}
                        className="block text-sm font-bold text-[#16181d] mb-2"
                      >
                        Time Slot
                      </label>
                      <select
                        id={`slot-${dest.id}`}
                        value={dest.visit_time_slot || "morning"}
                        onChange={(e) => handleTimeSlotChange(dest.id, e.target.value as TimeSlot)}
                        className={FIELD}
                      >
                        <option value="morning">Morning (8 AM to 12 PM)</option>
                        <option value="afternoon">Afternoon (1 PM to 4 PM)</option>
                        <option value="sunset">Sunset and evening (4 PM to 7 PM)</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor={`day-${dest.id}`}
                        className="block text-sm font-bold text-[#16181d] mb-2"
                      >
                        Day
                      </label>
                      <select
                        id={`day-${dest.id}`}
                        value={dayOf(dest)}
                        onChange={(e) => handleChangeDay(dest.id, Number(e.target.value))}
                        className={FIELD}
                      >
                        {daysArray.map((d) => (
                          <option key={d} value={d}>
                            Day {d}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor={`note-${dest.id}`}
                        className="block text-sm font-bold text-[#16181d] mb-2"
                      >
                        Your note
                      </label>
                      <input
                        id={`note-${dest.id}`}
                        type="text"
                        placeholder="Bring salt for leeches, hire a guide"
                        value={dest.notes || ""}
                        onChange={(e) => handleNotesChange(dest.id, e.target.value)}
                        className={FIELD}
                      />
                    </div>
                  </div>

                  {/* Nearby alternatives */}
                  <div className="mt-4 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedAlternativesForPlaceId(showAlternatives ? null : place.id)
                      }
                      className="inline-flex items-center gap-1.5 text-sm font-bold text-[black] hover:underline"
                    >
                      {showAlternatives
                        ? "Hide nearby alternatives"
                        : "Suggest Nearby Alternatives (within 30 km)"}
                      {showAlternatives ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>
                  </div>

                  {showAlternatives && (
                    <div className="mt-3 rounded-lg bg-[#f1f2f4] p-4">
                      <p className="text-sm font-bold text-[#16181d] mb-3">
                        Nearby alternatives, in case of weather or crowds
                      </p>
                      {alternatives.length === 0 ? (
                        <p className="text-sm text-[#5b616b]">
                          No Alternative Destinations within 30 km.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          {alternatives.map((alt) => (
                            <div
                              key={alt.id}
                              className="flex items-center justify-between gap-3 rounded-lg bg-white p-3 border border-[#e3e6ea]"
                            >
                              <div className="min-w-0">
                                <p className="font-bold text-sm text-[#16181d] truncate">
                                  {alt.name}
                                </p>
                                <p className="text-sm text-[#5b616b]">
                                  {alt.distance_km} km away, {alt.district}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => onAddDestination(alt, activeDay)}
                                className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-[#252A34] px-3 py-2 text-sm font-bold text-white hover:bg-[#8f6824] transition-colors"
                              >
                                <Plus className="w-4 h-4" />
                                Day {activeDay}
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            <section className="rounded-xl border border-[#e3e6ea] bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-lg"
                    style={{
                      background: "linear-gradient(135deg,#42795d,#8fb3cf)",
                    }}
                  >
                    <BedDouble className="hotel-logo-icon h-6 w-6 text-white" />
                  </div>
                  <div>
                    <h4 className="text-xl font-bold text-[#16181d]">
                      Suggested Hotels Near Day {activeDay} Stops
                    </h4>
                    <p className="mt-1 text-sm text-[#5b616b]">
                      Stays near your selected stops.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setHotelsExpanded((expanded) => !expanded)}
                  aria-expanded={hotelsExpanded}
                  aria-controls="itinerary-day-hotels"
                  className={BTN_SECONDARY}
                >
                  {hotelsExpanded ? "Hide hotels" : "View hotels"}
                  {hotelsExpanded ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>
              </div>
              <div
                id="itinerary-day-hotels"
                hidden={!hotelsExpanded}
                className="mt-4 border-t border-[#e3e6ea] pt-4"
              >
                {hotelsExpanded && (
                  <NearbyHotelsSuggestions
                    places={currentDayDestinations
                      .map((d) => d.place)
                      .filter((p): p is PlaceRecord => Boolean(p))}
                    tier={accommodationTier}
                    checkin={computeTripDayDateRange(startDate, activeDay).checkin}
                    checkout={computeTripDayDateRange(startDate, activeDay).checkout}
                    travelers={travelerCount}
                    title={`Suggested Hotels Near Day ${activeDay} Stops`}
                    subtitle="Stays near your selected Day stops via Google Places & Booking.com."
                    variant="full"
                  />
                )}
              </div>
            </section>
          </div>
        )}
      </section>
    </div>
  );
}