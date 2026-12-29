import { expect, test } from "@playwright/test";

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

test("as áreas são painéis no celular e colmeia no computador, com as mesmas funções", async ({ page }) => {
  await page.goto("/mercado");
  for (const [width, colmeia] of [[412, false], [1366, true]] as const) {
    await page.setViewportSize({ width, height: 800 });
    await expect(page.locator(".flor")).toBeVisible({ visible: colmeia });
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1); // a outra forma some também para o leitor de tela
    await expect(page.getByRole("heading", { level: 3 })).toHaveCount(8);
  }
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

for (const para of ["/", "/carteira", "/mercado", "/planejar", "/beeai", "/conta", "/conta?aviso=excluida", "/conta sem internet"]) test(`em qualquer janela, o texto dos favos de ${para} não sai do desenho`, async ({ page }) => {
  const [endereco, semInternet] = para.split(" ");
  if (semInternet) await page.route("**/api/conta", (rota) => rota.abort());
  for (const [width, height] of [[1366, 641], [1280, 585], [1024, 768], [1280, 800], [1726, 856], [1920, 1080], [768, 1024], [412, 839], [320, 640]]) {
    await page.setViewportSize({ width, height });
    await page.goto(endereco);
    await expect(semInternet ? page.getByRole("alert") : endereco.startsWith("/conta") ? page.getByLabel("Seu e-mail") : page.getByRole("heading", { level: 1 })).toBeVisible();
    // Confere cada linha de texto de ponta a ponta, em cima e embaixo: o entalhe do favo corta o meio dela.
    const fora = await page.locator(".favo:not(.vazio)").filter({ visible: true }).evaluateAll((favos) => favos.flatMap((favo) => {
      const forma = [...favo.querySelectorAll<SVGPathElement>(".forma path")].find((p) => p.checkVisibility())!, m = forma.getScreenCTM()!.inverse();
      const nos = document.createTreeWalker(favo, NodeFilter.SHOW_TEXT), ruins: string[] = [];
      while (nos.nextNode()) {
        const trecho = document.createRange();
        trecho.selectNodeContents(nos.currentNode);
        for (const r of trecho.getClientRects()) if (r.width > 1 && Array.from({ length: 22 }, (_, i) => new DOMPoint(r.left + (r.width * (i >> 1)) / 10, r.top + r.height * (i % 2 ? 0.8 : 0.2))).some((p) => !forma.isPointInFill(p.matrixTransform(m)))) ruins.push(nos.currentNode.textContent!);
      }
      return ruins;
    }));
    expect(fora, `${width}x${height}`).toEqual([]);
    expect(await page.locator(".favo .forma").filter({ visible: true }).evaluateAll((es) => { const l = (es as SVGSVGElement[]).map((e) => (100 * e.clientWidth) / e.viewBox.baseVal.width); return Math.max(...l) - Math.min(...l); }), `favos do mesmo tamanho em ${width}x${height}`).toBeLessThan(2);
  }
});
