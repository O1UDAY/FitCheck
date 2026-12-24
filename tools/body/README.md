# The 3D person and clothes

The studio's man, woman and garments are made from the free MakeHuman library. The app only ships the finished files in `web/public/body`. These scripts are needed only to change them.

1. Put the unpacked asset packs in `<assets>/src/` (`makehuman_system_assets_cc0`, `shirts01_cc0`, `shirts02_ccby`, `pants02_ccby`, `shoes02_ccby`, `shoes03_ccby`, `suits01_cc0`, from makehumancommunity.org) and MakeHuman's `data` files in `<assets>/mh/`.
2. From `web/`, with the dev server running: `node ../tools/body/pose.mjs <out>` saves the standing pose, which the next step uses to make clothes hang.
3. `python tools/body/convert.py <assets> <out> [name,name]` fits every garment to both bodies, then copy `*.bin` and `manifest.json` to `web/public/body`.
4. From `web/`: `node ../tools/body/textures.mjs` makes the cloth and skin pictures, `node ../tools/body/stamp.mjs` marks the new version, and with the dev server running `node ../tools/body/catalogue.mjs` photographs the sample clothes.

The overcoat is the double-breasted jacket, lengthened to the knee by `lengthen()` in `convert.py`.

## Credits

| Part | Author | Licence |
| --- | --- | --- |
| Bodies, skins, eyes, brows, lashes, hair, tee, long tee, striped shirt, jacket | MakeHuman team | CC0 |
| Polo shirt | Namuhekam | CC0 |
| Ribbed knit, blazer, overcoat | Toigo, MRT | CC0 |
| Plain shirt, hoodie, wide trousers, sandals | Elvaerwyn | CC BY |
| Cable knit, cardigan, loose jeans, trousers, monk shoes, Oxford shoes, biker boots | Mindfront, Sweden | CC BY 4.0 |
| Jeans, running shoes, hiking boots | punkduck | CC BY 3.0 and 4.0 |
| Sneakers | culturalibre | CC BY |

Changes made: refitted to two body shapes, reduced to one level of detail, recoloured, and some parts removed or lengthened.
