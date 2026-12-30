import { expect, test } from "@playwright/test";
import { comConta } from "./entra.ts";
import { foraDosFavos, JANELAS } from "./favos.ts";

const AREAS = ["Carteira", "Mercado", "Planejar", "BeeAI"];

test("o menu leva a todas as áreas", async ({ page }) => {
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  page.on("console", (m) => m.type() === "error" && erros.push(m.text()));
  await page.goto("/");
  const menu = page.getByRole("navigation", { name: "Principal" }).filter({ visible: true });
  for (const area of AREAS) {
    await menu.getByRole("link", { name: area }).click();
    await expect(page.getByRole("heading", { level: 1, name: area })).toBeVisible();
    await expect(page).toHaveTitle(`${area} · Beevest`);
  }
  await menu.getByRole("link", { name: "Início" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Seu patrimônio" })).toBeVisible();
  expect(erros).toEqual([]);
});

test("os favos do início abrem as áreas", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("main").getByRole("link", { name: "Mercado" }).click();
  await expect(page).toHaveURL("/mercado");
  // Perto da borda de baixo, onde a caixa de um favo vazio passa por cima.
  await page.goto("/");
  const favo = page.getByRole("main").getByRole("link", { name: "Planejar" });
  const [x, y] = await favo.evaluate((e: HTMLElement) => [e.offsetWidth * 0.7, e.offsetHeight * 0.85]);
  await favo.click({ position: { x, y } });
  await expect(page).toHaveURL("/planejar");
});

test("no celular, a colmeia de cada área cabe inteira acima das abas, sem rolar", async ({ page }) => {
  for (const [width, height] of [[412, 839], [390, 664], [360, 640]]) {
    await page.setViewportSize({ width, height });
    for (const [area, funcoes] of [["carteira", 9], ["mercado", 8], ["planejar", 4], ["beeai", 10]] as const) {
      await page.goto(`/${area}`);
      await expect(page.locator(".funcao h3")).toHaveCount(funcoes);
      const abas = (await page.getByRole("navigation", { name: "Principal" }).filter({ visible: true }).boundingBox())!.y;
      const fim = await page.locator(".funcao:not(.vazio)").evaluateAll((favos) => Math.max(...(favos as HTMLElement[]).map((f) => f.offsetTop + f.offsetHeight + f.offsetParent!.getBoundingClientRect().top)));
      expect(fim, `${area} em ${width}x${height}`).toBeLessThanOrEqual(abas);
    }
  }
});

test("no celular, os filtros aparecem todos, sem cortar nenhum na borda", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await comConta(page);
  await page.goto("/mercado/mapa?tipo=cripto");
  const linha = page.locator(".painel-mel .fichas"), escolhida = linha.locator(".ficha:has(:checked)");
  await expect(escolhida).toHaveText("Cripto");
  for (const ficha of await linha.locator(".ficha").all()) await expect(ficha).toBeInViewport({ ratio: 1 });
  expect((await linha.boundingBox())!.height).toBeLessThan(110); // duas linhas, no máximo
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test("a tela troca com animação, volta ao topo e a barra marca a escolhida em âmbar", async ({ page }) => {
  await page.goto("/carteira");
  await expect(page.locator(".escolhida").filter({ visible: true })).toBeVisible();
  const barra = page.getByRole("navigation", { name: "Principal" }).filter({ visible: true }), marca = barra.locator(".escolhida");
  /** O recorte fica exatamente em volta do link da página aberta. */
  const naEscolhida = () => marca.evaluate((e) => {
    const [, direita, , esquerda] = getComputedStyle(e).clipPath.match(/[\d.]+(?=px)/g)!.map(Number), b = e.getBoundingClientRect(), a = e.parentElement!.querySelector("[aria-current]")!.getBoundingClientRect();
    return Math.abs(b.left + esquerda - a.left) < 1.5 && Math.abs(b.right - direita - a.right) < 1.5;
  });
  // A letra do site muda a largura dos nomes: cinco quadros depois a marca já acompanhou, e um deslize ainda estaria no meio.
  await page.evaluate(async () => { await document.fonts.ready; for (let i = 0; i < 5; i++) await new Promise(requestAnimationFrame); });
  expect(await naEscolhida(), "já abre no lugar, sem deslizar").toBe(true);
  await expect(marca).toHaveCSS("color", "rgb(255, 163, 0)");
  await page.evaluate(() => scrollTo(0, 400));
  const meio = page.waitForFunction(() => { const tela = document.querySelector("main"); return !!tela && Number(getComputedStyle(tela).opacity) < 1; }); // confere a cada quadro: em troca seca, nunca acontece
  await barra.getByRole("link", { name: "BeeAI" }).click();
  expect(await naEscolhida(), "desliza, não pula").toBe(false);
  await meio;
  await expect(page.getByRole("heading", { level: 1, name: "BeeAI" })).toBeVisible();
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await expect.poll(naEscolhida).toBe(true);
  await expect(page.getByRole("main")).toHaveCSS("opacity", "1");
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: "Carteira" })).toBeVisible();
  await expect.poll(naEscolhida).toBe(true);
});

test("o modo privacidade tira o valor da página e continua depois de recarregar", async ({ page }) => {
  await page.goto("/");
  const main = page.getByRole("main"), olho = page.getByRole("button", { name: "Esconder valores" });
  await expect(main).toContainText(/R\$\s0,00/);
  await olho.click();
  await expect(olho).toHaveAttribute("aria-pressed", "true");
  await expect(main).not.toContainText("0,00");
  await page.reload();
  await expect(main).toContainText("valor oculto");
  await expect(main).not.toContainText("0,00");
  await olho.click();
  await expect(main).toContainText(/R\$\s0,00/);
});

for (const [sistema, outro, opcao] of [["dark", "light", "Modo claro"], ["light", "dark", "Modo escuro"]] as const)
  test(`o tema começa como o do aparelho (${sistema}) e a troca fica guardada`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: sistema });
    await page.goto("/");
    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-theme", sistema);
    await page.getByRole("button", { name: "Opções" }).click();
    await page.getByRole("menuitem", { name: opcao }).click();
    await expect(html).toHaveAttribute("data-theme", outro);
    await page.reload();
    await expect(html).toHaveAttribute("data-theme", outro);
  });

for (const para of ["/", "/carteira", "/mercado", "/planejar", "/beeai", "/conta"])
  test(`${para} cabe na largura do aparelho`, async ({ page }) => {
    await page.goto(para);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    for (const largura of [page.viewportSize()!.width, 768, 320]) {
      await page.setViewportSize({ width: largura, height: 800 });
      // Nem a página rola para o lado, nem um texto sai do lugar dele.
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${largura}px`).toBeLessThanOrEqual(0);
      expect(await page.locator(".favo > span:not(.abelha), main :is(h1, h2, h3, p):not(.sr-only)").evaluateAll((es) => es.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent)), `${largura}px`).toEqual([]);
      const menu = page.getByRole("navigation", { name: "Principal" }).filter({ visible: true }).getByRole("link");
      expect(await menu.evaluateAll((es) => es.filter((e) => e.getBoundingClientRect().left < 0 || e.getBoundingClientRect().right > innerWidth).length), `menu em ${largura}px`).toBe(0);
    }
  });

test("dá para instalar e abrir sem internet", async ({ page, context, request }) => {
  const manifesto = await (await request.get("/manifest.webmanifest")).json();
  for (const { src } of [...manifesto.icons, { src: "/favicon.svg" }, { src: "/marca/icone-180.png" }]) {
    const r = await request.get(src);
    expect(r.headers()["content-type"], src).toMatch(/^image\//);
  }
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  expect(await page.evaluate(async () => (await (await caches.open("beevest-1")).keys()).some((r) => r.url.endsWith(".woff2"))), "a letra do site fica guardada").toBe(true);
  await context.setOffline(true);
  await page.goto("/carteira");
  await expect(page.getByRole("heading", { level: 1, name: "Carteira" })).toBeVisible();
});

test("sem convite do navegador, o menu explica como instalar", async ({ page }) => {
  await page.addInitScript(() => addEventListener("beforeinstallprompt", (e) => e.stopImmediatePropagation()));
  await page.goto("/");
  await page.getByRole("button", { name: "Opções" }).click();
  await page.getByRole("menuitem", { name: "Instalar o app" }).click();
  const janela = page.getByRole("dialog", { name: "Instalar o app" });
  await expect(janela).toBeVisible();
  await janela.getByRole("button", { name: "Entendi" }).click();
  await expect(janela).toBeHidden();
});

test("a logo se monta antes do programa e não muda de lugar nem recomeça", async ({ page }) => {
  let libera = () => {};
  const espera = new Promise<void>((ok) => (libera = ok));
  await page.route("**/assets/*.js", async (rota) => (await espera, rota.continue()));
  await page.goto("/", { waitUntil: "commit" });
  const logo = page.locator("#app .logo");
  await expect(logo).toBeVisible();
  await page.addStyleTag({ content: ".abelha .voo { animation-duration: 60s }" }); // não termina no meio do teste, por mais lenta que esteja a máquina
  const quando = () => logo.locator(".voo").evaluate((e) => e.getAnimations()[0]?.startTime ?? null);
  await expect.poll(quando).not.toBeNull(); // o estilo já chegou: antes dele, a medida não vale
  const antes = await logo.boundingBox();
  const inicio = await quando();
  await expect.poll(() => logo.locator(".fundo").evaluate((e) => e.getAnimations().length)).toBe(0); // o programa chega com a montagem pela metade
  libera();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await quando()).toBe(inicio);
  expect(await page.getByRole("link", { name: "Beevest, início" }).locator(".logo").boundingBox()).toEqual(antes);
});

test("em celular lento a logo também não recomeça quando o programa chega", async ({ page }) => {
  await (await page.context().newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: 6 });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const [comeco, pintou] = await page.evaluate(() => [Number(document.querySelector(".logo .vest")!.getAnimations()[0]?.startTime ?? 0), performance.getEntriesByName("first-contentful-paint")[0].startTime]);
  expect(comeco).toBeLessThanOrEqual(pintou + 50);
});

for (const para of ["/", "/carteira", "/mercado", "/planejar", "/beeai", "/conta", "/conta Cadastre-se", "/conta Esqueci a senha", "/conta?aviso=excluida", "/conta sem internet"]) test(`em qualquer janela, o texto dos favos de ${para} não sai do desenho`, async ({ page }) => {
  const [endereco] = para.split(" "), passo = para.slice(endereco.length + 1), semInternet = passo === "sem internet";
  if (semInternet) await page.route("**/api/conta", (rota) => rota.abort());
  for (const [width, height] of JANELAS) {
    await page.setViewportSize({ width, height });
    await page.goto(endereco);
    await expect(semInternet ? page.getByRole("alert") : endereco.startsWith("/conta") ? page.getByLabel("Seu e-mail") : page.getByRole("heading", { level: 1 })).toBeVisible();
    if (passo && !semInternet) await page.getByRole("button", { name: passo }).click();
    const fora = await foraDosFavos(page);
    expect(fora, `${width}x${height}`).toEqual([]);
    expect(await page.locator(".favo .forma").filter({ visible: true }).evaluateAll((es) => { const l = (es as SVGSVGElement[]).map((e) => (100 * e.clientWidth) / e.viewBox.baseVal.width); return Math.max(...l) - Math.min(...l); }), `favos do mesmo tamanho em ${width}x${height}`).toBeLessThan(2);
  }
});

test("voltar leva para a página de onde a pessoa veio, como ela a deixou", async ({ page }) => {
  await comConta(page);
  await page.goto("/mercado");
  await page.getByRole("main").getByRole("link", { name: "Mapa de calor" }).filter({ visible: true }).click();
  await page.getByText("FIIs", { exact: true }).click();
  await page.getByText("12 meses", { exact: true }).click();
  await expect(page).toHaveURL("/mercado/mapa?tipo=fii&prazo=ano");
  const volta = (nome: string) => page.locator("main .painel-mel").getByRole("link", { name: nome, exact: true });
  await page.getByText("Ações", { exact: true }).click();
  await page.getByText("Dia", { exact: true }).click();
  await page.locator(".calor").getByRole("link", { name: /BBAS3/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "BBAS3" })).toBeVisible();
  // Trocar de página e voltar duas vezes não prende ninguém num vaivém.
  await page.getByRole("link", { name: "Comparar" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Comparador" })).toBeVisible();
  await page.reload(); // o caminho sobrevive a recarregar
  await volta("BBAS3").click();
  await expect(page.getByRole("heading", { level: 1, name: "BBAS3" })).toBeVisible();
  await volta("Mapa de calor").dblclick(); // o toque duplo volta uma vez só
  await expect(page).toHaveURL("/mercado/mapa?tipo=acao&prazo=dia");
  await expect(page.locator(".calor li")).toHaveText(["BBAS3+4,2%"]);
  await volta("Mercado").click();
  await expect(page).toHaveURL("/mercado");
  // Quem chega por um link de fora volta para a área.
  await page.evaluate(() => sessionStorage.clear());
  await page.goto("/mercado/ativo/PETR4");
  await volta("Mercado").click();
  await expect(page).toHaveURL("/mercado");
});

test("quem volta encontra a página na altura em que a deixou, e quem chega, no topo", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 500 });
  await comConta(page);
  await page.goto("/mercado/cotacoes?ordem=nome");
  const link = page.locator(".cotacoes").getByRole("link", { name: /PETR4/ });
  await link.scrollIntoViewIfNeeded();
  await page.evaluate(() => scrollBy(0, 120));
  const y = await page.evaluate(() => scrollY);
  expect(y).toBeGreaterThan(100);
  await link.evaluate((a: HTMLElement) => a.click()); // sem o Playwright rolar a página antes
  await expect(page.getByRole("heading", { level: 1, name: "PETR4" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: "Cotações" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(y);
  await expect(page.getByRole("combobox", { name: "Ordem" })).toHaveText("Ordem alfabética");
});

test("no celular, o Início fica no centro da barra", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  const barra = page.getByRole("navigation", { name: "Principal" }).filter({ visible: true });
  await expect(barra.getByRole("link")).toHaveText(["Carteira", "Mercado", "Início", "Planejar", "BeeAI"]);
  const inicio = (await barra.getByRole("link", { name: "Início" }).boundingBox())!;
  expect(Math.abs(inicio.x + inicio.width / 2 - 195)).toBeLessThan(1.5);
});
