"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import type { Circle, LayerGroup, Map as LeafletMap } from "leaflet";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Globe,
  Loader2,
  MapPinned,
  RefreshCw,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import type { DuplicatePlaceMatch } from "@/lib/geo/sri-lanka-boundary";

type OsmGeocodeData = {
  displayName: string;
  name: string | null;
  category: string | null;
  type: string | null;
  osmType: string | null;
  osmId: number | null;
  countryCode: string | null;
  isSriLankaCountryCode: boolean;
  districtCandidate: string | null;
  locality: string | null;
  province: string | null;
  road: string | null;
  postcode: string | null;
  osmUrl: string;
};

export type VerificationSummary = {
  inSriLanka: boolean;
  duplicates: DuplicatePlaceMatch[];
  duplicateRadiusMeters: number;
  error?: string | null;
};

interface OsmVerificationPanelProps {
  placeId: string;
  placeName?: string | null;
  submittedDistrict?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  onRadiusChange?: (radiusMeters: number) => void;
  onVerificationResult?: (summary: VerificationSummary) => void;
}

const RADIUS_CHOICES = [50, 100, 250, 500, 1000];

export default function OsmVerificationPanel({
  placeId,
  placeName,
  submittedDistrict,
  latitude,
  longitude,
  onRadiusChange,
  onVerificationResult,
}: OsmVerificationPanelProps) {
  const [radiusMeters, setRadiusMeters] = useState(100);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inSriLanka, setInSriLanka] = useState<boolean | null>(null);
  const [osm, setOsm] = useState<OsmGeocodeData | null>(null);
  const [osmNotice, setOsmNotice] = useState<string | null>(null);
  const [districtMatch, setDistrictMatch] = useState<boolean | null>(null);
  const [duplicates, setDuplicates] = useState<DuplicatePlaceMatch[]>([]);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const layerRef = useRef<LayerGroup | null>(null);
  const leafletRef = useRef<typeof import("leaflet") | null>(null);
  const [mapReady, setMapReady] = useState(false);

  const onResultRef = useRef(onVerificationResult);
  useEffect(() => {
    onResultRef.current = onVerificationResult;
  }, [onVerificationResult]);

  const hasCoords =
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude);

  const runVerification = useCallback(async () => {
    if (!hasCoords) {
      setError("No coordinates were provided for this place.");
      setInSriLanka(false);
      setOsm(null);
      setDuplicates([]);
      onResultRef.current?.({
        inSriLanka: false,
        duplicates: [],
        duplicateRadiusMeters: radiusMeters,
        error: "Missing coordinates",
      });
      return;
    }

    setLoading(true);
    setError(null);
    setOsmNotice(null);

    try {
      const res = await fetch("/api/admin/geocode/reverse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          latitude,
          longitude,
          excludePlaceId: placeId,
          submittedDistrict: submittedDistrict || null,
          radiusMeters,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        const errMsg = data?.error || "Coordinate verification failed.";
        setError(errMsg);
        setInSriLanka(Boolean(data?.inSriLanka));
        setOsm(data?.osm ?? null);
        setDuplicates(Array.isArray(data?.duplicates) ? data.duplicates : []);
        onResultRef.current?.({
          inSriLanka: Boolean(data?.inSriLanka),
          duplicates: Array.isArray(data?.duplicates) ? data.duplicates : [],
          duplicateRadiusMeters: radiusMeters,
          error: errMsg,
        });
        return;
      }

      setInSriLanka(Boolean(data.inSriLanka));
      setOsm(data.osm ?? null);
      setOsmNotice(data.osmNotice ?? null);
      setDistrictMatch(
        typeof data.districtMatch === "boolean" ? data.districtMatch : null
      );
      const dupList: DuplicatePlaceMatch[] = Array.isArray(data.duplicates)
        ? data.duplicates
        : [];
      setDuplicates(dupList);

      onResultRef.current?.({
        inSriLanka: Boolean(data.inSriLanka),
        duplicates: dupList,
        duplicateRadiusMeters: radiusMeters,
        error: null,
      });
    } catch (err) {
      const errMsg =
        err instanceof Error ? err.message : "Failed to verify on OpenStreetMap.";
      setError(errMsg);
    } finally {
      setLoading(false);
    }
  }, [hasCoords, latitude, longitude, placeId, submittedDistrict, radiusMeters]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void runVerification();
    }, 0);
    return () => clearTimeout(timer);
  }, [runVerification]);

  // Initialize Leaflet OSM mini-map once
  useEffect(() => {
    if (!hasCoords) return;
    let cancelled = false;
    let map: LeafletMap | null = null;

    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !mapContainerRef.current) return;

      map = L.map(mapContainerRef.current, { scrollWheelZoom: false }).setView(
        [latitude!, longitude!],
        15
      );

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);

      leafletRef.current = L;
      mapRef.current = map;
      setMapReady(true);
      setTimeout(() => map?.invalidateSize(), 200);
    })();

    return () => {
      cancelled = true;
      map?.remove();
      mapRef.current = null;
      layerRef.current = null;
      leafletRef.current = null;
      setMapReady(false);
    };
  }, [hasCoords, latitude, longitude]);

  // Draw submitted marker, duplicate radius circle, and nearby duplicate pins
  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!mapReady || !L || !map || !hasCoords) return;

    layerRef.current?.remove();
    const group = L.layerGroup().addTo(map);
    layerRef.current = group;

    const circle: Circle = L.circle([latitude!, longitude!], {
      radius: radiusMeters,
      color: duplicates.length > 0 ? "#b45309" : "#1e5a41",
      weight: 2,
      dashArray: "5 5",
      fillColor: duplicates.length > 0 ? "#f59e0b" : "#1e5a41",
      fillOpacity: 0.08,
    }).addTo(group);

    const submittedMarker = L.circleMarker([latitude!, longitude!], {
      radius: 8,
      color: "#ffffff",
      weight: 2.5,
      fillColor: inSriLanka === false ? "#e11d48" : "#1e5a41",
      fillOpacity: 1,
    }).addTo(group);
    submittedMarker.bindTooltip(placeName || "Submitted place", {
      direction: "top",
    });

    duplicates.forEach((dup) => {
      const m = L.circleMarker([dup.latitude, dup.longitude], {
        radius: 7,
        color: "#ffffff",
        weight: 2,
        fillColor: "#d97706",
        fillOpacity: 1,
      }).addTo(group);
      m.bindTooltip(`${dup.name} (${dup.distanceMeters} m)`, {
        direction: "top",
      });
    });

    try {
      map.fitBounds(circle.getBounds(), { padding: [30, 30], maxZoom: 16 });
    } catch {
      map.setView([latitude!, longitude!], 15);
    }
  }, [
    mapReady,
    hasCoords,
    latitude,
    longitude,
    radiusMeters,
    duplicates,
    inSriLanka,
    placeName,
  ]);

  return (
    <div className="mt-5 rounded-2xl border border-[#dfe5e0] bg-[#f8faf8] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[black]">
          <Globe className="h-4 w-4 text-[black]" />
          <h5 className="text-sm font-bold">
            OpenStreetMap Reverse Geocoding &amp; Security Checks
          </h5>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-sm font-medium text-[#4a5a52]">
            <span>Duplicate Radius:</span>
            <select
              value={radiusMeters}
              onChange={(e) => {
                const next = Number(e.target.value);
                setRadiusMeters(next);
                onRadiusChange?.(next);
              }}
              className="rounded-lg border border-[#d6ded8] bg-white px-2.5 py-1 text-sm font-semibold text-[#14382a] focus:border-[#1e5a41] focus:outline-none"
            >
              {RADIUS_CHOICES.map((r) => (
                <option key={r} value={r}>
                  {r} m
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => void runVerification()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#dfe5e0] bg-white px-3 py-1.5 text-xs font-semibold text-[#14382a] hover:bg-[#eef3ef] disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Re-verify OSM
          </button>
        </div>
      </div>

      {/* Validation Status Badges */}
      <div className="flex flex-wrap gap-2">
        {inSriLanka === true && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-sm font-semibold text-black">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Inside Sri Lanka Polygon Boundary
          </span>
        )}
        {inSriLanka === false && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-sm font-semibold text-rose-800">
            <XCircle className="h-3.5 w-3.5" />
            Outside Sri Lanka Boundary (Blocked)
          </span>
        )}

        {districtMatch === true && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-sm font-semibold text-black">
            <CheckCircle2 className="h-3.5 w-3.5" />
            District matches OSM ({submittedDistrict})
          </span>
        )}
        {districtMatch === false && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-sm font-semibold text-black">
            <AlertTriangle className="h-3.5 w-3.5" />
            District mismatch: submitted &ldquo;{submittedDistrict}&rdquo;, OSM says &ldquo;
            {osm?.districtCandidate}&rdquo;
          </span>
        )}

        {!loading && inSriLanka === true && duplicates.length === 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-3.5 w-3.5" />
            No duplicates within {radiusMeters} m
          </span>
        )}
        {!loading && duplicates.length > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
            <ShieldAlert className="h-3.5 w-3.5" />
            {duplicates.length} duplicate{duplicates.length !== 1 ? "s" : ""} within {radiusMeters} m
          </span>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-800">
          {error}
        </div>
      )}

      {osmNotice && !error && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-sm text-amber-900">
          {osmNotice}
        </div>
      )}

      {/* OSM Reverse Geocoded Details + Leaflet Mini-Map */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3 rounded-xl border border-[#e6ebe7] bg-white p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-bold uppercase tracking-[0.14em] text-[black]">
              OSM Reverse Geocoded Location
            </span>
            {osm?.osmUrl && (
              <a
                href={osm.osmUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1e5a41] hover:underline"
              >
                OpenStreetMap
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>

          {loading ? (
            <div className="space-y-2 py-2">
              <div className="h-4 w-3/4 animate-pulse rounded bg-[#eef3ef]" />
              <div className="h-4 w-1/2 animate-pulse rounded bg-[#eef3ef]" />
            </div>
          ) : osm ? (
            <div className="space-y-2 text-sm text-[#31433b]">
              <p className="font-medium leading-relaxed text-[#14382a]">
                {osm.displayName}
              </p>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div className="rounded-lg bg-[#D3D3D3] p-2">
                  <span className="block text-[12px] uppercase text-[black]">
                    OSM Locality
                  </span>
                  <span className="font-semibold">
                    {osm.locality || osm.road || "—"}
                  </span>
                </div>
                <div className="rounded-lg bg-[#D3D3D3] p-2">
                  <span className="block text-[12px] uppercase text-[black]">
                    OSM District / Country
                  </span>
                  <span className="font-semibold">
                    {osm.districtCandidate || "—"} (
                    {(osm.countryCode || "?").toUpperCase()})
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-sm text-[black]">
              No OpenStreetMap address details returned for this coordinate.
            </p>
          )}

          {/* Duplicate Matches List */}
          {duplicates.length > 0 && (
            <div className="border-t border-[#eef1ee] pt-3">
              <p className="mb-2 text-sm font-bold text-black">
                Nearby Existing Places (within {radiusMeters} m)
              </p>
              <ul className="space-y-1.5">
                {duplicates.map((dup) => (
                  <li
                    key={dup.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-xs"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-[#14382a]">
                        {dup.name}
                      </span>
                      <span className="text-[13px] text-[black]">
                        {dup.distanceMeters} m away · {dup.status}
                      </span>
                    </span>
                    {dup.slug && (dup.status === "approved" || dup.status === "published") ? (
                      <a
                        href={`/places/${dup.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 font-semibold text-[#1e5a41] hover:underline"
                      >
                        View
                      </a>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Leaflet Mini-Map */}
        <div className="overflow-hidden rounded-xl border border-[#e6ebe7] bg-white">
          {hasCoords ? (
            <div ref={mapContainerRef} className="h-[220px] w-full" />
          ) : (
            <div className="flex h-[220px] items-center justify-center text-xs text-[#6b7a72]">
              <MapPinned className="mr-1.5 h-4 w-4" />
              Coordinates missing
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
