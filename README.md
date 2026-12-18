# Common Wealth Maps

Each map is a folder in `maps/`, published at `/<folder-name>/`.

## Setup

```
npm install
cp .env.example .env   # add your Mapbox public token
npm run dev
```

Open http://localhost:5173/ for the list of maps, or http://localhost:5173/editor/ to create and edit them. The editor saves to `maps/` and is never part of the published site.

The Mapbox token ends up in the published JavaScript, so restrict it to your domains in your Mapbox account.

## Publishing

`npm run build` checks every map and builds the site to `dist/`. `npm run validate` runs the checks only.

## Themes

Each map uses a theme for its colours and fonts: Common Wealth (the default) or TSP. Themes live in `themes/`.

## Data

The build checks your data but doesn't change it.

**CSV**
- One row per point, with a header row
- Latitude and longitude in separate columns, as plain decimal numbers (`51.5074`, `-0.1278`)
- Columns with several values separated by commas can be marked as lists in the editor

**GeoJSON**
- A `FeatureCollection` in longitude/latitude (WGS84)
- Keep it under about 10 MB. Upload anything larger to Mapbox as a tileset

**Images**
- Put them in the map's folder, e.g. `images/photo.jpg`
- Keep each under 500 KB and about 1200px wide
