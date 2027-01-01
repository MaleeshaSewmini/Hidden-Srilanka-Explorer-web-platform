"use client";

import {
  ChangeEvent,
  FormEvent,
  ReactNode,
  useEffect,
  useState,
} from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const PlaceLocationPicker = dynamic(
  () => import("@/components/Home/map-section"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-72 items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 text-sm text-slate-500">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-600" />
        Loading map...
      </div>
    ),
  }
);

const supabase = createClient();

const DISTRICTS = [
  "Ampara",
  "Anuradhapura",
  "Badulla",
  "Batticaloa",
  "Colombo",
  "Galle",
  "Gampaha",
  "Hambantota",
  "Jaffna",
  "Kalutara",
  "Kandy",
  "Kegalle",
  "Kilinochchi",
  "Kurunegala",
  "Mannar",
  "Matale",
  "Matara",
  "Monaragala",
  "Mullaitivu",
  "Nuwara Eliya",
  "Polonnaruwa",
  "Puttalam",
  "Ratnapura",
  "Trincomalee",
  "Vavuniya",
];

const ACTIVITIES = [
  "Hiking",
  "Photography",
  "Swimming",
  "Camping",
  "Wildlife Watching",
  "Bird Watching",
  "Sightseeing",
  "Cultural Experience",
  "Water Activities",
  "Picnic",
];

const TRANSPORT_OPTIONS = [
  "Car",
  "Bus",
  "Tuk-tuk",
  "Motorcycle",
  "Walking",
  "Train",
];

const NAV_ITEMS = [
  { id: "basics", label: "Basic Information" },
  { id: "location", label: "Location" },
  { id: "visit", label: "Visit Details" },
  { id: "travel", label: "Getting There" },
  { id: "activities", label: "Activities" },
  { id: "safety", label: "Safety" },
  { id: "photo", label: "Photo" },
  { id: "tips", label: "Local Tips" },
];

type Category = {
  id: string;
  name: string;
};

// =====================================================
// UI HELPERS (presentation only)
// =====================================================

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm transition placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100";

function Section({
  id,
  icon,
  tint,
  title,
  subtitle,
  children,
}: {
  id: string;
  icon: string;
  tint: string;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className="scroll-mt-24 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
    >
      <div className="mb-6 flex items-start gap-4">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-xl ${tint}`}
        >
          {icon}
        </div>
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
          <p className="mt-0.5 text-base text-black">{subtitle}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function Field({
  htmlFor,
  label,
  required,
  full,
  hint,
  children,
}: {
  htmlFor: string;
  label: string;
  required?: boolean;
  full?: boolean;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={full ? "sm:col-span-2" : ""}>
      <label
        htmlFor={htmlFor}
        className="mb-1.5 flex items-center justify-between text-base font-medium text-black"
      >
        <span>
          {label}
          {required && <span className="ml-0.5 text-rose-500">*</span>}
        </span>
        {hint && (
          <span className="text-xs font-normal text-slate-400">{hint}</span>
        )}
      </label>
      {children}
    </div>
  );
}

export default function AddPlacePage() {
  const router = useRouter();

  // =====================================================
  // CATEGORY
  // =====================================================

  const [categories, setCategories] = useState<Category[]>([]);

  const [loadingCategories, setLoadingCategories] = useState(true);

  // =====================================================
  // SUBMISSION
  // =====================================================

  const [submitting, setSubmitting] = useState(false);

  const [message, setMessage] = useState("");

  const [errorMessage, setErrorMessage] = useState("");

  // =====================================================
  // BASIC INFORMATION
  // =====================================================

  const [name, setName] = useState("");

  const [categoryId, setCategoryId] = useState("");

  const [district, setDistrict] = useState("");

  const [nearestTown, setNearestTown] = useState("");

  const [address, setAddress] = useState("");

  const [shortDescription, setShortDescription] = useState("");

  const [description, setDescription] = useState("");

  // =====================================================
  // LOCATION
  // =====================================================

  const [latitude, setLatitude] = useState<number | null>(null);

  const [longitude, setLongitude] = useState<number | null>(null);

  // =====================================================
  // VISIT INFORMATION
  // =====================================================

  const [difficulty, setDifficulty] = useState("Moderate");

  const [bestSeason, setBestSeason] = useState("");

  const [bestTime, setBestTime] = useState("");

  const [visitDuration, setVisitDuration] = useState("");

  const [entranceFee, setEntranceFee] = useState("");

  const [openingHours, setOpeningHours] = useState("");

  const [distanceFromColombo, setDistanceFromColombo] = useState("");

  const [accessibility, setAccessibility] = useState("");

  // =====================================================
  // TRAVEL
  // =====================================================

  const [transport, setTransport] = useState<string[]>([]);

  const [roadCondition, setRoadCondition] = useState("Good");

  // =====================================================
  // ACTIVITIES
  // =====================================================

  const [activities, setActivities] = useState<string[]>([]);

  // =====================================================
  // SAFETY
  // =====================================================

  const [safetyLevel, setSafetyLevel] = useState("Moderate");

  const [safetyTips, setSafetyTips] = useState("");

  const [warnings, setWarnings] = useState("");

  // =====================================================
  // IMAGE
  // =====================================================

  const [heroImage, setHeroImage] = useState<File | null>(null);

  const [imagePreview, setImagePreview] = useState<string | null>(null);

  // =====================================================
  // HIDDEN TIPS
  // =====================================================

  const [hiddenTips, setHiddenTips] = useState("");

  // =====================================================
  // LOAD CATEGORIES
  // =====================================================

  useEffect(() => {
    let cancelled = false;

    async function loadCategories() {
      try {
        const { data, error } = await supabase
          .from("categories")
          .select("id, name")
          .order("name", {
            ascending: true,
          });

        if (error) {
          throw error;
        }

        if (!cancelled) {
          setCategories(data ?? []);
        }
      } catch (error) {
        console.error("CATEGORY LOAD ERROR:", error);

        if (!cancelled) {
          setErrorMessage(
            error instanceof Error
              ? `Unable to load categories: ${error.message}`
              : "Unable to load categories."
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingCategories(false);
        }
      }
    }

    void loadCategories();

    return () => {
      cancelled = true;
    };
  }, []);

  // =====================================================
  // ACTIVITIES
  // =====================================================

  function handleActivityChange(activity: string) {
    setActivities((current) =>
      current.includes(activity)
        ? current.filter((item) => item !== activity)
        : [...current, activity]
    );
  }

  function handleTransportChange(mode: string) {
    setTransport((current) =>
      current.includes(mode)
        ? current.filter((item) => item !== mode)
        : [...current, mode]
    );
  }

  // =====================================================
  // IMAGE
  // =====================================================

  function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setErrorMessage("Please select a JPEG, PNG, or WebP image.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage("Image must be smaller than 5MB.");
      return;
    }

    setErrorMessage("");

    if (imagePreview) {
      URL.revokeObjectURL(imagePreview);
    }

    const previewUrl = URL.createObjectURL(file);

    setHeroImage(file);

    setImagePreview(previewUrl);
  }

  function removeImage() {
    if (imagePreview) {
      URL.revokeObjectURL(imagePreview);
    }

    setHeroImage(null);

    setImagePreview(null);
  }

  // =====================================================
  // CURRENT LOCATION
  // =====================================================

  function useCurrentLocation() {
    if (!navigator.geolocation) {
      setErrorMessage("Geolocation is not supported by your browser.");

      return;
    }

    setErrorMessage("");

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));

        const lng = Number(position.coords.longitude.toFixed(6));

        setLatitude(lat);

        setLongitude(lng);
      },
      () => {
        setErrorMessage(
          "Unable to access your current location. Please select the location manually on the map."
        );
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  }

  // =====================================================
  // SLUG
  // =====================================================

  function createSlug(value: string) {
    return value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-");
  }

  // =====================================================
  // IMAGE UPLOAD
  // =====================================================

  async function uploadHeroImage(placeSlug: string): Promise<string | null> {
    if (!heroImage) {
      return null;
    }

    // Check authentication
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      throw new Error("Please log in before uploading images.");
    }

    // Validate image
    if (!heroImage.type.startsWith("image/")) {
      throw new Error("Please select a valid image.");
    }

    if (heroImage.size > 5 * 1024 * 1024) {
      throw new Error("Image size must be less than 5 MB.");
    }

    // Generate unique filename
    const extension =
      heroImage.name.split(".").pop()?.toLowerCase() || "jpg";

    const fileName = `${placeSlug}-${crypto.randomUUID()}.${extension}`;

    // Upload to existing place-images bucket
    const { data, error } = await supabase.storage
      .from("place-images")
      .upload(fileName, heroImage, {
        cacheControl: "3600",
        upsert: false,
        contentType: heroImage.type,
      });

    if (error) {
      console.error("Image upload error:", error);
      throw new Error(error.message);
    }

    // Generate public URL
    const { data: urlData } = supabase.storage
      .from("place-images")
      .getPublicUrl(data.path);

    return urlData.publicUrl;
  }

  // =====================================================
  // SUBMIT
  // =====================================================

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setMessage("");

    setErrorMessage("");

    // ---------------------------------------------------
    // VALIDATION
    // ---------------------------------------------------

    if (!name.trim()) {
      setErrorMessage("Please enter the place name.");
      return;
    }

    if (!categoryId) {
      setErrorMessage("Please select a category.");
      return;
    }

    if (!district) {
      setErrorMessage("Please select a district.");
      return;
    }

    if (!description.trim()) {
      setErrorMessage("Please provide a description.");
      return;
    }

    if (latitude === null || longitude === null) {
      setErrorMessage("Please select the place location on the map.");
      return;
    }

    // ---------------------------------------------------
    // START
    // ---------------------------------------------------

    try {
      setSubmitting(true);

      // -------------------------------------------------
      // SLUG
      // -------------------------------------------------

      const baseSlug = createSlug(name);

      if (!baseSlug) {
        throw new Error("Unable to create a valid place slug.");
      }

      // Add unique id to make slug unique
      const slug = `${baseSlug}-${crypto.randomUUID()}`;

      const selectedCategory = categories.find(
        (category) => category.id === categoryId
      );

      if (!selectedCategory) {
        throw new Error(
          "The selected category is unavailable. Please reload the page and try again."
        );
      }

      // -------------------------------------------------
      // IMAGE
      // -------------------------------------------------

      let imageUrl: string | null = null;

      if (heroImage) {
        imageUrl = await uploadHeroImage(slug);
      }

      // -------------------------------------------------
      // DATABASE OBJECT
      // -------------------------------------------------

      const placeData = {
        category_id: categoryId,

        slug,

        name: name.trim(),

        district,

        nearest_town: nearestTown.trim() || null,

        address: address.trim() || null,

        short_description: shortDescription.trim() || null,

        description: description.trim(),

        latitude,

        longitude,

        difficulty,

        best_season: bestSeason.trim() || null,

        best_time: bestTime.trim() || null,

        visit_duration: visitDuration.trim() || null,

        entrance_fee: entranceFee.trim() || null,

        opening_hours: openingHours.trim() || null,

        distance_from_colombo: distanceFromColombo
          ? Number(distanceFromColombo)
          : null,

        accessibility: accessibility.trim() || null,

        transport: transport.length ? transport.join(", ") : null,

        road_condition: roadCondition || null,

        activities,

        safety_level: safetyLevel,

        safety_tips: safetyTips.trim() || null,

        warnings: warnings.trim() || null,

        hero_image_url: imageUrl,

        hidden_tips: hiddenTips.trim() || null,

        status: "pending",

        is_verified: false,

        view_count: 0,

        like_count: 0,

        rating_avg: 0,

        rating_count: 0,
      };

      // -------------------------------------------------
      // INSERT
      // -------------------------------------------------

      const { error: insertError } = await supabase
        .from("places")
        .insert(placeData);

      // -------------------------------------------------
      // DATABASE ERROR
      // -------------------------------------------------

      if (insertError) {
        console.error("PLACES INSERT ERROR");

        console.error("Code:", insertError.code);

        console.error("Message:", insertError.message);

        console.error("Details:", insertError.details);

        console.error("Hint:", insertError.hint);

        throw new Error(insertError.message || "Failed to save the place.");
      }

      // -------------------------------------------------
      // SUCCESS
      // -------------------------------------------------

      setMessage(
        "Place submitted successfully! It will be reviewed before appearing publicly."
      );

      resetForm();

      /*
       * Redirect user to the places page
       * after showing the success message.
       */
      setTimeout(() => {
        router.push("/places");
      }, 1500);
    } catch (error) {
      console.error("ADD PLACE ERROR:", error);

      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong while submitting the place."
      );
    } finally {
      setSubmitting(false);
    }
  }

  // =====================================================
  // RESET
  // =====================================================

  function resetForm() {
    setName("");

    setCategoryId("");

    setDistrict("");

    setNearestTown("");

    setAddress("");

    setShortDescription("");

    setDescription("");

    setLatitude(null);

    setLongitude(null);

    setDifficulty("Moderate");

    setBestSeason("");

    setBestTime("");

    setVisitDuration("");

    setEntranceFee("");

    setOpeningHours("");

    setDistanceFromColombo("");

    setAccessibility("");

    setTransport([]);

    setRoadCondition("Good");

    setActivities([]);

    setSafetyLevel("Moderate");

    setSafetyTips("");

    setWarnings("");

    setHiddenTips("");

    removeImage();
  }

  // =====================================================
  // UI
  // =====================================================

  return (
    <main className="min-h-screen bg-slate-50 pb-32 text-slate-900">
      {/* HEADER */}
      <header className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-sky-40 to-white">
        {/* NATURE SCENE (decorative) */}
        

        <div className="relative mx-auto max-w-6xl px-4 pb-8 pt-4 sm:px-6 sm:pb-10 sm:pt-6">
          <Link
            href="/places"
            className="inline-flex items-center gap-1.5 rounded-lg text-base font-medium text-slate-900 transition hover:text-indigo-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100"
          >
            <span aria-hidden>←</span> Back to places
          </Link>

          <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Add a Hidden Place
          </h1>

          <p className="mt-2 max-w-xl text-lg text-slate-800">
            Share a Beautiful, interesting, or lesser-known place in Sri Lanka
            with other explorers.
          </p>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-8 px-4 pt-8 sm:px-6 lg:grid-cols-[220px_1fr]">
        {/* SIDE NAV */}
        <nav
          aria-label="Form sections"
          className="hidden lg:block"
        >
          <ul className="sticky top-8 space-y-1">
            {NAV_ITEMS.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                 className="block rounded-xl px-3 py-2 text-xl font-semibold font-Arial text-slate-700 transition hover:bg-white hover:text-indigo-700 hover:shadow-sm focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0">
          {/* SUCCESS */}
          {message && (
            <div
              className="mb-6 flex items-start gap-3 rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900"
              role="status"
              aria-live="polite"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sky-600 text-xs font-bold text-white">
                ✓
              </span>
              <div>{message}</div>
            </div>
          )}

          {/* ERROR */}
          {errorMessage && (
            <div
              className="mb-6 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"
              role="alert"
              aria-live="assertive"
            >
              <span className="flex h-2 w-6 shrink-0 items-center justify-center rounded-full bg-rose-600 text-base font-bold text-white">
                !
              </span>
              <div>{errorMessage}</div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6" noValidate>
            {/* BASIC INFORMATION */}
            <Section
              id="basics"
              icon="📍"
              tint="bg-indigo-50"
              title="Basic Information"
              subtitle="Tell us about the place you want to share."
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <Field htmlFor="name" label="Place Name" required full>
                  <input
                    id="name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Bambarakanda Falls"
                    required
                    className={inputClass}
                  />
                </Field>

                <Field htmlFor="category" label="Category" required>
                  <select
                    id="category"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    required
                    className={inputClass}
                  >
                    <option value="">
                      {loadingCategories
                        ? "Loading categories..."
                        : "Select category"}
                    </option>

                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field htmlFor="district" label="District" required>
                  <select
                    id="district"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    required
                    className={inputClass}
                  >
                    <option value="">Select District</option>

                    {DISTRICTS.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field htmlFor="nearestTown" label="Nearest Town">
                  <input
                    id="nearestTown"
                    type="text"
                    value={nearestTown}
                    onChange={(e) => setNearestTown(e.target.value)}
                    placeholder="e.g. Haputale"
                    className={inputClass}
                  />
                </Field>

                <Field htmlFor="address" label="Address">
                  <input
                    id="address"
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Road, village or area"
                    className={inputClass}
                  />
                </Field>

                <Field
                  htmlFor="shortDescription"
                  label="Short Description"
                  full
                  hint={`${shortDescription.length}/180`}
                >
                  <input
                    id="shortDescription"
                    type="text"
                    value={shortDescription}
                    onChange={(e) => setShortDescription(e.target.value)}
                    maxLength={180}
                    placeholder="A short description for place cards"
                    className={inputClass}
                  />
                </Field>

                <Field htmlFor="description" label="Description" required full>
                  <textarea
                    id="description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={6}
                    placeholder="Describe the place, what visitors can see, and what makes it special..."
                    required
                    className={inputClass}
                  />
                </Field>
              </div>
            </Section>

            {/* LOCATION */}
            <Section
              id="location"
              icon="🗺️"
              tint="bg-sky-50"
              title="Location"
              subtitle="Click on the map to set the coordinates."
            >
              <button
                type="button"
                onClick={useCurrentLocation}
                className="mb-4 inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100"
              >
                <span aria-hidden>📍</span> Use my current location
              </button>

              <div className="relative isolate z-0 overflow-hidden rounded-2xl border border-slate-200 [&_.leaflet-container]:z-0 [&_.leaflet-container]:h-[340px] [&_.leaflet-container]:w-full [&_.place-map]:h-[340px] [&_.place-map]:w-full">
                <PlaceLocationPicker
                  latitude={latitude}
                  longitude={longitude}
                  onLocationChange={(lat, lng) => {
                    setLatitude(Number(lat.toFixed(6)));

                    setLongitude(Number(lng.toFixed(6)));
                  }}
                />
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field htmlFor="latitude" label="Latitude">
                  <input
                    id="latitude"
                    value={latitude ?? ""}
                    readOnly
                    placeholder="Set from the map"
                    className={`${inputClass} bg-slate-50 text-slate-600`}
                  />
                </Field>

                <Field htmlFor="longitude" label="Longitude">
                  <input
                    id="longitude"
                    value={longitude ?? ""}
                    readOnly
                    placeholder="Set from the map"
                    className={`${inputClass} bg-slate-50 text-slate-600`}
                  />
                </Field>
              </div>

              {latitude !== null && longitude !== null && (
                <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-sky-50 px-3.5 py-1.5 text-sm font-medium text-sky-800">
                  <span aria-hidden>✓</span> Location Selected
                </div>
              )}
            </Section>

            {/* VISIT INFORMATION */}
            <Section
              id="visit"
              icon="🌿"
              tint="bg-violet-50"
              title="Visit Details"
              subtitle="Help travelers plan their visit."
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <Field htmlFor="difficulty" label="Difficulty">
                  <select
                    id="difficulty"
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value)}
                    className={inputClass}
                  >
                    <option value="Easy">Easy</option>
                    <option value="Moderate">Moderate</option>
                    <option value="Hard">Hard</option>
                    <option value="Very Hard">Very Hard</option>
                  </select>
                </Field>

                <Field htmlFor="bestSeason" label="Best Season">
                  <input
                    id="bestSeason"
                    value={bestSeason}
                    onChange={(e) => setBestSeason(e.target.value)}
                    placeholder="e.g. December - April"
                    className={inputClass}
                  />
                </Field>

                <Field htmlFor="bestTime" label="Best Time">
                  <input
                    id="bestTime"
                    value={bestTime}
                    onChange={(e) => setBestTime(e.target.value)}
                    placeholder="e.g. 6:00 AM - 10:00 AM"
                    className={inputClass}
                  />
                </Field>

                <Field htmlFor="visitDuration" label="Visit Duration">
                  <input
                    id="visitDuration"
                    value={visitDuration}
                    onChange={(e) => setVisitDuration(e.target.value)}
                    placeholder="e.g. 2 - 3 hours"
                    className={inputClass}
                  />
                </Field>

                <Field htmlFor="entranceFee" label="Entrance Fee">
                  <input
                    id="entranceFee"
                    value={entranceFee}
                    onChange={(e) => setEntranceFee(e.target.value)}
                    placeholder="e.g. Rs. 500 / Free"
                    className={inputClass}
                  />
                </Field>

                <Field htmlFor="openingHours" label="Opening Hours">
                  <input
                    id="openingHours"
                    value={openingHours}
                    onChange={(e) => setOpeningHours(e.target.value)}
                    placeholder="e.g. 6:00 AM - 6:00 PM"
                    className={inputClass}
                  />
                </Field>

                

                <Field htmlFor="accessibility" label="Accessibility">
                  <input
                    id="accessibility"
                    value={accessibility}
                    onChange={(e) => setAccessibility(e.target.value)}
                    placeholder="e.g. Moderate trail"
                    className={inputClass}
                  />
                </Field>
              </div>
            </Section>

            {/* TRAVEL & ACCESS */}
            <Section
              id="travel"
              icon="🚗"
              tint="bg-sky-50"
              title="Getting there"
              subtitle="Select all transportation modes visitors can use."
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <fieldset className="sm:col-span-2">
                  <legend className="mb-2 text-base font-medium text-slate-700">
                    Transportation Modes
                  </legend>
                  <div className="flex flex-wrap gap-2.5">
                    {TRANSPORT_OPTIONS.map((mode) => {
                      const selected = transport.includes(mode);

                      return (
                        <button
                          key={mode}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => handleTransportChange(mode)}
                          className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100 ${
                            selected
                              ? "border-indigo-600 bg-indigo-600 text-white shadow-sm"
                              : "border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700"
                          }`}
                        >
                          <span aria-hidden="true" className="text-xs">
                            {selected ? "✓" : "+"}
                          </span>
                          {mode}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                <Field htmlFor="roadCondition" label="Road Condition">
                  <select
                    id="roadCondition"
                    value={roadCondition}
                    onChange={(e) => setRoadCondition(e.target.value)}
                    className={inputClass}
                  >
                    <option value="Excellent">Excellent</option>
                    <option value="Good">Good</option>
                    <option value="Moderate">Moderate</option>
                    <option value="Poor">Poor</option>
                  </select>
                </Field>
              </div>
            </Section>

            {/* ACTIVITIES */}
            <Section
              id="activities"
              icon="🥾"
              tint="bg-indigo-50"
              title="Activities"
              subtitle="Select the activities visitors can enjoy."
            >
              <div className="flex flex-wrap gap-2.5">
                {ACTIVITIES.map((activity) => {
                  const selected = activities.includes(activity);

                  return (
                    <button
                      key={activity}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => handleActivityChange(activity)}
                      className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100 ${
                        selected
                          ? "border-indigo-600 bg-indigo-600 text-white shadow-sm"
                          : "border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700"
                      }`}
                    >
                      <span aria-hidden className="text-xs">
                        {selected ? "✓" : "+"}
                      </span>
                      {activity}
                    </button>
                  );
                })}
              </div>
            </Section>

            {/* SAFETY */}
            <Section
              id="safety"
              icon="⚠️"
              tint="bg-rose-50"
              title="Safety information"
              subtitle="Help visitors understand possible risks."
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <Field htmlFor="safetyLevel" label="Safety level">
                  <select
                    id="safetyLevel"
                    value={safetyLevel}
                    onChange={(e) => setSafetyLevel(e.target.value)}
                    className={inputClass}
                  >
                    <option value="Low">Low</option>
                    <option value="Moderate">Moderate</option>
                    <option value="High">High</option>
                  </select>
                </Field>

                <Field htmlFor="safetyTips" label="Safety tips" full>
                  <textarea
                    id="safetyTips"
                    value={safetyTips}
                    onChange={(e) => setSafetyTips(e.target.value)}
                    rows={4}
                    placeholder="e.g. Wear proper shoes and carry drinking water..."
                    className={inputClass}
                  />
                </Field>

                <Field htmlFor="warnings" label="Warnings" full>
                  <textarea
                    id="warnings"
                    value={warnings}
                    onChange={(e) => setWarnings(e.target.value)}
                    rows={4}
                    placeholder="e.g. Strong currents during heavy rain..."
                    className={inputClass}
                  />
                </Field>
              </div>
            </Section>

            {/* HERO IMAGE */}
            <Section
              id="photo"
              icon="📸"
              tint="bg-violet-50"
              title="Hero image"
              subtitle="Upload a main photo that represents this place."
            >
              {!imagePreview ? (
                <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center transition focus-within:border-indigo-500 focus-within:ring-4 focus-within:ring-indigo-100 hover:border-indigo-400 hover:bg-indigo-50/40">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageChange}
                    className="sr-only"
                  />

                  <span className="text-3xl" aria-hidden>
                    📷
                  </span>

                  <strong className="text-sm font-semibold text-slate-800">
                    Click to upload an image
                  </strong>

                  <span className="text-xs text-slate-500">
                    JPG, PNG or WEBP, up to 5MB
                  </span>
                </label>
              ) : (
                <div className="space-y-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imagePreview}
                    alt="Place preview"
                    className="h-72 w-full rounded-2xl border border-slate-200 object-cover"
                  />

                  <button
                    type="button"
                    onClick={removeImage}
                    className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose-100"
                  >
                    Remove image
                  </button>
                </div>
              )}
            </Section>

            {/* HIDDEN TIPS */}
            <Section
              id="tips"
              icon="💡"
              tint="bg-sky-50"
              title="Local tips"
              subtitle="Share useful local knowledge with explorers."
            >
              <Field htmlFor="hiddenTips" label="Hidden tips">
                <textarea
                  id="hiddenTips"
                  value={hiddenTips}
                  onChange={(e) => setHiddenTips(e.target.value)}
                  rows={5}
                  placeholder={
                    "Add one tip per line, for example:\nVisit before 8 AM for fewer crowds.\nBring water for the trail."
                  }
                  className={inputClass}
                />
              </Field>
            </Section>

            {/* SUBMIT */}
            <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/90 backdrop-blur">
              <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
                <div className="min-w-0">
                  <strong className="block text-base font-semibold text-slate-900">
                    Your place will be reviewed
                  </strong>

                  <p className="hidden text-base text-slate-500 sm:block">
                    Submitted places are reviewed before appearing publicly.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                 className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#252A34] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1B1F27] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-gray-300 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                      Submitting...
                    </>
                  ) : (
                    "Submit  Place"
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </main>
  );
}