# Midwintering

![White and grey asterisk stars falling through a deep blue sky](../docs/images/arena-midwintering-wide.jpg)

**[Try it](https://mildlydiverting.github.io/are.na-toolkit/arena-midwintering.html)** · [See everyone's wishes](https://www.are.na/kim-plowright/midwintering) · [About and privacy](https://mildlydiverting.github.io/are.na-toolkit/arena-midwintering-about.html)

A gentle ritual for the turning year. Look back at what brought you joy, find three words and an image to carry with you, and send a small wish out into the dark. It takes about ten minutes, somewhere quiet. You don't need an are.na account.

## How it works

1. **Welcome.** Sign in with are.na, use an access token, or carry on without either.
2. **Arriving.** Your images from the last year fade in and out while they're gathered.
3. **Looking back.** Write about what brought you connection or joy.
4. **Your words.** An AI service suggests ten words from your writing. Keep three, or type your own.
5. **Your image.** Pick the one that chimes with you, or paste a block or channel of your own.
6. **Stars.** Breathe, and watch the image's colours fall as stars.
7. **Coming year.** Write about what good change would look like. This is just for you.
8. **Your wish.** Write one small hope to share.
9. **Ready to send.** Check the preview, then post it to the public [midwintering channel](https://www.are.na/kim-plowright/midwintering) as a moving GIF or a still PNG.
10. **Sent.** Keep your link, download the picture, and save your notes as a PDF or text file.

## What changes with your account

| | Images you choose from | Your wish |
|---|---|---|
| Not signed in | A random handful from public channels | Yours to download; nothing is posted |
| Free account | Your own, from the last year | Posted, if you choose to |
| Premium or Supporter | Your own, plus a search of all of are.na | Posted, if you choose to |

Search can't filter out NSFW images, because the are.na API doesn't offer a way to.

## Where your writing goes

- **Looking back:** the first 4,000 characters go to an AI service (Mistral, with Cloudflare as a fallback) to find your words. Your name and are.na account aren't sent with them.
- **Coming year:** never leaves your browser.
- **Your wish:** posted only when you press **Send it out**, with your three words and the stars. It's public.
- Your notes stay in the browser tab, and go when you close it.

There are no analytics or cookies. More in [About and privacy](https://mildlydiverting.github.io/are.na-toolkit/arena-midwintering-about.html).

## Building

From the top of the repo:

```bash
node arena-midwintering/build.js          # src/ → dist/ (the tool and its About page)
node arena-midwintering/build.js --docs   # …and copy both to docs/, the live site
python3 -m http.server 8000 --directory arena-midwintering/dist
```

Then open <http://localhost:8000/arena-midwintering.html>. Signing in with are.na works only on the live page, so use an access token locally.

- `?block=<id>` starts from an image block
- `?theme=dusk` checks a theme (`light`, `dusk`, `dark` or `dawn`)
- `?check=channels` tests the public channels in `channels.js` (results are in the browser console)

All the wording is listed in [`COPY.md`](COPY.md). Technical detail is in [`NOTES.md`](NOTES.md), and [`HANDOFF.md`](HANDOFF.md) says where things stand.

## Thanks

Glimmers come from [Deb Dana](https://www.rhythmofregulation.com/glimmers). Some of the questions are adapted from [YearCompass](https://yearcompass.com). Built on the [are.na API](https://www.are.na/developers); not affiliated with or endorsed by are.na.
