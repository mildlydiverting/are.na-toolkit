# Midwintering

A gentle toy for the turn of the year. Pick one are.na image; its colours fall as quiet, drifting asterisks. Keep the view, or post your glimmers and a hope for the year ahead.

**Status: in progress (Phase 1).** Source and Pick image work. The falling colours, bookmarkable view, export and posting are still to come. See `arena-midwintering-build-plan.md`.

## Using it

1. **Source:** paste an image block (link or number), or a channel (slug or link).
2. **Pick image:** for a channel, choose from 12 random images. Refresh one, or all of them.
3. **Glimmers**, then **Wish and post:** coming in later phases.

Reading public channels needs no sign-in. Connect (top right) only for private channels, and later for posting.

## Building

```bash
node arena-midwintering/build.js            # writes dist/arena-midwintering.html
node arena-midwintering/build.js --watch    # rebuilds on save
python3 -m http.server 8000 --directory arena-midwintering/dist
```

Then open <http://localhost:8000/arena-midwintering.html>. Add `?block=<id>` to start from a block, or `?theme=dusk` to check a theme.
