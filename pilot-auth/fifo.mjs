const batchSize = 400;
const maxLots = 12000;
const maxBodyBytes = 768 * 1024;

function format(value, digits = 2) {
  return value.toFixed(digits).replace('.', ',');
}

function validOperation(row) {
  return Array.isArray(row) && row.length === 4 && typeof row[0] === 'boolean' &&
    row.slice(1).every(value => value === null || Number.isFinite(value));
}

export function calculateMovements(rows, previous = null) {
  let lots = previous?.lots ?? [];
  let qty = previous?.qty ?? 0;
  let cost = previous?.cost ?? 0;
  let first = 0;
  const result = [];
  for (const [startsGroup, quantity, price, coefficient] of rows) {
    if (startsGroup) {
      lots = [];
      first = 0;
      qty = 0;
      cost = 0;
    }
    const unitPrice = price || coefficient || 0;
    let movementCost = 0;
    let proceeds = 0;
    if (quantity > 0) {
      movementCost = quantity * unitPrice;
      lots.push([quantity, unitPrice]);
      qty += quantity;
      cost += movementCost;
    } else if (quantity < 0) {
      let remaining = -quantity;
      while (remaining > 0 && first < lots.length) {
        const lot = lots[first];
        const take = Math.min(remaining, lot[0]);
        movementCost += take * lot[1];
        lot[0] -= take;
        remaining -= take;
        if (lot[0] === 0) first++;
      }
      qty = Math.max(0, qty + quantity);
      cost = Math.max(0, cost - movementCost);
      proceeds = -quantity * unitPrice;
    }

    result.push([
      movementCost ? format(movementCost) : '', proceeds ? format(proceeds) : '',
      quantity < 0 && (proceeds || movementCost) ? format(proceeds - movementCost) : '',
      quantity ? String(qty) : null, quantity ? (cost ? format(cost) : '') : null,
      quantity ? (qty > 0 ? format(cost / qty, 6) : '') : null
    ]);
  }
  return { result, carry: { lots: lots.slice(first), qty, cost } };
}

export function calculatePosition(rows, balanceQty) {
  const lots = [];
  let first = 0;
  let missingQty = 0;
  const tolerance = 1e-9;
  for (const [qty, price, coefficient, currency] of rows) {
    if (!qty) continue;
    if (qty > 0) {
      lots.push({ qty, unitPrice: price || coefficient, currency });
      continue;
    }
    let remaining = -qty;
    while (remaining > 0 && first < lots.length) {
      const lot = lots[first];
      const consumed = Math.min(remaining, lot.qty);
      remaining -= consumed;
      lot.qty -= consumed;
      if (lot.qty === 0) first++;
    }
    missingQty += remaining;
  }
  if (balanceQty <= 0 || missingQty > tolerance) {
    return { reason: 'Недостаточно данных о приходе бумаг' };
  }
  const openLots = lots.slice(first).filter(lot => lot.qty > tolerance);
  if (!openLots.length || openLots.some(lot => !Number.isFinite(lot.unitPrice) || lot.unitPrice === 0)) {
    return { reason: 'Нет цены по одному или нескольким оставшимся лотам' };
  }
  const currencies = new Set(openLots.map(lot => lot.currency));
  const hasMissingCurrency = currencies.delete('');
  if (currencies.size > 1) return { reason: 'В оставшихся лотах разные валюты' };
  const cost = openLots.reduce((total, lot) => total + lot.qty * lot.unitPrice, 0);
  return { cost, average: cost / balanceQty, currency: hasMissingCurrency ? '' : (currencies.values().next().value ?? ''), hasMissingCurrency };
}

function validCarry(carry) {
  return carry === null || (carry && Number.isFinite(carry.qty) && Number.isFinite(carry.cost) &&
    Array.isArray(carry.lots) && carry.lots.length <= maxLots && carry.lots.every(lot =>
      Array.isArray(lot) && lot.length === 2 && Number.isFinite(lot[0]) && lot[0] > 0 && Number.isFinite(lot[1])));
}

async function readCalculation(request) {
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  let size = 0;
  const decoder = new TextDecoder();
  let input = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBodyBytes) {
        await reader.cancel();
        return null;
      }
      input += decoder.decode(value, { stream: true });
    }
    return JSON.parse(input + decoder.decode());
  } catch {
    return null;
  }
}

export async function handleFifo(request) {
  const payload = await readCalculation(request);
  if (payload?.mode === 'movements') {
    const { rows, carry = null } = payload;
    if (Array.isArray(rows) && rows.length <= batchSize && rows.every(validOperation) && validCarry(carry)) {
      const response = calculateMovements(rows, carry);
      if (response.carry.lots.length <= maxLots) return Response.json(response);
    }
  }
  if (payload?.mode === 'positions' && Array.isArray(payload.positions) && payload.positions.length <= 100) {
    let operations = 0;
    for (const position of payload.positions) {
      if (!Array.isArray(position) || position.length !== 2 || !Number.isFinite(position[0]) || !Array.isArray(position[1])) {
        return new Response(null, { status: 400 });
      }
      operations += position[1].length;
      if (operations > maxLots || !position[1].every(row => Array.isArray(row) && row.length === 4 &&
        row.slice(0, 3).every(value => value === null || Number.isFinite(value)) && typeof row[3] === 'string' && row[3].length <= 24)) {
        return new Response(null, { status: 400 });
      }
    }
    return Response.json(payload.positions.map(([qty, rows]) => calculatePosition(rows, qty)));
  }
  return new Response(null, { status: 400 });
}
