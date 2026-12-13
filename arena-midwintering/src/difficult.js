// difficult.js: which fragments of someone's writing are better not floated past them again. A plain word list,
// run in the browser, so nothing is sent anywhere. It is crude on purpose and errs towards leaving things out.
// Kim can change the list: whole words, or a stem ending in * to catch its endings. COPY.md shows it too.
export const DIFFICULT_WORDS = Object.freeze([
  'die', 'died', 'dies', 'dying', 'dead', 'death*', 'funeral*', 'passed away', 'suicid*', 'kill*', 'murder*',
  'cancer*', 'tumour*', 'tumor*', 'diagnos*', 'chemo*', 'hospital*', 'illness*', 'ill', 'sick*', 'pain*', 'surgery', 'miscarr*',
  'grief', 'griev*', 'mourn*', 'loss', 'losing', 'lost', 'miss', 'missed', 'missing',
  'divorce*', 'separat*', 'break-up', 'breakup', 'broke up', 'alone', 'lonely', 'loneliness',
  'depress*', 'anxi*', 'panic*', 'stress*', 'breakdown', 'burnout', 'crying', 'cried', 'tears', 'scared', 'afraid', 'fear*',
  'hurt*', 'harm*', 'abus*', 'assault*', 'violen*', 'attack*', 'war', 'wars', 'genocide', 'hate*', 'awful', 'terrible', 'horrible', 'worst', 'struggl*', 'hard year',
  'redundan*', 'fired', 'debt*', 'evict*', 'homeless*',
  'fuck*', 'shit*', 'bastard*', 'cunt*',
]);

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const pattern = new RegExp(
  `(?<![\\p{L}])(?:${DIFFICULT_WORDS.map(w => (w.endsWith('*') ? `${escape(w.slice(0, -1))}\\p{L}*` : escape(w))).join('|')})(?![\\p{L}])`,
  'iu',
);

export const isDifficult = (text) => pattern.test(String(text ?? ''));
