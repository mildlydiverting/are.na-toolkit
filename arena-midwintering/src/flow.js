// flow.js: the ten screens of arena-midwintering and the rules for moving between them. Pure, no DOM.
// Plan: arena-midwintering-build-plan.md §13.
//
// state = { furthest, hasGlimmers, posting, posted, finished }
//   furthest     index of the furthest screen reached
//   hasGlimmers  an image has been chosen and its colours taken
//   posting      an upload is in progress
//   posted       the glimmers have been sent
//   finished     chose to finish without sending
//   signedOut    nothing can be posted, so there is no Ready to send: Your wish goes straight to the last screen

export const SCREENS = [
  { id: 'welcome',      label: 'Welcome' },
  { id: 'arriving',     label: 'Arriving' },
  { id: 'looking-back', label: 'Looking back' },
  { id: 'words',        label: 'Your words' },
  { id: 'image',        label: 'Your image' },
  { id: 'stars',        label: 'Stars' },
  { id: 'coming-year',  label: 'Coming year' },
  { id: 'wish',         label: 'Your wish' },
  { id: 'ready',        label: 'Ready to send' },
  { id: 'sent',         label: 'Sent' },
];

export const screenIndex = (id) => SCREENS.findIndex(s => s.id === id);

// Whether a screen has what it needs, wherever the person has got to.
function screenIsOpen(index, { hasGlimmers, posted, finished, signedOut }) {
  const { id } = SCREENS[index];
  if (id === 'sent') return !!(posted || ((finished || signedOut) && hasGlimmers));
  if (id === 'ready' && signedOut) return false;
  if (posted && (id === 'wish' || id === 'ready')) return false;   // sent once; no going round again
  if (index > screenIndex('image')) return !!hasGlimmers;
  return true;
}

// Whether the stepper may jump to a screen: it has been reached, and it has what it needs. Nothing moves while posting.
export function canReach(id, state) {
  const index = screenIndex(id);
  if (index < 0 || state.posting) return false;
  return index <= state.furthest && screenIsOpen(index, state);
}

// Where Back goes: the nearest earlier screen that is open, or null.
export function previousScreen(id, state) {
  if (state.posting) return null;
  for (let i = screenIndex(id) - 1; i >= 0; i--) if (screenIsOpen(i, state)) return SCREENS[i].id;
  return null;
}

// Where Continue goes, or null when it can't yet. Ready to send moves on only by posting.
export function nextScreen(id, state) {
  const index = screenIndex(id);
  if (index < 0 || state.posting || id === 'ready') return null;
  let next = index + 1;
  // Step over the wish screens when they are closed: all of them once it's sent, Ready to send when signed out.
  while ((state.posted && ['wish', 'ready'].includes(SCREENS[next]?.id)) || (state.signedOut && SCREENS[next]?.id === 'ready')) next++;
  return next < SCREENS.length && screenIsOpen(next, state) ? SCREENS[next].id : null;
}

// Back from signing in: to Ready to send if the glimmers came back with the person. Otherwise on to Arriving
// if it worked, or back to Welcome if it didn't.
export function screenAfterSignIn(restored, connected = false) {
  if (restored) return 'ready';
  return connected ? 'arriving' : 'welcome';
}
