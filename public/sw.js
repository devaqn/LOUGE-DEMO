/* ============================================================
   Service worker da portaria.

   Guarda o casco do app para o scanner ABRIR sem rede. A lista de
   ingressos NAO passa por aqui -- ela vive no IndexedDB, porque
   muda a cada venda e um cache HTTP serviria uma lista velha sem
   ninguem perceber.

   Estrategia: rede primeiro, cache como rede de seguranca. O
   contrario serviria uma versao antiga do app depois de um deploy,
   e a porta ficaria rodando codigo de semana passada.
============================================================ */

const CACHE = "porta-v1";
const CASCO = ["/porta", "/manifest.json", "/logo-lounge.jpeg"];

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(CASCO)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((chaves) =>
        Promise.all(chaves.filter((k) => k !== CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (evento) => {
  const url = new URL(evento.request.url);
  if (evento.request.method !== "GET") return;
  if (!url.pathname.startsWith("/porta") && !CASCO.includes(url.pathname)) return;
  // A lista e a fila nunca vem do cache.
  if (url.pathname.startsWith("/api/")) return;

  evento.respondWith(
    fetch(evento.request)
      .then((resposta) => {
        const copia = resposta.clone();
        caches.open(CACHE).then((c) => c.put(evento.request, copia));
        return resposta;
      })
      .catch(() => caches.match(evento.request).then((r) => r ?? Response.error())),
  );
});
