export const onlineWindow = 120;
const activityLimit = 50;
const onlineLimit = 100;

export async function loadOnline(prepare, now) {
  const { results } = await prepare(`SELECT u.email, MAX(p.last_seen_at) AS last_seen_at
    FROM session_presence p JOIN sessions s ON s.token_hash = p.session_hash
    JOIN users u ON u.id = s.user_id
    WHERE p.last_seen_at > ? AND s.stage = 'active' AND s.expires_at > ?
    GROUP BY u.id ORDER BY last_seen_at DESC, u.email LIMIT ?`, now - onlineWindow, now, onlineLimit + 1).all();
  return { users: results.slice(0, onlineLimit), hasMore: results.length > onlineLimit };
}

export async function loadActivity(prepare, url, now) {
  const cursor = name => {
    const value = Number(url.searchParams.get(name));
    return Number.isSafeInteger(value) && value > 0 ? value : Number.MAX_SAFE_INTEGER;
  };
  const usersBefore = cursor('accounts');
  const eventsBefore = cursor('logins');
  const [online, accounts, events] = await Promise.all([
    loadOnline(prepare, now),
    prepare(`SELECT u.rowid AS cursor, u.email, a.registered_at,
      (SELECT signed_in_at FROM login_events WHERE user_id = u.id ORDER BY id DESC LIMIT 1) AS last_login
      FROM users u LEFT JOIN account_activity a ON a.user_id = u.id
      WHERE u.rowid < ? ORDER BY u.rowid DESC LIMIT ?`, usersBefore, activityLimit + 1).all(),
    prepare(`SELECT e.id AS cursor, u.email, e.signed_in_at FROM login_events e
      JOIN users u ON u.id = e.user_id WHERE e.id < ? ORDER BY e.id DESC LIMIT ?`, eventsBefore, activityLimit + 1).all()
  ]);
  return { online, accounts: accounts.results, events: events.results };
}

const adminTime = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Asia/Qyzylorda', dateStyle: 'short', timeStyle: 'medium'
});

function safe(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
}

function displayTime(epoch) {
  return epoch == null ? '—' : adminTime.format(epoch * 1000);
}

function onlineCaption(count, hasMore) {
  return `${count}${hasMore ? '+' : ''} · активность за последние 2 мин`; 
}

function bodyRows(rows, columns, empty) {
  return rows.length ? rows.map(row => `<tr>${row.map(value => `<td>${safe(value)}</td>`).join('')}</tr>`).join('')
    : `<tr><td colspan="${columns}" class="muted">${safe(empty)}</td></tr>`;
}

function olderLink(rows, url, name) {
  if (rows.length <= activityLimit) return '';
  const filters = new URLSearchParams(url.searchParams);
  filters.set(name, String(rows[activityLimit - 1].cursor));
  return `<a class="more" href="/admin?${safe(filters.toString())}">Показать более ранние записи</a>`;
}

export function renderAdminPage(data, url) {
  const { online, accounts, events } = data;
  const onlineBody = bodyRows(online.users.map(r => [r.email, displayTime(r.last_seen_at)]), 2, 'Активных пользователей нет.');
  const accountsBody = bodyRows(accounts.slice(0, activityLimit).map(r => [r.email, displayTime(r.registered_at), displayTime(r.last_login)]), 3, 'Зарегистрированных пользователей нет.');
  const eventsBody = bodyRows(events.slice(0, activityLimit).map(r => [r.email, displayTime(r.signed_in_at)]), 2, 'Пока нет записей об успешных входах.');
  return new Response(`<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Администрирование Fin_rez</title><script src="/presence.js" defer></script><style>
  :root{color-scheme:light;font:15px system-ui,sans-serif;color:#14253e;background:#f3f6fa}*{box-sizing:border-box}body{margin:0}main{max-width:1050px;margin:auto;padding:32px 24px}header{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:18px}h1{font-size:1.65rem;margin:0}h2{font-size:1.1rem;margin:0 0 10px}section{background:#fff;border:1px solid #dce5f0;border-radius:12px;padding:18px;margin:12px 0}a{color:#174a86}header a{display:inline-flex;border:1px solid #b8cce2;border-radius:7px;padding:7px 10px;margin-left:6px;text-decoration:none}.muted{color:#51657e}p{margin:7px 0 13px}.scroll{overflow:auto}table{width:100%;border-collapse:collapse;text-align:left}th,td{padding:9px 10px;border-bottom:1px solid #e4ebf1;vertical-align:top}th{background:#edf3fa;font-size:.89rem}td:first-child{overflow-wrap:anywhere}td:not(:first-child){font-variant-numeric:tabular-nums}.more{display:inline-block;margin-top:12px}@media(max-width:520px){main{padding:18px 10px}section{padding:12px}td,th{padding:7px 5px}}
  </style></head><body><main><header><h1>Администрирование Fin_rez</h1><nav aria-label="Действия"><a href="/">К Fin_rez</a><a href="/admin">Обновить</a></nav></header>
  <section id="admin-online"><h2>Сейчас онлайн</h2><p id="online-status" class="muted" aria-live="polite">${onlineCaption(online.users.length, online.hasMore)}</p><div class="scroll"><table><thead><tr><th scope="col">Email</th><th scope="col">Последняя активность</th></tr></thead><tbody id="online-users">${onlineBody}</tbody></table></div></section>
  <section><h2>Зарегистрированные пользователи</h2><p class="muted">Даты указаны по времени Казахстана. Прочерк означает, что дата ещё не зафиксирована в Fin_rez.</p><div class="scroll"><table><thead><tr><th scope="col">Email</th><th scope="col">Регистрация</th><th scope="col">Последний вход</th></tr></thead><tbody>${accountsBody}</tbody></table></div>${olderLink(accounts, url, 'accounts')}</section>
  <section><h2>Успешные входы</h2><p class="muted">История ведётся с момента запуска раздела.</p><div class="scroll"><table><thead><tr><th scope="col">Email</th><th scope="col">Время входа</th></tr></thead><tbody>${eventsBody}</tbody></table></div>${olderLink(events, url, 'logins')}</section>
  </main></body></html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'" } });
}

function startActivityClient(canManage) {
  if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost') return;
  let lastPulse = 0;
  const interval = 60_000;
  async function tick() {
    if (document.visibilityState !== 'visible' || Date.now() - lastPulse < interval) return;
    lastPulse = Date.now();
    try {
      const response = await fetch('/api/presence', { method: 'POST', cache: 'no-store' });
      if (!response.ok) return;
      const table = document.getElementById('online-users');
      if (!table) return;
      const data = await fetch('/api/admin/online', { cache: 'no-store' });
      if (!data.ok) return;
      const { users, hasMore } = await data.json();
      const formatter = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Asia/Qyzylorda', dateStyle: 'short', timeStyle: 'medium' });
      table.replaceChildren();
      for (const user of users) {
        const row = table.insertRow();
        row.insertCell().textContent = user.email;
        row.insertCell().textContent = formatter.format(user.last_seen_at * 1000);
      }
      if (!users.length) {
        const cell = table.insertRow().insertCell();
        cell.colSpan = 2;
        cell.textContent = 'Активных пользователей нет.';
      }
      document.getElementById('online-status').textContent = `${users.length}${hasMore ? '+' : ''} · активность за последние 2 мин`;
    } catch {
      // Temporary network failures do not interrupt the report workflow.
    }
  }
  function start() {
    const toolbar = document.getElementById('profile-actions') ?? document.querySelector('.toolbar .toolbar-group:nth-child(2)');
    if (canManage && toolbar) {
      const link = document.createElement('a');
      link.href = '/admin';
      link.className = 'btn';
      link.textContent = 'Администрирование';
      toolbar.append(link);
    }
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('pageshow', tick);
    setInterval(tick, interval);
    tick();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
}

export function renderActivityScript(canManage) {
  return `(${startActivityClient.toString()})(${canManage});`;
}
