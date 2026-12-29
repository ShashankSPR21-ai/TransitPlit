# Map providers
Tiles, geocoding and routing are configured separately (`src/services/map/config.js`). The defaults are free public services for **development and light use only**, with no uptime guarantee. Check each provider's current policy before launching.

| Part | Default | Policy to check | Alternatives |
|---|---|---|---|
| Tiles | tile.openstreetmap.org | [Tile usage policy](https://operations.osmfoundation.org/policies/tiles/): attribution required, no heavy use or bulk download | MapTiler, Stadia, Geoapify, self-hosted (`VITE_TILE_URL`, `VITE_TILE_ATTRIBUTION`) |
| Search | [Photon](https://photon.komoot.io) | Fair use of the public instance | Self-hosted Photon (`VITE_GEOCODER_URL`); Geoapify (`VITE_GEOCODER_PROVIDER=geoapify`, `VITE_GEOCODER_KEY`) |
| Routing | OSRM demo server | Demo server: non-commercial light use, about 1 request/second | Self-hosted OSRM (`VITE_ROUTER_URL`) or another OSRM-compatible host |

The original app sent autocomplete to public Nominatim, which its [usage policy](https://operations.osmfoundation.org/policies/nominatim/) forbids, and limited results to India. Both are changed.

Built-in restraint: 400 ms debounce, 3-character minimum, request cancellation, caching, and at least 1.1 s between route calls from one browser. This does not limit total traffic across users.

A Geoapify key is visible in the browser; restrict it to your domain. "Suggest pickup points" works with Photon only.
