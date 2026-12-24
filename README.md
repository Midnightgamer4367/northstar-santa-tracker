# Northstar Santa Tracker

A responsive Christmas route simulation with an illustrated world map, a live solar day/night overlay, and an optional browser-only location estimate.

The route includes 173 country and territory entries, based on December 25 public-holiday listings plus selected places where Christmas is widely observed. Large countries get two city stops. The sleigh moves automatically through the route, and estimated gift totals increase at nighttime stops. Solar day/night and local solar time are calculated from each stop's coordinates and the current UTC time. Route speed and deliveries are a playful simulation, not live Santa telemetry or verified delivery data.

## Data sources and attribution

- Christmas public-holiday coverage is derived from [`date-holidays`](https://github.com/commenthol/date-holidays), whose holiday data is licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The source data's country-level holiday rules cite their underlying references.
- Country names and flags are based on [`mledoze/countries`](https://github.com/mledoze/countries), available under the [ODbL](https://opendatacommons.org/licenses/odbl/1-0/).
- Estimated country populations, city coordinates, and map boundaries use [Natural Earth](https://www.naturalearthdata.com/) data (public domain).

## Run locally

Open `index.html` in a browser, or serve this folder with:

```sh
python -m http.server 4173
```

Then visit `http://localhost:4173`.

## Cloudflare Pages

Connect this repository to Cloudflare Pages, use `main` as the production branch, leave the build command empty, and set the build output directory to `.`. The site is static and needs no build step.
