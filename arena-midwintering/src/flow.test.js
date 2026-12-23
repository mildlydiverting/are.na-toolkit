import { describe, it, expect } from 'vitest';
import { SCREENS, screenIndex, canReach, previousScreen, nextScreen, screenAfterSignIn } from './flow.js';

const state = (over = {}) => ({ furthest: 0, hasGlimmers: false, posting: false, posted: false, ...over });
const all = { furthest: 9, hasGlimmers: true };

describe('SCREENS', () => {
  it('has the ten screens of plan §13, in order', () => {
    expect(SCREENS.map(s => s.label)).toEqual(['Welcome', 'Arriving', 'Looking back', 'Your words', 'Your image',
      'Stars', 'Coming year', 'Your wish', 'Ready to send', 'Sent']);
    expect(screenIndex('welcome')).toBe(0);
    expect(screenIndex('nowhere')).toBe(-1);
  });
});

describe('canReach', () => {
  it('allows only screens already reached', () => {
    expect(canReach('arriving', state({ furthest: 2 }))).toBe(true);
    expect(canReach('words', state({ furthest: 2 }))).toBe(false);
    expect(canReach('nowhere', state(all))).toBe(false);
  });
  it('needs glimmers for everything after Your image', () => {
    expect(canReach('image', state({ furthest: 9 }))).toBe(true);
    expect(canReach('stars', state({ furthest: 9 }))).toBe(false);
    expect(canReach('ready', state(all))).toBe(true);
  });
  it('opens Sent only once posted, and then closes the wish screens', () => {
    expect(canReach('sent', state(all))).toBe(false);
    expect(canReach('sent', state({ ...all, posted: true }))).toBe(true);
    expect(canReach('wish', state({ ...all, posted: true }))).toBe(false);
    expect(canReach('ready', state({ ...all, posted: true }))).toBe(false);
  });
  it('opens Sent for someone who finishes without sending, and lets them change their mind', () => {
    const finished = state({ ...all, finished: true });
    expect(canReach('sent', finished)).toBe(true);
    expect(canReach('ready', finished)).toBe(true);
    expect(previousScreen('sent', finished)).toBe('ready');
  });
  it('goes from Your wish straight to the last screen when signed out', () => {
    const out = state({ ...all, signedOut: true });
    expect(nextScreen('wish', out)).toBe('sent');
    expect(canReach('ready', out)).toBe(false);
    expect(previousScreen('sent', out)).toBe('wish');
  });
  it('holds still while posting', () => {
    expect(canReach('welcome', state({ ...all, posting: true }))).toBe(false);
  });
});

describe('previousScreen', () => {
  it('goes back one, and nowhere from Welcome', () => {
    expect(previousScreen('stars', state(all))).toBe('image');
    expect(previousScreen('welcome', state())).toBeNull();
  });
  it('skips the wish screens after posting', () => {
    expect(previousScreen('sent', state({ ...all, posted: true }))).toBe('coming-year');
  });
  it('is off while posting', () => {
    expect(previousScreen('ready', state({ ...all, posting: true }))).toBeNull();
  });
});

describe('nextScreen', () => {
  it('goes on one', () => {
    expect(nextScreen('welcome', state())).toBe('arriving');
    expect(nextScreen('image', state({ hasGlimmers: true }))).toBe('stars');
  });
  it('waits on Your image until there are glimmers', () => {
    expect(nextScreen('image', state())).toBeNull();
  });
  it('goes from Coming year to Sent once posted, over the closed wish screens', () => {
    expect(nextScreen('coming-year', state({ ...all, posted: true }))).toBe('sent');
    expect(nextScreen('coming-year', state(all))).toBe('wish');
  });
  it('never walks past Ready to send or Sent', () => {
    expect(nextScreen('ready', state(all))).toBeNull();
    expect(nextScreen('sent', state({ ...all, posted: true }))).toBeNull();
  });
});

describe('screenAfterSignIn', () => {
  it('lands on Ready to send when the glimmers came back', () => {
    expect(screenAfterSignIn(true, true)).toBe('ready');
    expect(screenAfterSignIn(true, false)).toBe('ready');
  });
  it('otherwise goes on to Arriving, or stays at the start if signing in failed', () => {
    expect(screenAfterSignIn(false, true)).toBe('arriving');
    expect(screenAfterSignIn(false, false)).toBe('welcome');
  });
});
