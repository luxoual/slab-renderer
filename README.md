# Slab Renderer

3D renderer for PSA-graded Pokémon card slabs (three.js, no build step).

## Run

```sh
python3 server.py
```

Then open http://localhost:5173.

`server.py` serves the app and proxies card images from an allowlist of hosts (pokemon-card.com, images.pokemontcg.io, assets.tcgdex.net).

## Layout

- `index.html` — sidebar form + viewport
- `src/main.js` — scene, slab geometry, materials, card image lookup (TCGdex, pokemontcg.io fallback)
- `src/label.js` — PSA label artwork (front/back) drawn on canvas
- `src/spec.js` — all slab/label measurements (mm) and layout fractions
- `src/data.js` — PSA grades and the default sample card

URL params: any record field, plus `bg`, `yaw`, `pitch`, `dist`, `view=front`, `side=back`, `lookup=1`, `lang`.
