# Page details: the head template

Every page gets its own title, description, sharing tags and JSON-LD, all set out the same way. The build writes them from a short `head.json`.

The Arena Toolkit design system has a shorter version of this guide, as "Page details" (`project/page-details.md`). If you change something here, change it there too.

## Using it

1. Make a 1200 × 630 JPG called `<tool>-share.jpg` and put it in `docs/images/`.
2. Put a `head.json` in the tool's `src/`:

```json
{
  "page": "arena-merge.html",
  "name": "Are.na Merge",
  "title": "Are.na Merge — combine two channels",
  "shareTitle": "Are.na Merge",
  "description": "One or two sentences. Search engines and shared links both use it.",
  "image": "arena-merge-share.jpg",
  "imageAlt": "What the picture shows.",
  "category": "UtilitiesApplication"
}
```

3. In the page's `<head>`, after the `charset` and `viewport` lines:

```html
<!-- @head ./head.json -->
```

The build stops with a message if something is missing, or if the picture isn't in `docs/images/`.

| Key | Needed? | Notes |
|---|---|---|
| `page` | Yes | The file name in `docs/` |
| `title` | Yes | The browser tab |
| `description` | Yes | |
| `shareTitle` | No | For shared links, if it should differ from `title` |
| `image`, `imageAlt` | For sharing | Leave both out, and the page has no sharing tags |
| `name`, `category` | For tools | Adds the JSON-LD. Categories: `DesignApplication`, `EntertainmentApplication`, `LifestyleApplication`, `UtilitiesApplication` |
| `tools` | Index only | The list of tools |

**Hypernormalisation has no build step**, so its tags are pasted in. After changing its `head.json`, run this and paste the result over the old tags:

```bash
node scripts/print-head.js arena-hypernormalisation/head.json
```

**Picks** comes from its own repo and still has its own tags. It needs `docs/arena-picks.jpg` to stay where it is.

## Why these tags

- **One picture.** Open Graph allows several, but then each site chooses for itself.
- **1200 × 630** is the size Facebook asks for: <https://developers.facebook.com/docs/sharing/webmasters/images>
- **Width and height** let a picture show the first time a link is shared. **Alt text** is expected with any picture: <https://ogp.me/>
- **Only one `twitter:` tag.** X uses the `og:` ones for the rest: <https://developer.x.com/cards/markup>
- **JSON-LD** tells search engines what each page is. It won't earn a Google app listing, which needs ratings or reviews. Don't invent any: <https://developers.google.com/search/docs/appearance/structured-data/software-app>

To check a live page: <https://developers.facebook.com/tools/debug/> for sharing (it also refreshes Facebook's saved copy), and <https://validator.schema.org/> for JSON-LD.
