"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

type PlaceLocationPickerProps = {
  latitude: number | null;
  longitude: number | null;
  onLocationChange: (latitude: number, longitude: number) => void;
};

const DEFAULT_CENTER: L.LatLngExpression = [7.8731, 80.7718];
const TILE_LAYER_URL = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const TILE_LAYER_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/">OpenStreetMap</a> contributors';

const markerIcon = L.icon({
  iconUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

export default function PlaceLocationPicker({
  latitude,
  longitude,
  onLocationChange,
}: PlaceLocationPickerProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onLocationChangeRef = useRef(onLocationChange);

  useEffect(() => {
    onLocationChangeRef.current = onLocationChange;
  }, [onLocationChange]);

  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return;

    const map = L.map(container, { scrollWheelZoom: true }).setView(
      DEFAULT_CENTER,
      7
    );
    mapRef.current = map;

    L.tileLayer(TILE_LAYER_URL, {
      attribution: TILE_LAYER_ATTRIBUTION,
    }).addTo(map);

    const resizeObserver =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => {
            if (container.clientWidth && container.clientHeight) {
              map.invalidateSize({ pan: false });
            }
          });
    resizeObserver?.observe(container);

    const handleClick = (event: L.LeafletMouseEvent) => {
      onLocationChangeRef.current(
        Number(event.latlng.lat.toFixed(6)),
        Number(event.latlng.lng.toFixed(6))
      );
    };
    map.on("click", handleClick);

    return () => {
      resizeObserver?.disconnect();
      map.off("click", handleClick);
      map.remove();
      if (mapRef.current === map) {
        mapRef.current = null;
        markerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (latitude === null || longitude === null) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }

    const position: L.LatLngExpression = [latitude, longitude];
    if (markerRef.current) {
      markerRef.current.setLatLng(position);
    } else {
      markerRef.current = L.marker(position, { icon: markerIcon }).addTo(map);
    }

    map.flyTo(position, 15, { duration: 1 });
  }, [latitude, longitude]);

  return (
    <div className="place-map-wrapper">
      <div ref={mapContainerRef} className="place-map" />

      <div className="map-instruction">
        <span>📍</span>
        <div>
          <strong>Select the place location</strong>
          <p>
            Click anywhere on the map to automatically generate
            latitude and longitude.
          </p>
        </div>
      </div>
    </div>
  );
}