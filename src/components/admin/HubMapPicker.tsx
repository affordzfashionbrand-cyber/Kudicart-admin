"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Crosshair, Loader2, LocateFixed, MapPin, Search } from "lucide-react";
import "leaflet/dist/leaflet.css";
import type { DarkStoreHub } from "@/types/products";

type GeocodeCandidate = {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  address?: {
    suburb?: string;
    neighbourhood?: string;
    city_district?: string;
    city?: string;
    town?: string;
    village?: string;
    road?: string;
    house_number?: string;
    postcode?: string;
    state?: string;
  };
};

interface HubMapOverviewProps {
  mode: "overview";
  hubs: DarkStoreHub[];
  selectedHubId?: string | null;
  onSelectHub?: (hub: DarkStoreHub) => void;
  onEditHub?: (hub: DarkStoreHub) => void;
}

interface HubMapPickerModeProps {
  mode: "picker";
  lat: string;
  lng: string;
  onPinChange: (coords: {
    lat: string;
    lng: string;
    locality?: string;
    address?: string;
  }) => void;
}

export type HubMapPickerProps = HubMapOverviewProps | HubMapPickerModeProps;

const DEFAULT_INDIA_CENTER: [number, number] = [20.5937, 78.9629];
const DEFAULT_CITY_ZOOM = 14;
const isJsdomEnv =
  typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent || "");

function extractLocalityAndAddress(
  item: Pick<GeocodeCandidate, "display_name" | "address">
): { locality?: string; address?: string } {
  const addr = item.address;
  const locality =
    addr?.suburb ||
    addr?.neighbourhood ||
    addr?.city_district ||
    addr?.town ||
    addr?.city ||
    addr?.village ||
    undefined;

  const streetParts = [addr?.house_number, addr?.road, locality, addr?.city, addr?.postcode].filter(
    Boolean
  );
  const address = streetParts.length > 0 ? streetParts.join(", ") : item.display_name;
  return { locality, address };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function createPinHtml(color: string, pulse = false, label?: string): string {
  return `
    <div style="position:relative;display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
      ${
        label
          ? `<div style="margin-bottom:3px;padding:2px 6px;border-radius:4px;background:#111111;color:#FFFFFF;font-size:10px;font-weight:600;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.22);">${escapeHtml(
              label
            )}</div>`
          : ""
      }
      <div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
        ${
          pulse
            ? `<span style="position:absolute;inset:-4px;border-radius:9999px;background:${color};opacity:0.25;"></span>`
            : ""
        }
        <svg width="26" height="26" viewBox="0 0 24 24" fill="${color}" stroke="#FFFFFF" stroke-width="2" style="filter:drop-shadow(0 2px 4px rgba(0,0,0,0.3));">
          <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"/>
          <circle cx="12" cy="9" r="2.75" fill="#FFFFFF" stroke="none"/>
        </svg>
      </div>
    </div>
  `;
}

export function HubMapPicker(props: HubMapPickerProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<import("leaflet").Map | null>(null);
  const leafletRef = useRef<typeof import("leaflet") | null>(null);
  const layerGroupRef = useRef<import("leaflet").LayerGroup | null>(null);
  const pickerMarkerRef = useRef<import("leaflet").Marker | null>(null);
  const onPinChangeRef = useRef<HubMapPickerModeProps["onPinChange"] | null>(null);
  const onSelectHubRef = useRef<HubMapOverviewProps["onSelectHub"] | null>(null);
  const onEditHubRef = useRef<HubMapOverviewProps["onEditHub"] | null>(null);

  if (props.mode === "picker") {
    onPinChangeRef.current = props.onPinChange;
  } else {
    onSelectHubRef.current = props.onSelectHub;
    onEditHubRef.current = props.onEditHub;
  }

  const [mapReady, setMapReady] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<GeocodeCandidate[]>([]);
  const [locatingGps, setLocatingGps] = useState(false);
  const [reversingPin, setReversingPin] = useState(false);
  const [detectedSuggestion, setDetectedSuggestion] = useState<{
    lat: string;
    lng: string;
    locality?: string;
    address?: string;
  } | null>(null);

  const pickerLatNum =
    props.mode === "picker" && props.lat.trim() !== "" ? Number(props.lat) : NaN;
  const pickerLngNum =
    props.mode === "picker" && props.lng.trim() !== "" ? Number(props.lng) : NaN;
  const hasValidPickerCoords =
    Number.isFinite(pickerLatNum) &&
    Number.isFinite(pickerLngNum) &&
    pickerLatNum >= -90 &&
    pickerLatNum <= 90 &&
    pickerLngNum >= -180 &&
    pickerLngNum <= 180;

  const overviewPinnedHubs = useMemo(() => {
    if (props.mode !== "overview") return [];
    return props.hubs.filter(
      (h) => Number.isFinite(Number(h.lat)) && Number.isFinite(Number(h.lng))
    );
  }, [props]);

  const reverseGeocodeCoords = useCallback(async (latNum: number, lngNum: number) => {
    setReversingPin(true);
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
        latNum.toFixed(6)
      )}&lon=${encodeURIComponent(lngNum.toFixed(6))}&addressdetails=1`;
      const res = await fetch(url, {
        headers: { Accept: "application/json" },
      });
      if (!res.ok) return;
      const data = (await res.json()) as GeocodeCandidate;
      if (!data?.display_name) return;
      const extracted = extractLocalityAndAddress(data);
      setDetectedSuggestion({
        lat: latNum.toFixed(6),
        lng: lngNum.toFixed(6),
        locality: extracted.locality,
        address: extracted.address,
      });
    } catch {
      // Ignore reverse geocode failures cleanly; raw coordinates are already saved.
    } finally {
      setReversingPin(false);
    }
  }, []);

  // Initialize Leaflet instance once on client
  useEffect(() => {
    if (isJsdomEnv || !mapContainerRef.current) return;
    let cancelled = false;

    const initMap = async () => {
      try {
        const L = (await import("leaflet")).default;
        if (cancelled || !mapContainerRef.current) return;
        leafletRef.current = L;

        const map = L.map(mapContainerRef.current, {
          center: DEFAULT_INDIA_CENTER,
          zoom: 5,
          zoomControl: true,
        });

        const googleLayer = L.tileLayer(
          "https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}",
          {
            subdomains: ["0", "1", "2", "3"],
            maxZoom: 20,
            attribution: "&copy; Google Maps",
          }
        );
        const osmFallbackLayer = L.tileLayer(
          "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
          {
            maxZoom: 19,
            attribution: "&copy; OpenStreetMap contributors",
          }
        );

        let fallbackAttached = false;
        googleLayer.on("tileerror", () => {
          if (!fallbackAttached && mapInstanceRef.current) {
            fallbackAttached = true;
            osmFallbackLayer.addTo(mapInstanceRef.current);
          }
        });
        googleLayer.addTo(map);

        const group = L.layerGroup().addTo(map);
        layerGroupRef.current = group;
        mapInstanceRef.current = map;

        if (props.mode === "picker") {
          map.on("click", (ev: import("leaflet").LeafletMouseEvent) => {
            const latStr = ev.latlng.lat.toFixed(6);
            const lngStr = ev.latlng.lng.toFixed(6);
            onPinChangeRef.current?.({ lat: latStr, lng: lngStr });
            void reverseGeocodeCoords(ev.latlng.lat, ev.latlng.lng);
          });
        }

        setMapReady(true);
        setTimeout(() => {
          map.invalidateSize();
        }, 120);
      } catch {
        // Ignore headless / offline Leaflet setup errors
      }
    };

    void initMap();

    return () => {
      cancelled = true;
      pickerMarkerRef.current = null;
      layerGroupRef.current = null;
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.mode]);

  // Sync overview hub pins
  useEffect(() => {
    if (props.mode !== "overview" || !mapReady) return;
    const L = leafletRef.current;
    const map = mapInstanceRef.current;
    const group = layerGroupRef.current;
    if (!L || !map || !group) return;

    group.clearLayers();

    if (overviewPinnedHubs.length === 0) {
      map.setView(DEFAULT_INDIA_CENTER, 5);
      return;
    }

    const bounds: [number, number][] = [];

    overviewPinnedHubs.forEach((hub) => {
      const latNum = Number(hub.lat);
      const lngNum = Number(hub.lng);
      bounds.push([latNum, lngNum]);

      const isSelected = props.selectedHubId === hub.id;
      const isActive = hub.isActive !== false;
      const color = isActive ? "#FF5A1F" : "#6B6667";

      const icon = L.divIcon({
        className: "",
        html: createPinHtml(color, isSelected, hub.name),
        iconSize: [28, 36],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([latNum, lngNum], { icon }).addTo(group);

      L.circle([latNum, lngNum], {
        radius: 3000,
        color,
        weight: isSelected ? 2 : 1,
        opacity: isSelected ? 0.55 : 0.25,
        fillColor: color,
        fillOpacity: isSelected ? 0.12 : 0.05,
      }).addTo(group);

      const popupEl = document.createElement("div");
      popupEl.style.minWidth = "190px";
      popupEl.innerHTML = `
        <div style="font-family:sans-serif;font-size:12px;color:#111111;">
          <div style="font-weight:700;margin-bottom:2px;">${escapeHtml(hub.name)}</div>
          <div style="color:#6B6667;font-size:11px;margin-bottom:4px;">${escapeHtml(
            hub.locality || hub.address || ""
          )}</div>
          <div style="font-family:monospace;font-size:10px;color:#6B6667;margin-bottom:6px;">
            ${latNum.toFixed(4)}, ${lngNum.toFixed(4)} • ${
              hub.deliveryMinutes ?? hub.slaMinutes ?? 30
            } min SLA
          </div>
        </div>
      `;

      if (onEditHubRef.current) {
        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.textContent = "Edit Hub Pin";
        editBtn.style.cssText =
          "padding:4px 8px;border-radius:6px;background:#FF5A1F;color:#fff;font-size:11px;font-weight:600;border:none;cursor:pointer;";
        editBtn.onclick = () => onEditHubRef.current?.(hub);
        popupEl.appendChild(editBtn);
      }

      marker.bindPopup(popupEl);
      marker.on("click", () => {
        onSelectHubRef.current?.(hub);
      });

      if (isSelected) {
        marker.openPopup();
        map.setView([latNum, lngNum], Math.max(map.getZoom(), 13), { animate: true });
      }
    });

    if (!props.selectedHubId) {
      if (bounds.length === 1) {
        map.setView(bounds[0], 13);
      } else {
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
      }
    }
  }, [props.mode, props.mode === "overview" ? props.selectedHubId : null, overviewPinnedHubs, mapReady]);

  // Sync interactive picker marker with form lat/lng
  useEffect(() => {
    if (props.mode !== "picker" || !mapReady) return;
    const L = leafletRef.current;
    const map = mapInstanceRef.current;
    const group = layerGroupRef.current;
    if (!L || !map || !group) return;

    if (!hasValidPickerCoords) {
      if (pickerMarkerRef.current) {
        group.removeLayer(pickerMarkerRef.current);
        pickerMarkerRef.current = null;
      }
      return;
    }

    const pos: [number, number] = [pickerLatNum, pickerLngNum];
    if (!pickerMarkerRef.current) {
      const icon = L.divIcon({
        className: "",
        html: createPinHtml("#FF5A1F", true, "Hub Pin"),
        iconSize: [28, 36],
        iconAnchor: [0, 0],
      });
      const marker = L.marker(pos, { icon, draggable: true }).addTo(group);
      marker.on("dragend", () => {
        const next = marker.getLatLng();
        onPinChangeRef.current?.({
          lat: next.lat.toFixed(6),
          lng: next.lng.toFixed(6),
        });
        void reverseGeocodeCoords(next.lat, next.lng);
      });
      pickerMarkerRef.current = marker;
      map.setView(pos, DEFAULT_CITY_ZOOM);
    } else {
      pickerMarkerRef.current.setLatLng(pos);
      if (map.getZoom() < 10) {
        map.setView(pos, DEFAULT_CITY_ZOOM);
      } else {
        map.panTo(pos, { animate: true });
      }
    }
  }, [props.mode, hasValidPickerCoords, pickerLatNum, pickerLngNum, mapReady, reverseGeocodeCoords]);

  const handleGeocodeSearch = async () => {
    const q = searchQuery.trim();
    if (!q) return;
    setSearching(true);
    setSearchError(null);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&q=${encodeURIComponent(
        q
      )}`;
      const res = await fetch(url, { headers: { Accept: "application/json" } });
      if (!res.ok) {
        throw new Error("Location lookup service temporarily unavailable.");
      }
      const list = (await res.json()) as GeocodeCandidate[];
      setCandidates(Array.isArray(list) ? list : []);
      if (!Array.isArray(list) || list.length === 0) {
        setSearchError("No matching locations found. Try area name, city, or click directly on the map.");
      }
    } catch (err: unknown) {
      setSearchError(err instanceof Error ? err.message : "Failed to search location.");
    } finally {
      setSearching(false);
    }
  };

  const handleSelectCandidate = (candidate: GeocodeCandidate) => {
    if (props.mode !== "picker") return;
    const latNum = Number(candidate.lat);
    const lngNum = Number(candidate.lon);
    if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) return;
    const extracted = extractLocalityAndAddress(candidate);
    props.onPinChange({
      lat: latNum.toFixed(6),
      lng: lngNum.toFixed(6),
      locality: extracted.locality,
      address: extracted.address,
    });
    setDetectedSuggestion(null);
    setCandidates([]);
    if (mapInstanceRef.current) {
      mapInstanceRef.current.setView([latNum, lngNum], 15, { animate: true });
    }
  };

  const handleUseMyLocation = () => {
    if (props.mode !== "picker") return;
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setSearchError("Browser geolocation is unavailable on this device.");
      return;
    }
    setLocatingGps(true);
    setSearchError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const latNum = position.coords.latitude;
        const lngNum = position.coords.longitude;
        props.onPinChange({
          lat: latNum.toFixed(6),
          lng: lngNum.toFixed(6),
        });
        if (mapInstanceRef.current) {
          mapInstanceRef.current.setView([latNum, lngNum], 15, { animate: true });
        }
        void reverseGeocodeCoords(latNum, lngNum);
        setLocatingGps(false);
      },
      (geoErr) => {
        setSearchError(geoErr.message || "Unable to access device GPS location.");
        setLocatingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  if (props.mode === "overview") {
    return (
      <div className="bg-white rounded-[10px] border border-[#E4E0DB] overflow-hidden shadow-xs">
        <div className="px-4 py-3 border-b border-[#E4E0DB] bg-[#F7F7F5]/60 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-semibold text-[#111111] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#FF5A1F]" />
              <span>Dark Store Coverage Map ({overviewPinnedHubs.length} pinned)</span>
            </h2>
            <p className="text-[11px] text-[#6B6667]">
              Live database pins with 3 km dispatch radius. Click any marker or badge to inspect.
            </p>
          </div>
          {overviewPinnedHubs.length > 0 && mapInstanceRef.current && (
            <button
              type="button"
              onClick={() => {
                const map = mapInstanceRef.current;
                if (!map || overviewPinnedHubs.length === 0) return;
                const bounds = overviewPinnedHubs.map((h) => [Number(h.lat), Number(h.lng)] as [number, number]);
                if (bounds.length === 1) {
                  map.setView(bounds[0], 13);
                } else {
                  map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
                }
              }}
              className="h-7 px-2.5 rounded-[6px] border border-[#E4E0DB] bg-white hover:bg-[#F7F7F5] text-[11px] font-medium text-[#111111]"
            >
              Fit All Pins
            </button>
          )}
        </div>

        <div className="relative h-[280px] w-full bg-[#F4F1EA]">
          <div ref={mapContainerRef} className="w-full h-full z-0" data-testid="hubs-overview-map" />
          {isJsdomEnv && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center text-xs text-[#6B6667]">
              <span>Interactive Map Canvas ({overviewPinnedHubs.length} hubs pinned)</span>
            </div>
          )}
          {!isJsdomEnv && overviewPinnedHubs.length === 0 && (
            <div className="pointer-events-none absolute inset-0 z-[400] flex items-center justify-center p-4">
              <div className="bg-white/95 backdrop-blur px-4 py-2.5 rounded-[8px] border border-[#E4E0DB] shadow-sm text-xs text-[#6B6667]">
                No dark store hubs pinned yet. Click <strong className="text-[#111111]">Add Dark Store Hub</strong> to drop a pin on the map.
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-[8px] border border-[#E4E0DB] bg-[#F7F7F5]/60 p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-[#111111] flex items-center gap-1.5">
          <Crosshair className="w-3.5 h-3.5 text-[#FF5A1F]" />
          <span>Pin Hub Location on Map (click map or drag pin)</span>
        </span>
        <button
          type="button"
          onClick={handleUseMyLocation}
          disabled={locatingGps}
          className="h-7 px-2.5 rounded-[6px] border border-[#E4E0DB] bg-white hover:bg-[#F7F7F5] text-[11px] font-medium text-[#111111] inline-flex items-center gap-1 disabled:opacity-50"
        >
          {locatingGps ? (
            <Loader2 className="w-3 h-3 animate-spin text-[#FF5A1F]" />
          ) : (
            <LocateFixed className="w-3 h-3 text-[#FF5A1F]" />
          )}
          <span>Use My GPS</span>
        </button>
      </div>

      {/* Location search bar */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-[#6B6667] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void handleGeocodeSearch();
              }
            }}
            placeholder="Search area, street, or pincode to jump on map..."
            aria-label="Search hub location on map"
            className="w-full h-8 pl-8 pr-2.5 rounded-[6px] border border-[#E4E0DB] bg-white text-xs text-[#111111] focus:outline-none focus:border-[#FF5A1F]"
          />
        </div>
        <button
          type="button"
          onClick={() => void handleGeocodeSearch()}
          disabled={searching || !searchQuery.trim()}
          className="h-8 px-3 rounded-[6px] bg-[#111111] hover:bg-[#2a2a2a] text-white text-xs font-medium disabled:opacity-50 inline-flex items-center gap-1.5"
        >
          {searching ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
          <span>Locate</span>
        </button>
      </div>

      {candidates.length > 0 && (
        <div className="bg-white border border-[#E4E0DB] rounded-[6px] divide-y divide-[#E4E0DB] max-h-32 overflow-y-auto">
          {candidates.map((cand) => (
            <button
              key={cand.place_id}
              type="button"
              onClick={() => handleSelectCandidate(cand)}
              className="w-full text-left px-2.5 py-1.5 hover:bg-[#FFF0E8] text-[11px] text-[#111111] flex items-start gap-1.5"
            >
              <MapPin className="w-3.5 h-3.5 text-[#FF5A1F] shrink-0 mt-0.5" />
              <span className="line-clamp-2">{cand.display_name}</span>
            </button>
          ))}
        </div>
      )}

      {searchError && (
        <p className="text-[11px] text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-[6px] px-2.5 py-1.5">
          {searchError}
        </p>
      )}

      <div className="relative h-56 w-full rounded-[8px] overflow-hidden border border-[#E4E0DB] bg-[#EAE6DF]">
        <div ref={mapContainerRef} className="w-full h-full z-0" data-testid="hub-picker-map" />
        {isJsdomEnv && (
          <div className="absolute inset-0 flex items-center justify-center text-xs text-[#6B6667]">
            Map Pin Picker Canvas
          </div>
        )}
        {reversingPin && (
          <div className="absolute bottom-2 left-2 z-[400] bg-white/95 border border-[#E4E0DB] rounded-[6px] px-2 py-1 text-[10px] text-[#111111] inline-flex items-center gap-1 shadow-xs">
            <Loader2 className="w-3 h-3 animate-spin text-[#FF5A1F]" />
            <span>Detecting address...</span>
          </div>
        )}
      </div>

      {detectedSuggestion && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-[#E4E0DB] rounded-[6px] px-2.5 py-1.5 text-[11px]">
          <span className="text-[#6B6667] truncate flex-1">
            Pinned near <strong className="text-[#111111]">{detectedSuggestion.address}</strong>
          </span>
          <button
            type="button"
            onClick={() => {
              props.onPinChange(detectedSuggestion);
              setDetectedSuggestion(null);
            }}
            className="text-[#FF5A1F] font-semibold hover:underline shrink-0"
          >
            Fill locality &amp; address
          </button>
        </div>
      )}
    </div>
  );
}
