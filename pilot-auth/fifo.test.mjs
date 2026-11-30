import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateMovements, calculatePosition, handleFifo } from './fifo.mjs';

const buys = [[true, 10, 100, null], [false, 5, 120, null]];
const sale = [false, -12, 150, null];

test('movement batches preserve FIFO across requests and reset at the next security', () => {
  const first = calculateMovements(buys);
  const next = calculateMovements([sale, [true, 8, null, 23.75]], first.carry);
  assert.deepEqual(next.result, [
    ['1240,00', '1800,00', '560,00', '3', '360,00', '120,000000'],
    ['190,00', '', '', '8', '190,00', '23,750000']
  ]);
});

test('portfolio valuation preserves currencies, average price and reconciliation messages', () => {
  const transactions = [[10, 100, null, 'USD'], [5, 120, null, 'USD'], [-12, 150, null, 'USD']];
  assert.deepEqual(calculatePosition(transactions, 3), { cost: 360, average: 120, currency: 'USD', hasMissingCurrency: false });
  assert.equal(calculatePosition([[-12, 150, null, 'USD']], 3).reason, 'Недостаточно данных о приходе бумаг');
  assert.equal(calculatePosition([[2, 100, null, 'USD'], [2, 100, null, 'EUR']], 4).reason, 'В оставшихся лотах разные валюты');
});

test('client cannot supply malformed lot state or unbounded operation batches', async () => {
  function request(body) {
    return new Request('https://fin-rez.example/api/fifo', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
  }
  const broken = await handleFifo(request({ mode: 'movements', rows: [sale], carry: { lots: [[-2, 100]], qty: 3, cost: 20 } }));
  assert.equal(broken.status, 400);
  const tooMany = await handleFifo(request({ mode: 'movements', rows: Array(401).fill(sale) }));
  assert.equal(tooMany.status, 400);
  const good = await handleFifo(request({ mode: 'movements', rows: [...buys, sale] }));
  assert.equal(good.status, 200);
  assert.equal((await good.json()).result[2][2], '560,00');
});
