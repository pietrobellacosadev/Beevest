import { expect, type Page, test } from "@playwright/test";
import { compra, comConta, cria, grupo, janela, sobra } from "./entra.ts";
/** Os preços vêm de mercado.sql. */
import { foraDosFavos, JANELAS } from "./favos.ts";

const abre = async (page: Page, id: number) => { await page.goto(`/carteira/${id}`); await expect(page.getByRole("heading", { name: "Movimentações" })).toBeVisible(); };
const opcao = async (page: Page, de: string | RegExp, qual: string) => {
  await page.getByRole("button", { name: de }).click();
  await page.getByRole("menuitem", { name: qual }).click();
};
const investimentos = (page: Page) => page.getByRole("region").or(page.locator("section")).filter({ has: page.getByRole("heading", { name: "Investimentos" }) });

test("sem conta, a Carteira e o início chamam para entrar", async ({ page }) => {
  for (const onde of ["/carteira", "/"]) {
    await page.goto(onde);
    await page.getByRole("link", { name: "Entre na sua conta" }).filter({ visible: true }).click();
    await expect(page).toHaveURL("/conta");
  }
  await page.goto("/carteira/1");
  await expect(page).toHaveURL("/carteira");
});

test("da primeira carteira à compra, com a busca pelo nome e o preço do dia já preenchido", async ({ page }) => {
  await comConta(page);
  await page.goto("/carteira");
  await page.getByRole("button", { name: "Longo prazo" }).click();
  await expect(janela(page).getByLabel("Nome")).toHaveValue("Longo prazo");
  await janela(page).getByRole("button", { name: "Criar carteira" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Longo prazo" })).toBeVisible();
  await expect(page).toHaveTitle("Longo prazo · Beevest");

  await page.getByRole("button", { name: "Registrar investimento" }).click();
  const form = janela(page);
  await form.getByRole("combobox", { name: "Ativo", exact: true }).fill("petrobrás");
  await expect(page.getByRole("option")).toHaveText([/^PETR4/, /^PETR3/]); // a mais negociada vem antes
  await page.getByRole("option", { name: /PETR4/ }).click();
  await expect(form.getByLabel("Preço de cada")).toHaveValue("40,00");
  await form.getByLabel("Data").fill("16/03/2025"); // domingo: vale o fechamento de sexta
  await expect(form).toContainText("Fechamento de 14/03/2025");
  await expect(form.getByLabel("Preço de cada")).toHaveValue("30,00");
  await form.getByLabel("Preço de cada").fill("29,50");
  await form.getByLabel("Data").fill("17/03/2025");
  await expect(form).toContainText("Fechamento de 17/03/2025");
  await expect(form.getByLabel("Preço de cada"), "o que a pessoa escreveu fica").toHaveValue("29,50");
  await form.getByLabel("Quantidade").fill("1.000");
  await form.getByLabel(/Taxas/).fill("4,90");
  await expect(form).toContainText(/Você paga\s*R\$\s29\.504,90/);
  await form.getByRole("button", { name: "Salvar" }).click();
  await expect(form).toBeHidden();

  const main = page.getByRole("main");
  await expect(main).toContainText(/R\$\s40\.000,00/);
  await expect(main).toContainText(/lucro de R\$\s10\.495,10 \(\+35,6%\)/);
  await page.goto("/");
  await expect(main).toContainText(/R\$\s40\.000,00/);
  await page.getByRole("button", { name: "Esconder valores" }).click();
  await expect(main).not.toContainText(/\d{2},\d{2}(?!%)/);
  await page.goto("/carteira");
  const longo = (await grupo(page, "Real")).getByRole("link", { name: /Longo prazo/ });
  await expect(longo).toContainText("valor oculto");
  await longo.click();
  await expect(investimentos(page)).toContainText("quantidade oculta");
  await expect(main).not.toContainText("1.000");
  await opcao(page, "Opções de PETR4", "Vender");
  await expect(janela(page)).toContainText("Neste dia você tinha ••");
  await janela(page).getByLabel("Quantidade").fill("5000");
  await janela(page).getByRole("button", { name: "Salvar" }).click();
  await expect(janela(page).getByRole("alert")).toHaveText(/a carteira não tinha o bastante\.$/);
});

test("só com o teclado: Enter escolhe o que está escrito, e o preço acompanha", async ({ page }) => {
  await comConta(page);
  await page.goto(`/carteira/${await cria(page, "Corretora")}`);
  const abrir = page.getByRole("button", { name: "Registrar investimento" }), form = janela(page), ativo = form.getByRole("combobox", { name: "Ativo", exact: true }), preco = form.getByLabel("Preço de cada");
  await abrir.focus();
  await page.keyboard.press("Enter");
  await ativo.pressSequentially("petr4");
  await expect(page.getByRole("option")).toHaveText([/^PETR4/]);
  await page.keyboard.press("Enter");
  await expect(ativo).toHaveValue("PETR4 · PETROBRAS PN");
  await expect(preco).toHaveValue("40,00");
  // Com um já escolhido, o outro.
  await ativo.selectText();
  await ativo.pressSequentially("itub4");
  await expect(page.getByRole("option")).toHaveText([/^ITUB4/]);
  await page.keyboard.press("Enter");
  await expect(ativo).toHaveValue("ITUB4 · ITAUUNIBANCO PN");
  await expect(preco, "sem cotação no dia, não fica o preço do outro").toHaveValue("");
  // A lista de antes começava por outro que também está na nova.
  await ativo.selectText();
  await ativo.pressSequentially("xr");
  await expect(page.getByRole("option")).toHaveText([/^XRPH11/, /^XRP ·/]);
  await ativo.press("p");
  await expect(page.getByRole("option").first()).toHaveText(/^XRP ·/);
  await page.keyboard.press("Enter");
  await expect(ativo).toHaveValue("XRP · XRP");
  await ativo.selectText();
  await ativo.pressSequentially("itub4");
  await expect(page.getByRole("option")).toHaveText([/^ITUB4/]);
  await page.keyboard.press("Enter");
  // Mais rápido que a busca: não escolhe nada errado nem envia.
  await ativo.selectText();
  await ativo.pressSequentially("hglg");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("option")).toHaveText([/^HGLG11/]);
  await page.keyboard.press("Escape");
  await expect(ativo).toHaveValue("ITUB4 · ITAUUNIBANCO PN");
  await page.keyboard.press("Escape");
  await expect(form).toBeHidden();
  await expect(abrir, "o foco volta para quem abriu").toBeFocused();
});

test("ao corrigir, trocar o tipo por engano e voltar devolve os números", async ({ page }) => {
  await comConta(page);
  await abre(page, await cria(page, "Corretora", [{ quantidade: 70, valor: 29.5 }, { tipo: "aporte", codigo: null, quantidade: 1, valor: 500 }]));
  const form = janela(page);
  await opcao(page, /^Opções de Compra de PETR4 em/, "Corrigir");
  await form.getByText("Desdobramento", { exact: true }).click();
  await form.getByText("Compra", { exact: true }).click();
  await expect(form.getByLabel("Quantidade")).toHaveValue("70");
  await expect(form.getByLabel("Preço de cada")).toHaveValue("29,50");
  await page.keyboard.press("Escape");
  await opcao(page, /^Opções de Aporte em/, "Corrigir");
  await form.getByText("Compra", { exact: true }).click();
  await expect(form.getByLabel("Quantidade")).toHaveValue("");
});

test("trocar o tipo não leva o preço para a proporção do desdobramento nem para o aporte", async ({ page }) => {
  await comConta(page);
  await abre(page, await cria(page, "Corretora", [{}]));
  await opcao(page, "Opções de PETR4", "Comprar mais");
  const form = janela(page);
  await expect(form.getByLabel("Preço de cada")).toHaveValue("40,00");
  await form.getByText("Desdobramento", { exact: true }).click();
  await expect(form.getByLabel("De cada")).toHaveValue("");
  await form.getByText("Aporte", { exact: true }).click();
  await expect(form.getByLabel("Valor")).toHaveValue("");
  await form.getByLabel("Valor").fill("5000");
  await form.getByText("Venda", { exact: true }).click();
  await expect(form.getByLabel("Preço de cada")).toHaveValue("40,00");
});

test("com outra conta aberta em outra aba, nada vai para a conta errada", async ({ page, context }) => {
  await comConta(page);
  await cria(page, "Da primeira", [{}]);
  await page.goto("/carteira");
  await expect(page.getByRole("button", { name: /Real\s*1 carteira$/ })).toBeVisible();
  const outra = await context.newPage();
  await outra.goto("/conta");
  await outra.getByRole("button", { name: "Sair deste aparelho" }).click();
  await comConta(outra);
  await page.getByRole("button", { name: "Nova carteira" }).click();
  await janela(page).getByLabel("Nome").fill("Perdida");
  await janela(page).getByRole("button", { name: "Criar carteira" }).click();
  await expect(page.getByText("Separe seus investimentos"), "a tela passa a ser a da conta aberta").toBeVisible();
  expect((await (await outra.request.get("/api/carteiras")).json()).carteiras).toEqual([]);
});

test("quando a entrada vence, a tela chama para entrar de novo", async ({ page, context }) => {
  await comConta(page);
  await cria(page, "Corretora", [{}]);
  await page.goto("/carteira");
  await page.getByRole("button", { name: "Nova carteira" }).click();
  await context.clearCookies();
  await janela(page).getByLabel("Nome").fill("Outra");
  await janela(page).getByRole("button", { name: "Criar carteira" }).click();
  await expect(page.getByRole("link", { name: "Entre na sua conta" }).filter({ visible: true })).toBeVisible();
});

test("se a resposta se perde depois de gravar, avisa e já mostra o que foi salvo", async ({ page }) => {
  await comConta(page);
  await abre(page, await cria(page, "Corretora", [{}]));
  await page.route("**/movimentacoes", async (rota) => { await rota.fetch(); await rota.abort(); });
  await opcao(page, "Opções de PETR4", "Comprar mais");
  await janela(page).getByLabel("Quantidade").fill("50");
  await expect(janela(page).getByLabel("Preço de cada")).toHaveValue("40,00"); // sem o preço, que chega depois, o formulário não é enviado
  await janela(page).getByRole("button", { name: "Salvar" }).click();
  await expect(janela(page).getByRole("alert")).toContainText("veja se a mudança já aparece");
  await expect(investimentos(page)).toContainText(/Quantidade\s*150/);
});

test("se a resposta se perde ao criar a primeira carteira, o aviso fica na janela", async ({ page }) => {
  await comConta(page);
  await page.goto("/carteira");
  await page.getByRole("button", { name: "Criar carteira" }).click();
  await janela(page).getByLabel("Nome").fill("Corretora");
  await page.route("**/api/carteiras", async (rota) => { if (rota.request().method() !== "POST") return rota.continue(); await rota.fetch(); await rota.abort(); });
  await janela(page).getByRole("button", { name: "Criar carteira" }).click();
  await expect(janela(page).getByRole("alert")).toContainText("veja se a mudança já aparece");
  await expect(janela(page).getByLabel("Nome")).toHaveValue("Corretora");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: /Real\s*1 carteira$/ })).toBeVisible();
});

test("vende, recusa vender demais e guarda o dinheiro da venda", async ({ page }) => {
  await comConta(page);
  await abre(page, await cria(page, "Corretora", [{}]));
  await opcao(page, "Opções de PETR4", "Vender");
  const form = janela(page);
  await expect(form).toContainText("Neste dia você tinha 100.");
  await form.getByLabel("Quantidade").fill("101");
  await form.getByRole("button", { name: "Salvar" }).click();
  await expect(form.getByRole("alert")).toContainText("a carteira tinha 100 de PETR4, menos do que os 101 vendidos.");
  await form.getByRole("button", { name: "Vender tudo" }).click();
  await form.getByRole("button", { name: "Salvar" }).click();
  await expect(form).toBeHidden();
  await expect(investimentos(page)).toContainText("Nenhum ativo na carteira agora.");
  await expect(page.locator("dl").filter({ hasText: "Em dinheiro" })).toContainText(/R\$\s4\.000,00/);

  await page.getByRole("button", { name: "Nova movimentação" }).click();
  await form.getByText("Resgate", { exact: true }).click();
  await form.getByLabel("Valor").fill("4.000,01");
  await form.getByRole("button", { name: "Salvar" }).click();
  await expect(form.getByRole("alert")).toContainText("menos do que o resgate");
  await form.getByLabel("Valor").fill("4.000");
  await form.getByRole("button", { name: "Salvar" }).click();
  await expect(form).toBeHidden();
  await expect(page.locator("dl").filter({ hasText: "Em dinheiro" })).not.toContainText("4.000");
});

test("desdobramento dobra a quantidade e mantém o que foi pago", async ({ page }) => {
  await comConta(page);
  await abre(page, await cria(page, "Corretora", [{}]));
  await opcao(page, "Opções de PETR4", "Desdobramento");
  await janela(page).getByLabel("De cada").fill("1");
  await janela(page).getByLabel("Passou a ter").fill("2");
  await expect(janela(page)).toContainText("Os seus 100 viram 200.");
  await janela(page).getByRole("button", { name: "Salvar" }).click();
  await expect(investimentos(page)).toContainText(/Quantidade\s*200\s*Preço médio\s*R\$\s15,00/);
  await expect(page.getByRole("main")).toContainText("de 1 para 2");
});

test("corrige e exclui movimentações, sem deixar a carteira devendo", async ({ page }) => {
  await comConta(page);
  await abre(page, await cria(page, "Corretora", [{}, { tipo: "venda", data: "2025-03-17", quantidade: 60 }]));
  await opcao(page, /Opções de Compra/, "Excluir");
  await janela(page).getByRole("button", { name: "Excluir" }).click();
  await expect(janela(page).getByRole("alert")).toContainText("a carteira tinha 0 de PETR4");
  await janela(page).getByRole("button", { name: "Cancelar" }).click();

  await opcao(page, /Opções de Venda/, "Corrigir");
  await expect(janela(page).getByLabel("Quantidade")).toHaveValue("60");
  await expect(janela(page).getByLabel("Preço de cada"), "não troca pelo do dia").toHaveValue("30,00");
  await janela(page).getByLabel("Quantidade").fill("10");
  await janela(page).getByRole("button", { name: "Salvar" }).click();
  await expect(investimentos(page)).toContainText(/Quantidade\s*90/);
  await opcao(page, /Opções de Venda/, "Excluir");
  await janela(page).getByRole("button", { name: "Excluir" }).click();
  await expect(investimentos(page)).toContainText(/Quantidade\s*100/);
});

test("a carteira virtual fica fora do patrimônio; renomear e excluir valem para as duas", async ({ page }) => {
  await comConta(page);
  await cria(page, "Real", [{}]);
  await page.goto("/carteira");
  await page.getByRole("button", { name: "Nova carteira" }).click();
  await janela(page).getByText("Virtual", { exact: true }).click();
  await expect(janela(page)).toContainText("ela não entra no seu patrimônio");
  await janela(page).getByLabel("Nome").fill("E se?");
  await janela(page).getByRole("button", { name: "Criar carteira" }).click();
  await expect(page).toHaveURL(/\/carteira\/\d+$/);
  const id = Number(page.url().split("/").pop());
  await page.request.post(`/api/carteiras/${id}/movimentacoes`, { data: { ...compra, codigo: "BTC", quantidade: 1, valor: 200000 } });
  await page.goto("/");
  await expect(page.getByRole("main")).toContainText(/R\$\s4\.000,00/);
  await abre(page, id);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Virtual");
  await opcao(page, "Opções da carteira", "Renomear");
  await janela(page).getByLabel("Nome").fill("Só bitcoin");
  await janela(page).getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Só bitcoin");
  await opcao(page, "Opções da carteira", "Excluir carteira");
  await janela(page).getByRole("button", { name: "Excluir carteira" }).click();
  await expect(page).toHaveURL("/carteira");
  await expect(page.getByRole("button", { name: /Real\s*1 carteira$/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Virtual\s*Nenhuma/ })).toBeVisible();
});

test("as carteiras ficam em dois grupos, e a janela deixa trocar de grupo e entrar numa delas", async ({ page }) => {
  await comConta(page);
  await cria(page, "Corretora", [{}]);
  await cria(page, "Aposentadoria");
  await page.goto("/carteira");
  await expect(page.getByRole("button", { name: /Virtual\s*Nenhuma/ })).toBeVisible();
  const abrir = page.getByRole("button", { name: /Real\s*2 carteiras/ }), form = await grupo(page, "Real");
  await expect(form.getByRole("link")).toHaveText([/^Corretora\s*R\$\s4\.000,00▲ lucro de R\$\s1\.000,00/, /^Aposentadoria\s*R\$\s0,00$/]);
  await page.keyboard.press("Escape");
  await expect(form).toBeHidden();
  await expect(abrir, "o foco volta para quem abriu").toBeFocused();

  // Sem nenhuma virtual, a janela oferece criar, já do tipo certo.
  const nova = async () => (await grupo(page, "Virtual")).getByRole("button", { name: "Nova carteira virtual" }).click();
  await nova();
  await form.getByLabel("Nome").press("Escape");
  await expect(page.getByRole("button", { name: /Virtual/ }), "de uma janela para a outra, também").toBeFocused();
  await nova();
  await expect(form.getByRole("radio", { name: "Virtual", exact: true })).toBeChecked();
  await form.getByLabel("Nome").fill("E se?");
  await form.getByRole("button", { name: "Criar carteira" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("E se?");

  await page.goto("/carteira");
  await grupo(page, "Real");
  await form.getByText("Virtual", { exact: true }).click();
  await expect(form.getByRole("link")).toHaveText([/^E se\?/]);
  await form.getByText("Real", { exact: true }).click();
  await form.getByRole("link", { name: /Aposentadoria/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Aposentadoria" })).toBeVisible();
  await expect(form).toBeHidden();
  await page.goBack();
  await expect(page.getByRole("button", { name: /Virtual\s*1 carteira$/ })).toBeVisible();
});

test("ninguém lê nem mexe na carteira de outra pessoa", async ({ page, browser }) => {
  await comConta(page);
  const id = await cria(page, "Minha", [{}]), [{ movimentacoes: [{ id: mov }] }] = (await (await page.request.get("/api/carteiras")).json()).carteiras;
  const outra = await (await browser.newContext({ baseURL: "http://localhost:4177" })).newPage();
  const tudo = async () => [
        await outra.request.post(`/api/carteiras/${id}/movimentacoes`, { data: compra }), await outra.request.put(`/api/carteiras/${id}/movimentacoes/${mov}`, { data: compra }), await outra.request.delete(`/api/carteiras/${id}/movimentacoes/${mov}`, { data: {} }),
    await outra.request.put(`/api/carteiras/${id}`, { data: { nome: "Tomei" } }), await outra.request.delete(`/api/carteiras/${id}`, { data: {} }),
  ].map((r) => r.status());
  expect(await tudo()).toEqual(Array(5).fill(401));
  await comConta(outra);
  expect(await tudo()).toEqual([404, 404, 404, 404, 404]);
  expect((await (await outra.request.get("/api/carteiras")).json()).carteiras).toEqual([]);
  // Nem por dentro de uma carteira própria.
  const dela = await cria(outra, "Dela");
  expect((await outra.request.delete(`/api/carteiras/${dela}/movimentacoes/${mov}`, { data: {} })).status()).toBe(404);
  await outra.goto(`/carteira/${id}`);
  await expect(outra).toHaveURL("/carteira");
  expect((await (await page.request.get("/api/carteiras")).json()).carteiras).toMatchObject([{ nome: "Minha", movimentacoes: [{ id: mov, quantidade: 100 }] }]);
  await outra.context().close();
});

test("a busca ignora espaços, acentos e sinais", async ({ page }) => {
  await comConta(page);
  for (const [busca, codigo] of [["itaú unibanco", "ITUB4"], ["b2w-digital", "BTOW3"], ["Tesouro Selic 2029", "Tesouro Selic 01/03/2029"], ["quero quero", "LJQQ3"], ["%", undefined], ["ibov", undefined]])
    expect((await (await page.request.get(`/api/mercado/ativos?busca=${encodeURIComponent(busca!)}`)).json())[0]?.codigo, busca).toBe(codigo);
});

test("o servidor recusa o que não faz sentido", async ({ page }) => {
  await comConta(page);
  const id = await cria(page, "Corretora"), manda = async (data: unknown) => (await page.request.post(`/api/carteiras/${id}/movimentacoes`, { data })).status();
  for (const erro of [
    {}, [], { ...compra, tipo: "roubo" }, { ...compra, codigo: "NAOEXISTE3" }, { ...compra, codigo: "IBOV" }, { ...compra, codigo: null }, { ...compra, data: "2025-02-30" }, { ...compra, data: "2999-01-01" }, { ...compra, data: "1990-01-01" },
    { ...compra, quantidade: 0 }, { ...compra, quantidade: -5 }, { ...compra, quantidade: "100" }, { ...compra, valor: -1 }, { ...compra, valor: 1e300 }, { ...compra, taxas: null }, { ...compra, tipo: "aporte", valor: 0 },
  ]) expect(await manda(erro), JSON.stringify(erro)).toBe(400);
  expect(await manda({ ...compra, tipo: "venda" })).toBe(409);
  for (const nome of ["", "   ", "x".repeat(41), 5]) expect((await page.request.post("/api/carteiras", { data: { nome } })).status()).toBe(400);
  expect(await manda({ ...compra, valor: 0 }), "bonificação: ações que chegaram de graça").toBe(204);
});

test("excluir a conta leva as carteiras junto", async ({ page }) => {
  const email = await comConta(page);
  await cria(page, "Corretora", [{}]);
  expect((await page.request.delete("/api/conta", { data: { email } })).status()).toBe(204);
  await comConta(page, email);
  expect(await (await page.request.get("/api/carteiras")).json()).toEqual({ carteiras: [], ativos: {}, indices: [] });
});

test("sem internet, avisa e deixa tentar de novo", async ({ page }) => {
  await comConta(page);
  const id = await cria(page, "Corretora", [{}]);
  for (const url of ["**/api/carteiras", "**/api/conta"]) await page.route(url, (rota) => rota.abort());
  await page.goto("/carteira");
  await expect(page.getByRole("alert")).toContainText("Não deu para abrir suas carteiras");
  await page.unrouteAll();
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await (await grupo(page, "Real")).getByRole("link", { name: /Corretora/ }).click();
  await expect(page).toHaveURL(`/carteira/${id}`);
});

test("as telas cabem em qualquer janela, com nomes compridos, muitas carteiras e valores altos", async ({ page }) => {
  test.slow();
  await comConta(page);
  for (const onde of ["/carteira", `/carteira/${await cria(page, "Aposentadoria antecipada da família Araú")}`]) {
    for (const [width, height] of JANELAS) {
      if (onde === "/carteira") break;
      await page.setViewportSize({ width, height });
      await page.goto(onde);
      await expect(page.getByRole("button", { name: "Registrar investimento" })).toBeVisible();
      expect(await foraDosFavos(page), `vazia, ${width}x${height}`).toEqual([]);
    }
  }
  const milionaria = await cria(page, "Corretora", [{ quantidade: 987_654.123 }, { codigo: "BTC", quantidade: 0.12345678, valor: 200_000 }, { codigo: "Tesouro Selic 01/03/2029", valor: 15_000 }, { tipo: "aporte", codigo: null, valor: 1_234_567.89 }]);
  for (let i = 0; i < 16; i++) await cria(page, `Carteira ${i}`, i % 2 ? [] : [{}]);
  for (const [width, height] of JANELAS) {
    await page.setViewportSize({ width, height });
    await page.goto("/carteira");
    await expect(page.getByRole("button", { name: /Real\s*18 carteiras/ })).toBeVisible();
    expect(await foraDosFavos(page), `${width}x${height}`).toEqual([]);
    const lugares = await page.locator(".casa:not(.vazio)").evaluateAll((es) => es.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top + scrollY), r.left >= -1 && r.right <= innerWidth + 1]; }));
    expect(new Set(lugares.map(String)).size, "um em cada lugar").toBe(8);
    expect(lugares.every(([, , dentro]) => dentro), `dentro da tela em ${width}px`).toBe(true);
    const lista = (await grupo(page, "Real")).getByRole("link");
    await expect(lista, "de 15 em 15").toHaveCount(15);
    // Os textos só para leitor de tela rolam com a lista: soltos, eles empurravam a janela inteira, com o botão de fechar.
    expect(await page.locator("dialog[open] .lg-modal-card").evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThan(2);
    expect(await lista.locator("span").evaluateAll((es) => es.filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline" && !e.matches(".sr-only")).map((e) => e.textContent)), `a escolha em ${width}px`).toEqual([]);
    await page.goto(`/carteira/${milionaria}`);
    await expect(page.getByRole("heading", { name: "Investimentos" })).toBeVisible();
    expect(await sobra(page), `carteira em ${width}px`).toEqual([]);
  }
});

test("os campos são os do site: os pontos entram sozinhos, a data abre no calendário e o aviso fica embaixo", async ({ page }) => {
  await comConta(page);
  const id = await cria(page, "Campos");
  await page.goto(`/carteira/${id}`);
  await page.getByRole("button", { name: "Registrar investimento" }).click();
  const form = janela(page);
  await form.getByText("Aporte", { exact: true }).click();
  await form.getByRole("button", { name: "Salvar" }).click();
  await expect(form.getByRole("alert").first()).toHaveText("Preencha este campo.");

  const valor = form.getByLabel("Valor");
  await valor.pressSequentially("1234567.8"); // o ponto digitado é a vírgula
  await expect(valor).toHaveValue("1.234.567,8");
  await valor.press("Home");
  await valor.press("ArrowRight");
  await valor.pressSequentially("9"); // no meio, o cursor fica onde estava
  await valor.pressSequentially("9");
  await expect(valor).toHaveValue("199.234.567,8");
  await valor.press("Tab");
  await expect(valor).toHaveValue("199.234.567,80");
  for (const [digita, fica] of [["1.000", "1.000,00"], ["1.234.567,8", "1.234.567,80"], ["2.500.000", "2.500.000,00"], ["12.5", "12,50"], ["1234.567", "1.234,567"], ["0.005", "0,005"], ["1.0000", "10.000,00"], ["1.2345", "1,2345"]]) {
    await valor.fill("");
    await valor.pressSequentially(digita); // com três algarismos depois, o ponto era de milhar
    await valor.press("Tab");
    await expect(valor, digita).toHaveValue(fica);
  }
  await valor.fill("");
  await valor.pressSequentially("1.234"); // a tela mostra na hora o que vai ser gravado
  await expect(valor).toHaveValue("1.234");
  await valor.press("Backspace");
  await expect(valor).toHaveValue("1,23");
  await valor.pressSequentially("4.");
  await valor.press("Backspace");
  await valor.pressSequentially(".000");
  await expect(valor).toHaveValue("1.234.000");
  await valor.fill("");
  await valor.pressSequentially("1,000"); // a vírgula digitada é sempre vírgula
  await expect(valor).toHaveValue("1,000");
  await valor.press("Home");
  await valor.press("ArrowRight");
  await valor.press("Shift+ArrowRight");
  await valor.press("."); // até trocarem ela por um ponto
  await expect(valor).toHaveValue("1.000");
  await valor.fill("");
  await page.keyboard.insertText("13.6475"); // colado de outro lugar, o ponto é o decimal
  await expect(valor).toHaveValue("13,6475");

  const data = form.getByLabel("Data");
  await data.fill("31/02/2026");
  await form.getByRole("button", { name: "Salvar" }).click();
  await expect(form.getByRole("alert").filter({ hasText: "Escreva a data assim" })).toBeVisible();
  await form.getByRole("button", { name: "Abrir o calendário" }).click();
  await page.getByRole("button", { name: "Mês anterior" }).click();
  await page.getByRole("button", { name: "15/11/2026" }).click();
  await expect(data).toHaveValue("15/11/2026");
  await expect(form.getByRole("alert")).toHaveCount(0); // o aviso some também quando é o calendário que preenche
  await expect(page.getByRole("button", { name: "Mês anterior" })).toHaveCount(0); // o calendário devolve o foco ao fechar
  await valor.fill("");
  await expect(valor).toHaveValue("");
  await valor.pressSequentially("1.000");
  await valor.press("Enter"); // salva sem sair do campo
  await expect(form).toBeHidden();
  await expect(page.getByRole("main")).toContainText(/R\$\s1\.000,00/);
});
