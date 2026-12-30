// O aplicativo abre mesmo sem internet. Com internet, vale sempre o que está publicado.
// Só entram aqui os arquivos do site: nada da conta nem da carteira fica guardado.
const CAIXA = "beevest-1";

// Os arquivos da página já desceram antes de este começar a valer: sem buscá-los aqui, a primeira abertura sem internet seria uma tela branca.
self.addEventListener("install", (e) => e.waitUntil(guarda().then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  const { origin, pathname } = new URL(e.request.url);
  if (e.request.method !== "GET" || origin !== location.origin || pathname.startsWith("/api/")) return;
  if (e.request.mode === "navigate") e.respondWith(daRede(e.request)); // toda página do site é o mesmo arquivo
  else if (pathname.startsWith("/assets/")) e.respondWith(daCaixa(e.request));
});

async function guarda() {
  const citados = async (url) => (await (await fetch(url)).text()).match(/\/assets\/[^")]+/g) ?? [];
  const arquivos = await citados("/");
  const letras = await citados(arquivos.find((a) => a.endsWith(".css"))); // só o estilo cita as letras
  await (await caches.open(CAIXA)).addAll(["/", ...arquivos, ...letras]);
}

async function daRede(pedido) {
  const caixa = await caches.open(CAIXA);
  try {
    const r = await fetch(pedido);
    if (r.ok && r.headers.get("content-type")?.includes("text/html")) await caixa.put("/", r.clone()); // abrir uma imagem direto também é uma navegação
    return r;
  } catch (e) {
    return (await caixa.match("/", { ignoreVary: true })) ?? Promise.reject(e);
  }
}
/** Estes arquivos mudam de endereço quando mudam de conteúdo: a cópia serve para sempre. */
async function daCaixa(pedido) {
  const caixa = await caches.open(CAIXA);
  const copia = await caixa.match(pedido, { ignoreVary: true }); // o navegador pede com cabeçalhos diferentes dos usados ao guardar
  if (copia) return copia;
  const r = await fetch(pedido);
  if (r.ok && !r.headers.get("content-type")?.includes("text/html")) await caixa.put(pedido, r.clone()); // arquivo que falta volta como a página inicial: não guardar
  return r;
}
