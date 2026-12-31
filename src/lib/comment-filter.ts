import {
  DataSet,
  RegExpMatcher,
  englishDataset,
  englishRecommendedTransformers,
  pattern,
} from 'obscenity';

// Hate speech only. Ordinary swearing is allowed on a Barstool style sports blog,
// so we start from the maintained obscenity English dataset (built on cuss, MIT)
// and keep just the terms that are slurs or hateful language.
const HATE_TERMS = new Set([
  'abeed', 'abo', 'africoon', 'arabush', 'boonga', 'chingchong', 'chink', 'dyke', 'fag',
  'kike', 'negro', 'nigger', 'retard', 'spastic', 'tranny',
]);

// Extra slur spellings and hateful phrases the base dataset does not cover.
// Patterns use obscenity syntax: | marks a word boundary, ? marks an optional letter,
// [..] is a character set.
const EXTRA_PATTERNS = [
  'nigg[ae][rh]?', 'nigguh', 'niggaz', 'nigglet', 'niglet', 'nignog', 'sandnigger', 'prairienigger',
  'porchmonkey', 'junglebunny', 'jigaboo', 'jiggaboo', 'spearchucker', 'tarbaby', 'wetback',
  'beaner', 'raghead', 'towelhead', 'gook', 'zipperhead', 'kikes', 'heeb', 'hymie',
  'faggot', 'faggots', 'faggit', 'fags', 'trannie', 'trannies', 'shemale', 'retard', 'retarded',
  '|spic|', '|spics|', '|spick|', '|spicks|', '|coon|', '|coons|', '|paki|', '|pakis|',
  '|jap|', '|japs|', '|kraut|', '|krauts|', '|wop|', '|wops|', '|gyppo|',
  'whitepower', 'heilhitler', 'siegheil', 'gasthejews', 'killalljews', 'whitegenocide',
];

const dataset = new DataSet<{ originalWord: string }>().addAll(
  englishDataset.removePhrasesIf((phrase) => !HATE_TERMS.has(phrase.metadata.originalWord)),
);
for (const p of EXTRA_PATTERNS) {
  dataset.addPhrase((phrase) => phrase.setMetadata({ originalWord: p }).addPattern(pattern`|${p.replace(/\|/g, "")}|`));
}

dataset.addPhrase((phrase) =>
  phrase.setMetadata({ originalWord: 'retard' }).addPattern(pattern`retard`).addWhitelistedTerm('retardant'),
);

const matcher = new RegExpMatcher({
  ...dataset.build(),
  ...englishRecommendedTransformers,
});

// Collapse runs of single letters split by spaces or dots, e.g. "n i g g e r" or "n.i.g".
function collapseSpacedLetters(text: string): string {
  return text.replace(/\b(?:\p{L}[\s._\-*]+){2,}\p{L}\b/gu, (m) => m.replace(/[\s._\-*]+/g, ''));
}

export interface HateCheck {
  flagged: boolean;
  matches: string[];
}

export function checkHateSpeech(text: string): HateCheck {
  // 9 is sometimes used for g, which the leetspeak transformer does not map.
  const base = text.normalize('NFKC').replace(/9/g, 'g');
  const variants = [
    base,
    collapseSpacedLetters(base),
    // Drop spaces and punctuation so phrases like "white power" match "whitepower".
    base.replace(/[^\p{L}\p{N}]+/gu, ''),
  ];
  // Also check with all separators removed, which catches "n-i-g-g-e-r" mixed with words.
  const found = new Set<string>();
  const built = dataset.build();
  for (const variant of variants) {
    for (const match of matcher.getAllMatches(variant, true)) {
      const meta = built.blacklistedTerms[match.termId]?.metadata?.originalWord;
      found.add(meta ?? String(match.termId));
    }
  }
  return { flagged: found.size > 0, matches: [...found] };
}
