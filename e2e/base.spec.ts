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

for (const para of ["/", "/carteira", "/mercado", "/planejar", "/beeai"])
  test(`${para} cabe na largura do aparelho`, async ({ page }) => {
    await page.goto(para);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    for (const largura of [page.viewportSize()!.width, 768, 320]) {
      await page.setViewportSize({ width: largura, height: 800 });
      // Nem a página rola para o lado, nem o texto de um favo sai dele.
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${largura}px`).toBeLessThanOrEqual(0);
      expect(await page.locator(".favo > span").evaluateAll((es) => es.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent)), `${largura}px`).toEqual([]);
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

test("a logo aparece antes do programa e não muda de lugar", async ({ page }) => {
  let libera = () => {};
  const espera = new Promise<void>((ok) => (libera = ok));
  await page.route("**/assets/*.js", async (rota) => (await espera, rota.continue()));
  await page.goto("/", { waitUntil: "commit" });
  const logo = page.locator("#app svg").first();
  await expect(logo).toBeVisible();
  const antes = await logo.boundingBox();
  libera();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await page.getByRole("link", { name: "Beevest, início" }).locator("svg").boundingBox()).toEqual(antes);
});
