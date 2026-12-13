# Midwintering

A small ritual for the turning year, made from your are.na. About ten minutes: look back, choose three words and an image, watch its colours fall as stars, look ahead, and make a wish.

**Status: built, not yet published.** It is on the `midwintering-flow` branch. The live page is still an older version. See `HANDOFF.md` for what is left.

## Using it

1. **Welcome:** sign in with are.na, or continue without it.
2. **Look back:** write about your year. This text goes to an AI service that finds three words in it.
3. **Your words and image:** keep or change the words, then pick an image. Or paste an are.na block or channel of your own.
4. **Stars:** breathe, and watch the image’s colours fall. The address is a link you can keep.
5. **Coming year:** write about it. This never leaves your browser, and you can save it at the end.
6. **Wish:** signed in, post your glimmers and wish to are.na. Signed out, download them as a GIF or PNG.

Without signing in, the images are a random handful from public channels, and nothing is posted.

## Building

```bash
node arena-midwintering/build.js
```

```bash
python3 -m http.server 8000 --directory arena-midwintering/dist
```

Then open <http://localhost:8000/arena-midwintering.html>. Add `?block=<id>` to start from a block, or `?theme=dusk` to check a theme. “Sign in with are.na” works only on the published page; locally, use an access token.
