# Midwintering review log, 9 to 12 December 2026

Every comment Kim made, what Claude said back, and where it ended up. Numbers match the comments (#n); D numbers match the decisions in `REVIEW-2026-12-11.md`.

Outcome key: **Decided** (settled), **Action** (clear instruction for Claude Code), **Open** (waiting on Kim), **Parked**, **On hold**.

## Welcome

| # | Your note | Claude's reply | Outcome |
|---|---|---|---|
| 1 | Sign in with Are.na primary; "Use an access token" secondary beside it; "Continue without Are.na" small text beneath. | Noted the footer had the token button as primary and the header had Connect. | **Action** |
| 3 | Header Connect stays; sign-in can be in two places. | Raised the footer question. | **Action** (keep) |
| 6 | Begin needs to be in the content so the CTA is always obvious. | Offered two readings. | **Decided** D1: sign in first, then Begin, in the main content, replacing the sign-in buttons |
| 4 | Bring Back and Next closer to the steps; Next may change. | Asked whether Next is hidden on Welcome. | **Decided** D2: hidden until a route is chosen. D21: keep Next in the footer; Back and Next maybe text links |
| 5 | Signed-out mode needs fallback channels, in a config file. | Suggested a config file; asked which channels and whether read-only. | **Decided** D4, D5: 19 channels in an easy-to-edit file; read-only; random |
| 8 | Signed-out images come from pre-set channels (seasonal, newsy, plain pretty). | Same config file; asked fixed or random. | **Decided** with #5 |

## Looking back and Coming year

| # | Your note | Claude's reply | Outcome |
|---|---|---|---|
| 9 | Follow-up prompts need to be clearer and triggered sensibly (after a pause or Return). First prompt: "Pay attention to the images around you…". | Asked for the delay and whether prompts replace or stack. | **Decided** D6: accumulate up to five; after 10 seconds without typing, or on Return |
| 16 | Do the prompts swap in and out too often? Where do they go? | Options: replace, accumulate, fixed cadence; leaned to accumulate. | **Decided** D6 |
| 23 | The prompts get lost on "Coming year". | Same fix, one shared component, contrast check. | **Action** |
| 10 | Fade sections in one by one; larger body text; more line spacing; get the question sequence right; keep drawing attention to images. | Offered to draft an order. | **Action**; question order **Open** (D7) |
| 14 | Scatter the images, as on the previous screen. | Noted one blank slot. | **Action** |
| 15 | Images could be bigger: is there a size constraint from the API? | The code uses the `small` version. The API has small, medium, large and square, each with a 2x version; the docs give no fixed pixel sizes. | **Action**: use medium or large with 2x |
| 24 | Writing boxes more mono, to separate input from UI. | Pointed out the shared UI has a mono font token. | **Parked** D8 (see "Fonts" below) |

## Your words and Your image

| # | Your note | Claude's reply | Outcome |
|---|---|---|---|
| 11 | Click a word for suggestions; AI gives ten, show three; own typing plus autocomplete; review the prompt. | Confirmed: ten returned, three shown, the rest on click. Two questions. | **Decided** D9: same ten for all three; a picked word leaves |
| 12 | I like the scale of this text. | Recorded as "keep". | **Action** (keep) |
| 13 | Add to the helper line: "Carry them forward as a reminder of what matters to you." | Recorded the full sentence. | **Action** |
| 18 | Step 5 prompt needs to be better. | Offered three alternatives. | **Open** D7 |
| 31 | Order: words move, images drop in, prompt appears. | Noted the "one, two, three" placeholders. | **Action** |
| 17 | Service down. | Cause: the word service refuses `localhost:8001` (CORS). It allows 8000. | **Action**; redeploying needs your go-ahead |

## Stars

| # | Your note | Claude's reply | Outcome |
|---|---|---|---|
| 19 | Stars drop in too fast; make it softer and slower. | Suggested a staggered entrance; reduced-motion fallback. | **Action** |
| 20 | How are phrases picked? Is it AI? | No AI: sentences of 3 to 12 words from your writing, six evenly spread. | **Decided** D10: skip difficult content automatically, no picking UI. **Open**: method |
| 21 | Controls to the foot. | Asked about grouping. | **Decided** D12: Shuffle and Full screen to the foot; Pause, Another image and "view image" removed |
| 32 | Remove the "view on are.na" link. | Assumed the bottom credit. | **Changed** D13: the bottom credit stays, as a link to the block, in Areal or Arial; solve the overlap |
| 22 | What is going on at the bottom? The order and pacing need a lot of thought. | Explained the 30-second breathing and the prompt; listed what competes. | **Decided in outline** D11; breathing length **Open** |
| 33 | Group the breathing text and prompt with the three words. | Agreed; one block. | **Action** |
| 34 | What happened to background options? | They were planned and never built. | **Open** D14: you want to see them |

## Ready to send and Sent

| # | Your note | Claude's reply | Outcome |
|---|---|---|---|
| 25 | Redesign to feel like an are.na interface; overlay the wish on the stars. | Listed problems (duplicate "Here is a wish.", raw markdown, small preview). | **Action** (redesign); wish overlay **On hold** D15 |
| 26 | GIF should be the default. | The page says the GIF is about 13 MB. | **Decided** D17 |
| 27 | Do we know the rate? | API limits are known and not a concern; upload time depends on the connection. | **Closed**; check the upload limit (Action) |
| 28 | Sent: "See other wishes" is the main CTA. | Noted the other actions. | **Changed** D18: "See your block" primary, "See everyone's wishes" secondary |
| 30 | Show the real link with a copy icon; downloads should be plain text, not buttons. | Noted the duplicated title and description on the live block. | **Action**; D16 sets the title and description |
| 29 | The YearCompass credit goes in About. | Agreed. | **Action** |
| 7 | Where do status messages go? | Listed the messages the build has; suggested toasts for confirmations and in-flow errors. | **Decided** D3 |

## General

| # | Your note | Claude's reply | Outcome |
|---|---|---|---|
| 2 | Add audio later (field recording mp3s and a Python sound bed); secondary. | Put it under "Later"; autoplay caveat. | **Open** D19 |

## Your later decisions (12 December)

| Topic | What you said | Where it went |
|---|---|---|
| Fallback channels | Make them live in an easy-to-edit file. | Action: plain file at the top of the tool folder |
| Follow-up prompts (6) | Accumulate up to five; 10 seconds without typing, or Return. | D6 |
| AI words (7) | Returns ten, shows three. | D9. Yes, that nuance is recorded |
| Mono (8) | Are we using Areal? If so, look at variations; otherwise forget it. | D8: yes, Areal is the UI font (see below) |
| Words (9) | Same ten for all three; the word leaves when picked. | D9 |
| Phrases (10) | Skip difficult content; no complex UI. | D10 |
| Stars order (11) | Stars, breathing, three words in turn, maybe phrases, prompt. | D11 |
| Controls and credit (12, 13) | Remove Pause, Another image, view image; keep the block credit as a link, in Areal or Arial; fix the overlap. | D12, D13 |
| Background (14) | Don't know until I see them. | D14 open |
| Wish on image (15) | Experiment first; hold. | D15 on hold |
| Posted block (16) | Title: three words. Description: the wish, then two linked lines. | D16 |
| GIF (17) | GIF is fine. | D17 |
| Sent (18) | See your block primary; see everyone's wishes secondary. | D18 |
| Footer (21) | Keep Next in the foot; Back and Next maybe text links. | D21 |

## Questions you asked, with the answers

- **Where is the copy?** `arena-midwintering/COPY.md` (248 lines). Its header says editing it doesn't change the tool by itself; Claude Code puts the changes into the tool.
- **Are we using Areal?** Yes. `shared/ui/tokens.css` sets `--font-sans: "Areal", Arial, Helvetica, sans-serif`. The repo has no font files or `@font-face` for it, so the files must come from the design-system artifact; Claude Code should check what variants exist.
- **Why Karla?** The credit drawn on the canvas (`drawChrome` in `shared/colour/stars.js`) is set in Karla. That is separate from the UI font, and is why the credit looks different.
- **Is there sentiment analysis?** No. Options: a small word-list filter in the browser, or the AI service (more accurate, but it changes the privacy note).
- **Did the AI prompt nuance get recorded?** Yes: ten words returned, three shown, the rest on click.
