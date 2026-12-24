# Are.na Palette

![Screenshot of Are.na Palette: the steps down the left, a photograph of paint swatches, and the named colours taken from it](../docs/images/arena-palette-2.jpg)

**[Try it](https://mildlydiverting.github.io/are.na-toolkit/arena-palette.html)**

Pick an image from your are.na channels, take its colours, adjust them, and export a palette in the format your tools need. You don't need an are.na account to try it.

## How it works

1. **Source.** Paste up to four channel or block links. You can sign in with are.na, or connect an access token, to find your own channels.
2. **Pick image.** Choose from a grid of 12. Refresh or lock any of them.
3. **Base palette.** See the colours, their names and their proportions. Click a colour to copy its hex.
4. **Edit.** Drag the circles on the image to change a colour. Lock, reorder, add or remove colours.
5. **Ramps.** Make lighter and darker tones of each colour, from 3 to 11.
6. **Export.** Download the palette, search for similar colours, or add it back to are.na.

## Exports

- **Pictures:** PNG or SVG, in four styles (bars, dots, dots on the image, stars)
- **Text:** hex, RGB, HSL, CSS custom properties
- **Palette files:** Adobe Swatch Exchange (`.ase`), GIMP (`.gpl`), Procreate, Simple Colour Palette JSON

## Add to are.na

Sign in, pick a channel, check the preview, then press **Add**. The tool uploads the palette picture as a new block, with the colours listed and a link back to the original image. Nothing is posted until you press Add.

Signing in works on the live page only. If you run the tool locally, connect a token that can write.

## Links

- `?source=` opens the tool on a block or channel, for example [`?source=19694973`](https://mildlydiverting.github.io/are.na-toolkit/arena-palette.html?source=19694973). Edits to a palette aren't stored in the link.

To open the are.na block you're looking at in Palette, save this as a bookmark:

```
javascript:(()=>{const m=location.href.match(/are\.na\/block\/(\d+)/);if(!m){alert('Open an are.na block page first.');return}window.open('https://mildlydiverting.github.io/are.na-toolkit/arena-palette.html?source='+m[1],'_blank')})();
```

## What it saves

Your sources, settings and theme stay in your browser. A token is kept only if you ask for it to be remembered.

## Credits

Colours are extracted with [Color Thief](https://lokeshdhakar.com/projects/color-thief/), ramps are built with [culori](https://culorijs.org/), and colour names come from the [color.pizza API](https://github.com/meodai/color-name-api).

## Building

The source is in `src/`: `index.html` (with `@include` markers), the JavaScript modules, `styles.css` and `third_party/`. It also uses the code in `../shared/`.

```bash
node arena-palette/build.js --docs   # src/ → dist/arena-palette.html, and copy to docs/ for GitHub Pages
node arena-palette/build.js --watch  # rebuild on save
```

[`CONTEXT.md`](CONTEXT.md) explains how the tool is put together.
