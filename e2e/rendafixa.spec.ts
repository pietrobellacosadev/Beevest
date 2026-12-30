import { expect, type Page, test } from "@playwright/test";
import { comConta, compra, cria, janela, sobra } from "./entra.ts";
import { foraDosFavos, JANELAS } from "./favos.ts";

const painel = (page: Page, nome: string) => page.locator("section").filter({ has: page.getByRole("heading", { level: 2, name: nome, exact: true }) });
const CDB = { nome: "CDB do banco", tipo: "cdb", indice: "cdi", taxa: 100, valor: 2000, inicio: "2025-03-14", vencimento: "2027-01-15", diaria: true, isento: false, fim: null as string | null, recebido: null as number | null };
const titulo = (page: Page, carteira: number, t: Partial<typeof CDB> = {}) => page.request.post(`/api/carteiras/${carteira}/titulos`, { data: { ...CDB, ...t } });

test("um CDB rende pelo CDI, entra na carteira e volta como dinheiro no resgate", async ({ page }) => {
  await comConta(page);
  const id = await cria(page, "Minha");
  await page.goto("/carteira/renda-fixa");
  await page.getByRole("button", { name: "Adicionar título" }).click();
  const j = janela(page);
  await j.getByLabel("Nome").fill("CDB do banco");
  await j.getByLabel("% do CDI", { exact: true }).last().fill("100");
  await j.getByLabel("Valor aplicado").fill("2.000");
  await j.getByLabel("Aplicado em").fill("14/03/2025");
  await j.getByLabel("Vence em").fill("15/01/2027");
  await j.getByRole("button", { name: "Salvar" }).click();
  await expect(j).toBeHidden();
  // 5%, 1% e 1% de CDI. O imposto depois de 655 dias é de 17,5% do rendimento.
  const seus = painel(page, "Seus títulos");
  await expect(seus).toContainText(/R\$\s2\.142,21.*R\$\s142,21 \(\+7,1%\)/);
  await expect(seus).toContainText(/(Se resgatar|Sem o imposto)\s*R\$\s2\.117,32/);
  await expect(seus).toContainText("Vence em 15/01/2027, em 17 dias");
  await expect(painel(page, "Como rende")).toContainText(/Segue os juros.*100%/);

  await page.goto(`/carteira/${id}`);
  await expect(painel(page, "Investimentos")).toContainText(/CDB do banco.*Renda fixa.*R\$\s2\.142,21/);
  await expect(painel(page, "Movimentações")).toContainText("Aplicação · 14/03/2025");
  await page.goto("/carteira/resultados");
  await expect(painel(page, "De onde veio o resultado")).toContainText(/Resultado.*R\$\s142,21/);

  await page.goto("/carteira/renda-fixa");
  await page.getByRole("button", { name: "Opções de CDB do banco" }).click();
  await page.getByRole("menuitem", { name: "Resgatar" }).click();
  const dia = janela(page).getByLabel("Data"), escolhido = await dia.inputValue();
  await dia.fill("30/1"); // com a data pela metade, a conta espera
  await expect(janela(page).getByLabel("Quanto caiu na conta")).not.toHaveValue(/NaN/);
  await dia.fill(escolhido);
  await expect(janela(page).getByLabel("Quanto caiu na conta")).toHaveValue("2.117,32");
  await janela(page).getByRole("button", { name: "Salvar" }).click();
  await expect(painel(page, "Já resgatados")).toContainText(/CDB do banco.*recebeu R\$\s2\.117,32/);
  await page.goto(`/carteira/${id}`);
  await expect(page.locator(".painel-mel")).toContainText(/Em dinheiro\s*R\$\s2\.117,32|R\$\s2\.117,32\s*Em dinheiro/);
  await page.goto("/carteira/renda-fixa");
  await page.getByRole("button", { name: "Opções de CDB do banco" }).click();
  await page.getByRole("menuitem", { name: "Corrigir resgate" }).click();
  await janela(page).getByRole("button", { name: "Desfazer o resgate" }).click();
  await expect(painel(page, "Seus títulos")).toContainText("CDB do banco");
});

test("título vencido pede o registro do resgate, e a exclusão o tira da carteira", async ({ page }) => {
  await comConta(page);
  await titulo(page, await cria(page, "Minha"), { nome: "LCI da casa", tipo: "lci", vencimento: "2026-06-30" });
  await page.goto("/carteira/renda-fixa");
  await expect(painel(page, "Seus títulos")).toContainText("Já venceu");
  await page.getByRole("button", { name: "Registrar resgate" }).click();
  await expect(janela(page).getByLabel("Data")).toHaveValue("30/06/2026");
  await expect(janela(page)).toContainText("O dinheiro fica parado na carteira");
  await expect(janela(page).getByLabel("Quanto caiu na conta")).toHaveValue("2.142,21"); // LCI de antes de 2027 não paga imposto
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Opções de LCI da casa" }).click();
  await page.getByRole("menuitem", { name: "Excluir" }).click();
  await page.getByRole("button", { name: "Excluir", exact: true }).click();
  await expect(page.getByRole("main")).toContainText("Registre CDB, LCI, debênture ou Tesouro Direto");
});

test("o título da carteira virtual abre na renda fixa dela, e o modo privacidade não o mostra", async ({ page }) => {
  await comConta(page);
  await cria(page, "Minha", [{}]);
  const id = await cria(page, "Ideias", [], true);
  await titulo(page, id, { inicio: "2025-03-14", vencimento: "2025-09-05", tipo: "debenture" });
  await page.goto(`/carteira/${id}`);
  await page.getByRole("link", { name: "CDB do banco" }).first().click();
  await expect(painel(page, "Seus títulos")).toContainText("CDB do banco");
  await page.getByRole("button", { name: "Registrar resgate" }).click();
  await expect(janela(page).getByLabel("Quanto caiu na conta")).toHaveValue("2.110,21"); // 175 dias: 22,5%
  await janela(page).getByLabel("Data").fill("20/12/2026"); // o prazo do imposto para no vencimento
  await expect(janela(page).getByLabel("Quanto caiu na conta")).toHaveValue("2.110,21");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Esconder valores" }).click();
  await page.getByRole("button", { name: "Registrar resgate" }).click();
  await expect(janela(page).getByLabel("Quanto caiu na conta")).toHaveValue("");
});

test("o servidor confere o título e de quem é a carteira", async ({ page, browser }) => {
  await comConta(page);
  const id = await cria(page, "Minha");
  for (const [errado, porque] of [[{ vencimento: "2025-03-14" }, "vencimento"], [{ inicio: "2020-01-02" }, "só a partir de 14/03/2025"], [{ tipo: "toString" }, "tipo"], [{ taxa: -1 }, "taxa"], [{ nome: " " }, "nome"], [{ inicio: "2025-02-30" }, "data"], [{ fim: "2025-03-01", recebido: 1 }, "resgate"], [{ fim: "2025-04-01" }, "valor recebido"]] as const) {
    const r = await titulo(page, id, errado as Partial<typeof CDB>);
    expect([r.status(), (await r.json()).erro], porque).toEqual([400, expect.stringContaining(porque)]);
  }
  expect((await titulo(page, id)).status()).toBe(204);
  const { carteiras } = await (await page.request.get("/api/carteiras")).json(), t = carteiras[0].titulos[0].id;
  // O dinheiro do resgate já saiu da carteira: desfazer deixaria a conta impossível.
  expect((await page.request.put(`/api/carteiras/${id}/titulos/${t}`, { data: { ...CDB, fim: "2025-04-01", recebido: 2100 } })).status()).toBe(204);
  expect((await page.request.post(`/api/carteiras/${id}/movimentacoes`, { data: { ...compra, tipo: "resgate", codigo: null, data: "2025-04-02", quantidade: 1, valor: 2100 } })).status()).toBe(204);
  expect((await page.request.put(`/api/carteiras/${id}/titulos/${t}`, { data: CDB })).status()).toBe(409);
  const outra = await browser.newPage();
  await comConta(outra);
  expect((await titulo(outra, id)).status()).toBe(404);
  expect((await outra.request.delete(`/api/carteiras/${id}/titulos/${t}`, { data: {} })).status()).toBe(404);
  await outra.close();
});

test("dividendos: o que já caiu e o que ainda vem", async ({ page }) => {
  await comConta(page);
  await cria(page, "Minha", [{}]);
  await page.goto("/carteira");
  await page.getByRole("link", { name: "Dividendos" }).click();
  await expect(painel(page, "A receber")).toContainText(/PETR4 Dividendo.*R\$\s50,00.*22\/02\/2099/);
  await expect(painel(page, "Já recebidos")).toContainText(/PETR4 JCP.*R\$\s100,00.*01\/04\/2025/);
  await expect(page.locator(".painel-mel")).toContainText(/a receber/);
  await painel(page, "Ao longo do tempo").getByText("Por ano").click();
  await expect(painel(page, "Ao longo do tempo").getByRole("img")).toHaveAccessibleName(/2025 R\$\s100,00/);
});

test("o calendário só mostra proventos, vencimentos e Copom", async ({ page }) => {
  await comConta(page);
  await titulo(page, await cria(page, "Minha"));
  await page.goto("/planejar");
  await page.getByRole("link", { name: /Calendário financeiro/ }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { name: "Dezembro de 2026" })).toBeVisible();
  await expect(painel(page, "Daqui até o fim do mês")).toContainText("Nada marcado");
  await page.getByRole("button", { name: "Próximo mês" }).click();
  await expect(page).toHaveURL(/mes=2027-01/);
  const mes = painel(page, "Neste mês");
  for (const texto of ["Vence CDB do banco", "Copom decide a Selic"]) await expect(mes).toContainText(texto);
  await expect(mes.getByRole("listitem")).toHaveCount(2);
  await page.locator("fieldset").getByText("Vencimentos").click();
  await expect(mes).not.toContainText("Copom");
  await page.getByRole("button", { name: /15 de janeiro, 1 evento/ }).click();
  await expect(painel(page, "Sexta-feira, 15 de janeiro").getByRole("link", { name: "Vence CDB do banco" })).toBeVisible();
});

test("renda fixa, dividendos e calendário cabem em qualquer janela", async ({ page }) => {
  test.slow();
  await comConta(page);
  const id = await cria(page, "Corretora de nome comprido", [{}, { codigo: "Tesouro Selic 01/03/2029", quantidade: 1, valor: 15000 }]);
  await titulo(page, id, { nome: "CDB do Banco de Investimentos do Interior Paulista", valor: 1234567.89 });
  await titulo(page, id, { nome: "Debênture vencida", tipo: "incentivada", indice: "ipca", taxa: 6.55, vencimento: "2026-11-30" });
  for (const [width, height] of JANELAS) {
    await page.setViewportSize({ width, height });
    for (const [onde, titulo] of [["/carteira/renda-fixa", "Seus títulos"], ["/carteira/dividendos", "Já recebidos"], ["/planejar/calendario?mes=2027-01", "Neste mês"]]) {
      await page.goto(onde);
      await expect(page.getByRole("heading", { name: titulo })).toBeVisible();
      expect([await sobra(page), await foraDosFavos(page)], `${onde} em ${width}x${height}`).toEqual([[], []]);
    }
  }
});

test("do início dá para registrar Tesouro Direto dizendo só quanto aplicou, e renda fixa na mesma janela", async ({ page }) => {
  await comConta(page);
  await cria(page, "Ideias", [{}], true);
  await cria(page, "Minha", [{}]);
  await page.goto("/");
  await page.getByRole("button", { name: "Registrar investimento" }).click();
  const j = janela(page);
  await expect(j.getByRole("combobox", { name: "Carteira" })).toHaveText("Minha");
  await j.getByText("Tesouro Direto", { exact: true }).click();
  await j.getByRole("combobox", { name: "Título" }).fill("selic");
  await page.getByRole("option", { name: "Tesouro Selic 2029" }).click();
  await j.getByLabel("Valor aplicado").fill("1.690");
  await expect(j.getByLabel("Quantidade")).toHaveValue("0,1"); // 1.690 de um título de 17.000
  await expect(j).toContainText(/em 28\/12\/2026, um título inteiro valia R\$\s17\.000,00/);
  for (const [width, height] of JANELAS) { await page.setViewportSize({ width, height }); await expect.poll(() => sobra(page), `${width}x${height}`).toEqual([]); }
  await j.getByRole("button", { name: "Salvar" }).click();
  await expect(j).toBeHidden();

  await page.getByRole("button", { name: "Registrar investimento" }).click();
  await j.getByText("Renda fixa", { exact: true }).click();
  await j.getByLabel("Nome").fill("LCI da casa");
  await j.getByLabel("% do CDI", { exact: true }).last().fill("90");
  await j.getByLabel("Valor aplicado").fill("500");
  await j.getByLabel("Vence em").fill("15/01/2028");
  await j.getByRole("button", { name: "Salvar" }).click();
  await expect(j).toBeHidden();

  await page.goto("/carteira/renda-fixa");
  await expect(page.locator(".painel-mel")).toContainText(/R\$\s2\.200,00/); // o que se pagou foi 1.690, e não o preço cheio
  await expect(painel(page, "Tesouro Direto")).toContainText(/Tesouro Selic 2029.*Quantidade\s*0,1.*Aplicado\s*R\$\s1\.690,00.*01\/03\/2029.*R\$\s1\.700,00/);
  await expect(painel(page, "Seus títulos")).toContainText("LCI da casa");
  await page.getByRole("button", { name: "Opções de Tesouro Selic 2029" }).click();
  await page.getByRole("menuitem", { name: "Vender" }).click();
  await j.getByRole("button", { name: "Vender tudo" }).click();
  await expect(j.getByLabel("Quantidade")).toHaveValue("0,1");
});
