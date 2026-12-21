# Map styles for the three palettes

Android and iOS apply these in code (`customMapStyle`), from `packages/shared/src/maps/style.ts`.

The web map takes its colours from a Google Cloud map style attached to a map id, so each palette needs its own:

1. In Google Cloud console, open Google Maps Platform, then Map Management, then Map Styles, and create a style.
2. Choose Import JSON and paste the matching file from this folder.
3. Publish the style, create a JavaScript map (vector) Map ID for it, and attach the style to that Map ID.
4. Put the Map ID in the matching variable: `NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID_LCD_SAGE`, `_LCD_BACKLIT` or `_PIXEL_PAPER`.

A palette with no variable set keeps using `NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID`. These files are generated from `mapStyleJson()`, so regenerate them if the palette colours change.
