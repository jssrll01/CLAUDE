# MAPS AND LOCATION SKILLS
Checked: 2026-12-26. Map provider terms, quotas and prices change.

## Purpose
Show maps and use location with clear consent, licensed tiles and honest accuracy. A verified result still works when location is denied.

## Scope & Triggers
- **Use when:** maps, pins, nearest branch, delivery zones, distance, address entry.
- **Do NOT use when:** Android permission flow details (ANDROID PERMISSIONS), fictional game maps (GAME DEV WEB).

## 1. Non-Negotiable Guardrails
- Ask for location only after a user action that needs it.
- Always offer manual address or area selection.
- Show attribution required by the map data and tile provider.
- Public OpenStreetMap tile servers are not a free production CDN: no bulk or offline downloading; follow their usage policy.
- Restrict browser map keys by domain or package; keep server keys private.
- Do not track continuously or store history without clear consent and a retention period.

## 2. Choosing
| Need | Option |
|---|---|
| simple markers | Leaflet with a licensed raster tile provider |
| vector styles, smooth zoom | MapLibre GL JS with a vector tile provider |
| rich places data and routing | Google Maps Platform or Mapbox (paid terms) |
| just "open directions" | link to the map app; no SDK |

## 3. Leaflet
```js
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const map = L.map("map").setView([14.5995, 120.9842], 12);
L.tileLayer(import.meta.env.VITE_TILE_URL, {
  attribution: '&copy; OpenStreetMap contributors',
  maxZoom: 19,
}).addTo(map);
const marker = L.marker([14.5995, 120.9842]).addTo(map);
marker.bindPopup(document.createTextNode("Main branch"));
```
- The container needs an explicit height.
- In React, create once in an effect and call `map.remove()` in cleanup; call `invalidateSize()` after showing a hidden container.
- Bundled marker images may need explicit icon URLs.

## 4. Geolocation
```js
export function getPosition(options = {}) {
  return new Promise((resolve) => {
    if (!("geolocation" in navigator)) return resolve({ ok: false, reason: "unsupported" });
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ ok: true, lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy }),
      (err) => resolve({ ok: false, reason: ["", "denied", "unavailable", "timeout"][err.code] }),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000, ...options }
    );
  });
}
```
- Needs HTTPS or localhost.
- Show the accuracy; let the user drag the pin to correct it.
- `watchPosition` only while a live screen is open; always `clearWatch`.

Consent text example: "Use your location to find the nearest branch? It is used once and not saved."

## 5. Distance
```js
export function distanceKm(a, b) {
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}
```
- This is straight-line distance. Road distance and travel time need a routing service; label which one is shown.
- GeoJSON order is `[lng, lat]`; Leaflet is `[lat, lng]`.

## 6. Database
```sql
create extension if not exists postgis;
create table branches (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  location geography(point, 4326) not null
);
create index on branches using gist (location);
-- $1 = lng, $2 = lat
select name, st_distance(location, st_makepoint($1, $2)::geography) as meters
from branches
order by location <-> st_makepoint($1, $2)::geography
limit 5;
```

## 7. Geocoding and Addresses
- Debounce search, cache results where terms allow, respect rate limits.
- Public Nominatim forbids autocomplete and heavy use.
- Philippine addresses: barangay and landmark matter; keep the typed text even when a pin is chosen.
- Server recalculates delivery fees from coordinates; never trust a client fee.

## 8. Privacy
Coarse precision when enough (round to 3 decimals is about 100 m), delete after purpose, never expose another user's exact position, give an off switch.

## 9. Accessibility and Performance
- Provide the same information as a list with addresses.
- Cluster many markers; load the map library only on the map screen.
- Avoid scroll traps on phones (two-finger pan or a fixed map screen).

## 10. Verification Checklist
- [ ] Denied, timeout and unsupported paths work.
- [ ] Attribution visible.
- [ ] No unrestricted key in the bundle.
- [ ] Correct order of lat and lng.

## Gotchas
- **Grey map:** no height or wrong tile URL.
- **Pin in the ocean:** coordinates swapped.
- **Half-rendered tiles:** size changed → `invalidateSize`.
- **Location works on desktop only:** not HTTPS.
