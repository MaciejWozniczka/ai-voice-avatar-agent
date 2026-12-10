const ERROR_PAGE_HTML = `<!doctype html>
<html lang="pl">
  <head>
    <meta charset="utf-8" />
    <title>Nie udało się wczytać strony</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <style>
      body { font: 15px/1.5 system-ui, -apple-system, sans-serif; background: #fafafa; color: #111; display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 1.5rem; }
      .card { max-width: 28rem; width: 100%; text-align: center; padding: 2rem; }
      h1 { font-size: 1.25rem; margin: 0 0 0.5rem; }
      p { color: #4b5563; margin: 0 0 1.5rem; }
      .actions { display: flex; gap: 0.5rem; justify-content: center; flex-wrap: wrap; }
      a, button { padding: 0.5rem 1rem; border-radius: 0.375rem; font: inherit; cursor: pointer; text-decoration: none; border: 1px solid transparent; }
      .primary { background: #1d315a; color: #fff; }
      .secondary { background: #fff; color: #111; border-color: #d1d5db; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>Nie udało się wczytać strony</h1>
      <p>Coś poszło nie tak po naszej stronie. Odśwież stronę lub wróć do rozmowy.</p>
      <div class="actions">
        <button class="primary" onclick="location.reload()">Spróbuj ponownie</button>
        <a class="secondary" href="/">Wróć do rozmowy</a>
      </div>
    </div>
  </body>
</html>`;

export function renderErrorPage(): string {
  return ERROR_PAGE_HTML;
}

/** Odpowiedź 500 ze statyczną stroną błędu (bez szczegółów, które mogłyby ujawnić konfigurację). */
export function errorPageResponse(): Response {
  return new Response(ERROR_PAGE_HTML, {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}
