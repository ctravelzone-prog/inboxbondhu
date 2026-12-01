// Held-out hygiene: paraphrase CASE-er kono phrase jeno training-e
// verbatim na thake — na brain-local.js-er ROUND8/ROUND8B block-e, na
// brain-local-round8.js-er generated example-e. Normalized compare
// (lowercase, punctuation/space collapse) — exact match-i flag kore;
// near-duplicate (1 shobdo alada) eyeball korte hoy.
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'tests', 'local-brain-paraphrase.js'), 'utf8');
// Sudhu ROUND8 region-er CASES check koro (marker-er porer gulo) —
// purono round-er CASES-er kichu verbatim training-e ache (age theke,
// jana); notun round-er hygiene-ei scope.
const marker = '// ROUND8 CASES:';
const region = src.includes(marker) ? src.slice(src.indexOf(marker)) : src;
// CASES array-er shob ['...', 'intent'] entry.
const cases = [...region.matchAll(/\[\s*'((?:[^'\\]|\\.)*)'\s*,\s*'([a-z_0-9]+)'\s*\]/g)]
  .map(m => m[1].replace(/\\'/g, "'"));
const norm = s => String(s).toLowerCase().replace(/[?؟!.,،]/g, '').replace(/\s+/g, ' ').trim();
const trainFiles = [
  fs.readFileSync(path.join(__dirname, '..', 'brain-local.js'), 'utf8'),
  fs.readFileSync(path.join(__dirname, '..', 'brain-local-round8.js'), 'utf8'),
];
let bad = 0;
for (const c of cases) {
  const n = norm(c);
  if (!n) continue;
  for (const [i, t] of trainFiles.entries()) {
    // Training string literal-er moddhe exact phrase ache kina.
    const tn = t.toLowerCase();
    if (tn.includes(`'${n}'`) || tn.includes(`"${n}"`)) {
      console.log(`COLLISION (${i === 0 ? 'brain-local.js' : 'brain-local-round8.js'}): ${JSON.stringify(c)}`);
      bad++;
    }
  }
}
console.log(`checked ${cases.length} CASES, ${bad} verbatim collisions`);
process.exit(bad ? 1 : 0);
