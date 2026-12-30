"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Crosshair, Loader2, LocateFixed, MapPin, Search } from "lucide-react";
import type { DarkStoreHub } from "@/types/products";

interface GoogleLatLngLiteral {
  lat: number;
  lng: number;
}

interface GoogleAddressComponent {
  long_name: string;
  short_name: string;
  types: string[];
}

interface GoogleGeocodeResult {
  place_id?: string;
  formatted_address?: string;
  geometry?: {
    location?: {
      lat: () => number;
      lng: () => number;
    } | GoogleLatLngLiteral;
  };
  address_components?: GoogleAddressComponent[];
}

interface GoogleMapsEventListener {
  remove: () => void;
}

interface GoogleMapInstance {
  setCenter: (center: GoogleLatLngLiteral) => void;
  panTo: (center: GoogleLatLngLiteral) => void;
  setZoom: (zoom: number) => void;
  getZoom: () => number | undefined;
  fitBounds: (bounds: GoogleLatLngBoundsInstance, padding?: number) => void;
  addListener: (eventName: string, handler: (ev: { latLng?: { lat: () => number; lng: () => number } }) => void) => GoogleMapsEventListener;
}

interface GoogleMarkerInstance {
  setMap: (map: GoogleMapInstance | null) => void;
  setPosition: (pos: GoogleLatLngLiteral) => void;
  getPosition: () => { lat: () => number; lng: () => number } | null;
  addListener: (eventName: string, handler: () => void) => GoogleMapsEventListener;
}

interface GoogleCircleInstance {
  setMap: (map: GoogleMapInstance | null) => void;
}

interface GoogleInfoWindowInstance {
  setContent: (content: string | HTMLElement) => void;
  open: (options: { anchor?: GoogleMarkerInstance; map: GoogleMapInstance }) => void;
  close: () => void;
}

interface GoogleLatLngBoundsInstance {
  extend: (point: GoogleLatLngLiteral) => void;
}

interface GoogleMapsNamespace {
  Map: new (el: HTMLElement, opts: Record<string, unknown>) => GoogleMapInstance;
  Marker: new (opts: Record<string, unknown>) => GoogleMarkerInstance;
  Circle: new (opts: Record<string, unknown>) => GoogleCircleInstance;
  InfoWindow: new () => GoogleInfoWindowInstance;
  LatLngBounds: new () => GoogleLatLngBoundsInstance;
  Geocoder: new () => {
    geocode: (
      request: { address?: string; location?: GoogleLatLngLiteral },
      callback: (results: GoogleGeocodeResult[] | null, status: string) => void
    ) => void;
  };
  event: {
    clearInstanceListeners: (instance: unknown) => void;
  };
}

declare global {
  interface Window {
    google?: {
      maps?: GoogleMapsNamespace;
    };
  }
}

type GeocodeCandidate = {
  place_id: string;
  display_name: string;
  lat: number;
  lng: number;
  locality?: string;
  address?: string;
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

const GOOGLE_MAPS_API_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() || "";
const DEFAULT_INDIA_CENTER: GoogleLatLngLiteral = { lat: 20.5937, lng: 78.9629 };
const DEFAULT_CITY_ZOOM = 14;
const isJsdomEnv =
  typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent || "");

let googleMapsLoaderPromise: Promise<GoogleMapsNamespace> | null = null;

function loadGoogleMapsScript(apiKey: string): Promise<GoogleMapsNamespace> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Google Maps can only load in a browser."));
  }
  if (window.google?.maps) {
    return Promise.resolve(window.google.maps);
  }
  if (!apiKey) {
    return Promise.reject(new Error("Missing NEXT_PUBLIC_GOOGLE_MAPS_API_KEY."));
  }
  if (googleMapsLoaderPromise) {
    return googleMapsLoaderPromise;
  }

  googleMapsLoaderPromise = new Promise<GoogleMapsNamespace>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-kudicart-google-maps="true"]'
    );
    if (existing) {
      existing.addEventListener("load", () => {
        if (window.google?.maps) resolve(window.google.maps);
        else reject(new Error("Google Maps failed to initialize."));
      });
      existing.addEventListener("error", () => {
        googleMapsLoaderPromise = null;
        reject(new Error("Failed to load Google Maps script."));
      });
      return;
    }

    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=weekly`;
    script.async = true;
    script.defer = true;
    script.dataset.kudicartGoogleMaps = "true";
    script.onload = () => {
      if (window.google?.maps) {
        resolve(window.google.maps);
      } else {
        googleMapsLoaderPromise = null;
        reject(new Error("Google Maps loaded without window.google.maps."));
      }
    };
    script.onerror = () => {
      googleMapsLoaderPromise = null;
      reject(new Error("Failed to load Google Maps script."));
    };
    document.head.appendChild(script);
  });

  return googleMapsLoaderPromise;
}

function extractLocalityAndAddressFromGoogle(result: GoogleGeocodeResult): {
  locality?: string;
  address?: string;
} {
  const components = result.address_components || [];
  const findType = (types: string[]) =>
    components.find((c) => types.some((t) => c.types.includes(t)))?.long_name;

  const locality =
    findType(["sublocality_level_1", "sublocality", "neighborhood", "locality", "administrative_area_level_2"]) ||
    undefined;
  const address = result.formatted_address || locality;
  return { locality, address };
}

function readLocationLiteral(
  location?: { lat: () => number; lng: () => number } | GoogleLatLngLiteral
): GoogleLatLngLiteral | null {
  if (!location) return null;
  if (typeof (location as { lat: unknown }).lat === "function") {
    const fnLoc = location as { lat: () => number; lng: () => number };
    return { lat: fnLoc.lat(), lng: fnLoc.lng() };
  }
  const lit = location as GoogleLatLngLiteral;
  if (Number.isFinite(lit.lat) && Number.isFinite(lit.lng)) {
    return { lat: lit.lat, lng: lit.lng };
  }
  return null;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function HubMapPicker(props: HubMapPickerProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<GoogleMapInstance | null>(null);
  const gmapsRef = useRef<GoogleMapsNamespace | null>(null);
  const overviewMarkersRef = useRef<GoogleMarkerInstance[]>([]);
  const overviewCirclesRef = useRef<GoogleCircleInstance[]>([]);
  const infoWindowRef = useRef<GoogleInfoWindowInstance | null>(null);
  const pickerMarkerRef = useRef<GoogleMarkerInstance | null>(null);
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
  const [mapLoadError, setMapLoadError] = useState<string | null>(null);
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
    if (!GOOGLE_MAPS_API_KEY && !window.google?.maps?.Geocoder) return;
    setReversingPin(true);
    try {
      let firstResult: GoogleGeocodeResult | null = null;
      if (window.google?.maps?.Geocoder) {
        const geocoder = new window.google.maps.Geocoder();
        firstResult = await new Promise<GoogleGeocodeResult | null>((resolve) => {
          geocoder.geocode({ location: { lat: latNum, lng: lngNum } }, (results, status) => {
            if (status === "OK" && results && results.length > 0) {
              resolve(results[0]);
            } else {
              resolve(null);
            }
          });
        });
      } else if (GOOGLE_MAPS_API_KEY) {
        const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${encodeURIComponent(
          `${latNum.toFixed(6)},${lngNum.toFixed(6)}`
        )}&key=${encodeURIComponent(GOOGLE_MAPS_API_KEY)}`;
        const res = await fetch(url);
        if (res.ok) {
          const data = (await res.json()) as { status?: string; results?: GoogleGeocodeResult[] };
          if (data.status === "OK" && Array.isArray(data.results) && data.results.length > 0) {
            firstResult = data.results[0];
          }
        }
      }

      if (!firstResult?.formatted_address) return;
      const extracted = extractLocalityAndAddressFromGoogle(firstResult);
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

  // Initialize Google Maps instance once on client
  useEffect(() => {
    if (isJsdomEnv || !mapContainerRef.current || !GOOGLE_MAPS_API_KEY) {
      return;
    }
    let cancelled = false;
    let clickListener: GoogleMapsEventListener | null = null;

    const initMap = async () => {
      try {
        const gmaps = await loadGoogleMapsScript(GOOGLE_MAPS_API_KEY);
        if (cancelled || !mapContainerRef.current) return;

        gmapsRef.current = gmaps;
        setMapLoadError(null);

        const map = new gmaps.Map(mapContainerRef.current, {
          center: DEFAULT_INDIA_CENTER,
          zoom: 5,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
        });

        infoWindowRef.current = new gmaps.InfoWindow();
        mapInstanceRef.current = map;

        if (props.mode === "picker") {
          clickListener = map.addListener("click", (ev) => {
            if (!ev.latLng) return;
            const latNum = ev.latLng.lat();
            const lngNum = ev.latLng.lng();
            onPinChangeRef.current?.({
              lat: latNum.toFixed(6),
              lng: lngNum.toFixed(6),
            });
            void reverseGeocodeCoords(latNum, lngNum);
          });
        }

        setMapReady(true);
      } catch (err: unknown) {
        if (!cancelled) {
          setMapLoadError(
            err instanceof Error ? err.message : "Unable to load Google Maps."
          );
        }
      }
    };

    void initMap();

    return () => {
      cancelled = true;
      clickListener?.remove();
      overviewMarkersRef.current.forEach((m) => m.setMap(null));
      overviewMarkersRef.current = [];
      overviewCirclesRef.current.forEach((c) => c.setMap(null));
      overviewCirclesRef.current = [];
      if (pickerMarkerRef.current) {
        pickerMarkerRef.current.setMap(null);
        pickerMarkerRef.current = null;
      }
      infoWindowRef.current?.close();
      infoWindowRef.current = null;
      if (mapInstanceRef.current && gmapsRef.current) {
        gmapsRef.current.event.clearInstanceListeners(mapInstanceRef.current);
      }
      mapInstanceRef.current = null;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.mode]);

  // Sync overview hub pins
  useEffect(() => {
    if (props.mode !== "overview" || !mapReady) return;
    const gmaps = gmapsRef.current;
    const map = mapInstanceRef.current;
    if (!gmaps || !map) return;

    overviewMarkersRef.current.forEach((m) => m.setMap(null));
    overviewMarkersRef.current = [];
    overviewCirclesRef.current.forEach((c) => c.setMap(null));
    overviewCirclesRef.current = [];

    if (overviewPinnedHubs.length === 0) {
      map.setCenter(DEFAULT_INDIA_CENTER);
      map.setZoom(5);
      return;
    }

    const bounds = new gmaps.LatLngBounds();

    overviewPinnedHubs.forEach((hub) => {
      const latNum = Number(hub.lat);
      const lngNum = Number(hub.lng);
      const pos: GoogleLatLngLiteral = { lat: latNum, lng: lngNum };
      bounds.extend(pos);

      const isSelected = props.selectedHubId === hub.id;
      const isActive = hub.isActive !== false;
      const color = isActive ? "#FF5A1F" : "#6B6667";

      const marker = new gmaps.Marker({
        map,
        position: pos,
        title: hub.name,
      });

      const circle = new gmaps.Circle({
        map,
        center: pos,
        radius: 3000,
        strokeColor: color,
        strokeOpacity: isSelected ? 0.65 : 0.3,
        strokeWeight: isSelected ? 2 : 1,
        fillColor: color,
        fillOpacity: isSelected ? 0.14 : 0.06,
      });

      const openHubInfo = () => {
        const infoWindow = infoWindowRef.current;
        if (!infoWindow) return;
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

        infoWindow.setContent(popupEl);
        infoWindow.open({ anchor: marker, map });
      };

      marker.addListener("click", () => {
        onSelectHubRef.current?.(hub);
        openHubInfo();
      });

      overviewMarkersRef.current.push(marker);
      overviewCirclesRef.current.push(circle);

      if (isSelected) {
        openHubInfo();
        map.panTo(pos);
        map.setZoom(Math.max(map.getZoom() ?? 13, 13));
      }
    });

    if (!props.selectedHubId) {
      if (overviewPinnedHubs.length === 1) {
        map.setCenter({
          lat: Number(overviewPinnedHubs[0].lat),
          lng: Number(overviewPinnedHubs[0].lng),
        });
        map.setZoom(13);
      } else {
        map.fitBounds(bounds, 36);
      }
    }
  }, [
    props.mode,
    props.mode === "overview" ? props.selectedHubId : null,
    overviewPinnedHubs,
    mapReady,
  ]);

  // Sync interactive picker marker with form lat/lng
  useEffect(() => {
    if (props.mode !== "picker" || !mapReady) return;
    const gmaps = gmapsRef.current;
    const map = mapInstanceRef.current;
    if (!gmaps || !map) return;

    if (!hasValidPickerCoords) {
      if (pickerMarkerRef.current) {
        pickerMarkerRef.current.setMap(null);
        pickerMarkerRef.current = null;
      }
      return;
    }

    const pos: GoogleLatLngLiteral = { lat: pickerLatNum, lng: pickerLngNum };
    if (!pickerMarkerRef.current) {
      const marker = new gmaps.Marker({
        map,
        position: pos,
        draggable: true,
        title: "Hub Pin",
      });
      marker.addListener("dragend", () => {
        const next = marker.getPosition();
        if (!next) return;
        const latNum = next.lat();
        const lngNum = next.lng();
        onPinChangeRef.current?.({
          lat: latNum.toFixed(6),
          lng: lngNum.toFixed(6),
        });
        void reverseGeocodeCoords(latNum, lngNum);
      });
      pickerMarkerRef.current = marker;
      map.setCenter(pos);
      map.setZoom(DEFAULT_CITY_ZOOM);
    } else {
      pickerMarkerRef.current.setPosition(pos);
      if ((map.getZoom() ?? 0) < 10) {
        map.setCenter(pos);
        map.setZoom(DEFAULT_CITY_ZOOM);
      } else {
        map.panTo(pos);
      }
    }
  }, [props.mode, hasValidPickerCoords, pickerLatNum, pickerLngNum, mapReady, reverseGeocodeCoords]);

  const handleGeocodeSearch = async () => {
    const q = searchQuery.trim();
    if (!q) return;
    if (!GOOGLE_MAPS_API_KEY && !window.google?.maps?.Geocoder) {
      setSearchError(
        "Google Maps API key is not configured. Enter coordinates manually or set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY."
      );
      return;
    }

    setSearching(true);
    setSearchError(null);
    try {
      let rawResults: GoogleGeocodeResult[] = [];
      if (window.google?.maps?.Geocoder) {
        const geocoder = new window.google.maps.Geocoder();
        rawResults = await new Promise<GoogleGeocodeResult[]>((resolve, reject) => {
          geocoder.geocode({ address: q }, (results, status) => {
            if (status === "OK" && results) {
              resolve(results.slice(0, 5));
            } else if (status === "ZERO_RESULTS") {
              resolve([]);
            } else {
              reject(new Error("Google Maps geocoding service temporarily unavailable."));
            }
          });
        });
      } else {
        const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
          q
        )}&key=${encodeURIComponent(GOOGLE_MAPS_API_KEY)}`;
        const res = await fetch(url);
        if (!res.ok) {
          throw new Error("Google Maps geocoding service temporarily unavailable.");
        }
        const data = (await res.json()) as { status?: string; results?: GoogleGeocodeResult[] };
        rawResults = Array.isArray(data.results) ? data.results.slice(0, 5) : [];
      }

      const mapped: GeocodeCandidate[] = rawResults
        .map((item, idx) => {
          const loc = readLocationLiteral(item.geometry?.location);
          if (!loc) return null;
          const extracted = extractLocalityAndAddressFromGoogle(item);
          return {
            place_id: item.place_id || `${loc.lat}-${loc.lng}-${idx}`,
            display_name: item.formatted_address || `${loc.lat}, ${loc.lng}`,
            lat: loc.lat,
            lng: loc.lng,
            locality: extracted.locality,
            address: extracted.address,
          } as GeocodeCandidate;
        })
        .filter((x): x is GeocodeCandidate => x !== null);

      setCandidates(mapped);
      if (mapped.length === 0) {
        setSearchError(
          "No matching locations found. Try area name, city, or click directly on the map."
        );
      }
    } catch (err: unknown) {
      setSearchError(err instanceof Error ? err.message : "Failed to search location.");
    } finally {
      setSearching(false);
    }
  };

  const handleSelectCandidate = (candidate: GeocodeCandidate) => {
    if (props.mode !== "picker") return;
    props.onPinChange({
      lat: candidate.lat.toFixed(6),
      lng: candidate.lng.toFixed(6),
      locality: candidate.locality,
      address: candidate.address,
    });
    setDetectedSuggestion(null);
    setCandidates([]);
    if (mapInstanceRef.current) {
      mapInstanceRef.current.panTo({ lat: candidate.lat, lng: candidate.lng });
      mapInstanceRef.current.setZoom(15);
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
          mapInstanceRef.current.panTo({ lat: latNum, lng: lngNum });
          mapInstanceRef.current.setZoom(15);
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

  const showFallbackOverlay = isJsdomEnv || !GOOGLE_MAPS_API_KEY || Boolean(mapLoadError);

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
              Google Maps live database pins with 3 km radius overlay. Click any marker or badge to inspect.
            </p>
          </div>
          {overviewPinnedHubs.length > 0 && mapInstanceRef.current && gmapsRef.current && (
            <button
              type="button"
              onClick={() => {
                const map = mapInstanceRef.current;
                const gmaps = gmapsRef.current;
                if (!map || !gmaps || overviewPinnedHubs.length === 0) return;
                if (overviewPinnedHubs.length === 1) {
                  map.setCenter({
                    lat: Number(overviewPinnedHubs[0].lat),
                    lng: Number(overviewPinnedHubs[0].lng),
                  });
                  map.setZoom(13);
                } else {
                  const bounds = new gmaps.LatLngBounds();
                  overviewPinnedHubs.forEach((h) =>
                    bounds.extend({ lat: Number(h.lat), lng: Number(h.lng) })
                  );
                  map.fitBounds(bounds, 36);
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
          {showFallbackOverlay && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center text-xs text-[#6B6667] gap-2">
              <span className="font-medium text-[#111111]">
                {isJsdomEnv
                  ? `Interactive Google Maps Canvas (${overviewPinnedHubs.length} hubs pinned)`
                  : mapLoadError ||
                    `Google Maps preview unavailable (set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY) — ${overviewPinnedHubs.length} hubs pinned`}
              </span>
              {!isJsdomEnv && overviewPinnedHubs.length > 0 && (
                <div className="flex flex-wrap justify-center gap-1.5 max-w-lg">
                  {overviewPinnedHubs.map((hub) => (
                    <button
                      key={hub.id}
                      type="button"
                      onClick={() => props.onSelectHub?.(hub)}
                      className="px-2 py-1 rounded-[6px] border border-[#E4E0DB] bg-white hover:border-[#FF5A1F] text-[11px] text-[#111111]"
                    >
                      {hub.name} ({Number(hub.lat).toFixed(3)}, {Number(hub.lng).toFixed(3)})
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {!showFallbackOverlay && overviewPinnedHubs.length === 0 && (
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
          <span>Pin Hub Location on Google Maps (click map or drag pin)</span>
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
        {showFallbackOverlay && (
          <div className="absolute inset-0 flex items-center justify-center p-4 text-center text-xs text-[#6B6667]">
            {isJsdomEnv
              ? "Map Pin Picker Canvas"
              : mapLoadError ||
                "Set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY to enable interactive Google Maps pin picking. Enter latitude and longitude below."}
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
