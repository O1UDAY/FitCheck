# Design system

One set of components, six looks. A look is a block of tokens at the top of `web/src/app/globals.css`. Choose one in Account, under Look. The default is `gallery`, set in `web/migrations/005_gallery.sql`, which also moved accounts that still had the old default.

| Look | Template | Character | Display type |
| --- | --- | --- | --- |
| `gallery` | Framer fashion templates, as inspiration | Warm off-white field, very large tight headings, black pill buttons | Archivo |
| `atelier` | A, Luxury Fashion Atelier | Stone paper, charcoal ink, tailor's-chalk blue, square corners | Libre Caslon |
| `cyber` | B, Futuristic Cyber Fashion Studio | Graphite, chrome, ice-blue accent | Krona One |
| `board` | C, Pinterest Outfit Board | Pinboard tan, white card, berry accent, round corners | Bricolage Grotesque |
| `closet` | D, 3D Luxury Walk-in Closet | Walnut, brass | Tenor Sans |
| `street` | E, Streetwear Editorial | Black on white, condensed heavy type | Archivo |

## Tokens

`--bg` page, `--panel` raised area, `--tile` behind garments, `--tile-ink` text on a tile, `--ink` text, `--mid` quiet text, `--line` rules, `--accent` main action, `--on` text on the accent, `--bad`, `--ok`, `--r` corner radius, `--disp` and `--body` typefaces, `--dw` and `--ds` display weight and width, `--dt` display tracking, `--scale` display size.

## Rules

- One filled button per area. Everything else is an outline button or an underlined link.
- Garments are cutouts on a plain tile with one soft shadow. No frames. Pictures of outfits show a dressed person, never an empty or undressed figure. The builder uses a photograph of a real person. Pieces that are not prepared are shown laid flat, never on a dummy.
- Sentence case. Controls name what happens: "Save outfit", then "Outfit saved."
- Errors say what went wrong and what to do next.
- Motion only answers an action. It stops when the system asks for reduced motion.
- Touch targets are at least 40 px high, except small icons inside a layer row, which are 32 px wide and 44 px high.
- Everything that can be dragged can also be done with a press and with the keyboard.
- Any text on a tile uses `--tile-ink`. Browser tests check contrast of 4.5 to 1 (3 to 1 for large type) in all six looks.
- `.grid` defaults to one column that may shrink, so a sideways list never widens a phone page.

## Outfits

- An outfit is shown as a collage: top at the upper left, trousers on the right, shoes at the lower left. With a jacket or two tops, the pieces overlap like clothes laid out on a bed.
- Dress me stacks the parts in the order they are worn. Neighbouring pieces are faint, so it is clear that there is more to either side.
- A photo of a person appears only in "Try on". There are no 3D figures.
