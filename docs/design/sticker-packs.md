# Sticker packs

Users can import their own sticker collections from **Media → Stickers → Import sticker pack**. The downloadable template contains a starter `manifest.json`, README, and `stickers/` folder.

## ZIP layout

Put the manifest at the ZIP root (not inside an extra enclosing folder):

```text
my-stickers.zip
├── manifest.json
└── stickers/
    ├── wave.webp
    └── sparkle.svg
```

Example manifest:

```json
{
  "formatVersion": 1,
  "name": "My stickers",
  "creator": "Your name",
  "source": "https://example.com/artwork",
  "license": "CC0-1.0",
  "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
  "stickers": [
    { "file": "stickers/wave.webp", "name": "Wave", "alt": "A hand waving" },
    { "file": "stickers/sparkle.svg", "name": "Sparkle" }
  ]
}
```

Supported files are PNG, JPEG, WebP, GIF, APNG and SVG. Animated raster images keep their original animation. Animated SVG may use embedded CSS; SVG scripts, event handlers, external resources, and external links are rejected. The importer accepts ZIPs up to 25 MB, with up to 80 stickers and 60 MB total expanded contents.

Include only artwork you made or have permission to redistribute. Name the license accurately and provide the original source and license link when available. A pack's license describes its included artwork; importing it does not change the license or grant rights to the artwork. Deleting an imported sticker removes it from the library and its pack listing.
