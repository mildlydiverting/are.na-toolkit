# 2026 (test)

A test page. Connect with an are.na token, pick the three of your channels that feel most like 2026, and see 12 images from each (36 in all), chosen at random from images connected in 2026.

Reads only. Doesn't use the Premium-only search endpoint, so it works on every account tier.

## How it pages (are.na's "paginate, don't enumerate")

- **Channels:** `GET /v3/users/{id}/contents?type=Channel&sort=updated_at_desc&per=24`. Page 1 on connect; further pages only on "Load more channels", and that button only appears while the last page still ended inside 2026.
- **Images:** `GET /v3/channels/{id}/contents?sort=created_at_desc&per=24` for each picked channel. This sort follows the connection date (checked 5 Dec 2026). The next page is fetched only while the page ended inside 2026, fewer than 24 images have been found, and fewer than 4 pages have been read. So at most 12 content calls for the three channels.
- **Shuffle** re-draws from what's already fetched. No new calls. Coming back to the same channels reuses them too.
- Everything goes through `shared/api/throttle.js`.

## Known limits

- Only channels the user owns (what `/users/{id}/contents` returns); collaborations and group channels aren't listed.
- Random, not popularity-weighted: block data carries no connection count, and `sort=connections_count_desc` needs search (Premium).
- Token only for now. "Sign in with are.na" needs this page's address registered as an OAuth redirect URI.

## Build and run

```bash
node arena-2026-test/build.js
python3 -m http.server 8000 --directory arena-2026-test/dist
# open http://localhost:8000/arena-2026-test.html
```

Pure rules are in `src/select.js`, tested in `src/select.test.js` (`npm test`).
