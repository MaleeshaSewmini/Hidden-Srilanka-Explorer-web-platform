"use client";

import { useEffect, useRef, useState, FormEvent, ChangeEvent, ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { Heart, Bookmark, MapPin, Compass, Globe, Pencil, ArrowRight, Camera, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import PlaceCard from "@/components/places/place-card";
import { PlaceDetail } from "@/components/places/place-detail-modal";
import { useTrip } from "@/lib/trip-context";
import { createClient } from "@/lib/supabase/client";

const supabase = createClient();

const CATEGORIES = ["Waterfalls", "Beaches", "Mountains", "Wildlife", "Culture", "Food", "Caves", "Temples", "Ruins", "Villages"];
const LANGUAGES = ["Sinhala", "English", "Tamil"];
const DISTRICTS = [
  "Ampara", "Anuradhapura", "Badulla", "Batticaloa", "Colombo", "Galle", "Gampaha", "Hambantota", "Jaffna",
  "Kalutara", "Kandy", "Kegalle", "Kilinochchi", "Kurunegala", "Mannar", "Matale", "Matara", "Monaragala",
  "Mullaitivu", "Nuwara Eliya", "Polonnaruwa", "Puttalam", "Ratnapura", "Trincomalee", "Vavuniya",
];
const STYLE_OPTIONS = ["Hiker & Nature Lover", "Road Tripper", "Heritage & Culture Explorer", "Solo Backpacker", "Photographer", "Wildlife Enthusiast"];
const LEVELS = [["Beginner", "Beginner Explorer"], ["Intermediate", "Intermediate Explorer"], ["Seasoned Pathfinder", "Seasoned Pathfinder"]];

type UserProfile = {
  id: string; username: string; display_name: string; avatar_url: string | null; bio: string | null;
  district: string | null; travel_style: string | null; favorite_categories: string[];
  experience_level: string | null; languages: string[]; website_url: string | null; created_at?: string | null;
};

const EMPTY_FORM = {
  display_name: "", username: "", bio: "", district: "", travel_style: "", experience_level: "",
  website_url: "", favorite_categories: [] as string[], languages: [] as string[],
};

const STYLES = `
.hs-root{ background:#f5f6f8; color:#111; font-family:Arial,Helvetica,sans-serif; }
.hs-root *{ font-family:Arial,Helvetica,sans-serif; }
.hs-root :focus-visible{ outline:3px solid #2563eb; outline-offset:2px; }
.hs-contours,.hs-trail,.hs-torn{ display:none; }

/* header card */
.hs-hero{ background:#fff; border-bottom:1px solid #e2e5e9; padding:24px 0 40px; }
.hs-top{ display:flex; justify-content:flex-end; }
.hs-ghost-link{ padding:9px 16px; border:1px solid #cfd4da; border-radius:8px; font-size:15px; font-weight:700; color:#111; }
.hs-ghost-link:hover{ background:#f1f3f5; }
.hs-hero-grid{ display:grid; grid-template-columns:auto 1fr; gap:40px; align-items:start; margin-top:12px; }
.hs-polaroid{ position:relative; margin:0; width:176px; text-align:center; }
.hs-photo{ position:relative; aspect-ratio:1; overflow:hidden; border-radius:50%; background:#e9ecef; border:1px solid #d5d9de; }
.hs-initial{ display:grid; place-items:center; width:100%; height:100%; font-size:64px; font-weight:700; color:#374151; }
.hs-polaroid figcaption{ margin-top:12px; font-size:16px; color:#4b5563; }
.hs-tape{ display:inline-flex; align-items:center; gap:6px; margin-top:10px; padding:8px 14px; border:1px solid #cfd4da; border-radius:8px; font-size:14px; font-weight:700; cursor:pointer; }
.hs-tape:hover{ background:#f1f3f5; }
.hs-name{ margin:0; font-size:clamp(2rem,4vw,2.75rem); font-weight:700; line-height:1.15; color:#111; }
.hs-sub{ margin:6px 0 0; font-size:17px; color:#4b5563; }
.hs-note{ max-width:40rem; margin:16px 0 0; font-size:18px; line-height:1.6; }
.hs-stamps{ display:flex; flex-wrap:wrap; gap:10px; margin-top:18px; }
.hs-stamp{ display:inline-flex; align-items:center; gap:6px; padding:7px 14px; border-radius:99px; background:#f1f3f5; font-size:15px; color:#111; }
.hs-line{ max-width:42rem; margin:18px 0 0; font-size:17px; line-height:1.7; color:#374151; }
.hs-ulink{ font-weight:700; color:#1d4ed8; cursor:pointer; }
.hs-ulink:hover{ text-decoration:underline; }

/* tabs */
.hs-tabs{ display:flex; gap:8px; border-bottom:1px solid #d5d9de; }
.hs-tab{ display:flex; align-items:center; gap:8px; margin-bottom:-1px; padding:14px 16px; font-size:17px; font-weight:700; color:#4b5563; border-bottom:3px solid transparent; cursor:pointer; }
.hs-tab:hover{ color:#111; }
.hs-tab[aria-selected="true"]{ color:#111; border-bottom-color:#111; }
.hs-count{ min-width:24px; padding:2px 7px; border-radius:99px; background:#e5e7eb; font-size:13px; text-align:center; }

/* content */
.hs-reveal{ opacity:0; transform:translateY(8px); transition:opacity .4s, transform .4s; }
.hs-reveal.hs-seen{ opacity:1; transform:none; }
.hs-card{ transition:transform .2s; }
.hs-card:hover{ transform:translateY(-3px); }
.hs-paper,.hs-empty{ background:#fff; border:1px solid #e2e5e9; border-radius:12px; box-shadow:0 1px 3px rgba(0,0,0,.06); }
.hs-empty{ padding:48px 24px; text-align:center; }
.hs-skel{ height:280px; border-radius:12px; background:#e5e7eb; }

/* buttons and form */
.hs-btn{ display:inline-flex; align-items:center; justify-content:center; gap:8px; min-height:46px; padding:11px 22px; border:1px solid #111; border-radius:8px; background:#111; color:#fff; font-size:16px; font-weight:700; cursor:pointer; }
.hs-btn:hover{ background:#374151; }
.hs-btn.light{ background:#fff; color:#111; border-color:#cfd4da; }
.hs-btn.light:hover{ background:#f1f3f5; }
.hs-btn:disabled{ opacity:.6; cursor:wait; }
.hs-label{ display:block; font-size:17px; font-weight:700; }
.hs-hint{ font-size:14px; color:#4b5563; }
.hs-input{ display:block; width:100%; margin-top:8px; padding:12px 14px; border:1px solid #cfd4da; border-radius:8px; background:#fff; font-size:17px; color:#111; }
.hs-input:focus{ border-color:#2563eb; box-shadow:0 0 0 3px rgba(37,99,235,.15); outline:none; }
.hs-pick{ padding:10px 16px; border:1px solid #cfd4da; border-radius:8px; background:#fff; font-size:15px; font-weight:700; cursor:pointer; }
.hs-pick.on{ background:#111; border-color:#111; color:#fff; }
.hs-msg{ display:flex; gap:10px; margin-top:20px; padding:12px 14px; border:1px solid; border-radius:8px; font-size:16px; }
.hs-msg.ok{ background:#ecfdf3; border-color:#a6e9bf; }
.hs-msg.err{ background:#fef2f2; border-color:#fecaca; }
.hs-todo{ margin-top:20px; padding:12px 16px; border-radius:8px; background:#f1f3f5; font-size:16px; }

main.hs-root[style]{ background:#f5f6f8 !important; }

@media (max-width:760px){
  .hs-hero-grid{ grid-template-columns:1fr; justify-items:center; text-align:center; }
  .hs-stamps{ justify-content:center; }
  .hs-tab{ padding:12px 8px; font-size:15px; }
}
@media (prefers-reduced-motion:reduce){
  .hs-reveal{ opacity:1; transform:none; transition:none; }
  .hs-card:hover{ transform:none; }
}
`;

function Reveal({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") { setSeen(true); return; }
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setSeen(true); io.disconnect(); }
    }, { threshold: 0.08 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <div ref={ref} className={`hs-reveal ${seen ? "hs-seen" : ""}`} style={{ transitionDelay: `${delay}ms` }}>{children}</div>;
}

function joinList(items: string[]) {
  const l = items.map((i) => i.toLowerCase());
  if (l.length <= 1) return l.join("");
  return `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`;
}

export default function ProfilePage() {
  const router = useRouter();
  const { placeIds, likedPlaceIds } = useTrip();
  const [activeTab, setActiveTab] = useState<"saved" | "likes" | "edit">("saved");
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [savedPlaces, setSavedPlaces] = useState<PlaceDetail[]>([]);
  const [likedPlaces, setLikedPlaces] = useState<PlaceDetail[]>([]);
  const [loadingPlaces, setLoadingPlaces] = useState(false);
  const [editForm, setEditForm] = useState(EMPTY_FORM);
  const [newPhoto, setNewPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [editSuccessMessage, setEditSuccessMessage] = useState("");
  const [editErrorMessage, setEditErrorMessage] = useState("");

  useEffect(() => {
    async function loadUserData() {
      try {
        setLoading(true);
        const { data: authData, error: authErr } = await supabase.auth.getUser();
        if (authErr || !authData?.user) { setUser(null); return; }
        const current = authData.user;
        setUser(current);
        const { data } = await supabase.from("profiles").select("*").eq("id", current.id).maybeSingle();
        const src = data || current.user_metadata || {};
        const loaded: UserProfile = {
          id: current.id,
          username: src.username || current.email?.split("@")[0] || "explorer",
          display_name: src.display_name || (!data && src.full_name) || "Explorer",
          avatar_url: src.avatar_url || null,
          bio: src.bio || null,
          district: src.district || null,
          travel_style: src.travel_style || null,
          favorite_categories: Array.isArray(src.favorite_categories) ? src.favorite_categories : [],
          experience_level: src.experience_level || null,
          languages: Array.isArray(src.languages) ? src.languages : [],
          website_url: src.website_url || null,
          created_at: data?.created_at,
        };
        setProfile(loaded);
        setEditForm({
          display_name: loaded.display_name, username: loaded.username, bio: loaded.bio || "",
          district: loaded.district || "", travel_style: loaded.travel_style || "",
          experience_level: loaded.experience_level || "", website_url: loaded.website_url || "",
          favorite_categories: loaded.favorite_categories, languages: loaded.languages,
        });
      } catch (err) {
        console.error("LOAD_PROFILE_ERROR", err);
      } finally {
        setLoading(false);
      }
    }
    void loadUserData();
  }, []);

  useEffect(() => {
    async function loadPlacesDetails() {
      const allIds = Array.from(new Set([...placeIds, ...likedPlaceIds]));
      if (allIds.length === 0) { setSavedPlaces([]); setLikedPlaces([]); return; }
      try {
        setLoadingPlaces(true);
        const { data, error } = await supabase.from("places").select("*").in("id", allIds);
        if (error) throw error;
        const map = new Map((data || []).map((p) => [p.id, p]));
        const pick = (ids: string[]) => ids.map((id) => map.get(id)).filter(Boolean) as PlaceDetail[];
        setSavedPlaces(pick(placeIds));
        setLikedPlaces(pick(likedPlaceIds));
      } catch (err) {
        console.error("FETCH_PROFILE_PLACES_ERROR", err);
      } finally {
        setLoadingPlaces(false);
      }
    }
    void loadPlacesDetails();
  }, [placeIds, likedPlaceIds]);

  function handlePhotoChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) { setEditErrorMessage("Please choose a JPG, PNG, or WebP image."); return; }
    if (file.size > 5 * 1024 * 1024) { setEditErrorMessage("Image must be smaller than 5MB."); return; }
    setEditErrorMessage("");
    setNewPhoto(file);
    setPhotoPreview(URL.createObjectURL(file));
  }

  async function handleUpdateProfile(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    setEditSuccessMessage("");
    setEditErrorMessage("");
    try {
      let avatar = profile?.avatar_url || null;
      if (newPhoto) {
        const ext = newPhoto.type === "image/png" ? "png" : newPhoto.type === "image/webp" ? "webp" : "jpg";
        const path = `${user.id}/avatar-${Date.now()}.${ext}`;
        const { error } = await supabase.storage.from("avatars").upload(path, newPhoto, { upsert: true, contentType: newPhoto.type });
        if (error) throw error;
        avatar = supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
      }
      const payload = {
        id: user.id,
        username: editForm.username.trim().toLowerCase(),
        display_name: editForm.display_name.trim(),
        avatar_url: avatar,
        bio: editForm.bio.trim() || null,
        district: editForm.district || null,
        travel_style: editForm.travel_style || null,
        experience_level: editForm.experience_level || null,
        website_url: editForm.website_url.trim() || null,
        favorite_categories: editForm.favorite_categories,
        languages: editForm.languages,
        updated_at: new Date().toISOString(),
      };
      const { error } = await supabase.from("profiles").upsert(payload, { onConflict: "id" });
      if (error) throw error;
      setProfile((prev) => (prev ? { ...prev, ...payload } : payload));
      setEditSuccessMessage("Profile updated successfully!");
      setNewPhoto(null);
      setPhotoPreview(null);
      setTimeout(() => setEditSuccessMessage(""), 4000);
    } catch (error: unknown) {
      console.error("UPDATE_PROFILE_ERROR", error);
      setEditErrorMessage(error instanceof Error ? error.message : "Failed to update profile. Please try again.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  if (loading || !user) {
    return (
      <main className="hs-root flex min-h-screen items-center justify-center px-4 py-16">
        <style>{STYLES}</style>
        {loading ? (
          <p className="flex items-center gap-2 text-lg font-bold"><Loader2 className="animate-spin" /> Loading your profile...</p>
        ) : (
          <div className="hs-paper w-full max-w-md p-8 text-center">
            <h2 className="text-3xl font-bold">Sign in to see your profile</h2>
            <p className="mt-3">Your saved trips, liked places and explorer details appear once you&apos;re signed in.</p>
            <div className="mt-7 flex flex-col gap-3">
              <Link href="/auth/sign-in" className="hs-btn">Sign in</Link>
              <Link href="/auth/sign-up" className="hs-btn light">Create an account</Link>
            </div>
          </div>
        )}
      </main>
    );
  }

  const avatarSrc = photoPreview || profile?.avatar_url || null;
  const initial = (profile?.display_name || user.email || "E")[0].toUpperCase();
  const handle = profile?.username || user.email?.split("@")[0];
  const memberSince = profile?.created_at ? new Date(profile.created_at).toLocaleDateString("en-US", { month: "long", year: "numeric" }) : null;
  const missing = [
    !profile?.avatar_url && "a photo", !profile?.bio && "a short bio", !profile?.district && "your home district",
    !profile?.travel_style && "your travel style", !profile?.experience_level && "your experience level",
    !profile?.website_url && "a link", !profile?.favorite_categories?.length && "favourite categories",
    !profile?.languages?.length && "languages",
  ].filter(Boolean) as string[];

  const goEdit = () => {
    setActiveTab("edit");
    setTimeout(() => document.getElementById("hs-tabs")?.scrollIntoView({ behavior: "smooth" }), 60);
  };

  const tabs = [
    { id: "saved" as const, label: "Saved for trips", icon: <Bookmark size={16} />, count: placeIds.length },
    { id: "likes" as const, label: "Liked places", icon: <Heart size={16} />, count: likedPlaceIds.length },
    { id: "edit" as const, label: "Edit profile", icon: <Pencil size={16} />, count: undefined },
  ];

  const field = (key: "display_name" | "username" | "website_url", label: string, type = "text") => (
    <div>
      <label className="hs-label" htmlFor={key}>{label}</label>
      <input id={key} type={type} required={key !== "website_url"} value={editForm[key]} className="hs-input"
        onChange={(e) => setEditForm({ ...editForm, [key]: e.target.value })} />
    </div>
  );

  const select = (key: "district" | "travel_style" | "experience_level", label: string, options: string[][]) => (
    <div>
      <label className="hs-label" htmlFor={key}>{label}</label>
      <select id={key} value={editForm[key]} className="hs-input" onChange={(e) => setEditForm({ ...editForm, [key]: e.target.value })}>
        <option value="">Select</option>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </div>
  );

  const picks = (key: "favorite_categories" | "languages", label: string, options: string[]) => (
    <div>
      <span className="hs-label">{label}</span>
      <div className="mt-3 flex flex-wrap gap-2.5">
        {options.map((o) => {
          const on = editForm[key].includes(o);
          return (
            <button type="button" key={o} aria-pressed={on} className={`hs-pick ${on ? "on" : ""}`}
              onClick={() => setEditForm({ ...editForm, [key]: on ? editForm[key].filter((x) => x !== o) : [...editForm[key], o] })}>
              {o}
            </button>
          );
        })}
      </div>
    </div>
  );

  const places = (title: string, text: string, list: PlaceDetail[], empty: string) => (
    <section className="container-main mt-10">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-3xl font-bold">{title}</h2>
          <p className="mt-1 text-lg">{text}</p>
        </div>
        <Link href="/places" className="inline-flex items-center gap-1.5 font-bold text-blue-700">
          Browse more places <ArrowRight size={16} />
        </Link>
      </div>
      {loadingPlaces ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <div key={i} className="hs-skel animate-pulse" />)}
        </div>
      ) : list.length === 0 ? (
        <div className="hs-empty">
          <h3 className="text-2xl font-bold">{empty}</h3>
          <Link href="/places" className="hs-btn mt-6"><Compass size={16} /> Go to Explore</Link>
        </div>
      ) : (
        <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {list.map((place, i) => (
            <Reveal key={place.id} delay={(i % 4) * 70}>
              <div className="hs-card"><PlaceCard place={place} /></div>
            </Reveal>
          ))}
        </div>
      )}
    </section>
  );

  const avatar = avatarSrc ? (
    <Image src={avatarSrc} alt={profile?.display_name || "Profile"} fill unoptimized className="object-cover" />
  ) : (
    <div className="hs-initial">{initial}</div>
  );

  return (
    <main className="hs-root min-h-screen pb-24">
      <style>{STYLES}</style>

      <section className="hs-hero">
        <div className="container-main">
          <div className="hs-top">
            <button type="button" onClick={handleSignOut} className="hs-ghost-link">Sign Out</button>
          </div>
          <div className="hs-hero-grid">
            <figure className="hs-polaroid">
              <div className="hs-photo">{avatar}</div>
              <figcaption>@{handle}</figcaption>
              <button type="button" className="hs-tape" onClick={goEdit}><Camera size={14} /> Change photo</button>
            </figure>
            <div>
              <h1 className="hs-name">{profile?.display_name || "Explorer"}</h1>
              {memberSince && <p className="hs-sub">Member since {memberSince}</p>}
              {profile?.bio && <p className="hs-note">{profile.bio}</p>}
              <div className="hs-stamps">
                {profile?.district && <span className="hs-stamp"><MapPin size={14} /> {profile.district}</span>}
                {profile?.travel_style && <span className="hs-stamp">{profile.travel_style}</span>}
                {profile?.experience_level && <span className="hs-stamp">{profile.experience_level} explorer</span>}
                {profile?.website_url && (
                  <a href={profile.website_url} target="_blank" rel="noopener noreferrer" className="hs-stamp"><Globe size={14} /> Website</a>
                )}
              </div>
              <p className="hs-line">
                {!!profile?.favorite_categories.length && <>Into {joinList(profile.favorite_categories)}. </>}
                {!!profile?.languages.length && <>Speaks {joinList(profile.languages)}. </>}
                {missing.length > 0 && (
                  <button type="button" className="hs-ulink" onClick={goEdit}>Finish your profile ({missing.length} to go)</button>
                )}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div id="hs-tabs" className="container-main mt-6">
        <div className="hs-tabs flex-wrap" role="tablist" aria-label="Profile sections">
          {tabs.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={activeTab === t.id} onClick={() => setActiveTab(t.id)} className="hs-tab">
              {t.icon} {t.label}
              {t.count !== undefined && <span className="hs-count">{t.count}</span>}
            </button>
          ))}
        </div>
      </div>

      {activeTab === "saved" && places("Saved trip destinations", "Places you saved to your itinerary.", savedPlaces, "Nothing saved yet")}
      {activeTab === "likes" && places("Liked places", "Destinations you gave a heart to.", likedPlaces, "No liked places yet")}

      {activeTab === "edit" && (
        <section className="container-main mt-10 max-w-3xl">
          <div className="hs-paper p-5 sm:p-10">
            <h2 className="text-3xl font-bold">Edit your profile</h2>
            <p className="mt-1 text-lg">This is how other explorers will see you.</p>
            {missing.length > 0 && <p className="hs-todo">Still blank: {joinList(missing)}.</p>}
            {editSuccessMessage && <div className="hs-msg ok" role="status"><CheckCircle2 size={18} /> {editSuccessMessage}</div>}
            {editErrorMessage && <div className="hs-msg err" role="alert"><AlertCircle size={18} /> {editErrorMessage}</div>}

            <form onSubmit={handleUpdateProfile} className="mt-8 space-y-8">
              <div className="flex flex-col items-center gap-5 sm:flex-row">
                <div className="hs-photo h-28 w-28">{avatar}</div>
                <div>
                  <label className="hs-btn light">
                    <Camera size={16} /> Choose a new photo
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoChange} className="sr-only" />
                  </label>
                  <span className="hs-hint mt-2 block">PNG, JPG or WebP, up to 5MB</span>
                </div>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                {field("display_name", "Display name")}
                {field("username", "Username")}
              </div>
              <div>
                <label className="hs-label" htmlFor="bio">A few words about you</label>
                <textarea id="bio" rows={4} value={editForm.bio} className="hs-input"
                  onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })} />
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                {select("district", "Home district", DISTRICTS.map((d) => [d, d]))}
                {select("travel_style", "Travel style", STYLE_OPTIONS.map((s) => [s, s]))}
                {select("experience_level", "Experience level", LEVELS)}
                {field("website_url", "Website or social link", "url")}
              </div>
              {picks("favorite_categories", "What are you into?", CATEGORIES)}
              {picks("languages", "Languages you speak", LANGUAGES)}
              <button type="submit" disabled={savingProfile} className="hs-btn">
                {savingProfile ? <><Loader2 size={16} className="animate-spin" /> Saving...</> : "Save changes"}
              </button>
            </form>
          </div>
        </section>
      )}
    </main>
  );
}