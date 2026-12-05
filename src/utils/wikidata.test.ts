import assert from 'node:assert/strict';
import test from 'node:test';
import {
  extractReferencedQidsFromEntity,
  parseWikidataClaimsToFacts,
} from './wikidata.ts';

test('extractReferencedQidsFromEntity and parseWikidataClaimsToFacts resolve labels and dates cleanly', () => {
  const entity = {
    id: 'Q7259',
    claims: {
      P569: [
        {
          mainsnak: {
            datavalue: {
              type: 'time',
              value: { time: '+1815-12-10T00:00:00Z', precision: 11 },
            },
          },
        },
      ],
      P106: [
        { mainsnak: { datavalue: { type: 'wikibase-entityid', value: { id: 'Q170790' } } } },
        { mainsnak: { datavalue: { type: 'wikibase-entityid', value: { id: 'Q36180' } } } },
      ],
    },
  };

  const qids = extractReferencedQidsFromEntity(entity);
  assert.deepEqual(qids, ['Q170790', 'Q36180']);

  const facts = parseWikidataClaimsToFacts(entity, {
    Q170790: 'Mathematician',
    Q36180: 'Writer',
  });

  assert.equal(facts.length, 2);
  assert.deepEqual(facts[0], {
    propertyId: 'P569',
    label: 'Born',
    value: '10 Dec 1815',
  });
  assert.deepEqual(facts[1], {
    propertyId: 'P106',
    label: 'Occupation',
    value: 'Mathematician · Writer',
  });
});
