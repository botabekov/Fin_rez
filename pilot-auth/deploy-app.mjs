const publicRoutes = new Map([
  ['/login', 'GET'],
  ['/register', 'GET'],
  ['/recover', 'GET'],
  ['/auth/login', 'POST'],
  ['/auth/register', 'POST'],
  ['/auth/recover', 'POST'],
  ['/auth/verify', 'POST'],
  ['/auth/password', 'POST']
]);

const sessionCookie = '__Host-finrez';

function protect(response) {
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'private, no-store');
  headers.set('X-Content-Type-Options', 'nosniff');
  // Keep Origin on same-site form submissions while suppressing cross-origin referrers.
  headers.set('Referrer-Policy', 'same-origin');
  headers.set('X-Frame-Options', 'DENY');
  return new Response(response.body, { status: response.status, headers });
}

function readSessionCookie(request) {
  const cookies = (request.headers.get('Cookie') || '').split(';');
  const found = cookies.map(cookie => cookie.trim()).filter(cookie => cookie.startsWith(sessionCookie + '='));
  if (found.length !== 1) return '';
  const token = found[0].slice(sessionCookie.length + 1);
  return /^[A-Za-z0-9_-]{32,160}$/.test(token) ? token : '';
}

function reject(status) {
  return protect(new Response(null, { status }));
}

function sessionSetCookie(token, maxAge) {
  if (!/^[A-Za-z0-9_-]{32,160}$/.test(token) || !Number.isInteger(maxAge) || maxAge < 1) {
    throw new TypeError('Invalid session cookie');
  }
  return sessionCookie + '=' + token + '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=' + maxAge;
}

// mount at the origin's entry point, before any static file handling
function createAccessHandler({ origin, getSession, auth, assets, api, dashboard }) {
  const ownOrigin = new URL(origin).origin;
  return async function handle(request) {
    const url = new URL(request.url);
    const method = request.method;
    const path = url.pathname;
    if (url.origin !== ownOrigin) return reject(421);
    if (method !== 'GET' && method !== 'HEAD' && request.headers.get('Origin') !== ownOrigin) {
      return reject(403);
    }
    if (publicRoutes.has(path)) {
      return method === publicRoutes.get(path)
        ? protect(await auth(request, readSessionCookie(request)))
        : reject(405);
    }
    const token = readSessionCookie(request);
    const session = token ? await getSession(token) : null;
    const isApi = path.startsWith('/api/') || path.startsWith('/auth/');
    if (!session?.verifiedEmail || session.stage !== 'active') {
      if (isApi || path === '/metrics' || (method !== 'GET' && method !== 'HEAD')) return reject(401);
      return protect(new Response(null, { status: 303, headers: { Location: '/login' } }));
    }
    if (path === '/metrics' || path.startsWith('/api/admin/')) {
      if (session.role !== 'admin') return reject(403);
      return protect(await dashboard(request, session));
    }
    if (isApi) return protect(await api(request, session));
    if (method !== 'GET' && method !== 'HEAD') return reject(405);
    return protect(await assets(request, session));
  };
}

const emailInput = '<label>Электронная почта<input name="email" type="email" autocomplete="username" maxlength="254" required></label>';
const newPassword = '<label>Новый пароль<input name="password" type="password" autocomplete="new-password" minlength="12" maxlength="128" required></label>';

const screens = {
  login: {
    title: 'Вход в Fin_rez',
    action: '/auth/login',
    fields: emailInput + '<label>Пароль<input name="password" type="password" autocomplete="current-password" maxlength="128" required></label>',
    button: 'Войти',
    links: '<a href="/register">Зарегистрироваться</a><a href="/recover">Забыли пароль?</a>'
  },
  register: {
    title: 'Регистрация в Fin_rez',
    action: '/auth/register',
    fields: emailInput,
    button: 'Получить код'
  },
  recover: {
    title: 'Восстановление пароля',
    action: '/auth/recover',
    fields: emailInput,
    button: 'Получить код'
  },
  verify: {
    title: 'Подтвердите электронную почту',
    action: '/auth/verify',
    fields: '<label>Одноразовый код<input name="code" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label>',
    button: 'Подтвердить код'
  },
  password: {
    title: 'Создайте пароль',
    action: '/auth/password',
    fields: newPassword + '<label>Повторите пароль<input name="confirmPassword" type="password" autocomplete="new-password" minlength="12" maxlength="128" required></label>',
    button: 'Сохранить пароль'
  }
};

const notices = {
  sent: 'Если адрес подходит для выбранного действия, на него придёт код.',
  invalidCode: 'Код просрочен или введён неверно. Проверьте код или запросите новый.',
  invalidLogin: 'Проверьте электронную почту и пароль.',
  mismatch: 'Пароли должны совпадать. Введите минимум 12 символов. Если пароль слишком длинный, сократите его.',
  passwordFailed: 'Не удалось сохранить пароль. Запросите новый код и повторите попытку.',
  mailPending: 'Отправку кодов для пилота ещё настраивают. Попробуйте позже.',
  rateLimit: 'Слишком много попыток. Повторите позже.',
  expired: 'Срок действия подтверждения истёк. Запросите новый код.'
};

function renderAuthPage(view, notice) {
  const screen = Object.hasOwn(screens, view) ? screens[view] : screens.login;
  const message = Object.hasOwn(notices, notice) ? '<p role="status">' + notices[notice] + '</p>' : '';
  return new Response(`<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${screen.title}</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100svh; padding: 24px; display: grid; place-items: center;
    background: #eef4fa; color: #172941; font: 16px/1.45 system-ui, sans-serif; }
  main { width: min(100%, 420px); padding: clamp(20px, 6vw, 36px); background: white;
    border: 1px solid #c9d9e8; border-radius: 16px; }
  h1 { margin: 0 0 24px; font-size: 1.65rem; line-height: 1.2; }
  form, label { display: grid; gap: 8px; }
  form { gap: 18px; }
  input, button { min-height: 44px; padding: 8px 12px; font: inherit; border-radius: 8px; }
  input { width: 100%; border: 1px solid #728ba3; }
  button { background: #164677; color: white; border: 1px solid #164677; cursor: pointer; }
  nav { display: flex; gap: 12px 20px; flex-wrap: wrap; margin-top: 20px; }
  a { color: #103e69; }
  :focus-visible { outline: 3px solid #138995; outline-offset: 3px; }
  p[role=status] { padding: 10px 12px; background: #edf5fd; border-radius: 8px; }
</style>
</head>
<body>
<main>
<h1>${screen.title}</h1>
${message}
<form method="post" action="${screen.action}">${screen.fields}<button type="submit">${screen.button}</button></form>
<nav aria-label="Действия с аккаунтом">${screen.links || '<a href="/login">Вернуться ко входу</a>'}</nav>
</main>
</body>
</html>`, { headers: {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"
  } });
}

const allowedEvents = new Set([
  'registration_completed',
  'login_succeeded',
  'password_reset_completed',
  'calculation_succeeded',
  'calculation_failed',
  'xlsx_generated'
]);

// Store aggregate counters only. Call from the server after the corresponding outcome.
function recordMetric(store, event, now = new Date()) {
  if (!allowedEvents.has(event)) throw new RangeError('Unknown metric');
  return store.increment(now.toISOString().slice(0, 10), event);
}

const fixture = [
  { quantity: 10, price: 10000 },
  { quantity: 5, price: 12000 },
  { quantity: -12, price: 15000 }
];

function calculateFixture() {
  const lots = [];
  let sale = 0;
  let cost = 0;
  for (const trade of fixture) {
    if (trade.quantity > 0) {
      lots.push({ ...trade });
      continue;
    }
    let remaining = -trade.quantity;
    sale += remaining * trade.price;
    while (remaining > 0 && lots.length) {
      const lot = lots[0];
      const used = Math.min(lot.quantity, remaining);
      lot.quantity -= used;
      remaining -= used;
      cost += used * lot.price;
      if (lot.quantity === 0) lots.shift();
    }
    if (remaining > 0) throw new Error('Not enough lots');
  }
  return { sale: sale / 100, cost: cost / 100, profit: (sale - cost) / 100 };
}

function renderPilot(result, isAdmin) {
  const format = amount => new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount) + ' USD';
  return new Response(`<!doctype html>
<html lang="ru">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Fin_rez — пилот</title>
<style>
  body{margin:0;padding:24px;background:#eef4fa;color:#172941;font:16px/1.5 system-ui,sans-serif}
  main{max-width:700px;margin:24px auto;background:#fff;border:1px solid #c9d9e8;padding:24px;border-radius:14px}
  form{margin:12px 0} button{font:inherit;padding:8px 14px;background:#164677;color:#fff;border:0;border-radius:8px}
  a{color:#15487b} dt{font-weight:600} dd{margin:0 0 10px} :focus-visible{outline:3px solid #138995;outline-offset:3px}
</style>
<main>
  <h1>Fin_rez — пилот</h1>
  <p>Контрольный расчёт FIFO на тестовых операциях. Покупка 10 бумаг по 100 USD и 5 по 120 USD, продажа 12 по 150 USD.</p>
  <form method="post" action="/api/calculate"><button>Рассчитать FIFO</button></form>
  ${result ? '<dl><dt>Выручка</dt><dd>' + format(result.sale) + '</dd><dt>Себестоимость</dt><dd>' + format(result.cost) + '</dd><dt>Прибыль</dt><dd>' + format(result.profit) + '</dd></dl>' : ''}
  ${isAdmin ? '<a href="/metrics">Метрики пилота</a>' : ''}
  <form method="post" action="/auth/logout"><button>Выйти</button></form>
</main>
</html>`, { headers: {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"
  } });
}

const metricLabels = {
  registration_completed: 'Регистрации',
  login_succeeded: 'Успешные входы',
  password_reset_completed: 'Восстановления пароля',
  calculation_succeeded: 'Расчёты FIFO',
  calculation_failed: 'Ошибки расчёта',
  xlsx_generated: 'Сформированные Excel'
};

function renderMetrics(metrics) {
  const lines = [];
  for (const { day, event, count } of metrics) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(day) && Object.hasOwn(metricLabels, event) && Number.isSafeInteger(count)) {
      lines.push('<tr><td>' + day + '</td><td>' + metricLabels[event] + '</td><td>' + count + '</td></tr>');
    }
  }
  return new Response(`<!doctype html><html lang="ru"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Метрики Fin_rez</title>
<style>
  body{margin:0;padding:24px;background:#eef4fa;color:#172941;font:16px/1.45 system-ui,sans-serif}
  main{max-width:780px;margin:auto;background:white;border:1px solid #c9d9e8;padding:24px;border-radius:14px}
  table{border-collapse:collapse;width:100%;margin:16px 0}th,td{border:1px solid #c9d9e8;padding:8px;text-align:left}
  th{background:#e6f0fa}td:last-child{text-align:right}a{color:#15487b}
</style><main>
<h1>Метрики Fin_rez</h1><p>События за последние 30 дней по UTC.</p>
${lines.length ? '<table><thead><tr><th>Дата</th><th>Событие</th><th>Количество</th></tr></thead><tbody>' + lines.join('') + '</tbody></table>' : '<p>Событий пока нет.</p>'}
<a href="/">Вернуться к расчёту</a></main></html>`, { headers: {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'"
  } });
}

function createIdentityProvider({ url, key, http = (...args) => globalThis.fetch(...args) }) {
  if (!url || !key) throw new Error('Missing Supabase configuration');
  const endpoint = new URL(url);
  if (endpoint.protocol !== 'https:' || endpoint.pathname !== '/' || endpoint.username || endpoint.password) {
    throw new Error('Use a Supabase HTTPS project URL');
  }

  async function call(path, method, data, token) {
    const headers = { apikey: key, 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    try {
      const response = await http(endpoint.origin + '/auth/v1/' + path, {
        method, headers, redirect: 'manual', body: JSON.stringify(data), signal: AbortSignal.timeout(10000)
      });
      if (!response.ok) console.warn('Supabase Auth response:', path.split('?')[0], response.status);
      if (response.status >= 500 || (response.status >= 300 && response.status < 400)) {
        return { unavailable: true };
      }
      return response.ok ? { data: await response.json() } : {};
    } catch (error) {
      console.warn('Supabase Auth transport:', path.split('?')[0], error?.name);
      return { unavailable: true };
    }
  }

  return {
    sendCode(email, purpose) {
      return purpose === 'register' ? call('otp', 'POST', { email, create_user: true })
        : call('recover', 'POST', { email });
    },
    verifyCode(email, code, purpose) {
      return call('verify', 'POST', { email, token: code, type: purpose === 'register' ? 'email' : 'recovery' });
    },
    setPassword(token, password) {
      return call('user', 'PUT', { password }, token);
    },
    signIn(email, password) {
      return call('token?grant_type=password', 'POST', { email, password });
    }
  };
}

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

function calculateMovements(rows, previous = null) {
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

function calculatePosition(rows, balanceQty) {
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

async function handleFifo(request) {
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

const publicFiles = new Map([
  ['/', ['pilot-auth/app/index.html', 'text/html']],
  ['/index.html', ['pilot-auth/app/index.html', 'text/html']],
  ['/fin-rez-excel.js', ['fin-rez-excel.js', 'text/javascript']],
  ['/tax-report', ['tax-report.html', 'text/html']],
  ['/tax-report.html', ['tax-report.html', 'text/html']],
  ['/pdf-editor', ['pilot-auth/app/pdf-editor/index.html', 'text/html']],
  ['/pdf-editor/', ['pilot-auth/app/pdf-editor/index.html', 'text/html']],
  ['/pdf-editor/index.html', ['pilot-auth/app/pdf-editor/index.html', 'text/html']]
]);

function createGitHubAssets(commit) {
  if (!/^[a-f0-9]{40}$/.test(commit ?? '')) return null;
  const base = `https://raw.githubusercontent.com/botabekov/Fin_rez/${commit}/`;
  return {
    async fetch(request) {
      const file = publicFiles.get(new URL(request.url).pathname);
      if (!file) return new Response(null, { status: 404 });
      const [path, type] = file;
      try {
        const asset = await globalThis.fetch(base + path, {
          method: request.method, redirect: 'manual', signal: AbortSignal.timeout(10000)
        });
        if (!asset.ok) return new Response('Не удалось открыть файл приложения.', { status: 503 });
        return new Response(asset.body, { headers: { 'Content-Type': `${type}; charset=utf-8` } });
      } catch {
        return new Response('Публикация Fin_rez временно недоступна.', { status: 503 });
      }
    }
  };
}


const otpDuration = 10 * 60;
const passwordDuration = 5 * 60;
const signInDuration = 8 * 60 * 60;
const expiredCookie = '__Host-finrez=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0';

async function digest(value) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}

function redirect(path, cookie) {
  const headers = new Headers({ Location: path });
  if (cookie) headers.set('Set-Cookie', cookie);
  return new Response(null, { status: 303, headers });
}

function page(view, notice, cookie) {
  const response = renderAuthPage(view, notice);
  if (cookie) response.headers.set('Set-Cookie', cookie);
  return response;
}

function normalizeEmail(value) {
  const email = String(value || '').trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '';
}

function createPilot(env, identity, clock = () => Math.floor(Date.now() / 1000)) {
  if (!env.DB || !env.ORIGIN || !env.RATE_KEY || env.RATE_KEY.length < 32) throw new Error('Incomplete pilot configuration');
  const db = env.DB;
  const prepare = (sql, ...args) => db.prepare(sql).bind(...args);

  async function getSession(token) {
    if (!token) return null;
    return prepare(`SELECT sessions.*, users.email AS account_email FROM sessions
      LEFT JOIN users ON users.id = sessions.user_id WHERE token_hash = ? AND expires_at > ?`, await digest(token), clock()).first();
  }

  async function nextSession(state, duration, previous) {
    const token = crypto.randomUUID() + crypto.randomUUID();
    const bindings = [await digest(token), state.stage, clock() + duration, state.userId ?? null,
      state.email ?? null, state.purpose ?? null, state.providerToken ?? null];
    const add = prepare('INSERT INTO sessions VALUES (?, ?, ?, ?, ?, ?, ?)', ...bindings);
    if (previous) {
      const remove = prepare('DELETE FROM sessions WHERE token_hash = ?', await digest(previous));
      await db.batch([remove, add]);
    } else {
      await add.run();
    }
    return sessionSetCookie(token, duration);
  }

  async function limit(scope, subject, period, maximum) {
    const now = clock();
    const expiry = (Math.floor(now / period) + 1) * period;
    const bucket = await digest([env.RATE_KEY, scope, subject, expiry].join('\n'));
    const result = await prepare(`INSERT INTO request_limits VALUES (?, 1, ?)
      ON CONFLICT(bucket) DO UPDATE SET requests = requests + 1 WHERE requests < ?
      RETURNING requests`, bucket, expiry, maximum).first();
    return Boolean(result);
  }

  const counters = {
    increment(day, event) {
      return prepare(`INSERT INTO daily_metrics VALUES (?, ?, 1)
        ON CONFLICT(day, event) DO UPDATE SET count = count + 1`, day, event).run();
    }
  };

  async function count(event) {
    // Metrics are auxiliary, so a failed counter never changes the auth outcome.
    try { await recordMetric(counters, event, new Date(clock() * 1000)); } catch {}
  }

  async function startOtp(email, purpose, token, ip) {
    if (env.PILOT_MAIL_READY === '0') return page(purpose, 'mailPending');
    if (!email) return page(purpose);
    if (!await limit('otp-ip', ip, 600, 8) || !await limit('otp-email', email, 60, 1)
      || !await limit('otp-global', 'all', 86400, 120)) return page(purpose, 'rateLimit');

    const account = await prepare('SELECT id FROM users WHERE email = ?', email).first();
    if ((purpose === 'register' && !account) || (purpose === 'recover' && account)) {
      await identity.sendCode(email, purpose);
    }
    const cookie = await nextSession({ stage: 'verify', email, purpose }, otpDuration, token);
    return page('verify', 'sent', cookie);
  }

  async function verifyOtp(body, token, ip) {
    const code = String(body.get('code') ?? '');
    const session = await getSession(token);
    if (session?.stage !== 'verify') return page('recover', 'expired');
    const { email, purpose } = session;
    if (!await limit('verify-ip', ip, 600, 25) || !await limit('verify-email', email, 600, 6)) {
      return page('verify', 'rateLimit');
    }
    if (!/^\d{6}$/.test(code)) return page('verify', 'invalidCode');
    const account = await prepare('SELECT id FROM users WHERE email = ?', email).first();
    if ((purpose === 'register' && account) || (purpose === 'recover' && !account)) return page('verify', 'invalidCode');

    const result = await identity.verifyCode(email, code, purpose);
    const user = result.data?.user;
    const providerToken = result.data?.access_token;
    if (!user?.id || normalizeEmail(user.email) !== email || !user.email_confirmed_at || !providerToken
      || (account && user.id !== account.id)) return page('verify', 'invalidCode');
    const cookie = await nextSession({ stage: 'set_password', email, purpose, userId: user.id, providerToken }, passwordDuration, token);
    return page('password', null, cookie);
  }

  async function finishPassword(body, token) {
    const password = String(body.get('password') ?? '');
    if (password.length < 12 || new TextEncoder().encode(password).length > 72 || password !== body.get('confirmPassword')) {
      return page('password', 'mismatch');
    }
    const pending = await getSession(token);
    if (pending?.stage !== 'set_password') return page('recover', 'expired');
    const claimed = await prepare(`DELETE FROM sessions WHERE token_hash = ? AND stage = 'set_password'
      AND expires_at > ? RETURNING user_id`, pending.token_hash, clock()).first();
    if (!claimed) return page('recover', 'expired');

    const updated = await identity.setPassword(pending.provider_token, password);
    if (updated.data?.id !== pending.user_id) return page(pending.purpose, 'passwordFailed', expiredCookie);
    // Invalidate any outstanding sessions for this account after enrollment or recovery.
    await db.batch([
      prepare('INSERT INTO users VALUES (?, ?) ON CONFLICT(id) DO NOTHING', pending.user_id, pending.email),
      prepare('DELETE FROM sessions WHERE user_id = ? OR email = ?', pending.user_id, pending.email)
    ]);
    await count(pending.purpose === 'register' ? 'registration_completed' : 'password_reset_completed');
    return redirect('/login', expiredCookie);
  }

  async function passwordLogin(email, password, token, ip) {
    if (!email || !password || password.length > 128) return page('login', 'invalidLogin');
    if (!await limit('login-ip', ip, 600, 50) || !await limit('login-email', email, 600, 10)) return page('login', 'rateLimit');
    const login = await identity.signIn(email, password);
    const user = login.data?.user;
    const account = await prepare('SELECT id FROM users WHERE email = ?', email).first();
    if (!account || user?.id !== account.id || !user.email_confirmed_at) return page('login', 'invalidLogin');
    const cookie = await nextSession({ stage: 'active', userId: user.id }, signInDuration, token);
    await count('login_succeeded');
    return redirect('/', cookie);
  }

  const auth = async (request, token) => {
    const path = new URL(request.url).pathname;
    if (request.method === 'GET') return page(path.slice(1));
    const length = Number(request.headers.get('Content-Length'));
    if (length > 4096 || !request.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded')) {
      return new Response(null, { status: 400 });
    }
    const bodyText = await request.text();
    if (bodyText.length > 4096) return new Response(null, { status: 413 });
    const fields = new URLSearchParams(bodyText);
    const email = normalizeEmail(fields.get('email'));
    const ip = request.headers.get('CF-Connecting-IP') || '';
    if (path === '/auth/verify') return verifyOtp(fields, token, ip);
    if (path === '/auth/password') return finishPassword(fields, token);
    if (path === '/auth/login') return passwordLogin(email, fields.get('password'), token, ip);
    return startOtp(email, path === '/auth/register' ? 'register' : 'recover', token, ip);
  };

  return createAccessHandler({
    origin: env.ORIGIN,
    async getSession(token) {
      const session = await getSession(token);
      if (!session?.account_email) return null;
      return { verifiedEmail: true, stage: session.stage, tokenHash: session.token_hash, userId: session.user_id,
        role: session.account_email === normalizeEmail(env.ADMIN_EMAIL) ? 'admin' : 'member' };
    },
    auth,
    async assets(request, session) {
      const url = new URL(request.url);
      if (url.pathname === '/session.js') {
        const key = await digest([env.RATE_KEY, 'report-storage', session.userId].join('\n'));
        const body = `window.finRezStorageKey = ${JSON.stringify(key)};`;
        return new Response(request.method === 'HEAD' ? null : body, { headers: { 'Content-Type': 'text/javascript; charset=utf-8' } });
      }
      if (env.ASSETS) return env.ASSETS.fetch(request);
      return url.pathname === '/' ? renderPilot(null, session.role === 'admin') : new Response(null, { status: 404 });
    },
    async api(request, session) {
      const path = new URL(request.url).pathname;
      if (path === '/auth/logout' && request.method === 'POST') {
        await prepare('DELETE FROM sessions WHERE token_hash = ?', session.tokenHash).run();
        return redirect('/login', expiredCookie);
      }
      if (path === '/api/fifo' && request.method === 'POST') {
        return handleFifo(request);
      }
      if (path === '/api/calculate' && request.method === 'POST') {
        const result = calculateFixture();
        await count('calculation_succeeded');
        return renderPilot(result, session.role === 'admin');
      }
      return new Response(null, { status: 404 });
    },
    async dashboard(request) {
      if (request.method !== 'GET') return new Response(null, { status: 405 });
      const metrics = await prepare(`SELECT day, event, count FROM daily_metrics
        WHERE day >= date('now', '-30 days') ORDER BY day DESC, event`).all();
      const path = new URL(request.url).pathname;
      if (path === '/metrics') return renderMetrics(metrics.results);
      if (path === '/api/admin/metrics') return Response.json(metrics.results);
      return new Response(null, { status: 404 });
    }
  });
}

export default {
  async fetch(request, env) {
    try {
      const rateKey = env.RATE_KEY || (await env.DB.prepare("SELECT value FROM pilot_config WHERE name = 'rate_key'").first())?.value;
      const settings = {
        DB: env.DB, ORIGIN: env.ORIGIN, ADMIN_EMAIL: env.ADMIN_EMAIL,
        RATE_KEY: rateKey, PILOT_MAIL_READY: env.PILOT_MAIL_READY === '1' ? '1' : '0',
        ASSETS: env.ASSETS ?? createGitHubAssets("4ee83fe9e8a385e9ec00a6ce9d1ec8cddfb5058b")
      };
      return await createPilot(settings, createIdentityProvider({ url: env.SUPABASE_URL, key: env.SUPABASE_KEY }))(request);
    } catch {
      return new Response('Пилот временно недоступен.', { status: 503, headers: { 'Cache-Control': 'no-store' } });
    }
  },
  async scheduled(controller, env) {
    const now = Math.floor(controller.scheduledTime / 1000);
    await env.DB.batch([
      env.DB.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(now),
      env.DB.prepare('DELETE FROM request_limits WHERE expires_at <= ?').bind(now)
    ]);
  }
};
