import { randomUUID } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";

const novoEmail = () => `${randomUUID()}@exemplo.com`;
async function entra(page: Page, email: string, nome = "Zoé Araújo", botao = "Continuar") {
  await page.goto("/conta");
  await page.getByRole("link", { name: "Entrar com o Google" }).click();
  await page.getByLabel("Nome").fill(nome);
  await page.getByLabel("E-mail").fill(email);
  await page.getByRole("button", { name: botao }).click();
}
const excluir = async (page: Page) => {
  await page.getByRole("button", { name: "Excluir a conta" }).click();
  await page.getByRole("dialog", { name: "Excluir sua conta?" }).getByRole("button", { name: "Excluir a conta" }).click();
};

test("entra com o Google, continua dentro ao recarregar e sai de verdade", async ({ page, context }) => {
  const email = novoEmail();
  await page.goto("/");
  await page.getByRole("button", { name: "Conta e opções" }).click();
  await page.getByRole("menuitem", { name: "Entrar" }).click();
  await expect(page).toHaveTitle("Minha conta · Beevest");
  await entra(page, email);
  await expect(page).toHaveURL("/conta");
  await expect(page.getByRole("main")).toContainText("Zoé Araújo");
  await expect(page.getByRole("main")).toContainText(email);
  await page.reload();
  await expect(page.getByRole("main")).toContainText(email);

  const biscoitos = await context.cookies(), sessao = biscoitos.find((b) => b.name === "__Host-sessao")!;
  expect(sessao).toMatchObject({ httpOnly: true, secure: true, sameSite: "Lax" });
  expect(biscoitos.map((b) => b.name)).toEqual(["__Host-sessao"]); // o do pedido ao Google já foi embora

  await page.getByRole("button", { name: "Sair deste aparelho" }).click();
  await expect(page.getByRole("link", { name: "Entrar com o Google" })).toBeVisible();
  expect(await context.cookies()).toEqual([]);
  await context.addCookies([sessao]); // quem tivesse copiado o acesso também fica de fora
  await page.reload();
  await expect(page.getByRole("link", { name: "Entrar com o Google" })).toBeVisible();
});

test("excluir apaga a conta em todos os aparelhos", async ({ page, browser }) => {
  const email = novoEmail(), outro = await (await browser.newContext()).newPage();
  await entra(page, email);
  await entra(outro, email);
  await expect(outro.getByRole("main")).toContainText(email);
  await page.getByRole("button", { name: "Excluir a conta" }).click();
  await page.getByRole("button", { name: "Cancelar" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByRole("main")).toContainText(email);
  await excluir(page);
  await expect(page.getByRole("alert")).toContainText("Sua conta foi excluída");
  await outro.reload();
  await expect(outro.getByRole("link", { name: "Entrar com o Google" })).toBeVisible();
  await outro.context().close();
});

test("quem desiste no Google volta com um aviso e continua fora", async ({ page }) => {
  await entra(page, novoEmail(), "Zoé", "Cancelar");
  await expect(page.getByRole("alert")).toContainText("Você saiu da página do Google");
  await expect(page.getByRole("link", { name: "Entrar com o Google" })).toBeVisible();
});

test("uma volta que não combina com o pedido não entra", async ({ page, context }) => {
  await entra(page, novoEmail(), "Zoé", "Identificação de outro pedido");
  await expect(page.getByRole("alert")).toContainText("Não deu para confirmar");
  await page.goto("/api/entrar/volta?code=qualquer&state=inventado");
  await expect(page.getByRole("alert")).toContainText("Não deu para confirmar");
  expect(await context.cookies()).toEqual([]);
});

test("outro site não consegue sair nem excluir em nome da pessoa", async ({ page }) => {
  const email = novoEmail();
  await entra(page, email);
  await expect(page.getByRole("main")).toContainText(email);
  for (const [metodo, caminho] of [["DELETE", "/api/conta"], ["POST", "/api/sair"]]) {
    const r = await page.request.fetch(caminho, { method: metodo, headers: { origin: "https://outro-site.com" } });
    expect(r.status(), caminho).toBe(403);
  }
  await page.reload();
  await expect(page.getByRole("main")).toContainText(email);
});

test("sem internet a conta avisa, nada dela fica guardado e dá para tentar de novo", async ({ page, context }) => {
  const email = novoEmail();
  await entra(page, email);
  await expect(page.getByRole("main")).toContainText(email);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect(page.getByRole("main")).toContainText(email);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("alert")).toContainText("Confira a internet");
  await context.setOffline(false);
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(page.getByRole("main")).toContainText(email);
  const guardados = await page.evaluate(async () => (await (await caches.open("beevest-1")).keys()).map((r) => new URL(r.url).pathname));
  expect(guardados.filter((g) => g.startsWith("/api/"))).toEqual([]);
});

test("nome e e-mail compridos cabem na tela", async ({ page }) => {
  await entra(page, `${"comprido".repeat(6)}${novoEmail()}`, "Maximiliana Albuquerque Cavalcanti de Vasconcelos e Bragança");
  await expect(page.getByRole("main")).toContainText("Maximiliana");
  for (const width of [page.viewportSize()!.width, 768, 320]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width}px`).toBeLessThanOrEqual(0);
    expect(await page.locator("main :is(h1, h2, h3, p)").evaluateAll((es) => es.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent)), `${width}px`).toEqual([]);
  }
});
