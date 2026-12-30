import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sheetText } from '../../src/app/edit-mode/sheet-text.ts';

test('une ligne par inscription, une colonne par réponse', () => {
  assert.equal(sheetText([['Nom', 'Forfait'], ['Teva', 'Mensuel']]), 'Nom\tForfait\nTeva\tMensuel');
});
test('ni formule, ni case qui déborde', () => {
  assert.equal(sheetText([['=IMPORTXML("x")', ' +1 514', 'a\tb\nc', '"ouvert']]), '\'=IMPORTXML("x")\t\'+1 514\ta b c\t\'"ouvert');
});
