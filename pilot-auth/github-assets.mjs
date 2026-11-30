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

export function createGitHubAssets(commit) {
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
