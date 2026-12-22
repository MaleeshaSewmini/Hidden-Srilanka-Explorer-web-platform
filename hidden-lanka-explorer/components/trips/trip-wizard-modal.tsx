"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Roboto } from "next/font/google";
import { LocationPoint, PlaceRecord, TransportMode, Trip, TripPreference } from "@/lib/trip-planner/types";
import { SRI_LANKA_HUBS } from "@/lib/trip-planner/distance";
import { getRecommendedPlaces } from "@/lib/trip-planner/recommendations";
import { generateDefaultTripExpenses } from "@/lib/trip-planner/budget";
import { computeTripDayDateRange } from "@/lib/trip-planner/hotels";
import LocationSelector from "./location-selector";
import NearbyHotelsSuggestions from "./nearby-hotels-suggestions";
import {
  X,
  Sparkles,
  Calendar,
  Users,
  Wallet,
  Car,
  Check,
  Plus,
  ArrowRight,
  ArrowLeft,
  Clock,
  ChevronDown,
} from "lucide-react";

const roboto = Roboto({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  display: "swap",
});

interface TripWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  availablePlaces: PlaceRecord[];
  onTripCreated: (trip: Trip) => void;
}

const INTERESTS_LIST = [
  "Waterfalls",
  "Mountains & Hiking",
  "Hidden Nature Pools",
  "Ancient Ruins & History",
  "Spiritual & Cave Temples",
  "Wildlife & Birdwatching",
  "Secret Beaches",
  "Tea Plantations & Valleys",
  "Village Experiences",
  "Photography Spots",
];

const DISTRICTS_LIST = [
  "Badulla",
  "Kandy",
  "Matale",
  "Nuwara Eliya",
  "Ratnapura",
  "Galle",
  "Matara",
  "Hambantota",
  "Anuradhapura",
  "Polonnaruwa",
  "Trincomalee",
  "Jaffna",
  "Ampara",
  "Monaragala",
  "Kegalle",
  "Kurunegala",
];

const STEP_TITLES = ["Trip basics", "Interests & style", "Choose your stops"];

const controlClass =
  "w-full bg-transparent font-[inherit] text-sm font-medium text-[#252A34] outline-none placeholder:text-neutral-400";

function Field({
  icon,
  label,
  hint,
  chevron,
  children,
}: {
  icon: ReactNode;
  label: string;
  hint?: ReactNode;
  chevron?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="relative block rounded-xl border border-neutral-200 bg-white px-4 py-3 transition hover:border-neutral-300 focus-within:border-[#252A34] focus-within:ring-2 focus-within:ring-[#252A34]/15">
      <span className="flex items-center gap-1.5 text-xs font-medium text-neutral-500">
        <span className="text-[#252A34]">{icon}</span>
        {label}
      </span>
      <span className="mt-1.5 block">{children}</span>
      {hint && <span className="mt-1 block text-xs text-neutral-500">{hint}</span>}
      {chevron && (
        <ChevronDown
          size={16}
          aria-hidden="true"
          className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-neutral-400"
        />
      )}
    </label>
  );
}

function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  format,
}: {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  format?: (value: T) => string;
}) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-3">
      <p className="px-1 text-xs font-medium text-neutral-500">{label}</p>
      <div className="mt-2 flex gap-1 rounded-lg border border-neutral-200 bg-white p-1" role="group" aria-label={label}>
        {options.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => onChange(option)}
            aria-pressed={value === option}
            className={`flex-1 rounded-md px-2 py-2 text-xs font-medium capitalize transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#252A34] ${
              value === option
                ? "bg-[#252A34] text-white"
                : "text-neutral-500 hover:text-[#252A34]"
            }`}
          >
            {format ? format(option) : option}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function TripWizardModal({
  isOpen,
  onClose,
  availablePlaces,
  onTripCreated,
}: TripWizardModalProps) {
  // Step 1: Basics, Step 2: Interests & Districts, Step 3: Recommendations & Review
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Form states
  const [title, setTitle] = useState("");
  const [startLocation, setStartLocation] = useState<LocationPoint>(SRI_LANKA_HUBS[0]);
  const [startDate, setStartDate] = useState("2026-11-20");
  const [durationDays, setDurationDays] = useState(3);
  const [travelerCount, setTravelerCount] = useState(2);
  const [totalBudget, setTotalBudget] = useState(85000); // LKR
  const [transportMode, setTransportMode] = useState<TransportMode>("driving");
  const [selectedInterests, setSelectedInterests] = useState<string[]>([
    "Waterfalls",
    "Mountains & Hiking",
  ]);
  const [selectedDistricts, setSelectedDistricts] = useState<string[]>([
    "Badulla",
    "Kandy",
  ]);
  const [pace, setPace] = useState<"relaxed" | "moderate" | "packed">("moderate");
  const [accommodationTier, setAccommodationTier] = useState<"budget" | "mid_range" | "luxury">("mid_range");

  // Selected destinations for the trip
  const [selectedPlaceIds, setSelectedPlaceIds] = useState<string[]>([]);

  // Compute recommendations using algorithm
  const recommendations = useMemo(() => {
    const prefs: TripPreference = {
      interests: selectedInterests,
      preferred_districts: selectedDistricts,
      preferred_categories: [],
      pace,
      accommodation_tier: accommodationTier,
    };

    const tripMonth = startDate ? new Date(startDate).getMonth() + 1 : undefined;

    return getRecommendedPlaces(
      availablePlaces,
      startLocation.latitude,
      startLocation.longitude,
      prefs,
      [],
      tripMonth
    );
  }, [
    availablePlaces,
    startLocation,
    selectedInterests,
    selectedDistricts,
    pace,
    accommodationTier,
    startDate,
  ]);

  // Pre-select top recommendations when moving to step 3
  const handleProceedToRecommendations = () => {
    if (!title.trim()) {
      setTitle(
        `${durationDays}-Day ${selectedInterests[0] || "Hidden Lanka"} Adventure`
      );
    }
    // Auto-select 2-3 places per day from top recommendations
    const idealPlaceCount = Math.min(recommendations.length, durationDays * 2);
    const topIds = recommendations.slice(0, idealPlaceCount).map((p) => p.id);
    setSelectedPlaceIds((prev) => (prev.length > 0 ? prev : topIds));
    setStep(3);
  };

  const toggleInterest = (interest: string) => {
    setSelectedInterests((prev) =>
      prev.includes(interest)
        ? prev.filter((i) => i !== interest)
        : [...prev, interest]
    );
  };

  const toggleDistrict = (district: string) => {
    setSelectedDistricts((prev) =>
      prev.includes(district)
        ? prev.filter((d) => d !== district)
        : [...prev, district]
    );
  };

  const togglePlaceSelection = (id: string) => {
    setSelectedPlaceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleFinishCreateTrip = () => {
    const tripId = `trip-${Date.now()}`;
    const selectedPlacesList = availablePlaces.filter((p) =>
      selectedPlaceIds.includes(p.id)
    );

    // Calculate baseline expenses
    const defaultExpenses = generateDefaultTripExpenses(tripId, {
      travelerCount,
      durationDays,
      totalDistanceKm: 180, // initial estimate
      transportMode,
      accommodationTier,
      selectedPlaces: selectedPlacesList,
    });

    const calculatedEstimatedCost = defaultExpenses.reduce(
      (sum, e) => sum + e.amount,
      0
    );

    // Distribute places evenly across days
    const destinations = selectedPlacesList.map((place, idx) => {
      const day = Math.min(durationDays, Math.floor(idx / 2) + 1);
      const timeSlots: Array<"morning" | "afternoon" | "sunset"> = [
        "morning",
        "afternoon",
        "sunset",
      ];
      const slot = timeSlots[idx % 3];

      return {
        id: `dest-${tripId}-${idx}`,
        trip_id: tripId,
        place_id: place.id,
        day_number: day,
        order_index: idx,
        visit_time_slot: slot,
        is_visited: false,
        place,
      };
    });

    const newTrip: Trip = {
      id: tripId,
      user_id: "",
      title: title.trim() || `${durationDays}-Day Sri Lanka Tour`,
      description: `Personalized route starting from ${startLocation.name} with ${destinations.length} stops.`,
      start_location_name: startLocation.name,
      start_latitude: startLocation.latitude,
      start_longitude: startLocation.longitude,
      start_date: startDate,
      end_date: new Date(
        new Date(startDate).getTime() + (durationDays - 1) * 86400000
      )
        .toISOString()
        .split("T")[0],
      duration_days: durationDays,
      traveler_count: travelerCount,
      budget_currency: "LKR",
      total_budget: totalBudget,
      estimated_cost: calculatedEstimatedCost,
      transport_mode: transportMode,
      status: "planning",
      is_public: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      destinations,
      preferences: {
        trip_id: tripId,
        interests: selectedInterests,
        preferred_districts: selectedDistricts,
        preferred_categories: [],
        pace,
        accommodation_tier: accommodationTier,
      },
      expenses: defaultExpenses,
    };

    onTripCreated(newTrip);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      className={`${roboto.className} fixed inset-0 z-50 flex items-end justify-center bg-[#252A34]/60 sm:items-center sm:p-5`}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="trip-wizard-title"
        className="relative flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:max-h-[90vh] sm:rounded-2xl"
      >
        {/* Header */}
        <div className="border-b border-neutral-400 bg-white px-5 pb-4 pt-5 sm:px-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#252A34] text-white">
                <Sparkles size={18} aria-hidden="true" />
              </span>
              <div>
                <h2
                  id="trip-wizard-title"
                  className="text-lg font-bold leading-tight text-[#252A34] sm:text-xl"
                >
                  Create personalized Trip
                </h2>
                <p className="mt-0.5 text-sm text-neutral-500">
                  Step {step} of 3 · {STEP_TITLES[step - 1]}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded-full p-2 text-neutral-500 transition hover:text-[#252A34] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#252A34]"
            >
              <X size={20} />
            </button>
          </div>

          <div className="mt-4 flex gap-1.5" aria-hidden="true">
            {[1, 2, 3].map((s) => (
              <span
                key={s}
                className={`h-1 flex-1 rounded-full transition-colors duration-300 ${
                  s <= step ? "bg-[#252A34]" : "bg-neutral-400"
                }`}
              />
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          {/* STEP 1 */}
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="trip-title"
                  className="block text-sm font-bold text-[#252A34]"
                >
                  Trip Title
                </label>
                <input
                  id="trip-title"
                  type="text"
                  placeholder="e.g. 4-Day Knuckles & Ella Waterfalls Explorer"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1.5 h-12 w-full rounded-xl border border-neutral-200 bg-white px-4 font-[inherit] text-sm text-[#252A34] outline-none transition placeholder:text-neutral-400 hover:border-neutral-300 focus:border-[#252A34] focus:ring-2 focus:ring-[#252A34]/15"
                />
              </div>

              <div className="rounded-xl border border-neutral-200 bg-white p-4">
                <LocationSelector
                  currentLocation={startLocation}
                  onLocationChange={setStartLocation}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Field icon={<Calendar size={14} />} label="Start date">
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className={controlClass}
                  />
                </Field>

                <Field icon={<Clock size={14} />} label="Duration" chevron>
                  <select
                    value={durationDays}
                    onChange={(e) => setDurationDays(Number(e.target.value))}
                    className={`${controlClass} cursor-pointer appearance-none pr-6`}
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 10, 14].map((d) => (
                      <option key={d} value={d}>
                        {d} Day{d > 1 ? "s" : ""}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field icon={<Users size={14} />} label="Travelers" chevron>
                  <select
                    value={travelerCount}
                    onChange={(e) => setTravelerCount(Number(e.target.value))}
                    className={`${controlClass} cursor-pointer appearance-none pr-6`}
                  >
                    {[1, 2, 3, 4, 5, 6, 8, 10, 15].map((c) => (
                      <option key={c} value={c}>
                        {c} Traveler{c > 1 ? "s" : ""}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field
                  icon={<Wallet size={14} />}
                  label="Total budget (LKR)"
                  hint={`About ${(totalBudget / travelerCount).toLocaleString()} LKR per traveler`}
                >
                  <input
                    type="number"
                    step={5000}
                    value={totalBudget}
                    onChange={(e) => setTotalBudget(Number(e.target.value))}
                    className={controlClass}
                  />
                </Field>

                <Field icon={<Car size={14} />} label="Transportation" chevron>
                  <select
                    value={transportMode}
                    onChange={(e) => setTransportMode(e.target.value as TransportMode)}
                    className={`${controlClass} cursor-pointer appearance-none pr-6`}
                  >
                    <option value="driving">Private Car / Van / Tuk-tuk</option>
                    <option value="transit">Public Bus & Train</option>
                    <option value="cycling">Cycling Tour</option>
                    <option value="walking">Walking & Hiking Trails</option>
                  </select>
                </Field>
              </div>
            </div>
          )}

          {/* STEP 2 */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h3 className="text-sm font-medium text-[#252A34]">
                  What are your main travel interests?
                </h3>
                <p className="mb-3 mt-0.5 text-sm text-neutral-500">
                  Destinations are matched to your interests tag by tag.
                </p>
                <div className="flex flex-wrap gap-2">
                  {INTERESTS_LIST.map((interest) => {
                    const active = selectedInterests.includes(interest);
                    return (
                      <button
                        key={interest}
                        type="button"
                        onClick={() => toggleInterest(interest)}
                        aria-pressed={active}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#252A34] ${
                          active
                            ? "border-[#252A34] bg-[#252A34] text-white"
                            : "border-neutral-300 bg-white text-neutral-700 hover:border-[#252A34]"
                        }`}
                      >
                        {active ? <Check size={14} aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}
                        {interest}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="text-sm font-medium text-[#252A34]">
                  Preferred districts <span className="font-normal text-neutral-500">(optional)</span>
                </h3>
                <p className="mb-3 mt-0.5 text-sm text-neutral-500">
                  Focus your stops on specific regions of Sri Lanka.
                </p>
                <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto rounded-xl border border-neutral-200 bg-white p-3">
                  {DISTRICTS_LIST.map((dist) => {
                    const active = selectedDistricts.includes(dist);
                    return (
                      <button
                        key={dist}
                        type="button"
                        onClick={() => toggleDistrict(dist)}
                        aria-pressed={active}
                        className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#252A34] ${
                          active
                            ? "border-[#252A34] bg-[#252A34]/10 text-[#252A34]"
                            : "border-neutral-300 bg-white text-neutral-700 hover:border-[#252A34]"
                        }`}
                      >
                        {dist}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <SegmentedControl
                  label="Itinerary pace"
                  options={["relaxed", "moderate", "packed"] as const}
                  value={pace}
                  onChange={setPace}
                />
                <SegmentedControl
                  label="Accommodation tier"
                  options={["budget", "mid_range", "luxury"] as const}
                  value={accommodationTier}
                  onChange={setAccommodationTier}
                  format={(t) => t.replace("_", " ")}
                />
              </div>
            </div>
          )}

          {/* STEP 3 */}
          {step === 3 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-neutral-500 bg-white p-4">
                <div>
                  <h3 className="text-sm font-bold text-[#252A34]">
                    Personalized recommendations
                  </h3>
                  <p className="mt-0.5 text-sm text-neutral-500">
                    Ranked by distance from {startLocation.name} and interest match.
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-[#252A34] px-3 py-1 text-xs font-bold text-white">
                  {selectedPlaceIds.length} selected
                </span>
              </div>

              <ul className="max-h-[22rem] space-y-2 overflow-y-auto pr-1">
                {recommendations.slice(0, 15).map((place) => {
                  const isSelected = selectedPlaceIds.includes(place.id);

                  return (
                    <li key={place.id}>
                      <button
                        type="button"
                        onClick={() => togglePlaceSelection(place.id)}
                        aria-pressed={isSelected}
                        className={`flex w-full items-center justify-between gap-3 rounded-xl border bg-white p-3.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#252A34] ${
                          isSelected
                            ? "border-[#252A34] ring-1 ring-[#252A34]"
                            : "border-neutral-200 hover:border-neutral-300"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition ${
                              isSelected
                                ? "border-[#252A34] bg-[#252A34] text-white"
                                : "border-neutral-300 bg-white"
                            }`}
                          >
                            {isSelected && <Check size={14} aria-hidden="true" />}
                          </span>

                          <span className="min-w-0">
                            <span className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-[#252A34]">
                                {place.name}
                              </span>
                              <span className="rounded-full border border-[#252A34]/25 px-2 py-0.5 text-xs font-medium text-[#252A34]">
                                {place.match_score}% match
                              </span>
                            </span>

                            <span className="mt-0.5 block text-sm text-neutral-500">
                              {place.district} · {place.distance_km} km away
                              {place.match_reasons && place.match_reasons.length > 0 && (
                                <span className="hidden text-neutral-500 sm:inline">
                                  {" "}· {place.match_reasons[0]}
                                </span>
                              )}
                            </span>
                          </span>
                        </span>

                        <span
                          className={`shrink-0 text-sm font-medium ${
                            isSelected ? "text-[#252A34]" : "text-neutral-500"
                          }`}
                        >
                          {isSelected ? "Included" : "Add"}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>

              {selectedPlaceIds.length > 0 && (
                <NearbyHotelsSuggestions
                  places={availablePlaces.filter((p) =>
                    selectedPlaceIds.includes(p.id)
                  )}
                  tier={accommodationTier}
                  checkin={computeTripDayDateRange(startDate, 1).checkin}
                  checkout={computeTripDayDateRange(startDate, 1).checkout}
                  travelers={travelerCount}
                  title="Nearby Hotels for Selected Places"
                  subtitle="Auto-matched via Google Places & Booking.com"
                  variant="compact"
                  maxItems={3}
                />
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-neutral-200 bg-white px-5 py-4 sm:px-6">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-neutral-300 px-4 text-sm font-medium text-[#252A34] transition hover:border-[#252A34] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#252A34]"
            >
              <ArrowLeft size={16} aria-hidden="true" /> Back
            </button>
          ) : (
            <div />
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => {
                if (step === 1) setStep(2);
                else if (step === 2) handleProceedToRecommendations();
              }}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#252A34] px-5 text-sm font-bold text-white transition hover:bg-[#3a4150] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#252A34] focus-visible:ring-offset-2"
            >
              <span>{step === 1 ? "Next: Interests" : "Next: Match places"}</span>
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinishCreateTrip}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#252A34] px-5 text-sm font-bold text-white transition hover:bg-[#3a4150] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#252A34] focus-visible:ring-offset-2"
            >
              <Sparkles size={16} aria-hidden="true" />
              <span>Generate my trip plan</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}