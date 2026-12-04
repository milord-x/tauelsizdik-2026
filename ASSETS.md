# Visual assets

## Original illustrations

All four SVG compositions and the favicon were authored specifically for this event website. They are decorative artwork, not replacements for official state symbols.

| File | ViewBox | Use |
|---|---|---|
| `dist/assets/hero-art.svg` | `0 0 1100 1000` | Monumental golden shanyraq/sun, abstract soaring eagle, orbital geometry and steppe horizon. Transparent background. |
| `dist/assets/expo-art.svg` | `0 0 800 800` | Stylised architectural illustration inspired by the Nur Alem pavilion. Transparent background. |
| `dist/assets/skyline-art.svg` | `0 0 1400 600` | Astana-inspired panorama including stylised Baiterek, Khan Shatyr and Nur Alem. Transparent background. |
| `dist/assets/favicon.svg` | `0 0 64 64` | Small shanyraq mark on a navy rounded square. |

## Kazakhstan outline

`dist/assets/kazakhstan.svg`, viewBox `0 0 1000 620`, uses the Kazakhstan geometry from Natural Earth 1:50m Admin 0 Countries. Its geographic contour is based on the original polygon, projected equirectangularly with longitude scaled by cos(48 degrees), fitted without changing the land boundary. Decorative routes/points are not labelled city locations and are not navigational data.

- Dataset: https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-countries-2/
- Download: https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson
- Licence: public domain, https://www.naturalearthdata.com/about/terms-of-use/

## State symbols

- `dist/assets/flag.jpg`: downloaded unchanged from the official Akorda original, 2214×1054. Source: https://www.akorda.kz/assets/media/flag.jpg ; reference: https://www.akorda.kz/kz/state_symbols/kazakhstan_flag .
- `dist/assets/emblem.png`: transparent 500×500 modern emblem with the Latin `QAZAQSTAN` inscription, downloaded unchanged from https://upload.wikimedia.org/wikipedia/commons/0/06/Coat_of_arms_of_Kazakhstan.png . Author: TelenoX / Qazaqstan. Source page: https://commons.wikimedia.org/wiki/File:Coat_of_arms_of_Kazakhstan.png . Licence: CC BY-SA 3.0, https://creativecommons.org/licenses/by-sa/3.0/ . No modifications. The website credits should retain this attribution.
- `dist/assets/emblem-official.jpg`: official high-resolution reference, 3600×3734, downloaded unchanged from https://www.akorda.kz/assets/media/gerb.jpg ; reference: https://www.akorda.kz/kz/state_symbols/kazakhstan_emblem . The JPEG contains a white background, so the transparent PNG above is used for the scene.

Suggested on-site credit: `Елтаңба: TelenoX / Wikimedia Commons, CC BY-SA 3.0` (link the author/source and licence).

## Local fonts

Golos Text variable font, weights 400–900, SIL Open Font License 1.1. Source repository: https://github.com/google/fonts/tree/main/ofl/golostext . Licence text is included as `dist/assets/golostext-OFL.txt`.

Files downloaded from the official Google Fonts CSS endpoint (no live external request is needed by the final site):

- `golos-text-cyrillic-ext.woff2`, https://fonts.gstatic.com/s/golostext/v7/q5uCsoe9Lv5t7Meb31EcEx58hLxR.woff2
- `golos-text-cyrillic.woff2`, https://fonts.gstatic.com/s/golostext/v7/q5uCsoe9Lv5t7Meb31EcExd8hLxR.woff2
- `golos-text-latin.woff2`, https://fonts.gstatic.com/s/golostext/v7/q5uCsoe9Lv5t7Meb31EcExN8hA.woff2

Use `font-family: 'Golos Text'` with matching unicode ranges for these three subsets. The original Golos Text font cmap was checked for `ӘәІіҢңҒғҮүҰұҚқӨөҺһ`: all are present. Manrope was considered but rejected because it lacks several Kazakh letters.

## Verification

All original SVGs parsed and rendered with librsvg. The hero was visually inspected composited on `#061321`. The official flag and emblem reference files were inspected for dimensions. All assets are local and require no runtime CDN.
