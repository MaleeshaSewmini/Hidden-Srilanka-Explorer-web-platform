
"use client";

import Image from "next/image";
import Link from "next/link";
import { Roboto } from "next/font/google";
import { useEffect, useState, type FormEvent } from "react";

import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Search,
  Plus,
  RefreshCw,
  Compass,
} from "lucide-react";

import PlaceCard from "@/components/places/place-card";
import { PlaceDetail } from "@/components/places/place-detail-modal";
import { createClient } from "@/lib/supabase/client";


const roboto = Roboto({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  display: "swap",
});
const CATEGORIES = [
  "All",
  "Nature",
  "Temples",
  "Beaches",
  "Wildlife",
  "Waterfalls",
  "Ruins",
  "Villages",
  "Caves",
];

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

const heroImages = [
  "/images/places/s1.jpg",
  "/images/places/s2.jpg",
];

// =====================================================
// FETCH PLACES FROM SUPABASE
// =====================================================

async function fetchPlaces(
  category = "All",
  district = "All"
) {
  const supabase = createClient();

  let selectedCategoryId: string | null = null;

  // Get category ID from categories table
  if (category !== "All") {
    const {
      data: categoryData,
      error: categoryError,
    } = await supabase
      .from("categories")
      .select("id")
      .ilike("name", category)
      .limit(1)
      .maybeSingle();

    if (categoryError) {
      console.error("CATEGORY QUERY ERROR:", {
        code: categoryError.code,
        message: categoryError.message,
        details: categoryError.details,
        hint: categoryError.hint,
      });

      throw categoryError;
    }

    if (!categoryData) {
      return [];
    }

    selectedCategoryId = categoryData.id;
  }

  // Fetch approved and published places
  let query = supabase
    .from("places")
    .select("*")
    .in("status", ["approved", "published"])
    .order("created_at", { ascending: false });

  // Filter by category ID
  if (selectedCategoryId) {
    query = query.eq("category_id", selectedCategoryId);
  }

  // Filter by district
  if (district !== "All") {
    query = query.ilike("district", district);
  }

  const { data, error } = await query;

  if (error) {
    console.error("SUPABASE PLACES QUERY ERROR:", {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });

    throw error;
  }

  return data ?? [];
}

// =====================================================
// PLACES PAGE
// =====================================================

export default function PlacesPage() {
  const [places, setPlaces] = useState<PlaceDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedDistrict, setSelectedDistrict] = useState("All");

  const [currentImage, setCurrentImage] = useState(0);

  // =====================================================
  // HERO IMAGE CAROUSEL
  // =====================================================

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentImage(
        (prev) => (prev + 1) % heroImages.length
      );
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  const nextImage = () => {
    setCurrentImage(
      (prev) => (prev + 1) % heroImages.length
    );
  };

  const previousImage = () => {
    setCurrentImage(
      (prev) =>
        (prev - 1 + heroImages.length) % heroImages.length
    );
  };

  // =====================================================
  // LOAD PLACES
  // =====================================================

  async function loadPlaces(
    category = "All",
    district = "All"
  ) {
    try {
      setLoading(true);
      setErrorMessage("");

      const data = await fetchPlaces(category, district);

      setPlaces(data as PlaceDetail[]);
    } catch (error) {
      console.error("LOAD_PLACES_ERROR:", error);

      if (error instanceof Error) {
        console.error("Error message:", error.message);
      }

      setPlaces([]);

      setErrorMessage(
        "Could not load places from Supabase. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  // =====================================================
  // INITIAL PLACES LOADING
  // =====================================================

  useEffect(() => {
    let cancelled = false;

    async function initialLoad() {
      try {
        setLoading(true);
        setErrorMessage("");

        const data = await fetchPlaces();

        if (!cancelled) {
          setPlaces(data as PlaceDetail[]);
        }
      } catch (error) {
        console.error("LOAD_PLACES_ERROR:", error);

        if (error instanceof Error) {
          console.error("Error message:", error.message);
        }

        if (!cancelled) {
          setPlaces([]);

          setErrorMessage(
            "Could not load places from Supabase. Please try again."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    initialLoad();

    return () => {
      cancelled = true;
    };
  }, []);

  const filteredPlaces = places;

  // =====================================================
  // SEARCH PLACES
  // =====================================================

  async function handleSearch(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    await loadPlaces(
      selectedCategory,
      selectedDistrict
    );

    document.getElementById("places-results")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  // =====================================================
  // RESET FILTERS
  // =====================================================

  function resetFilters() {
    setSelectedCategory("All");
    setSelectedDistrict("All");

    void loadPlaces("All", "All");
  }

  // =====================================================
  // PAGE UI
  // =====================================================

  return (
    <main className="min-h-screen bg-[#F4F7F6] pb-20 font-sans text-[#24352b]">

      {/* =====================================================
          HERO SECTION
      ===================================================== */}

     <section
  className={`${roboto.className} relative isolate flex min-h-[640px] items-center overflow-hidden bg-[#102b20] text-white md:min-h-[700px]`}
>
  <div className="absolute inset-0 -z-10" aria-hidden="true">
    {heroImages.map((image, index) => (
      <Image
        key={index}
        src={image}
        alt=""
        fill
        sizes="100vw"
        priority={index === 0}
        className={`object-cover transition-opacity duration-1000 ease-in-out motion-reduce:transition-none ${
          currentImage === index ? "opacity-100" : "opacity-0"
        }`}
      />
    ))}
    <div className="absolute inset-0 bg-gradient-to-r from-[#0b1f17]/85 via-[#0b1f17]/55 to-[#0b1f17]/20" />
    <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#0b1f17]/80 to-transparent" />
  </div>

  <div className="container-main relative w-full pb-28 pt-20 md:pb-32 md:pt-24">
    <div className="max-w-3xl">
      <p className="inline-flex items-center gap-3 text-xs font-medium uppercase tracking-[0.18em] text-[#e6c17f] sm:text-[13px]">
        <span className="h-px w-8 bg-[#d3a052]" aria-hidden="true" />
        Discover the lesser-known island
      </p>

      <h1 className="mt-5 text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
        Explore
        <span className="block text-[#e9bd72]">Hidden Sri Lanka</span>
      </h1>

      <p className="mt-5 max-w-xl text-base leading-relaxed text-white/80 sm:text-lg sm:leading-8">
        Discover beautiful places beyond the usual tourist routes, shared by
        local travellers and reviewed by our community.
      </p>

      <form
        onSubmit={handleSearch}
        className="mt-8 grid gap-2 rounded-2xl bg-white p-2 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.5)] md:grid-cols-[1fr_1fr_auto]"
      >
        <div className="relative flex h-14 flex-col justify-center rounded-xl border border-transparent bg-neutral-100/80 px-4 transition hover:border-neutral-300 focus-within:border-[#d3a052] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#d3a052]/30">
          <label
            htmlFor="hero-category"
            className="text-[11px] font-medium leading-none text-neutral-500"
          >
            Category
          </label>
          <select
            id="hero-category"
            aria-label="Filter places by category"
            value={selectedCategory}
            onChange={(event) => setSelectedCategory(event.target.value)}
            className="mt-1 w-full cursor-pointer appearance-none bg-transparent pr-6 font-[inherit] text-sm font-medium text-neutral-900 outline-none"
          >
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category === "All" ? "All Categories" : category}
              </option>
            ))}
          </select>
          <ChevronDown
            size={16}
            aria-hidden="true"
            className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-neutral-500"
          />
        </div>

        <div className="relative flex h-14 flex-col justify-center rounded-xl border border-transparent bg-neutral-100/80 px-4 transition hover:border-neutral-300 focus-within:border-[#d3a052] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#d3a052]/30">
          <label
            htmlFor="hero-district"
            className="text-[11px] font-medium leading-none text-neutral-500"
          >
            District
          </label>
          <select
            id="hero-district"
            aria-label="Filter places by district"
            value={selectedDistrict}
            onChange={(event) => setSelectedDistrict(event.target.value)}
            className="mt-1 w-full cursor-pointer appearance-none bg-transparent pr-6 font-[inherit] text-sm font-medium text-neutral-900 outline-none"
          >
            <option value="All">All Districts</option>
            {DISTRICTS.map((district) => (
              <option key={district} value={district}>
                {district}
              </option>
            ))}
          </select>
          <ChevronDown
            size={16}
            aria-hidden="true"
            className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-neutral-500"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-14 items-center justify-center gap-2 rounded-xl bg-[#d3a052] px-7 font-[inherit] text-base font-bold text-[#102b20] transition hover:bg-[#e0b369] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#102b20] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 md:min-w-[11rem]"
        >
          <Search size={18} aria-hidden="true" />
          {loading ? "Searching..." : "Search Places"}
        </button>
      </form>

      <Link
        href="/places/new"
        className="mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#d3a052]/60 px-5 text-sm font-medium text-[#f0cd8f] transition hover:border-[#d3a052] hover:bg-[#d3a052]/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d3a052]/60"
      >
        <Plus size={16} aria-hidden="true" />
        Contribute a Place
      </Link>
    </div>
  </div>

  <div className="container-main absolute inset-x-0 bottom-6 flex items-center justify-between md:bottom-8">
    <div className="flex items-center gap-2" role="group" aria-label="Hero image slides">
      {heroImages.map((_, index) => (
        <button
          key={index}
          type="button"
          onClick={() => setCurrentImage(index)}
          aria-label={`Go to slide ${index + 1}`}
          aria-current={currentImage === index}
          className="group flex h-6 items-center"
        >
          <span
            className={`block h-[3px] rounded-full transition-all duration-500 motion-reduce:transition-none ${
              currentImage === index
                ? "w-10 bg-[#d3a052]"
                : "w-5 bg-white/40 group-hover:bg-white/70"
            }`}
          />
        </button>
      ))}
    </div>

    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={previousImage}
        aria-label="Previous image"
        className="flex h-10 w-10 items-center justify-center rounded-full border border-white/30 text-white/90 transition hover:border-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d3a052]"
      >
        <ChevronLeft size={20} />
      </button>
      <button
        type="button"
        onClick={nextImage}
        aria-label="Next image"
        className="flex h-10 w-10 items-center justify-center rounded-full border border-white/30 text-white/90 transition hover:border-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d3a052]"
      >
        <ChevronRight size={20} />
      </button>
    </div>
  </div>
</section>

      {/* =====================================================
          PLACES SECTION
      ===================================================== */}

      <section
        id="places-results"
        className="container-main mt-12 scroll-mt-8"
      >

        {/* SECTION HEADING */}

        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">

          <div>

            <p className="mb-2 text-base font-semibold tracking-wide text-[black]">
              EXPLORE THE COLLECTION
            </p>

            <h2 className="font-sans text-4xl font-semibold tracking-[-0.03em] text-[black] sm:text-5xl">
              Places worth discovering
            </h2>

            <p className="mt-2 text-lg font-semibold text-[#334f41]">
              {filteredPlaces.length} hidden destinations waiting to be explored
            </p>

          </div>

          {/* REFRESH BUTTON */}

          <button
            type="button"
            onClick={() =>
              void loadPlaces(selectedCategory, selectedDistrict)
            }
            disabled={loading}
            className="inline-flex w-fit items-center gap-2 rounded-xl border border-[#18372a]/10 bg-white px-4 py-2.5 text-sm font-semibold text-[#18372a] shadow-sm transition hover:bg-[#f0eadf] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw
              size={15}
              className={loading ? "animate-spin" : ""}
            />

            Refresh
          </button>

        </div>

        {/* ERROR MESSAGE */}

        {errorMessage ? (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-800"
          >
            {errorMessage}
          </div>
        ) : null}

        {/* LOADING */}

        {loading ? (

          <div className="flex h-72 items-center justify-center rounded-3xl border border-[#d9cfbd] bg-white text-base text-[#718078] shadow-sm">
            Loading hidden destinations...
          </div>

        ) : filteredPlaces.length === 0 ? (

          /* EMPTY STATE */

          <div className="rounded-3xl border border-dashed border-[#cdbfa5] bg-white px-6 py-16 text-center shadow-sm">

            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#edf2ec]">
              <Compass
                size={28}
                className="text-[#315b43]"
              />
            </div>

            <h3 className="mt-5 font-display text-3xl font-semibold text-[#18372a] sm:text-4xl">
              No places found
            </h3>

            <p className="mx-auto mt-3 max-w-md text-lg leading-7 text-[#718078]">
              We could not find any destinations matching your current
              search and filters.
            </p>

            <button
              type="button"
              onClick={resetFilters}
              className="mt-6 rounded-xl bg-[#18372a] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#28543c]"
            >
              Reset Filters
            </button>

          </div>

        ) : (

          /* PLACES GRID */

          <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">

            {filteredPlaces.map((place) => (
              <PlaceCard
                key={place.id}
                place={place}
              />
            ))}

          </div>

        )}

      </section>

    </main>
  );
}
