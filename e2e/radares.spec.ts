import { expect, test, type Page } from "@playwright/test";
import { comConta, cria, novoEmail, sobra } from "./entra.ts";
import { JANELAS } from "./favos.ts";

const painel = (page: Page, nome: string) => page.locator("section").filter({ has: page.getByRole("heading", { name: nome, exact: true, level: 2 }) });
const pdf = (texto = "") => ({ name: "nota.pdf", mimeType: "application/pdf", buffer: Buffer.from(`%PDF-1.4 ${texto}`) });

test("o radar de oportunidades filtra pelos limites, guarda no endereço e explica", async ({ page }) => {
  await comConta(page);
  await page.goto("/beeai/oportunidades");
  const passa = page.locator("section").filter({ has: page.getByRole("heading", { name: /Quem passa|Todas as opções/ }) });
  await expect(passa.getByRole("listitem").first()).toContainText("PETR4"); // a mais negociada
  await expect(passa).toContainText("5 ações");
  await page.getByLabel(/^P\/L/).pressSequentially("4,2"); // sem perder tecla
  await expect(page.getByLabel(/^P\/L/)).toHaveValue("4,2");
  await expect(passa.getByRole("listitem")).toHaveCount(1);
  await expect(passa.getByRole("listitem")).toContainText(/PETR4[\s\S]*P\/L\s*4,00/);
  await expect(passa).toContainText("3 ficaram de fora por falta");
  await expect(page).toHaveURL(/pl=4/);
  await page.reload();
  await expect(passa.getByRole("listitem")).toHaveCount(1);
  await page.getByRole("button", { name: "Explicar com a BeeAI" }).click();
  await expect(page.getByText(/^Resumo:/)).toBeVisible();
  await page.getByLabel(/^P\/L/).fill("1");
  await expect(passa).toContainText("Ninguém passa em todos estes filtros");
  await page.getByText("FIIs", { exact: true }).click();
  await expect(passa.getByRole("listitem")).toContainText(/HGLG11[\s\S]*P\/VP\s*0,80/);
});

test("o radar de riscos mostra o que passou do limite e o que está dentro", async ({ page }) => {
  await comConta(page);
  await cria(page, "Minha", [{}, { codigo: "Tesouro Selic 01/03/2029", quantidade: 1, valor: 16000 }]);
  await page.goto("/beeai/riscos");
  const achado = painel(page, "O que foi encontrado");
  await expect(page.getByText("Nada fora dos limites")).toBeVisible(); // 4 mil em 21 mil
  await cria(page, "Outra", [{ quantidade: 300 }]);
  await page.reload();
  await expect(achado.getByRole("listitem")).toHaveCount(1);
  await expect(achado).toContainText(/Forte\s*Concentração\s*PETR4 é 48% da carteira/);
  await expect(painel(page, "Dentro dos limites")).toContainText("Criptomoedas, sem contar as de ETFs, não passam de 10%");
  await expect(page.locator("main")).not.toContainText(/compre|venda já/i);
});

test("as notícias da carteira são só as dos meus ativos", async ({ page }) => {
  await comConta(page);
  await page.goto("/beeai/noticias");
  await expect(page.getByText("Nenhuma manchete recente cita os seus ativos.")).toBeVisible();
  await cria(page, "Minha", [{}]);
  await page.reload();
  await expect(painel(page, "Manchetes").getByRole("listitem")).toHaveCount(2);
  await page.getByRole("button", { name: "Explicar com a BeeAI" }).click();
  await expect(page.getByText(/^Resumo:/)).toBeVisible();
});

test("a nota de corretagem é lida, conferida e só então vai para a carteira", async ({ page }) => {
  await comConta(page);
  await page.goto("/beeai/documentos");
  await page.getByLabel("Escolher um PDF").setInputFiles(pdf());
  const confere = painel(page, "Confira antes de gravar"), linhas = confere.locator("li").filter({ has: page.getByRole("checkbox") });
  await expect(linhas).toHaveCount(3);
  await expect(linhas.nth(0)).toContainText(/PETROBRAS PN N2[\s\S]*Bate com o documento/);
  await expect(linhas.nth(0).getByRole("combobox", { name: "Ativo" })).toHaveValue("PETR4 · PETROBRAS PN");
  await expect(linhas.nth(1).getByRole("combobox", { name: "Ativo" })).toHaveValue(/^HGLG11/);
  await expect(linhas.nth(2)).toContainText("Escolha o ativo na lista");
  await linhas.nth(1).getByLabel("Quantidade").fill("11");
  await expect(linhas.nth(1)).toContainText("Alterado por você");
  await linhas.nth(1).getByLabel("Quantidade").fill("10");
  await expect(confere.getByLabel(/^Custos/)).toHaveValue("1,63"); // as três parcelas que estão na nota; a que não está fica de fora
  await confere.getByRole("button", { name: "Gravar 3 movimentações" }).click();
  await expect(confere.getByRole("alert")).toContainText("Complete a linha “EMPRESA MISTERIOSA ON”");
  await linhas.nth(2).getByRole("checkbox").uncheck();
  await confere.getByRole("button", { name: "Gravar 2 movimentações" }).click();
  await page.getByRole("link", { name: "Ver a carteira" }).click();
  await expect(page.getByRole("heading", { name: "Minha carteira", level: 1 })).toBeVisible();
  const { carteiras } = await (await page.request.get("/api/carteiras")).json();
  expect(carteiras[0].movimentacoes.map(({ id, ...m }: { id: number }) => m)).toEqual([
    { tipo: "compra", codigo: "PETR4", data: "2026-12-15", quantidade: 100, valor: 38.45, taxas: 1.14 },
    { tipo: "compra", codigo: "HGLG11", data: "2026-12-15", quantidade: 10, valor: 159, taxas: 0.47 },
  ]);
  await page.goto("/beeai/documentos");
  await page.getByLabel("Escolher um PDF").setInputFiles(pdf());
  await expect(linhas.nth(0)).toContainText("Já existe uma igual nesta carteira");
});

test("relatório vira resumo, e o que não dá para ler é explicado", async ({ page }) => {
  await comConta(page);
  await page.goto("/beeai/documentos");
  await page.getByLabel("Escolher um PDF").setInputFiles(pdf("SEM TEXTO"));
  await expect(page.getByRole("alert")).toContainText("Não há texto neste PDF");
  await page.getByLabel("Escolher um PDF").setInputFiles({ name: "x.pdf", mimeType: "application/pdf", buffer: Buffer.from("oi") });
  await expect(page.getByRole("alert")).toContainText("Escolha um arquivo em PDF");
  const restam = async () => (await (await page.request.get("/api/beeai")).json()).restam;
  expect(await restam()).toBe(30); // a BeeAI nem chegou a responder
  await page.getByLabel("Escolher um PDF").setInputFiles(pdf("LONGO DEMAIS"));
  await expect(page.getByRole("alert")).toContainText("mande um PDF por nota ou por mês");
  expect(await restam()).toBe(29); // respondeu, mesmo que cortado: conta
  await page.getByText("Relatório", { exact: true }).click();
  await page.getByLabel("Escolher um PDF").setInputFiles(pdf("RELATORIO"));
  await expect(page.getByText("A vacância caiu para 5,4%.")).toBeVisible();
  await expect(page.getByText(/Compre já/)).toHaveCount(0);
  expect(await restam()).toBe(28);
});

test("um lote com uma linha errada não grava nenhuma, e a carteira dos outros não aceita", async ({ page, browser }) => {
  await comConta(page);
  const id = await cria(page, "Minha"), certa = { tipo: "compra", codigo: "PETR4", data: "2025-03-14", quantidade: 1, valor: 30, taxas: 0 };
  const manda = (p: Page, lista: object[]) => p.request.post(`/api/carteiras/${id}/movimentacoes/varias`, { data: { lista } }).then((r) => r.status());
  expect(await manda(page, [certa, { ...certa, codigo: "NADA3" }])).toBe(400);
  expect(await manda(page, [certa, { ...certa, tipo: "venda", quantidade: 5 }])).toBe(409);
  const outra = await browser.newPage();
  await comConta(outra, novoEmail());
  expect(await manda(outra, [certa])).toBe(404);
  await outra.close();
  expect((await (await page.request.get("/api/carteiras")).json()).carteiras[0].movimentacoes).toEqual([]);
});

test("os radares e os documentos cabem em qualquer janela", async ({ page }) => {
  test.slow();
  await comConta(page);
  await cria(page, "Minha", [{}, { codigo: "HGLG11", quantidade: 10, valor: 150 }]);
  for (const rota of ["/beeai/oportunidades?pl=5", "/beeai/riscos", "/beeai/noticias", "/beeai/documentos"]) {
    await page.goto(rota);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    if (rota.endsWith("documentos")) { await page.getByLabel("Escolher um PDF").setInputFiles(pdf()); await expect(page.getByRole("button", { name: /^Gravar/ })).toBeVisible(); }
    for (const [width, height] of JANELAS) { await page.setViewportSize({ width, height }); await expect.poll(() => sobra(page), `${rota} em ${width}x${height}`).toEqual([]); }
  }
});
