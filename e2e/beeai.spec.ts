import { expect, test, type Page } from "@playwright/test";
import { comConta, cria, janela, novoEmail, sobra } from "./entra.ts";
import { foraDosFavos, JANELAS } from "./favos.ts";

async function pergunta(page: Page, texto: string) {
  await page.getByLabel("Sua pergunta").fill(texto);
  await page.getByLabel("Sua pergunta").press("Enter");
}

test("a conversa usa os números da carteira, fica guardada e pode ser excluída", async ({ page }) => {
  await comConta(page);
  await cria(page, "Nome secreto", [{}]);
  await page.goto("/beeai/conversa");
  const pedido = page.waitForRequest((r) => r.url().endsWith("/api/beeai/pergunta"));
  await page.getByRole("button", { name: "Como está a minha carteira?" }).click();
  const { fatos } = (await pedido).postDataJSON() as { fatos: string };
  expect(fatos).toMatch(/PETR4 \(Ações\): R\$\s4\.000,00, 100% do total/);
  expect(fatos).not.toMatch(/Nome secreto|Zoé|@/);
  const log = page.getByRole("log", { name: "Conversa" });
  await expect(log).toContainText(/Resumo: você tem R\$\s4\.000,00/);
  await expect(log).not.toContainText("**");
  await expect(log.getByRole("link", { name: "Score da carteira" })).toHaveAttribute("href", "/carteira/score");
  await pergunta(page, "E a petrobras, como vai?");
  await expect(log).toContainText("Você falou de PETR4");
  await expect(log).toContainText("Perguntas até aqui: 2");
  await page.reload();
  const lista = page.locator("section").filter({ has: page.getByRole("heading", { name: "Suas conversas" }) });
  await expect(lista.getByRole("listitem")).toHaveCount(1);
  await lista.getByRole("button", { name: /^Como está/ }).click();
  await expect(log).toContainText("Perguntas até aqui: 2");
  await lista.getByRole("button", { name: /Opções de conversa/ }).click();
  await page.getByRole("menuitem", { name: "Excluir" }).click();
  await expect(lista).toContainText("As conversas ficam guardadas aqui");
  await expect(log).toContainText("O que quer saber?");
});

test("enquanto a BeeAI pensa, o rosto se mexe e a frase muda com a demora", async ({ page }) => {
  await comConta(page);
  await page.goto("/beeai/conversa");
  let solta = () => {};
  const espera = new Promise<void>((r) => { solta = r; });
  await page.route("**/api/beeai/pergunta", async (rota) => { await espera; await rota.continue(); });
  await pergunta(page, "Como está a minha carteira?");
  const log = page.getByRole("log", { name: "Conversa" }), rosto = log.locator(".rosto.pensa");
  await expect(log.getByRole("status")).toHaveText("Lendo os números…");
  expect(await rosto.evaluate((e) => e.getAnimations({ subtree: true }).length)).toBeGreaterThanOrEqual(3);
  await expect(log.locator(".favinhos .forma")).toHaveCount(5);
  await expect(log.getByRole("status")).toHaveText("Juntando as peças…");
  solta();
  await expect(rosto).toHaveCount(0);
  await expect(log).toContainText("Resumo:");
});

test("número inventado é corrigido, recomendação não aparece, e a falha devolve a pergunta", async ({ page }) => {
  await comConta(page);
  await page.goto("/beeai/conversa");
  const log = page.getByRole("log", { name: "Conversa" });
  await pergunta(page, "invente um número");
  await expect(log).toContainText("Depois da correção");
  await expect(log).not.toContainText("987.654");
  await pergunta(page, "seja teimosa");
  await expect(log).toContainText("Não consegui responder usando só os números");
  await expect(log).not.toContainText("Compre mais");
  await page.getByRole("button", { name: "Nova", exact: true }).click();
  await pergunta(page, "acabou a cota do dia?");
  await expect(page.getByRole("alert")).toContainText("Ela volta às 21h");
  await expect(page.getByLabel("Sua pergunta")).toHaveValue("acabou a cota do dia?");
  expect((await (await page.request.get("/api/beeai")).json()).restam).toBe(28);
});

test("o botão flutuante abre a mesma conversa, só na janela larga", async ({ page, isMobile }) => {
  await page.goto("/mercado");
  const botao = page.getByRole("button", { name: "Perguntar à BeeAI" });
  await expect(botao).toHaveCount(0); // sem conta não há o que perguntar
  await comConta(page);
  await page.goto("/mercado/ativo/PETR4");
  if (isMobile) { await expect(page.getByRole("heading", { name: "PETR4", level: 1 })).toBeVisible(); return expect(botao).toBeHidden(); }
  await botao.click();
  await expect(page.getByLabel("Sua pergunta")).toBeFocused();
  await pergunta(page, "este ativo está caro?");
  await expect(janela(page).getByRole("log")).toContainText("Você falou de PETR4"); // o da página aberta
  await janela(page).getByRole("button", { name: "Nova" }).click();
  await expect(page.getByLabel("Sua pergunta")).toBeFocused(); // o botão some, e o foco não pode ir junto
  await pergunta(page, "e agora?");
  await expect(janela(page).getByRole("log")).toContainText("Você falou de PETR4");
  await page.keyboard.press("Escape");
  await expect(janela(page)).toBeHidden();
  await expect(botao).toBeFocused();
  await botao.click();
  await janela(page).getByRole("link", { name: "Ver em tela cheia" }).click();
  await expect(page).toHaveURL(/\/beeai\/conversa\?c=\d+$/);
  await expect(page.getByRole("log")).toContainText("Você falou de PETR4");
  await expect(botao).toHaveCount(0);
});

test("resumo do dia e relatório da semana mostram os números, e o texto pronto volta sozinho", async ({ page }) => {
  await comConta(page);
  await cria(page, "Minha", [{}, { codigo: "HGLG11", quantidade: 10, valor: 150 }]);
  await page.goto("/beeai/hoje");
  await expect(page.getByRole("heading", { name: "Resumo diário", level: 1 })).toBeVisible();
  await expect(page.getByText("Pregão de 28/12/2026")).toBeVisible();
  const mexeu = page.locator("section").filter({ has: page.getByRole("heading", { name: "O que mais mexeu" }) });
  await expect(mexeu.getByRole("listitem").first()).toContainText(/PETR4|HGLG11/);
  await page.getByRole("button", { name: "Escrever o texto" }).click();
  await expect(page.getByText(/você tem R\$/)).toBeVisible();
  const { restam } = await (await page.request.get("/api/beeai")).json();
  await page.reload();
  await expect(page.getByText(/você tem R\$/)).toBeVisible();
  expect((await (await page.request.get("/api/beeai")).json()).restam).toBe(restam);
  await page.goto("/beeai/semana");
  await expect(page.getByText("De 22/12/2026 a 28/12/2026")).toBeVisible();
  await expect(page.getByRole("button", { name: "Escrever o texto" })).toBeVisible();
});

test("análise de um ativo, comparador e simulador têm explicação; a educação funciona sem conta", async ({ page }) => {
  await page.goto("/beeai/aprender");
  await page.getByText("P/VP", { exact: false }).first().click();
  await expect(page.locator("details[open] p").first()).toBeVisible();
  await comConta(page);
  await page.goto("/beeai/acoes?ativo=PETR4");
  await page.getByRole("button", { name: "Explicar com a BeeAI" }).click();
  await expect(page.getByText("Você falou de PETR4")).toBeVisible();
  await page.goto("/planejar/simulador");
  await page.getByRole("button", { name: "Explicar com a BeeAI" }).click();
  await expect(page.getByText(/^Resumo: você tem/)).toBeVisible();
});

test("ninguém lê nem apaga a conversa de outra pessoa", async ({ page, browser }) => {
  await comConta(page);
  const { conversa } = await (await page.request.post("/api/beeai/pergunta", { data: { pergunta: "oi, tudo bem?", fatos: "nada" } })).json();
  const outra = await browser.newPage();
  await comConta(outra, novoEmail());
  expect(await (await outra.request.get(`/api/beeai/conversas/${conversa}`)).json()).toEqual([]);
  expect((await outra.request.post("/api/beeai/pergunta", { data: { conversa, pergunta: "e aí?", fatos: "nada" } })).status()).toBe(404);
  await outra.request.delete(`/api/beeai/conversas/${conversa}`);
  expect(await (await page.request.get(`/api/beeai/conversas/${conversa}`)).json()).toHaveLength(2);
  await outra.close();
});

test("as telas da BeeAI cabem em qualquer janela", async ({ page }) => {
  test.slow();
  await comConta(page);
  await cria(page, "Minha", [{}, { codigo: "HGLG11", quantidade: 10, valor: 150 }]);
  await page.goto("/beeai/conversa");
  await pergunta(page, "Como está a petrobras?");
  await expect(page.getByRole("log")).toContainText("Você falou de PETR4");
  for (const rota of ["/beeai/conversa", "/beeai/hoje", "/beeai/semana", "/beeai/acoes?ativo=PETR4", "/beeai/aprender", "/beeai"]) {
    await page.goto(rota);
    await expect(page.getByRole("heading", { level: 1 }).filter({ visible: true })).toBeVisible();
    for (const [width, height] of JANELAS) {
      await page.setViewportSize({ width, height });
      expect(await sobra(page), `${rota} em ${width}x${height}`).toEqual([]);
      if (rota === "/beeai") expect(await foraDosFavos(page), `${rota} em ${width}x${height}`).toEqual([]);
    }
  }
});

test("a dúvida começada na educação financeira chega à conversa, e o modo privacidade esconde o que a pessoa escreveu", async ({ page }) => {
  await comConta(page);
  await page.goto("/beeai/aprender");
  await page.locator("summary", { hasText: "P/VP" }).click();
  await page.locator("details[open]").getByRole("button", { name: "Perguntar à BeeAI" }).click();
  await expect(page.getByLabel("Sua pergunta")).toHaveValue("Tenho uma dúvida sobre P/VP: ");
  await pergunta(page, "tenho 1.000 PETR4 e R$ 500,00");
  await expect(page.getByRole("log")).toContainText("tenho 1.000 PETR4 e R$ 500,00");
  await page.getByRole("button", { name: /privacidade|esconder/i }).first().click();
  await expect(page.getByRole("log")).toContainText("tenho •• PETR4 e R$ ••••");
});
