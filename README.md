<div align="center">

<img src="assets/og.png" alt="SHAPEIT, 1300 free shapes" width="100%">

# SHAPEIT

**1300 original shapes for the web. Recolour, copy, download, embed.**

[**Open the library →**](https://denysovski.github.io/SHAPEIT/)

![shapes](https://img.shields.io/badge/shapes-1300-b8ee43?style=flat-square&labelColor=0e0e10)
![categories](https://img.shields.io/badge/categories-35-f2f1ee?style=flat-square&labelColor=0e0e10)
![licence](https://img.shields.io/badge/shapes-CC0-f2f1ee?style=flat-square&labelColor=0e0e10)
![dependencies](https://img.shields.io/badge/dependencies-0-f2f1ee?style=flat-square&labelColor=0e0e10)

</div>

<img src="docs/shapes.jpg" alt="A grid of shapes: liquid nodes, cubes, sparks, asterisks, swirls, petals, targets, planets, dots, arrows and geometric marks" width="100%">

## What is inside

Liquid nodes, flowers, petals, sparkles, twinkles, asterisks, sunbursts, swirls, swooshes, loops, globes, gears, blobs, clouds, frames, waves, badges, crosses, targets, planets, halftone dots, honeycombs, polygons, split circles, stripes, lenses, steps, cubes, blocks, arrows, geometric marks and HUD glyphs. Every shape is a single SVG path, made for SHAPEIT and free to use anywhere.

## Features

- **1300 shapes** in 35 categories, with search and filters
- **Colour menu**: 16 colours, or a gradient editor like BrandIt: linear or radial, up to 8 draggable stops, angle, centre and size, 16 presets
- **Padding and background**: transparent, coal, white, lime or any colour, with rounded corners
- **Copy** the SVG from any tile, or copy a PNG
- **Download** SVG, PNG or JPG at 64, 128, 256, 512, 1024, 2048, 4096 px or any custom size
- **Embed** as inline SVG, an `<img>` tag, a CSS background or a React component
- **Deep links**: every shape has its own address, like [`#/042`](https://denysovski.github.io/SHAPEIT/#/042)
- 13 shapes per row on desktop, smooth infinite scroll with skeleton tiles, works on every screen
- No framework, no cookies, no tracking

<img src="docs/02-colour.jpg" alt="Swirl shapes with a white to lime gradient" width="100%">

<img src="docs/03-detail.jpg" alt="The detail panel with copy, download and embed options" width="100%">

## Run it

```bash
python3 -m http.server 8765
```

Then open `http://localhost:8765`. To change the shapes, edit `tools/generate.js` and run `python3 tools/bake.py` with the server running.

## Licence

Shapes: [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Code: MIT. Fonts: Zalando Sans and Host Grotesk under the SIL Open Font License.

<sub>Made by <a href="https://github.com/denysovski">denysovski</a> · Built with <a href="https://github.com/denysovski/ProUI">ProUI</a></sub>
