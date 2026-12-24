# Index page

The front page of the toolkit: <https://mildlydiverting.github.io/are.na-toolkit/>

It's plain HTML, styled with the shared design system (`shared/ui/`). **Edit `src/index.html`, not `docs/index.html`**, because each build replaces the one in `docs/`.

- **A tool:** copy one of the `<article class="tool">` blocks. Its picture goes in `docs/images/`, and looks best at 16:9.
- **A channel:** copy one of the `<li class="channel">` lines. The address appears twice: in the link, and in the Copy button's `data-copy`. Open channels, which anyone can add to, also have `channel--open`, which makes them green.
- **New tools:** add them to `src/head.json` too: the `description`, and the `tools` list. See [`shared/head/`](../shared/head/README.md).

## Building

From the top of the repo:

```bash
node arena-index/build.js          # src/ → dist/
node arena-index/build.js --docs   # …and copy to docs/index.html, the live page
python3 -m http.server 8000 --directory docs
```

Then open <http://localhost:8000/>. Add `?theme=dusk` to check a theme.
