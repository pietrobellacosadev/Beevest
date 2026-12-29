import { randomUUID } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";

const novoEmail = () => `${randomUUID()}@exemplo.com`;
async function entra(page: Page, email: string, nome = "Zoé Araújo", botao = "Continuar", numero = "") {
  await page.goto("/conta");
  await page.getByRole("link", { name: "Continuar com o Google" }).click();
  await page.getByLabel("Nome").fill(nome);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Número da conta").fill(numero);
  await page.getByRole("button", { name: botao }).click();
}
async function codigoDe(page: Page, email: string) {
  let carta: { subject: string; html: string } | null = null;
  await expect.poll(async () => (carta = await (await page.request.get(`http://localhost:4179/emails?para=${encodeURIComponent(email)}`)).json())).not.toBeNull();
  return /^\d{6}/.exec(carta!.subject)![0];
}
async function pedeCodigo(page: Page, email: string) {
  await page.goto("/conta");
  await page.getByLabel("Seu e-mail").fill(email);
  await page.getByRole("button", { name: "Continuar com o e-mail" }).click();
}
async function entraPorEmail(page: Page, email: string) {
  await pedeCodigo(page, email);
  await page.getByLabel("Código").fill(await codigoDe(page, email));
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(page.getByRole("button", { name: "Sair deste aparelho" })).toBeVisible();
}
const excluir = async (page: Page) => {
  await page.getByRole("button", { name: "Excluir a conta" }).click();
  await page.getByRole("dialog", { name: "Excluir sua conta?" }).getByRole("button", { name: "Excluir a conta" }).click();
};

test("entra com o Google, continua dentro ao recarregar e sai de verdade", async ({ page, context }) => {
  const email = novoEmail();
  await page.goto("/");
  await page.getByRole("button", { name: "Conta e opções" }).click();
  await page.getByRole("menuitem", { name: "Entrar ou criar conta" }).click();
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
  await expect(page.getByRole("link", { name: "Continuar com o Google" })).toBeVisible();
  expect(await context.cookies()).toEqual([]);
  await context.addCookies([sessao]); // quem tivesse copiado o acesso também fica de fora
  await page.reload();
  await expect(page.getByRole("link", { name: "Continuar com o Google" })).toBeVisible();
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
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await outro.reload();
  await expect(outro.getByRole("link", { name: "Continuar com o Google" })).toBeVisible();
  await outro.context().close();
});

test("quem desiste no Google volta com um aviso e continua fora", async ({ page }) => {
  await entra(page, novoEmail(), "Zoé", "Cancelar");
  await expect(page.getByRole("alert")).toContainText("Você saiu da página do Google");
  await expect(page.getByRole("link", { name: "Continuar com o Google" })).toBeVisible();
});

test("uma volta que não combina com o pedido não entra", async ({ page, context }) => {
  await entra(page, novoEmail(), "Zoé", "Identificação de outro pedido");
  await expect(page.getByRole("alert")).toContainText("Não deu para confirmar");
  await page.goto("/api/google/volta?code=qualquer&state=inventado");
  await expect(page.getByRole("alert")).toContainText("Não deu para confirmar");
  expect(await context.cookies()).toEqual([]);
});

test("cria a conta com um código no e-mail, que vale uma vez e só neste navegador", async ({ page, browser, context }) => {
  const email = novoEmail();
  await pedeCodigo(page, ` ${email.toUpperCase()} `.trim());
  const codigo = await codigoDe(page, email), errado = codigo === "000000" ? "111111" : "000000";
  await page.getByLabel("Código").fill(errado);
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Código errado");
  await expect(page.getByLabel("Código")).toBeFocused();
  await expect(page.getByLabel("Código")).toHaveValue("");
  await page.reload(); // o celular pode recarregar a página enquanto a pessoa busca o código

  const outro = await browser.newContext();
  expect((await outro.request.post("/api/entrar", { data: { codigo } })).status(), "o código sozinho não serve em outro navegador").toBe(400);
  await outro.close();

  const pedido = (await context.cookies()).find((b) => b.name === "__Host-pedido")!;
  expect(pedido).toMatchObject({ httpOnly: true, secure: true, sameSite: "Lax" });
  await page.getByLabel("Código").fill(` ${codigo.slice(0, 3)} ${codigo.slice(3)} `); // colado com espaços
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(page.getByRole("main")).toContainText(email);
  expect((await context.cookies()).map((b) => b.name)).toEqual(["__Host-sessao"]);
  await context.addCookies([pedido]);
  expect((await page.request.post("/api/entrar", { data: { codigo } })).status(), "o código já usado").toBe(400);
});

test("depois de 5 erros o código certo também não entra, e o sexto pedido em uma hora é recusado", async ({ page }) => {
  const email = novoEmail();
  await pedeCodigo(page, email);
  const codigo = await codigoDe(page, email);
  await expect(page.getByLabel("Código")).toBeVisible(); // o e-mail pode chegar antes do cookie, e sem ele os erros não contariam
  for (let i = 0; i < 5; i++) expect(await (await page.request.post("/api/entrar", { data: { codigo: "errado" } })).json()).toEqual({ erro: "Código errado. Confira no e-mail." });
  await page.getByLabel("Código").fill(codigo);
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Este código venceu");
  const pedidos = await Promise.all(Array.from({ length: 6 }, () => page.request.post("/api/codigo", { data: { email } })));
  expect(pedidos.map((r) => r.status()).sort()).toEqual([200, 200, 200, 200, 429, 429]);
});

test("e-mail torto ou que não saiu avisa e não gasta pedido", async ({ page }) => {
  for (const email of ["", "sem-arroba", "a@b", "a@b.com,c@d.com", "Nome <a@b.com>"]) expect((await page.request.post("/api/codigo", { data: { email } })).status(), email).toBe(400);
  const email = `recusado-${novoEmail()}`;
  for (let i = 0; i < 6; i++) expect((await page.request.post("/api/codigo", { data: { email } })).status()).toBe(503);
  await pedeCodigo(page, email);
  await expect(page.getByRole("alert")).toContainText("Não deu para enviar");
});

test("o mesmo Gmail pelo código e pelo Google abre a mesma conta", async ({ page }) => {
  const email = `${randomUUID()}@gmail.com`, numero = randomUUID();
  await entraPorEmail(page, email);
  await page.getByRole("button", { name: "Sair deste aparelho" }).click();
  await entra(page, email, "Zoé Araújo", "Continuar", numero);
  await expect(page.getByRole("main")).toContainText("Zoé Araújo");
  // De outra conta do Google com o mesmo e-mail, não abre.
  await page.getByRole("button", { name: "Sair deste aparelho" }).click();
  await entra(page, email, "Intrusa", "Continuar", randomUUID());
  await expect(page.getByRole("alert")).toContainText("Já existe uma conta com esse e-mail");
});

test("e-mail que o Google não garante não abre uma conta que já existe", async ({ page }) => {
  const email = novoEmail();
  await entraPorEmail(page, email);
  await page.getByRole("button", { name: "Sair deste aparelho" }).click();
  await entra(page, email);
  await expect(page.getByRole("alert")).toContainText("Já existe uma conta com esse e-mail");
  await entra(page, novoEmail(), "Zoé", "E-mail não confirmado");
  await expect(page.getByRole("alert")).toContainText("Não deu para confirmar");
});

test("uma aba antiga não diz que excluiu nem apaga a conta de outra pessoa", async ({ page, context }) => {
  const [ana, bia] = [novoEmail(), novoEmail()], antiga = await context.newPage();
  await entraPorEmail(page, ana);
  await antiga.goto("/conta");
  await expect(antiga.getByRole("main")).toContainText(ana);
  await page.getByRole("button", { name: "Sair deste aparelho" }).click();
  await excluir(antiga);
  await expect(antiga.getByRole("alert")).toContainText("Nada foi apagado");
  await expect(antiga.getByRole("dialog")).toBeHidden();
  await entraPorEmail(page, bia);
  await excluir(antiga);
  await expect(antiga.getByRole("alert")).toContainText("Nada foi apagado");
  await page.reload();
  await expect(page.getByRole("main")).toContainText(bia);
});

test("quem prova o e-mail pelo código solta o Google e os acessos de quem criou a conta antes", async ({ page, browser }) => {
  const email = novoEmail(), antigo = await (await browser.newContext()).newPage();
  await entra(antigo, email, "Dono Antigo");
  await expect(antigo.getByRole("main")).toContainText("Dono Antigo");
  await entraPorEmail(page, email);
  await expect(page.getByRole("main")).not.toContainText("Dono Antigo");
  await antigo.reload();
  await expect(antigo.getByRole("link", { name: "Continuar com o Google" })).toBeVisible();
  await entra(antigo, email, "Dono Antigo");
  await expect(antigo.getByRole("alert")).toContainText("Já existe uma conta com esse e-mail");
  await antigo.context().close();
});

test("outro site não consegue sair nem excluir em nome da pessoa", async ({ page }) => {
  const email = novoEmail();
  await entra(page, email);
  await expect(page.getByRole("main")).toContainText(email);
  for (const [metodo, caminho] of [["DELETE", "/api/conta"], ["POST", "/api/sair"], ["POST", "/api/entrar"], ["POST", "/api/codigo"]]) {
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
