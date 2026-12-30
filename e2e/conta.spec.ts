import { randomUUID } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";
import { entra, novoEmail, sobra } from "./entra.ts";
import { foraDosFavos, JANELAS } from "./favos.ts";

async function codigoDe(page: Page, email: string) {
  let carta: { subject: string; html: string } | null = null;
  await expect.poll(async () => (carta = await (await page.request.get(`http://localhost:4179/emails?para=${encodeURIComponent(email)}`)).json())).not.toBeNull();
  return /^\d{6}/.exec(carta!.subject)![0];
}
const SENHA = "favo de mel 7", EMBARALHADA = "a".repeat(64);
const senhaDe = (page: Page) => page.getByRole("textbox", { name: /^(Senha|Crie uma senha)/ });
async function cadastra(page: Page, email: string, nome = "Bia Ramos") {
  await page.goto("/conta");
  await page.getByRole("button", { name: "Cadastre-se" }).click();
  await page.getByLabel("Nome").fill(nome);
  await page.getByLabel("Seu e-mail").fill(email);
  await senhaDe(page).fill(SENHA);
  await page.getByRole("button", { name: "Criar conta" }).click();
}
async function comSenha(page: Page, email: string, senha = SENHA) {
  await page.goto("/conta");
  await page.getByLabel("Seu e-mail").fill(email);
  await senhaDe(page).fill(senha);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
}
/** A caixa de entrada guarda só a última carta: `antes` é o código que já estava lá. */
async function confirma(page: Page, email: string, antes?: string) {
  await expect(page.getByLabel("Código")).toBeVisible();
  const codigo = await codigoDe(page, email);
  expect(codigo).not.toBe(antes);
  await page.getByLabel("Código").fill(codigo);
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(page.getByRole("button", { name: "Sair deste aparelho" })).toBeVisible();
  return codigo;
}
const criaConta = async (page: Page, email: string) => (await cadastra(page, email), confirma(page, email));
async function sai(page: Page) {
  await page.getByRole("button", { name: "Sair deste aparelho" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Entrar" })).toBeVisible();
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
  await cadastra(page, email.toUpperCase());
  await expect(page.getByLabel("Código")).toBeVisible();
  await page.getByRole("button", { name: "Enviar outro" }).click(); // o pedido novo leva junto o nome e a senha
  await expect(page.getByRole("alert")).toContainText("Enviamos outro código");
  const codigo = await codigoDe(page, email), errado = codigo === "000000" ? "111111" : "000000";
  await page.getByLabel("Código").fill(errado);
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Código errado");
  await expect(page.getByLabel("Código")).toBeFocused();
  await expect(page.getByLabel("Código")).toHaveValue("");
  await page.reload(); // o celular pode recarregar a página enquanto a pessoa busca o código
  await expect(page.getByLabel("Código")).toBeVisible();

  const outro = await browser.newContext();
  expect((await outro.request.post("/api/entrar", { data: { codigo } })).status(), "o código sozinho não serve em outro navegador").toBe(400);
  await outro.close();

  const pedido = (await context.cookies()).find((b) => b.name === "__Host-pedido")!;
  expect(pedido).toMatchObject({ httpOnly: true, secure: true, sameSite: "Lax" });
  expect(pedido.expires, "dá para pedir outro depois que o código vence").toBeGreaterThan(Date.now() / 1000 + 3000);
  await page.getByLabel("Código").fill(` ${codigo.slice(0, 3)} ${codigo.slice(3)} `); // colado com espaços
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(page.getByRole("main")).toContainText("Bia Ramos");
  await expect(page.getByRole("main")).toContainText(email);
  expect((await context.cookies()).map((b) => b.name)).toEqual(["__Host-sessao"]);
  await context.addCookies([pedido]);
  expect((await page.request.post("/api/entrar", { data: { codigo } })).status(), "o código já usado").toBe(400);
});

test("entra com a senha e o código, e nenhum dos dois sozinho serve", async ({ page, context }) => {
  const email = novoEmail(), enviados: string[] = [];
  page.on("request", (r) => r.method() === "POST" && enviados.push(r.postData() ?? ""));
  const primeiro = await criaConta(page, email);
  await sai(page);
  await comSenha(page, email, "senha errada");
  await expect(page.getByRole("alert")).toContainText("E-mail ou senha errados");
  expect(await codigoDe(page, email), "senha errada não manda código").toBe(primeiro);
  await comSenha(page, novoEmail());
  await expect(page.getByRole("alert"), "não conta se o e-mail tem conta").toContainText("E-mail ou senha errados");
  await comSenha(page, email);
  await expect(page.getByLabel("Código")).toBeVisible();
  expect((await context.cookies()).map((b) => b.name), "só a senha não abre a conta").toEqual(["__Host-pedido"]);
  const segundo = await codigoDe(page, email);
  await page.getByRole("button", { name: "Enviar outro" }).click();
  await expect(page.getByRole("alert")).toContainText("Enviamos outro código");
  await confirma(page, email, segundo);
  await expect(page.getByRole("main")).toContainText("Bia Ramos");
  expect(enviados.join(), "a senha nunca sai do aparelho").not.toContain(SENHA);
});

test("trocar o e-mail depois de recarregar volta para o cadastro, e trocar a senha não cria conta", async ({ page }) => {
  await cadastra(page, novoEmail());
  await expect(page.getByLabel("Código")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Trocar o e-mail" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Crie sua conta" })).toBeVisible();
  await page.getByRole("button", { name: "Entre", exact: true }).click();
  await page.getByRole("button", { name: "Esqueci a senha" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Crie outra senha" })).toBeFocused();
  const email = novoEmail();
  await page.getByLabel("Seu e-mail").fill(email);
  await senhaDe(page).fill(SENHA);
  await page.getByRole("button", { name: "Trocar a senha" }).click();
  await page.getByLabel("Código").fill(await codigoDe(page, email));
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Não há conta com este e-mail");
});

test("quem sai da tela enquanto o código é pedido não é puxado de volta", async ({ page }) => {
  let libera = () => {};
  const espera = new Promise<void>((ok) => (libera = ok));
  await page.route("**/api/codigo", async (rota) => (await espera, rota.continue()));
  await cadastra(page, novoEmail());
  await page.getByRole("navigation", { name: "Principal" }).filter({ visible: true }).getByRole("link", { name: "Carteira" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Carteira" })).toBeVisible();
  const resposta = page.waitForResponse("**/api/codigo");
  libera();
  await resposta;
  await page.waitForTimeout(500);
  await expect(page).toHaveURL("/carteira");
});

test("o Google de um e-mail que já é de outra conta não apaga a senha", async ({ page }) => {
  const [antigo, novo] = [`${randomUUID()}@gmail.com`, novoEmail()], numero = randomUUID();
  await criaConta(page, novo);
  await sai(page);
  await criaConta(page, antigo);
  await sai(page);
  await entra(page, antigo, "Ana", "Continuar", numero);
  await sai(page);
  await entra(page, novo, "Ana", "Continuar", numero); // o e-mail mudou lá no Google
  await expect(page.getByRole("main")).toContainText(antigo);
  await sai(page);
  await comSenha(page, antigo);
  await expect(page.getByLabel("Código")).toBeVisible();
});

test("quem esquece a senha cria outra, que encerra os acessos e a senha antiga", async ({ page, browser }) => {
  const email = novoEmail(), outro = await (await browser.newContext()).newPage(), nova = "colmeia nova 9";
  await criaConta(outro, email);
  await page.goto("/conta");
  await page.getByRole("button", { name: "Esqueci a senha" }).click();
  await page.getByLabel("Seu e-mail").fill(email);
  await senhaDe(page).fill(nova);
  const antes = await codigoDe(page, email);
  await page.getByRole("button", { name: "Trocar a senha" }).click();
  await expect(page.getByLabel("Código")).toBeVisible();
  await outro.reload();
  await expect(outro.getByRole("main"), "sem o código, nada muda").toContainText(email);
  await confirma(page, email, antes);
  await expect(page.getByRole("main")).toContainText("Bia Ramos");
  await outro.reload();
  await expect(outro.getByRole("heading", { name: "Entrar" })).toBeVisible();
  await comSenha(outro, email);
  await expect(outro.getByRole("alert")).toContainText("E-mail ou senha errados");
  await comSenha(outro, email, nova);
  await expect(outro.getByLabel("Código")).toBeVisible();
  await outro.context().close();
});

test("a foto escolhida vale no lugar da do Google e fica pequena", async ({ page }) => {
  const email = novoEmail(), numero = randomUUID();
  await entra(page, email, "Zoé", "Continuar", numero);
  const foto = page.getByRole("main").locator("img.retrato"), escolhe = page.locator("input[type=file]");
  await expect(foto).toHaveAttribute("src", /^data:image\/svg/); // a do Google de mentira
  await escolhe.setInputFiles({ name: "nota.png", mimeType: "image/png", buffer: Buffer.from("isto não é uma foto") });
  await expect(page.getByRole("alert")).toContainText("Não deu para abrir essa foto");
  const janela = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Trocar a foto" }).click();
  await (await janela).setFiles("public/marca/icone-512.png");
  await expect(foto).toHaveAttribute("src", /^data:image\/jpeg;base64,/);
  await expect(page.getByRole("button", { name: "Conta e opções" }).locator("img")).toHaveAttribute("src", /^data:image\/jpeg/);
  expect(await foto.evaluate((e: HTMLImageElement) => [e.naturalWidth, e.naturalHeight, e.src.length < 100_000])).toEqual([256, 256, true]);
  await sai(page);
  await entra(page, email, "Zoé", "Continuar", numero); // entrar de novo pelo Google não apaga a escolhida
  await expect(foto).toHaveAttribute("src", /^data:image\/jpeg/);
  for (const ruim of ["https://outro-site.com/a.jpg", "data:image/svg+xml,<svg/>", `data:image/jpeg;base64,/9j/${"A".repeat(100_000)}`]) expect((await page.request.put("/api/foto", { data: { email, foto: ruim } })).status()).toBe(400);
  expect((await page.request.put("/api/foto", { data: { email: novoEmail(), foto: "data:image/jpeg;base64,/9j/AAAA" } })).status(), "outra conta aberta nesta tela").toBe(409);
});

test("depois de 5 erros o código certo também não entra, e o sexto pedido em uma hora é recusado", async ({ page }) => {
  const email = novoEmail();
  await cadastra(page, email);
  const codigo = await codigoDe(page, email);
  await expect(page.getByLabel("Código")).toBeVisible(); // o e-mail pode chegar antes do cookie, e sem ele os erros não contariam
  for (let i = 0; i < 5; i++) expect(await (await page.request.post("/api/entrar", { data: { codigo: "errado" } })).json()).toEqual({ erro: "Código errado. Confira no e-mail." });
  await page.getByLabel("Código").fill(codigo);
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Este código venceu");
  const pedidos = await Promise.all(Array.from({ length: 6 }, () => page.request.post("/api/codigo", { data: { email, senha: EMBARALHADA, nova: true } })));
  expect(pedidos.map((r) => r.status()).sort()).toEqual([200, 200, 200, 200, 429, 429]);
});

test("e-mail torto ou que não saiu avisa e não gasta pedido", async ({ page }) => {
  for (const email of ["", "sem-arroba", "a@b", "a@b.com,c@d.com", "Nome <a@b.com>"]) expect((await page.request.post("/api/codigo", { data: { email, senha: EMBARALHADA, nova: true } })).status(), email).toBe(400);
  expect((await page.request.post("/api/codigo", { data: { email: novoEmail(), senha: "aberta", nova: true } })).status(), "a senha só chega embaralhada").toBe(400);
  const email = `recusado-${novoEmail()}`;
  for (let i = 0; i < 6; i++) expect((await page.request.post("/api/codigo", { data: { email, senha: EMBARALHADA, nova: true } })).status()).toBe(503);
  await cadastra(page, email);
  await expect(page.getByRole("alert")).toContainText("Não deu para enviar");
});

test("o mesmo Gmail pela senha e pelo Google abre a mesma conta", async ({ page }) => {
  const email = `${randomUUID()}@gmail.com`, numero = randomUUID();
  await criaConta(page, email);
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
  await criaConta(page, email);
  await sai(page);
  await entra(page, email);
  await expect(page.getByRole("alert")).toContainText("Já existe uma conta com esse e-mail");
  await entra(page, novoEmail(), "Zoé", "E-mail não confirmado");
  await expect(page.getByRole("alert")).toContainText("Não deu para confirmar");
});

test("uma aba antiga não diz que excluiu nem apaga a conta de outra pessoa", async ({ page, context }) => {
  const [ana, bia] = [novoEmail(), novoEmail()], antiga = await context.newPage();
  await criaConta(page, ana);
  await antiga.goto("/conta");
  await expect(antiga.getByRole("main")).toContainText(ana);
  await page.getByRole("button", { name: "Sair deste aparelho" }).click();
  await excluir(antiga);
  await expect(antiga.getByRole("alert")).toContainText("Nada foi apagado");
  await expect(antiga.getByRole("dialog")).toBeHidden();
  await criaConta(page, bia);
  await excluir(antiga);
  await expect(antiga.getByRole("alert")).toContainText("Nada foi apagado");
  await page.reload();
  await expect(page.getByRole("main")).toContainText(bia);
});

test("quem prova o e-mail pelo código solta o Google e os acessos de quem criou a conta antes", async ({ page, browser }) => {
  const email = novoEmail(), antigo = await (await browser.newContext()).newPage();
  await entra(antigo, email, "Dono Antigo");
  await expect(antigo.getByRole("main")).toContainText("Dono Antigo");
  await antigo.locator("input[type=file]").setInputFiles("public/marca/icone-512.png");
  await expect(antigo.getByRole("main").locator("img.retrato")).toHaveAttribute("src", /^data:image\/jpeg/);
  await criaConta(page, email);
  await expect(page.getByRole("main")).toContainText("Bia Ramos");
  await expect(page.getByRole("main")).not.toContainText("Dono Antigo");
  await expect(page.getByRole("main").locator("img.retrato")).toHaveCount(0);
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
  for (const [metodo, caminho] of [["DELETE", "/api/conta"], ["POST", "/api/sair"], ["POST", "/api/entrar"], ["POST", "/api/codigo"], ["POST", "/api/codigo/outro"], ["PUT", "/api/foto"]]) {
    const r = await page.request.fetch(caminho, { method: metodo, headers: { origin: "https://outro-site.com" } });
    expect(r.status(), caminho).toBe(403);
  }
  // "null" é um JSON válido: tem de ser recusado, e não derrubar o servidor.
  for (const [metodo, caminho] of [["POST", "/api/entrar"], ["PUT", "/api/foto"], ["DELETE", "/api/conta"]]) {
    const r = await page.request.fetch(caminho, { method: metodo, headers: { "content-type": "application/json" }, data: "null" });
    expect(r.status(), caminho).toBeLessThan(500);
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
  test.slow();
  await entra(page, `${"comprido".repeat(6)}${novoEmail()}`, "Maximiliana Albuquerque Cavalcanti de Vasconcelos e Bragança");
  await expect(page.getByRole("main")).toContainText("Maximiliana");
  const cabe = async (tela: string) => {
    for (const [width, height] of JANELAS) {
      await page.setViewportSize({ width, height });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${tela} em ${width}px`).toBeLessThanOrEqual(0);
      expect(await foraDosFavos(page), `${tela} em ${width}x${height}`).toEqual([]);
    }
  };
  await cabe("a conta");
  await page.locator("input[type=file]").setInputFiles({ name: "nota.png", mimeType: "image/png", buffer: Buffer.from("isto não é uma foto") });
  await expect(page.getByRole("alert")).toBeVisible();
  await cabe("o recado da foto");
  await sai(page);
  await cadastra(page, `${"comprido".repeat(3)}${novoEmail()}`);
  await expect(page.getByLabel("Código")).toBeVisible();
  await cabe("o código");
  await page.getByRole("button", { name: "Enviar outro" }).click();
  await expect(page.getByRole("alert")).toContainText("Enviamos outro código");
  await cabe("o recado do código");
});

test("a página de privacidade abre pelo menu, sem entrar, e cabe em qualquer janela", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Conta e opções" }).click();
  await page.getByRole("menuitem", { name: "Privacidade" }).click();
  await expect(page).toHaveTitle("Privacidade · Beevest");
  await expect(page.getByRole("heading", { level: 1, name: "Privacidade" })).toBeVisible();
  for (const [width, height] of JANELAS) { await page.setViewportSize({ width, height }); await expect.poll(() => sobra(page), `${width}x${height}`).toEqual([]); }
});
