<div align="center">

<img src="assets/og.png" alt="SHAPEIT, 500 free shapes" width="100%">

# SHAPEIT

**500 original shapes for the web. Recolour, copy, download, embed.**

[**Open the library →**](https://denysovski.github.io/SHAPEIT/)

![shapes](https://img.shields.io/badge/shapes-500-b8ee43?style=flat-square&labelColor=0e0e10)
![categories](https://img.shields.io/badge/categories-18-f2f1ee?style=flat-square&labelColor=0e0e10)
![licence](https://img.shields.io/badge/shapes-CC0-f2f1ee?style=flat-square&labelColor=0e0e10)
![dependencies](https://img.shields.io/badge/dependencies-0-f2f1ee?style=flat-square&labelColor=0e0e10)

</div>

<img src="docs/shapes.jpg" alt="A grid of shapes: liquid nodes, cubes, sparks, asterisks, swirls, petals, targets, planets, dots, arrows and geometric marks" width="100%">

## What is inside

Liquid nodes, flowers, petals, sparks, asterisks, sunbursts, swirls, crosses, targets, planets, halftone dots, cubes, blocks, arrows, geometric marks and HUD glyphs. Every shape is a single SVG path, made for SHAPEIT and free to use anywhere.

## Features

- **500 shapes** in 18 categories, with search and filters
- **Colour menu**: solid or two-stop gradient with any angle, eight presets
- **Padding and background**: transparent, coal, white, lime or any colour, with rounded corners
- **Copy** the SVG from any tile, or copy a PNG
- **Download** SVG, PNG or JPG at 64, 128, 256, 512, 1024, 2048, 4096 px or any custom size
- **Embed** as inline SVG, an `<img>` tag, a CSS background or a React component
- **Deep links**: every shape has its own address, like [`#/042`](https://denysovski.github.io/SHAPEIT/#/042)
- 13 shapes per row on desktop, smooth infinite scroll with skeleton tiles, works on every screen
- No framework, no cookies, no tracking

<table>
  <tr>
    <td width="50%"><img src="docs/02-colour.jpg" alt="Swirl shapes with a white to lime gradient"></td>
    <td width="50%"><img src="docs/03-detail.jpg" alt="The detail panel with copy, download and embed options"></td>
  </tr>
</table>

<p align="center"><img src="docs/04-mobile.jpg" alt="SHAPEIT on a phone" width="300"></p>

## Run it

```bash
python3 -m http.server 8765
```

Then open `http://localhost:8765`. To change the shapes, edit `tools/generate.js` and run `python3 tools/bake.py` with the server running.

## Licence

Shapes: [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Code: MIT. Fonts: Zalando Sans and Host Grotesk under the SIL Open Font License.

<sub>Made by <a href="https://github.com/denysovski">denysovski</a> · Built with <a href="https://github.com/denysovski/ProUI">ProUI</a></sub>
