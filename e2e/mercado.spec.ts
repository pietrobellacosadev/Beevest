import { expect, test } from "@playwright/test";
import { comConta, sobra } from "./entra.ts";
import { JANELAS } from "./favos.ts";

/** Os preços vêm de mercado.sql, e as variações, de coleta/variacoes.sql. */
test("as cotações se filtram por tipo, nome e variação", async ({ page }) => {
  await comConta(page);
  await page.goto("/mercado");
  await page.getByRole("main").getByRole("link", { name: "Cotações" }).filter({ visible: true }).click();
  await expect(page).toHaveTitle("Cotações · Beevest");
  const linhas = page.getByRole("rowheader");
  await expect(linhas).toHaveText([/^PETR4/, /^BBAS3/, /^ITUB4/, /^PETR3/, /^LJQQ3/]); // a B2W parou de ser negociada
  await expect(page.getByRole("row", { name: /BBAS3/ })).toContainText("+4,17%");
  await page.getByRole("searchbox").or(page.getByLabel("Filtrar pelo nome ou código")).first().fill("petrobrás");
  await expect(linhas).toHaveText([/^PETR4/, /^PETR3/]);
  await page.getByRole("searchbox").or(page.getByLabel("Filtrar pelo nome ou código")).first().fill("nada disso");
  await expect(page.getByRole("main")).toContainText("Nada encontrado com “nada disso”.");
  await page.getByText("FIIs", { exact: true }).click();
  await expect(page).toHaveURL("/mercado/cotacoes?nome=nada+disso&tipo=fii");
  await page.getByRole("searchbox").or(page.getByLabel("Filtrar pelo nome ou código")).first().fill("");
  await expect(linhas).toHaveText([/^HGLG11/]);
  await page.getByText("Tesouro", { exact: true }).click();
  await expect(linhas).toHaveText([/^Selic 2029\s*Selic \+ 0,10% ao ano/]);
});

test("a estrela guarda o favorito na conta", async ({ page }) => {
  await comConta(page);
  await page.goto("/mercado/cotacoes?tipo=favoritos");
  await expect(page.getByRole("main")).toContainText("Você ainda não tem favoritos");
  for (const [tipo, codigo] of [["acao", "PETR4"], ["cripto", "BTC"]]) {
    await page.goto(`/mercado/cotacoes?tipo=${tipo}`);
    await page.getByRole("button", { name: `Favoritar ${codigo}` }).click();
    await expect(page.getByRole("button", { name: `Favoritar ${codigo}` })).toHaveAttribute("aria-pressed", "true");
  }
  await page.getByText("Favoritos", { exact: true }).click();
  await expect(page.getByRole("rowheader")).toHaveText([/^PETR4/, /^BTC/]);
  await page.getByRole("button", { name: "Favoritar BTC" }).click();
  await expect(page.getByRole("rowheader")).toHaveText([/^PETR4/]);
});

test("sem conta, as páginas do mercado chamam para entrar e o servidor não responde", async ({ page, request }) => {
  for (const tela of ["cotacoes", "mapa", "indicadores"]) {
    await page.goto(`/mercado/${tela}`);
    await expect(page.getByRole("main").getByRole("link", { name: "Entre na sua conta" })).toBeVisible();
  }
  for (const url of ["ativos?busca=petr", "preco?codigo=PETR4&dia=2025-03-14", "historico?codigos=PETR4", "cotacoes?tipo=acao"]) expect((await request.get(`/api/mercado/${url}`)).status(), url).toBe(401);
});

test("os favoritos são de cada pessoa, e o servidor recusa o que não existe", async ({ page, request }) => {
  for (const r of [await request.get("/api/favoritos"), await request.put("/api/favoritos", { data: { codigo: "PETR4" } }), await request.delete("/api/favoritos", { data: { codigo: "PETR4" } })]) expect(r.status()).toBe(401);
  await comConta(page);
  for (const codigo of ["NAOEXISTE3", "IBOV", undefined, 5]) expect((await page.request.put("/api/favoritos", { data: { codigo } })).status()).toBe(404);
  expect((await page.request.put("/api/favoritos", { data: { codigo: "PETR4" } })).status()).toBe(204);
  expect(await (await page.request.get("/api/favoritos")).json()).toEqual(["PETR4"]);
  await page.context().clearCookies();
  await comConta(page);
  expect(await (await page.request.get("/api/favoritos")).json()).toEqual([]);
});

test("o mapa de calor vai do que mais subiu ao que mais caiu, no prazo escolhido", async ({ page }) => {
  await comConta(page);
  await page.goto("/mercado");
  await page.getByRole("main").getByRole("link", { name: "Mapa de calor" }).filter({ visible: true }).click();
  const favos = page.locator(".calor li");
  await expect(page.getByRole("heading", { name: "1 subiu e 0 caíram" })).toBeVisible();
  await expect(favos).toHaveText(["BBAS3+4,2%"]);
  await page.getByText("FIIs", { exact: true }).click();
  await expect(favos).toHaveText(["HGLG11+1,3%"]);
});

test("os indicadores mostram juros, inflação, câmbio, histórico e o que o mercado espera", async ({ page }) => {
  await comConta(page);
  await page.goto("/mercado/indicadores");
  const main = page.getByRole("main");
  await expect(main).toContainText(/Selic.*13,75% ao ano/);
  await expect(main).toContainText(/CDI.*13,42% ao ano/);
  await expect(main).toContainText(/IPCA.*0,36% no mês/);
  await expect(main).toContainText(/Dólar.*R\$\s5,68/);
  await expect(page.getByRole("img", { name: /^Selic: de .* a 13,75% em 28\/12\/2026/ })).toBeVisible();
  await page.getByText("Ibovespa", { exact: true }).last().click();
  await expect(page.getByRole("img", { name: /^Ibovespa: de .* a 150\.000 pontos/ })).toBeVisible();
  await expect(page.getByRole("row", { name: /IPCA.*5,38%/ })).toBeVisible();
});

test("as páginas do mercado cabem em qualquer janela", async ({ page }) => {
  test.slow();
  await comConta(page);
  for (const [width, height] of JANELAS) {
    await page.setViewportSize({ width, height });
    for (const onde of ["/mercado/cotacoes", "/mercado/cotacoes?tipo=tesouro", "/mercado/mapa", "/mercado/indicadores"]) {
      await page.goto(onde);
      await expect(page.locator(".cotacoes, .calor li, canvas").first()).toBeVisible();
      expect(await sobra(page), `${onde} em ${width}x${height}`).toEqual([]);
    }
  }
});
