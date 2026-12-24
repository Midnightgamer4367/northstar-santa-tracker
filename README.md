# Northstar Santa Tracker

A responsive, self-contained Christmas Eve tracker with an illustrated route map and interactive flight controls.

The map uses country boundaries from [Natural Earth](https://www.naturalearthdata.com/) (1:110m scale). The optional location estimate stays in your browser and estimates arrival along the simulated route.

## Run locally

Open `index.html` in a browser, or serve this folder with:

```sh
python -m http.server 4173
```

Then visit `http://localhost:4173`.

## Cloudflare Pages

Connect this repository to Cloudflare Pages, use `main` as the production branch, leave the build command empty, and set the build output directory to `.`. The site is static and needs no build step.
