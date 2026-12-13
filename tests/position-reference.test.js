'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const expected = {
  GS: { areas: 'Attacking third · Attacking goal circle', marks: 'GK', role: 'Score with GA. Hold space in the circle and contest rebounds.' },
  GA: { areas: 'Centre third · Attacking third · Attacking goal circle', marks: 'GD', role: 'Feed GS and shoot. Create scoring opportunities.' },
  WA: { areas: 'Centre third · Attacking third', marks: 'WD', role: 'Receive centre passes and feed the circle shooters.' },
  C:  { areas: 'All three thirds · Not goal circles', marks: 'C', role: 'Take centre passes. Link defence and attack.' },
  WD: { areas: 'Centre third · Defensive third', marks: 'WA', role: 'Defend WA, stop feeds to the circle and seek interceptions.' },
  GD: { areas: 'Centre third · Defensive third · Defensive goal circle', marks: 'GA', role: 'Defend GA, contest shots, take rebounds and link defence to attack.' },
  GK: { areas: 'Defensive third · Defensive goal circle', marks: 'GS', role: 'Defend GS, prevent goals and take rebounds.' }
};

test('netball position areas and direct match-ups are correct', () => {
  const source = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  const match = source.match(/const REF=(\{[\s\S]*?\n\};)/);
  assert.ok(match, 'REF table is present');
  const ref = new Function(`return (${match[1].slice(0, -1)})`)();
  for (const [position, values] of Object.entries(expected)) {
    assert.equal(ref[position].areas, values.areas, `${position} allowed areas`);
    assert.equal(ref[position].marks, values.marks, `${position} direct opponent`);
    assert.equal(ref[position].role, values.role, `${position} primary role`);
  }
});

test('signup API base includes the server route prefix', () => {
  const source = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  const apiBase = source.match(/const API='([^']+)';/);
  assert.ok(apiBase, 'API base URL is declared');
  assert.equal(apiBase[1], 'https://efen.com.au/match-manager-api/api');
});
