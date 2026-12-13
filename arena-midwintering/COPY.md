# Midwintering: all the words

Edit anything here, then tell me and I'll put it into the tool. Editing this file doesn't change the tool by itself.

**How to mark up:** change the text directly, or add a note starting `KIM:` under a line. Delete lines you don't want. If a line has `{braces}`, that's a value the tool fills in (leave the braces as they are). Everything is a first draft except where noted.

**House rules:** British English, no exclamation marks, short sentences.

---

## 1. Welcome

- Title: Midwintering
- Lede: A small ritual for the turning year, made from your are.na.
- Intro: It takes about ten minutes. Find somewhere quiet, and a moment when you won’t be interrupted.
- Privacy line: What you write looking back goes to an AI service to find three words, and isn’t saved. Only the wish you choose to share is posted.
- Main button (published page): Sign in with are.na
- Second button beside it (the main one on a local preview): Use an access token
- Local preview only: “Sign in with are.na” works on the published page.
- Small link underneath: Continue without are.na
- Signed-in message: Signed in as {name}
- Button once signed in, or continuing without: Begin
- If signing in fails, title: Couldn’t sign in
- If it can't start: Couldn’t start signing in. Try again, or connect a token instead.

## 2. Arriving

Three lines appear one at a time:

1. The ground is cold, and the year is nearly done.
2. The days are short, but the light is coming back.
3. Let’s look at what this year gave you.

Status line underneath (changes as it works):

- Gathering: Gathering your year…
- Gathering, with a count: Gathering your year… {n} images so far
- Done: {n} images from your year.
- Done, more than 10,000: More than {n} images from your year.
- Done, just one: One image from your year.
- Done, none: No images added this year. That’s all right.
- Not signed in: Sign in on the first screen to see your own year here.
- Error: We couldn’t gather your images just now. You can carry on without them.

Button (footer): Next →

## 3. Looking back

- Heading: Let’s look back at the year that’s closing
- Question: What has brought you joy this year, or felt generative, hopeful?
- Box label (for screen readers): What has brought you joy this year?
- Placeholder: Write freely. Nobody is marking this.
- Note under the box: When you carry on, this writing is sent to an AI service to find three words in it. It isn’t saved.

Follow-up prompts gather under the box, one after each 10-second pause or press of Return, up to five:

1. Pay attention to the images around you. What are they bringing to mind?
1. Who were you with?
2. Where were you?
3. How did it feel?
4. What could you see, hear, smell or taste?
5. What were you doing?
6. What would you like more of?

## 4. Your words

- Lede: Three words for your year.
- Word boxes (for screen readers): Word 1, Word 2, Word 3
- Note: Keep the ones that feel right. Change any that don’t. Carry them forward as a reminder of what matters to you.
- Ten words are suggested; three fill the boxes and the other seven appear when a box is clicked (screen readers: Other words).
- Working: Finding your words…
- Writing too short: Write a little more, and the words will have something to work with.
- Writing too long: That’s more than 4,000 characters. Try a shorter piece.
- If it fails, we add: You can type three words of your own.
- If there's nothing to work from: Type three words of your own.

When the word service fails, one of these appears (followed by the line above):

- Busy: A lot of words have been asked for just now. Wait a moment, then try again.
- Not allowed: This page can’t reach the word service.
- Offline: The word service couldn’t be reached. It may be down, or your connection may be. Try again in a moment.
  - (Changed 12 Dec: the old wording, “Check your connection”, was misleading when the service itself was refusing the page.)
- Trouble: The word service is having trouble just now. Try again in a moment.
- Odd reply: The word service sent back something unexpected. Try again.
- Not set up: The word service hasn’t been set up on this page.

## 5. Your image

- Lede: What chimes with you in this moment?
- Signed in, searching: Looking for images…
- Signed out, a random handful: A random handful from public channels on are.na.
- Signed out, still looking: Looking for images…
- Signed out, couldn’t reach the channels: Couldn’t reach the public channels just now. You can paste a block or channel of your own below.
- Signed out, button to get different ones: Show me others
- Searching: Looking for images…
- No words yet: Add words on the last screen to see images here.
- Nothing found: Nothing came back for those words. Try changing one.
- View link: view on are.na ↗
- Image buttons (screen readers): Use {title} from {channel}

Search problems:

- No word: Add a word to search with.
- Not a single word: “{word}” needs to be a single word.
- Too many: Use up to 3 words.
- Signed out: Sign in with are.na to search for images.
- Needs paid account: Searching are.na needs a Premium or supporter account.
- Failed: are.na search didn’t work just now. Try again in a moment.
- are.na says slow down (a small pop-up): are.na asked us to slow down. Waiting {n}s, then carrying on.

### "Use a block or channel of your own" (the fold-out)

- Heading: Use a block or channel of your own
- Explanation: Paste an are.na image block, or a channel to draw an image from.
- Placeholder: Block link or number, channel slug or channel link
- Box label (screen readers): Image block or channel
- Button: Fetch (while working: Fetching…)
- Nothing typed: Add an image block or a channel to begin.
- Not recognised: That isn’t a block link, block number, channel slug or channel link.
- Error title: Couldn’t read that
- Found a block: Block {id}: {title}
- Found a channel: {title}: {n} blocks
- Fetching: Fetching images…
- No images: No images
- Retry button: Try again
- Refresh buttons: Refresh, Refresh all (while working: Refreshing…)
- Refresh failed (pop-ups): Couldn’t refresh that image: {reason} / Couldn’t refresh the images: {reason}

## 6. Stars

- Hidden heading (screen readers): Your glimmers
- Picture description: Glimmers: falling stars in {n} colours from {title}
- Credit at the foot (a link): are.na/block/{id}
- Credit description (screen readers): View {title} on are.na (opens in new tab)
- Buttons at the foot: Shuffle, Full screen / Exit full screen
- Full-screen hint (bookmarked full view only): Press F or click for full screen. Space plays or pauses.

What happens in the middle, in order:

1. The stars arrive softly.
2. Three slow breaths: Breathe in… / …and out.
3. Your three words, one after another.
4. Up to three phrases from your own writing, each drifting in and out once.
5. The closing question: As the year turns, what would you like to carry with you?

### Phrases that are left out

A phrase isn’t shown if it contains one of these (a * means any ending). This runs in the browser; nothing is sent anywhere. Add or remove freely.

die, died, dies, dying, dead, death*, funeral*, passed away, suicid*, kill*, murder*, cancer*, tumour*, tumor*, diagnos*, chemo*, hospital*, illness*, ill, sick*, pain*, surgery, miscarr*, grief, griev*, mourn*, loss, losing, lost, miss, missed, missing, divorce*, separat*, break-up, breakup, broke up, alone, lonely, loneliness, depress*, anxi*, panic*, stress*, breakdown, burnout, crying, cried, tears, scared, afraid, fear*, hurt*, harm*, abus*, assault*, violen*, attack*, war, wars, genocide, hate*, awful, terrible, horrible, worst, struggl*, hard year, redundan*, fired, debt*, evict*, homeless*, and swear words.

## 7. Coming year

- Heading: Think about the coming year
- Question: What will good change look like?
- Box label (screen readers): What will good change look like?
- Placeholder: This is just for you. It won’t be posted.
- Note under the box: This never leaves your browser. You can save it at the end.

Follow-up prompts (same behaviour as Looking back, up to five):

1. What would be good change for you?
2. And for the people you love?
3. For your neighbours?
4. For the wider world?
5. For the creatures and plants around you?
6. For the earth?
7. What do you want to remember?
8. What have you learned?

## 8. Your wish

- Heading: Your wish
- Question: What are you wishing or hoping for as the year turns?
- Hint: Your wish will be posted with your glimmers.
- Counter (appears near the limit): {n} of {limit}
- Reassurance: Only this wish will be shared. Nothing else you’ve written goes on are.na.
- Signed out, the hint is instead: Your wish won’t be posted. You can save it with your writing at the end. (No reassurance line.)

## 9. Ready to send

Signed in:

- Heading: Ready to send
- Picture and text: a preview of the block, as it will read on are.na
- Format choices: GIF, moving / PNG, still (GIF is the default)
- Where it goes: to {channel}
- Note (GIF): The GIF is about 13 MB, so it takes a little while to make and send.
- Note (PNG): The PNG is much quicker to send. Its source link opens the moving version.
- Text links: Change my wish, Finish without sending
- Reassurance: Send it out posts this, in public on are.na. Nothing else you’ve written goes with it.
- Button at the foot: Send it out
- Token can't write: Read-only token. This token can’t write. Sign in with are.na, or connect one with the write scope ticked.

Signed out (nothing is posted):

- Heading: Yours to keep
- Buttons: Download GIF (main), Download PNG
- Note: The GIF moves and is about 13 MB. The PNG is a still.
- Link at the foot: Finish →

If posting fails:

- Title: Couldn’t post
- Buttons: Download GIF / Download PNG, Copy wish
- Pop-ups: Wish copied. / Couldn’t copy it. Select the text and copy it by hand. / Couldn’t make the file. Try again.

While sending:

- Heading: Sending
- Progress: Getting ready… / Drawing frames / Uploading… ({sent} of {total} MB) / Making the block…
- Button: Cancel (disabled one says: Sending…)

## 10. Sent

- Heading (posted): Sent out into the dark
- Heading (finished without sending): Yours to keep
- Success: Your glimmers and your wish are on are.na, in {channel}, among everyone else’s.
- Main button (posted): See your block on are.na
- Second button (signed in): See everyone’s wishes
- Text: Your glimmers are yours. Come back any time with your link to watch them fall, or leave them running full screen.
- The link itself, with a copy icon (screen readers: Copy your link)
- Text links: Watch full screen, Download PNG, Download GIF, Save your notes (PDF), Save your notes (text)
- In About: Midwintering only reads from are.na, unless you choose to share your post. Nothing is stored, and we use no analytics.
  - KIM: this is now wrong, because Looking back goes to the AI word service. Suggested: Midwintering reads from are.na and sends your “looking back” writing to an AI service to find three words. Neither is stored, and we use no analytics. Only the wish you share is posted.
- In About: Some of the questions here are adapted, with thanks, from YearCompass (https://yearcompass.com/gb), a free booklet for reflecting on your year and planning the next. Do try the whole thing.

Pop-ups here: Link copied. / Couldn’t copy it. The link is in your address bar. / Couldn’t make the image. Try again. / GIF saved ({n} MB). / Couldn’t make the GIF. The PNG still works.

GIF download box:

- Explanation: This makes one {n}-second loop as a GIF: {size} × {size} px, {fps} frames a second, about 13 MB. It takes under a minute here, and the page may feel slow meanwhile.
- Progress: Drawing frames, {done} of {total}
- Button: Cancel

## Messages: where they appear

Progress shows as a small box at the foot of the screen, and goes when the step is done:

- Gathering your year…
- Finding your words…
- Looking for images…
- Loading image…
- Taking colours…
- Fetching images…

Errors sit in the page beside what they’re about. Their titles and buttons:

- No words yet (button: Try again)
- No images (buttons: Try again, or Change your words when nothing matched)
- Couldn’t sign in

## 11. Signing in (pop-up)

- Title: Connect to are.na
- Button: Sign in with are.na
- Text: Or paste a token below.
- Problems (pop-ups): Couldn’t start signing in. Try again, or connect a token instead. / are.na gave a token that didn’t work.

## 12. Screen names (the dots at the bottom)

Welcome, Arriving, Looking back, Your words, Your image, Stars, Coming year, Your wish, Ready to send, Sent

Footer links: ← Back, Next →. Welcome’s button: Begin.

---

## What gets posted to are.na

These go on the block itself, so people see them on are.na.

- Block title: your three words, with commas. With none: the start of your wish.
- Block description, each on its own line:
  - your wish
  - A [midwintering glimmer]({tool link}) from [{image title}]({link})
  - See everyone’s hope for the future at [Are.na midwintering channel]({channel link})
- Image description (alt text): Falling are.na asterisks, gentle as snow, in colours taken from {image title}, block {id}
- Source link title: midwintering (animated view)

## The saved notes (PDF)

- Heading: Midwintering, then the date and the three words, then the picture of the stars
- Section titles: Looking back, The coming year, Your wish
- If it can’t be made: Couldn’t make the PDF. Try saving it as text instead.

## The saved writing file (Markdown)

Headings: Midwintering, {date} / Looking back / Your words / The coming year / Your wish

---

## Not in this file, and why

- The toolkit footer, header and the steps bar come from the shared design system (`shared/ui/`), which needs your go-ahead to change. One line there says “Your data is only sent to api.are.na”, which is no longer true for this tool.
- Not written yet: stars background options, footstep sound, “how it works”, privacy and terms links.
