// Keep orders, authentication, private tracking links and menu prices network-only.
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.mode !== "navigate" || request.method !== "GET" ||
      new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(fetch(request).catch(() => new Response(
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>Servezy · Offline</title><body style="background:#fff8f1;color:#302118;font:18px system-ui;margin:12vh 8vw">' +
    '<h1>Servezy is offline</h1><p>Reconnect to see current prices and check your order status.</p>' +
    '<button style="padding:12px 22px;background:#983712;color:white;border:0;border-radius:12px;font:inherit" onclick="location.reload()">Try again</button></body></html>',
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } }
  )));
});
