"use client";

import { useEffect, useRef } from "react";
import type { LayerGroup, Map as LeafletMap } from "leaflet";

export type VisitedPlacePoint = {
  id: string;
  name: string;
  district: string | null;
  latitude: number;
  longitude: number;
};

export default function ProfileTravelMap({
  places,
}: {
  places: VisitedPlacePoint[];
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markersRef = useRef<LayerGroup | null>(null);

  useEffect(() => {
    let cancelled = false;
    let map: LeafletMap | null = null;
    let markers: LayerGroup | null = null;

    void import("leaflet").then(({ default: L }) => {
      if (cancelled || !containerRef.current) return;

      map = L.map(containerRef.current, {
        scrollWheelZoom: false,
      }).setView([7.8731, 80.7718], 7);

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);

      markers = L.layerGroup().addTo(map);
      mapRef.current = map;
      markersRef.current = markers;
    });

    return () => {
      cancelled = true;
      map?.remove();
      mapRef.current = null;
      markersRef.current = null;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    void import("leaflet").then(({ default: L }) => {
      if (cancelled || !mapRef.current || !markersRef.current) return;

      const markers = markersRef.current;
      const map = mapRef.current;
      markers.clearLayers();

      places.forEach((place) => {
        const marker = L.circleMarker([place.latitude, place.longitude], {
          radius: 8,
          color: "#ffffff",
          weight: 2,
          fillColor: "#42795d",
          fillOpacity: 1,
        }).addTo(markers);
        const label = document.createElement("span");
        label.textContent = place.district
          ? `${place.name} · ${place.district}`
          : place.name;
        marker.bindPopup(label);
      });

      if (places.length === 1) {
        map.setView([places[0].latitude, places[0].longitude], 12);
      } else if (places.length > 1) {
        map.fitBounds(
          places.map((place) => [place.latitude, place.longitude] as [number, number]),
          { padding: [24, 24], maxZoom: 12 }
        );
      }
    });

    return () => {
      cancelled = true;
    };
  }, [places]);

  return (
    <div
      ref={containerRef}
      className="h-[320px] w-full overflow-hidden rounded-xl border border-[#dfe5df] bg-[#edf2eb]"
      aria-label="Map of destinations you have visited"
      role="img"
    />
  );
}
