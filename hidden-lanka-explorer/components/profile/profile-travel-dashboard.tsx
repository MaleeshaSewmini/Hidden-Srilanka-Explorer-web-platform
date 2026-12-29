"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Bell,
  BookOpen,
  Compass,
  Heart,
  LoaderCircle,
  MapPin,
  Plus,
  Shield,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import ProfileTravelMap, {
  type VisitedPlacePoint,
} from "@/components/profile/profile-travel-map";

type PlaceSummary = {
  id: string;
  name: string;
  slug: string | null;
  district: string | null;
  latitude: number | null;
  longitude: number | null;
  status?: string | null;
  created_at?: string | null;
};

type TripSummary = {
  id: string;
  title: string;
  status: string;
  start_date: string | null;
  end_date: string | null;
  duration_days: number;
};

type TripStop = {
  id: string;
  trip_id: string;
  place_id: string;
  is_visited: boolean;
  visited_at: string | null;
};

type SavedPlace = { place_id: string; created_at: string };
type UserLike = { place_id: string; created_at: string };
type TravelCollection = { id: string; name: string; created_at: string };
type CollectionPlace = { collection_id: string; place_id: string };
type JournalEntry = {
  id: string;
  place_id: string | null;
  title: string;
  body: string;
  visited_on: string | null;
  is_public: boolean;
  created_at: string;
};
type ReviewSummary = {
  id: string;
  place_id: string;
  rating: number | null;
  body: string;
  created_at: string;
};
type UserNotification = {
  id: string;
  user_id?: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
};
type LocalTrip = {
  id: string;
  user_id?: string;
  title: string;
  status?: string;
  start_date?: string | null;
  end_date?: string | null;
  duration_days?: number;
  updated_at?: string;
  destinations?: Array<{
    id?: string;
    trip_id?: string;
    place_id: string;
    is_visited?: boolean;
    visited_at?: string | null;
    place?: Partial<PlaceSummary> & Pick<PlaceSummary, "id" | "name">;
  }>;
};
type ActivityItem = {
  id: string;
  label: string;
  detail: string;
  created_at: string;
  place_id?: string;
};
type DashboardTab =
  | "overview"
  | "trips"
  | "contributions"
  | "wishlist"
  | "journal"
  | "notifications"
  | "settings";

const supabase = createClient();
const LOCAL_TRIPS_KEY = "lanka_personalized_trips";
const LOCAL_SAVED_PLACES_KEY = "hidden-lanka-trip";
const LOCAL_LIKES_KEY = "hidden-lanka-likes";
const LOCAL_REVIEWS_KEY = "lanka_real_community_reviews";
const LOCAL_NOTIFICATIONS_KEY = "lanka_in_app_notifications";

function profileStorageKey(userId: string, suffix: string) {
  return `hidden-lanka-profile:${userId}:${suffix}`;
}

function readLocalArray(key: string): unknown[] {
  const raw = localStorage.getItem(key);
  if (!raw) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    throw new Error(`Saved profile data in "${key}" is not a list.`);
  }
  return parsed;
}

function writeLocalValue(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isLocalTrip(value: unknown): value is LocalTrip {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    typeof value.user_id === "string"
  );
}

function isPlaceSummary(value: unknown): value is PlaceSummary {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string"
  );
}

function isTravelCollection(value: unknown): value is TravelCollection {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.created_at === "string"
  );
}

function isJournalEntry(value: unknown): value is JournalEntry {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    typeof value.body === "string" &&
    typeof value.created_at === "string" &&
    typeof value.is_public === "boolean"
  );
}

function isUserNotification(value: unknown): value is UserNotification {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    typeof value.message === "string" &&
    typeof value.is_read === "boolean" &&
    typeof value.created_at === "string"
  );
}

function displayDate(value?: string | null) {
  if (!value) return "Date not set";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date not set"
    : date.toLocaleDateString("en", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
}

const fieldClass =
  "w-full rounded-lg border border-[#dfe5df] bg-white px-3 py-2.5 text-sm text-[#20372b] focus:border-[#315c40] focus:outline-none focus:ring-2 focus:ring-[#315c40]/15";
const primaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#244d37] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#183b29] disabled:cursor-not-allowed disabled:opacity-60";

function getErrorMessage(error: unknown) {
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }
  return "Could not load your travel information.";
}

export default function ProfileTravelDashboard({ userId }: { userId: string }) {
  const [activeTab, setActiveTab] = useState<DashboardTab>("overview");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [trips, setTrips] = useState<TripSummary[]>([]);
  const [tripStops, setTripStops] = useState<TripStop[]>([]);
  const [savedPlaces, setSavedPlaces] = useState<SavedPlace[]>([]);
  const [likes, setLikes] = useState<UserLike[]>([]);
  const [submittedPlaces, setSubmittedPlaces] = useState<PlaceSummary[]>([]);
  const [reviews, setReviews] = useState<ReviewSummary[]>([]);
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [collections, setCollections] = useState<TravelCollection[]>([]);
  const [collectionPlaces, setCollectionPlaces] = useState<CollectionPlace[]>([]);
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([]);
  const [placesById, setPlacesById] = useState<Record<string, PlaceSummary>>({});

  const [newCollectionName, setNewCollectionName] = useState("");
  const [selectedCollectionId, setSelectedCollectionId] = useState("");
  const [selectedSavedPlaceId, setSelectedSavedPlaceId] = useState("");
  const [journalTitle, setJournalTitle] = useState("");
  const [journalBody, setJournalBody] = useState("");
  const [journalDate, setJournalDate] = useState("");
  const [journalPlaceId, setJournalPlaceId] = useState("");
  const [journalIsPublic, setJournalIsPublic] = useState(false);
  const [profileIsPublic, setProfileIsPublic] = useState(true);
  const [newPassword, setNewPassword] = useState("");
  const [savingAction, setSavingAction] = useState(false);

  useEffect(() => {
    let active = true;

    function loadTravelData() {
      setLoading(true);
      setLoadError("");

      try {
        const storedTrips = readLocalArray(LOCAL_TRIPS_KEY)
          .filter(isLocalTrip)
          .filter((trip) => trip.user_id === userId);
        const tripRows = storedTrips.map((trip): TripSummary => ({
          id: trip.id,
          title: trip.title,
          status: trip.status || "planning",
          start_date: trip.start_date ?? null,
          end_date: trip.end_date ?? null,
          duration_days: trip.duration_days ?? trip.destinations?.length ?? 0,
        }));
        const stopRows: TripStop[] = storedTrips.flatMap((trip) =>
          (trip.destinations ?? [])
            .filter((stop) => typeof stop.place_id === "string")
            .map((stop, index) => ({
              id: stop.id || `${trip.id}-stop-${index}`,
              trip_id: trip.id,
              place_id: stop.place_id,
              is_visited: Boolean(stop.is_visited),
              visited_at: stop.visited_at ?? null,
            }))
        );
        const savedRows: SavedPlace[] = readLocalArray(LOCAL_SAVED_PLACES_KEY)
          .filter((id): id is string => typeof id === "string")
          .map((place_id) => ({ place_id, created_at: "" }));
        const likeRows: UserLike[] = readLocalArray(LOCAL_LIKES_KEY)
          .filter((id): id is string => typeof id === "string")
          .map((place_id) => ({ place_id, created_at: "" }));
        const storedReviews = readLocalArray(LOCAL_REVIEWS_KEY).filter(
          (item): item is Record<string, unknown> =>
            isRecord(item) && item.author_id === userId
        );
        const reviewRows: ReviewSummary[] = storedReviews
          .filter(
            (review) =>
              typeof review.id === "string" &&
              typeof review.place_id === "string" &&
              typeof review.body === "string" &&
              typeof review.created_at === "string"
          )
          .map((review) => ({
            id: review.id as string,
            place_id: review.place_id as string,
            rating: typeof review.rating === "number" ? review.rating : null,
            body: review.body as string,
            created_at: review.created_at as string,
          }));
        const submissionRows = readLocalArray(
          profileStorageKey(userId, "submissions")
        ).filter(isPlaceSummary);
        const notificationRows = readLocalArray(LOCAL_NOTIFICATIONS_KEY)
          .filter(isUserNotification)
          .filter((notification) => notification.user_id === userId)
          .slice(0, 30);
        const collectionRows = readLocalArray(
          profileStorageKey(userId, "collections")
        ).filter(isTravelCollection);
        const collectionPlaceRows = readLocalArray(
          profileStorageKey(userId, "collection-places")
        ).filter(
          (item): item is CollectionPlace =>
            isRecord(item) &&
            typeof item.collection_id === "string" &&
            typeof item.place_id === "string"
        );
        const journalRows = readLocalArray(
          profileStorageKey(userId, "journal")
        ).filter(isJournalEntry);
        const placeRows: PlaceSummary[] = [
          ...storedTrips.flatMap((trip) =>
            (trip.destinations ?? [])
              .map((stop) => stop.place)
              .filter(isPlaceSummary)
              .map((place) => ({
                id: place.id,
                name: place.name,
                slug: typeof place.slug === "string" ? place.slug : null,
                district:
                  typeof place.district === "string" ? place.district : null,
                latitude:
                  typeof place.latitude === "number" ? place.latitude : null,
                longitude:
                  typeof place.longitude === "number" ? place.longitude : null,
              }))
          ),
          ...submissionRows,
          ...storedReviews
            .filter(
              (review) =>
                typeof review.place_id === "string" &&
                typeof review.place_name === "string"
            )
            .map((review) => ({
              id: review.place_id as string,
              name: review.place_name as string,
              slug: null,
              district:
                typeof review.place_district === "string"
                  ? review.place_district
                  : null,
              latitude: null,
              longitude: null,
            })),
        ];
        const uniquePlaces = Object.fromEntries(
          placeRows.map((place) => [place.id, place])
        );
        for (const saved of savedRows) {
          if (!uniquePlaces[saved.place_id]) {
            uniquePlaces[saved.place_id] = {
              id: saved.place_id,
              name: `Saved destination ${saved.place_id.slice(0, 8)}`,
              slug: null,
              district: null,
              latitude: null,
              longitude: null,
            };
          }
        }

        if (!active) return;
        setTrips(tripRows);
        setTripStops(stopRows);
        setSavedPlaces(savedRows);
        setLikes(likeRows);
        setSubmittedPlaces(submissionRows);
        setReviews(reviewRows);
        setNotifications(notificationRows);
        setCollections(collectionRows);
        setCollectionPlaces(collectionPlaceRows);
        setJournalEntries(journalRows);
        setPlacesById(uniquePlaces);
        setProfileIsPublic(
          localStorage.getItem(profileStorageKey(userId, "profile-public")) !==
            "false"
        );
        setSelectedCollectionId((current) =>
          current || collectionRows[0]?.id || ""
        );
        setSelectedSavedPlaceId((current) =>
          current || savedRows[0]?.place_id || ""
        );
      } catch (error) {
        if (active) {
          console.error("PROFILE_TRAVEL_DATA_ERROR", error);
          setLoadError(
            error instanceof Error ? error.message : getErrorMessage(error)
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadTravelData();
    return () => {
      active = false;
    };
  }, [userId]);

  const visitedPlaces = useMemo(() => {
    const visitedByPlaceId = new Map<string, VisitedPlacePoint>();
    for (const stop of tripStops) {
      if (!stop.is_visited || visitedByPlaceId.has(stop.place_id)) continue;
      const place = placesById[stop.place_id];
      if (
        !place ||
        typeof place.latitude !== "number" ||
        typeof place.longitude !== "number" ||
        !Number.isFinite(place.latitude) ||
        !Number.isFinite(place.longitude)
      ) {
        continue;
      }
      visitedByPlaceId.set(place.id, {
        id: place.id,
        name: place.name,
        district: place.district,
        latitude: place.latitude,
        longitude: place.longitude,
      });
    }
    return [...visitedByPlaceId.values()];
  }, [tripStops, placesById]);

  const exploredDistrictCount = useMemo(
    () =>
      new Set(
        visitedPlaces
          .map((place) => place.district?.trim().toLowerCase())
          .filter((district): district is string => Boolean(district))
      ).size,
    [visitedPlaces]
  );

  const recentActivity = useMemo(() => {
    const activity: ActivityItem[] = [
      ...submittedPlaces.map((place) => ({
        id: `submission:${place.id}`,
        label: "Place submission",
        detail: `${place.name || "Untitled place"} · ${place.status || "pending review"}`,
        created_at: place.created_at || "",
        place_id: place.id,
      })),
      ...reviews.map((review) => ({
        id: `review:${review.id}`,
        label: "Review posted",
        detail: placesById[review.place_id]?.name || review.body,
        created_at: review.created_at,
        place_id: review.place_id,
      })),
      ...likes.map((like) => ({
        id: `like:${like.place_id}`,
        label: "Place liked",
        detail: placesById[like.place_id]?.name || "A destination",
        created_at: like.created_at,
        place_id: like.place_id,
      })),
    ];
    return activity
      .sort(
        (first, second) =>
          new Date(second.created_at).getTime() -
          new Date(first.created_at).getTime()
      )
      .slice(0, 20);
  }, [submittedPlaces, reviews, likes, placesById]);

  const savedPlaceOptions = useMemo(
    () =>
      savedPlaces
        .map((saved) => placesById[saved.place_id])
        .filter((place): place is PlaceSummary => Boolean(place)),
    [savedPlaces, placesById]
  );

  const tabs: Array<{ id: DashboardTab; label: string; icon: typeof Compass }> = [
    { id: "overview", label: "Overview", icon: Compass },
    { id: "trips", label: "My Trips", icon: MapPin },
    { id: "contributions", label: "My Contributions", icon: Heart },
    { id: "wishlist", label: "Wishlist", icon: Plus },
    { id: "journal", label: "Travel Journal", icon: BookOpen },
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "settings", label: "Settings", icon: Shield },
  ];

  async function createCollection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = newCollectionName.trim();
    if (!name) return;
    setSavingAction(true);
    setActionError("");
    setActionMessage("");
    try {
      const collection: TravelCollection = {
        id: `collection-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name,
        created_at: new Date().toISOString(),
      };
      const updated = [collection, ...collections];
      writeLocalValue(profileStorageKey(userId, "collections"), updated);
      setCollections(updated);
      setSelectedCollectionId(collection.id);
      setNewCollectionName("");
      setActionMessage("Collection saved on this device.");
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Could not create collection."
      );
    } finally {
      setSavingAction(false);
    }
  }

  async function addPlaceToCollection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedCollectionId || !selectedSavedPlaceId) return;
    setSavingAction(true);
    setActionError("");
    setActionMessage("");
    try {
      if (
        collectionPlaces.some(
          (item) =>
            item.collection_id === selectedCollectionId &&
            item.place_id === selectedSavedPlaceId
        )
      ) {
        setActionMessage("That destination is already in this collection.");
        return;
      }
      const updated = [
        ...collectionPlaces,
        { collection_id: selectedCollectionId, place_id: selectedSavedPlaceId },
      ];
      writeLocalValue(profileStorageKey(userId, "collection-places"), updated);
      setCollectionPlaces(updated);
      setActionMessage("Destination added to collection on this device.");
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Could not add destination."
      );
    } finally {
      setSavingAction(false);
    }
  }

  async function removeCollectionPlace(collectionId: string, placeId: string) {
    setActionError("");
    setActionMessage("");
    try {
      const updated = collectionPlaces.filter(
        (item) =>
          item.collection_id !== collectionId || item.place_id !== placeId
      );
      writeLocalValue(profileStorageKey(userId, "collection-places"), updated);
      setCollectionPlaces(updated);
      setActionMessage("Destination removed from collection.");
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Could not remove destination."
      );
    }
  }

  async function deleteCollection(collectionId: string) {
    setActionError("");
    setActionMessage("");
    try {
      const updatedCollections = collections.filter(
        (collection) => collection.id !== collectionId
      );
      const updatedPlaces = collectionPlaces.filter(
        (item) => item.collection_id !== collectionId
      );
      writeLocalValue(
        profileStorageKey(userId, "collections"),
        updatedCollections
      );
      writeLocalValue(
        profileStorageKey(userId, "collection-places"),
        updatedPlaces
      );
      setCollections(updatedCollections);
      setCollectionPlaces(updatedPlaces);
      setSelectedCollectionId((current) =>
        current === collectionId ? updatedCollections[0]?.id || "" : current
      );
      setActionMessage("Collection deleted from this device.");
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Could not delete collection."
      );
    }
  }

  async function saveJournalEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingAction(true);
    setActionError("");
    setActionMessage("");
    try {
      const entry: JournalEntry = {
        id: `journal-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        place_id: journalPlaceId || null,
        title: journalTitle.trim(),
        body: journalBody.trim(),
        visited_on: journalDate || null,
        is_public: journalIsPublic,
        created_at: new Date().toISOString(),
      };
      const updated = [entry, ...journalEntries];
      writeLocalValue(profileStorageKey(userId, "journal"), updated);
      setJournalEntries(updated);
      setJournalTitle("");
      setJournalBody("");
      setJournalDate("");
      setJournalPlaceId("");
      setJournalIsPublic(false);
      setActionMessage("Journal entry saved on this device.");
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Could not save journal entry."
      );
    } finally {
      setSavingAction(false);
    }
  }

  async function deleteJournalEntry(entryId: string) {
    setActionError("");
    setActionMessage("");
    try {
      const updated = journalEntries.filter((entry) => entry.id !== entryId);
      writeLocalValue(profileStorageKey(userId, "journal"), updated);
      setJournalEntries(updated);
      setActionMessage("Journal entry deleted from this device.");
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Could not delete journal entry."
      );
    }
  }

  async function markNotificationRead(notificationId: string) {
    setActionError("");
    try {
      const allNotifications = readLocalArray(LOCAL_NOTIFICATIONS_KEY).filter(
        isUserNotification
      );
      const updatedAll = allNotifications.map((notification) =>
        notification.id === notificationId
          ? { ...notification, is_read: true }
          : notification
      );
      writeLocalValue(LOCAL_NOTIFICATIONS_KEY, updatedAll);
      setNotifications(
        updatedAll.filter((notification) => notification.user_id === userId).slice(0, 30)
      );
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : "Could not update notification."
      );
    }
  }

  function updateProfileVisibility(isPublic: boolean) {
    setActionError("");
    setActionMessage("");
    try {
      writeLocalValue(
        profileStorageKey(userId, "profile-public"),
        isPublic
      );
      setProfileIsPublic(isPublic);
      setActionMessage("Visibility preference saved on this device.");
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : "Could not save your visibility preference."
      );
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingAction(true);
    setActionError("");
    setActionMessage("");
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword("");
      setActionMessage("Password updated successfully.");
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Could not update password."
      );
    } finally {
      setSavingAction(false);
    }
  }

  const currentTab = tabs.find((tab) => tab.id === activeTab)?.label ?? "Overview";
  const completedTripCount = trips.filter(
    (trip) => trip.status.toLowerCase() === "completed"
  ).length;

  if (loading) {
    return (
      <section className="mx-auto mt-8 flex max-w-5xl items-center justify-center gap-2 rounded-2xl bg-white p-8 text-sm text-[#516258] shadow-sm">
        <LoaderCircle className="h-4 w-4 animate-spin" />
        Loading your travel dashboard…
      </section>
    );
  }

  return (
    <section className="mx-auto mt-8 max-w-5xl space-y-5">
     
      {loadError && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          Could not load locally saved profile features: {loadError}
        </div>
      )}
      <div className="overflow-x-auto rounded-xl border border-[#dfe5df] bg-white p-2">
        <nav aria-label="Profile sections" className="flex min-w-max gap-1">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setActiveTab(id);
                setActionError("");
                setActionMessage("");
              }}
              aria-current={activeTab === id ? "page" : undefined}
              className={`inline-flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
                activeTab === id
                  ? "bg-[#244d37] text-white"
                  : "text-[#516258] hover:bg-[#edf2eb]"
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </nav>
      </div>

      <div className="rounded-2xl border border-[#dfe5df] bg-white p-5 shadow-sm sm:p-7">
        <div className="mb-5">
          <h2 className="text-xl font-bold text-[#20372b]">{currentTab}</h2>
          <p className="mt-1 text-sm text-[#718077]">
            Your travel activity and saved memories, all in one place.
          </p>
        </div>

        {(actionError || actionMessage) && (
          <p
            role={actionError ? "alert" : "status"}
            className={`mb-4 rounded-lg px-3 py-2 text-sm ${
              actionError
                ? "bg-rose-50 text-rose-800"
                : "bg-emerald-50 text-emerald-800"
            }`}
          >
            {actionError || actionMessage}
          </p>
        )}

        {activeTab === "overview" && (
          <div className="space-y-6">
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                { label: "Destinations visited", value: visitedPlaces.length },
                { label: "Districts explored", value: exploredDistrictCount },
                { label: "Trips completed", value: completedTripCount },
              ].map((stat) => (
                <div key={stat.label} className="rounded-xl bg-[#edf2eb] p-4">
                  <p className="text-sm text-[#516258]">{stat.label}</p>
                  <p className="mt-2 text-3xl font-bold text-[#244d37]">{stat.value}</p>
                </div>
              ))}
            </div>

            <div>
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 className="font-bold text-[#20372b]">My travel map</h3>
                <span className="text-xs text-[#718077]">
                  Based on places marked visited in your trips
                </span>
              </div>
              {visitedPlaces.length > 0 ? (
                <ProfileTravelMap places={visitedPlaces} />
              ) : (
                <p className="rounded-xl bg-[#f6f8f6] p-4 text-sm text-[#718077]">
                  Mark destinations as visited in one of your trips to see them here.
                </p>
              )}
            </div>

            <div>
              <h3 className="mb-3 font-bold text-[#20372b]">Recent activity</h3>
              {recentActivity.length === 0 ? (
                <p className="rounded-xl bg-[#f6f8f6] p-4 text-sm text-[#718077]">
                  Your reviews, likes, and place submissions will appear here.
                </p>
              ) : (
                <ul className="divide-y divide-[#edf0ed]">
                  {recentActivity.slice(0, 8).map((activity) => (
                    <li key={activity.id} className="flex items-start justify-between gap-3 py-3">
                      <div>
                        <p className="text-sm font-semibold text-[#20372b]">
                          {activity.label}
                        </p>
                        <p className="mt-0.5 text-sm text-[#516258]">
                          {activity.place_id && placesById[activity.place_id]?.slug ? (
                            <Link
                              className="underline decoration-[#c99a43]"
                              href={`/places/${placesById[activity.place_id].slug}`}
                            >
                              {activity.detail}
                            </Link>
                          ) : (
                            activity.detail
                          )}
                        </p>
                      </div>
                      <time className="shrink-0 text-xs text-[#718077]">
                        {displayDate(activity.created_at)}
                      </time>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {activeTab === "trips" && (
          <div className="space-y-3">
            {trips.length === 0 ? (
              <div className="rounded-xl bg-[#f6f8f6] p-5 text-sm text-[#516258]">
                No trips yet. Start planning your first journey.
                <Link className="ml-2 font-bold text-[#244d37] underline" href="/dashboard/trips">
                  Open trip planner
                </Link>
              </div>
            ) : (
              trips.map((trip) => {
                const stops = tripStops.filter((stop) => stop.trip_id === trip.id);
                const visited = stops.filter((stop) => stop.is_visited).length;
                return (
                  <article
                    key={trip.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-[#dfe5df] p-4 sm:flex-row sm:items-center"
                  >
                    <div>
                      <h3 className="font-bold text-[#20372b]">{trip.title}</h3>
                      <p className="mt-1 text-sm text-[#718077]">
                        {trip.duration_days} day{trip.duration_days === 1 ? "" : "s"} ·{" "}
                        {displayDate(trip.start_date)} · {visited}/{stops.length} stops visited
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="rounded-full bg-[#edf2eb] px-3 py-1 text-xs font-semibold capitalize text-[#315c40]">
                        {trip.status}
                      </span>
                      <Link
                        href="/dashboard/trips"
                        className="text-sm font-bold text-[#244d37] underline"
                      >
                        Open trips
                      </Link>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        )}

        {activeTab === "contributions" && (
          <div className="grid gap-6 lg:grid-cols-2">
            <div>
              <h3 className="mb-3 font-bold text-[#20372b]">
                Place submissions ({submittedPlaces.length})
              </h3>
              <p className="mb-3 text-xs text-[#718077]">
                Only submissions cached in this browser are shown; server-only history is not fetched.
              </p>C              {submittedPlaces.length === 0 ? (
                <p className="rounded-xl bg-[#f6f8f6] p-4 text-sm text-[#718077]">
                  You have not submitted any places yet.
                </p>
              ) : (
                <ul className="space-y-2">
                  {submittedPlaces.map((place) => (
                    <li key={place.id} className="rounded-lg border border-[#edf0ed] p-3">
                      <p className="font-semibold text-[#20372b]">{place.name}</p>
                      <p className="mt-1 text-xs capitalize text-[#718077]">
                        {place.status || "pending"} · {displayDate(place.created_at)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h3 className="mb-3 font-bold text-[#20372b]">
                Community reviews ({reviews.length})
              </h3>
              {reviews.length === 0 ? (
                <p className="rounded-xl bg-[#f6f8f6] p-4 text-sm text-[#718077]">
                  Your community reviews will appear here.
                </p>
              ) : (
                <ul className="space-y-2">
                  {reviews.map((review) => (
                    <li key={review.id} className="rounded-lg border border-[#edf0ed] p-3">
                      <p className="font-semibold text-[#20372b]">
                        {placesById[review.place_id]?.name || "Place review"}
                        {review.rating ? ` · ${review.rating}/5` : ""}
                      </p>
                      <p className="mt-1 line-clamp-3 text-sm text-[#516258]">
                        {review.body}
                      </p>
                      <time className="mt-2 block text-xs text-[#718077]">
                        {displayDate(review.created_at)}
                      </time>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {activeTab === "wishlist" && (
          <div className="space-y-6">
            <div>
              <h3 className="mb-3 font-bold text-[#20372b]">
                Saved destinations ({savedPlaceOptions.length})
              </h3>
              {savedPlaceOptions.length === 0 ? (
                <p className="rounded-xl bg-[#f6f8f6] p-4 text-sm text-[#718077]">
                  Save destinations while exploring to organize them here.
                </p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {savedPlaceOptions.map((place) => (
                    <Link
                      key={place.id}
                      href={place.slug ? `/places/${place.slug}` : "/places"}
                      className="rounded-lg border border-[#edf0ed] p-3 transition hover:bg-[#f6f8f6]"
                    >
                      <p className="font-semibold text-[#20372b]">{place.name}</p>
                      <p className="mt-1 text-xs text-[#718077]">
                        {place.district || "Sri Lanka"}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <form onSubmit={createCollection} className="space-y-3 rounded-xl bg-[#f6f8f6] p-4">
                <h3 className="font-bold text-[#20372b]">Create a collection</h3>
                <label className="block text-sm font-medium text-[#516258]">
                  Collection name
                  <input
                    required
                    maxLength={80}
                    value={newCollectionName}
                    onChange={(event) => setNewCollectionName(event.target.value)}
                    className={`${fieldClass} mt-1`}
                    placeholder="Weekend hikes"
                  />
                </label>
                <button className={primaryButtonClass} disabled={savingAction}>
                  <Plus className="h-4 w-4" />
                  Create collection
                </button>
              </form>

              {collections.length > 0 && savedPlaceOptions.length > 0 && (
                <form onSubmit={addPlaceToCollection} className="space-y-3 rounded-xl bg-[#f6f8f6] p-4">
                  <h3 className="font-bold text-[#20372b]">Organize a saved place</h3>
                  <label className="block text-sm font-medium text-[#516258]">
                    Collection
                    <select
                      required
                      value={selectedCollectionId}
                      onChange={(event) => setSelectedCollectionId(event.target.value)}
                      className={`${fieldClass} mt-1`}
                    >
                      {collections.map((collection) => (
                        <option key={collection.id} value={collection.id}>
                          {collection.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-sm font-medium text-[#516258]">
                    Saved destination
                    <select
                      required
                      value={selectedSavedPlaceId}
                      onChange={(event) => setSelectedSavedPlaceId(event.target.value)}
                      className={`${fieldClass} mt-1`}
                    >
                      {savedPlaceOptions.map((place) => (
                        <option key={place.id} value={place.id}>
                          {place.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button className={primaryButtonClass} disabled={savingAction}>
                    Add to collection
                  </button>
                </form>
              )}
            </div>

            {collections.length > 0 && (
              <div className="space-y-3">
                <h3 className="font-bold text-[#20372b]">My collections</h3>
                {collections.map((collection) => {
                  const places = collectionPlaces
                    .filter((item) => item.collection_id === collection.id)
                    .map((item) => placesById[item.place_id])
                    .filter((place): place is PlaceSummary => Boolean(place));
                  return (
                    <section key={collection.id} className="rounded-xl border border-[#dfe5df] p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <h4 className="font-bold text-[#20372b]">{collection.name}</h4>
                          <p className="text-xs text-[#718077]">
                            {places.length} saved destination{places.length === 1 ? "" : "s"}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void deleteCollection(collection.id)}
                          aria-label={`Delete ${collection.name} collection`}
                          className="rounded-lg p-2 text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      {places.length > 0 ? (
                        <ul className="mt-3 divide-y divide-[#edf0ed]">
                          {places.map((place) => (
                            <li
                              key={place.id}
                              className="flex items-center justify-between gap-3 py-2"
                            >
                              <Link
                                href={place.slug ? `/places/${place.slug}` : "/places"}
                                className="text-sm font-medium text-[#315c40] underline"
                              >
                                {place.name}
                              </Link>
                              <button
                                type="button"
                                onClick={() =>
                                  void removeCollectionPlace(collection.id, place.id)
                                }
                                className="text-xs text-rose-700 hover:underline"
                              >
                                Remove
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-3 text-sm text-[#718077]">
                          Add saved destinations to this collection above.
                        </p>
                      )}
                    </section>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === "journal" && (
          <div className="space-y-6">
            <form onSubmit={saveJournalEntry} className="grid gap-3 rounded-xl bg-[#f6f8f6] p-4">
              <h3 className="font-bold text-[#20372b]">Write a travel memory</h3>
              <input
                required
                maxLength={120}
                value={journalTitle}
                onChange={(event) => setJournalTitle(event.target.value)}
                className={fieldClass}
                placeholder="Entry title"
              />
              <textarea
                required
                maxLength={10000}
                value={journalBody}
                onChange={(event) => setJournalBody(event.target.value)}
                className={`${fieldClass} min-h-32`}
                placeholder="Write about your experience…"
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm font-medium text-[#516258]">
                  Visited on
                  <input
                    type="date"
                    value={journalDate}
                    onChange={(event) => setJournalDate(event.target.value)}
                    className={`${fieldClass} mt-1`}
                  />
                </label>
                <label className="text-sm font-medium text-[#516258]">
                  Related destination
                  <select
                    value={journalPlaceId}
                    onChange={(event) => setJournalPlaceId(event.target.value)}
                    className={`${fieldClass} mt-1`}
                  >
                    <option value="">No destination selected</option>
                    {Object.values(placesById).map((place) => (
                      <option key={place.id} value={place.id}>
                        {place.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="flex items-start gap-2 text-sm text-[#516258]">
                <input
                  type="checkbox"
                  checked={journalIsPublic}
                  onChange={(event) => setJournalIsPublic(event.target.checked)}
                  className="mt-1 accent-[#244d37]"
                />
                <span>
                  Mark this entry public in this browser. It will not be published to other users.
                </span>
              </label>
              <button className={`${primaryButtonClass} justify-self-start`} disabled={savingAction}>
                <BookOpen className="h-4 w-4" />
                Save journal Entry
              </button>
            </form>

            {journalEntries.length === 0 ? (
                <p className="rounded-xl bg-[#f6f8f6] p-4 text-sm text-[#718077]">
                  Your travel journal entries will appear here. Entries are private by default.
                </p>
              ) : (
                <div className="space-y-3">
                  {journalEntries.map((entry) => (
                    <article key={entry.id} className="rounded-xl border border-[#dfe5df] p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="font-bold text-[#20372b]">{entry.title}</h3>
                          <p className="mt-1 text-xs text-[#718077]">
                            {entry.visited_on
                              ? `Visited ${displayDate(entry.visited_on)}`
                              : displayDate(entry.created_at)}
                            {entry.place_id && placesById[entry.place_id]
                              ? ` · ${placesById[entry.place_id].name}`
                              : ""}
                            {entry.is_public ? " · Public entry" : " · Private entry"}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void deleteJournalEntry(entry.id)}
                          aria-label={`Delete journal entry ${entry.title}`}
                          className="rounded-lg p-2 text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[#516258]">
                        {entry.body}
                      </p>
                    </article>
                  ))}
                </div>
            )}
          </div>
        )}

        {activeTab === "notifications" && (
          notifications.length === 0 ? (
            <p className="rounded-xl bg-[#f6f8f6] p-4 text-sm text-[#718077]">
              You don’t have any notifications yet.
            </p>
          ) : (
            <ul className="divide-y divide-[#edf0ed]">
              {notifications.map((notification) => (
                <li
                  key={notification.id}
                  className={`flex items-start justify-between gap-4 py-4 ${
                    notification.is_read ? "opacity-70" : ""
                  }`}
                >
                  <div>
                    <p className="font-semibold text-[#20372b]">
                      {notification.title}
                      {!notification.is_read && (
                        <span className="ml-2 inline-block h-2 w-2 rounded-full bg-[#c99a43]" />
                      )}
                    </p>
                    <p className="mt-1 text-sm text-[#516258]">{notification.message}</p>
                    <time className="mt-1 block text-xs text-[#718077]">
                      {displayDate(notification.created_at)}
                    </time>
                  </div>
                  {!notification.is_read && (
                    <button
                      type="button"
                      onClick={() => void markNotificationRead(notification.id)}
                      className="shrink-0 text-xs font-semibold text-[#315c40] underline"
                    >
                      Mark read
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )
        )}

        {activeTab === "settings" && (
          <div className="space-y-6">
            <div className="space-y-3 rounded-xl bg-[#f6f8f6] p-4">
              <h3 className="font-bold text-[#20372b]">Profile privacy</h3>
              <label className="flex items-start gap-2 text-sm text-[#516258]">
                <input
                  type="checkbox"
                  checked={profileIsPublic}
                  onChange={(event) => updateProfileVisibility(event.target.checked)}
                  className="mt-1 accent-[#244d37]"
                />
                <span>Mark my profile as public on this device.</span>
              </label>
              <p className="text-xs text-[#718077]">
                This local preference does not change public visibility for other users.
              </p>
            </div>

            <form onSubmit={changePassword} className="max-w-lg space-y-3">
              <h3 className="font-bold text-[#20372b]">Account security</h3>
              <label className="block text-sm font-medium text-[#516258]">
                New password
                <input
                  required
                  minLength={8}
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  className={`${fieldClass} mt-1`}
                />
              </label>
              <p className="text-xs text-[#718077]">
                Use at least 8 characters. Password changes use Supabase Auth and do not read or write profile tables.
              </p>
              <button className={primaryButtonClass} disabled={savingAction}>
                Update password
              </button>
            </form>
          </div>
        )}
      </div>
    </section>
  );
}
