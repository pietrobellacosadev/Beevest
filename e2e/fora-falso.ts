import { createHash, randomUUID } from "node:crypto";
import { createServer } from "node:http";

/** Um Google, um Resend e uma IA de mentira para os testes: a página de escolher a conta, a troca do código, com as mesmas conferências do verdadeiro, uma caixa de entrada e respostas que os testes combinam com a pergunta. */
const cartas = new Map<string, { subject: string; html: string }>();
const pedidos = new Map<string, URLSearchParams>();
const FOTO = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1 1'%3E%3Crect width='1' height='1' fill='%236e552d'/%3E%3C/svg%3E";

createServer(async (req, res) => {
  const { pathname, searchParams: q } = new URL(req.url!, "http://localhost:4179");
  const manda = (status: number, corpo: string, tipo = "text/html; charset=utf-8") => res.writeHead(status, { "content-type": tipo }).end(corpo);
  const devolve = (dados: Record<string, string>) => res.writeHead(302, { location: `${q.get("redirect_uri")}?${new URLSearchParams({ ...dados, state: q.get("state")! })}` }).end();

  if (pathname === "/autorizar") {
    if (q.get("client_id") !== "cliente-de-teste" || q.get("response_type") !== "code" || q.get("scope") !== "openid email profile" || q.get("code_challenge_method") !== "S256") return manda(400, "pedido errado");
    const escondidos = [...q].map(([nome, valor]) => `<input type="hidden" name="${nome}" value="${valor}">`).join("");
    return manda(200, `<!doctype html><title>Google de mentira</title><form action="/escolher">${escondidos}
      <label>Nome <input name="nome"></label> <label>E-mail <input name="email"></label>
      <label>Número da conta <input name="numero"></label> <button>Continuar</button> <button name="incerto" value="1">E-mail não confirmado</button> <button name="cancela" value="1">Cancelar</button> <button name="estraga" value="1">Identificação de outro pedido</button></form>`);
  }
  if (pathname === "/escolher") {
    if (q.has("cancela")) return devolve({ error: "access_denied" });
    const code = randomUUID();
    pedidos.set(code, q);
    return devolve({ code });
  }
  if (pathname === "/token") {
    let corpo = "";
    for await (const parte of req) corpo += parte;
    const p = new URLSearchParams(corpo), pedido = pedidos.get(p.get("code")!);
    pedidos.delete(p.get("code")!); // cada código vale uma vez
    const confere = pedido && p.get("grant_type") === "authorization_code" && p.get("client_id") === "cliente-de-teste" && p.get("client_secret") === "segredo-de-teste"
      && p.get("redirect_uri") === pedido.get("redirect_uri") && createHash("sha256").update(p.get("code_verifier")!).digest("base64url") === pedido.get("code_challenge");
    if (!confere) return manda(400, '{"error":"invalid_grant"}', "application/json");
    const email = pedido.get("email")!;
    const quem = { iss: "https://accounts.google.com", aud: "cliente-de-teste", exp: Math.floor(Date.now() / 1000) + 3600, nonce: pedido.has("estraga") ? "outro" : pedido.get("nonce"), sub: pedido.get("numero") || email, email, email_verified: !pedido.has("incerto"), name: pedido.get("nome"), picture: FOTO };
    return manda(200, JSON.stringify({ id_token: `e30.${Buffer.from(JSON.stringify(quem)).toString("base64url")}.x` }), "application/json");
  }
  if (pathname === "/ia/tomarkdown") {
    let corpo = "";
    for await (const parte of req) corpo += parte;
    const data = /SEM TEXTO/.test(corpo) ? "" : /LONGO DEMAIS/.test(corpo) ? "NOTA LONGA DEMAIS, com tantas operações que a resposta da BeeAI chega cortada no meio." : /RELATORIO/.test(corpo) ? "Relatório gerencial do fundo HGLG11. A vacância caiu de 8,1% para 5,4% em novembro e o fundo distribuiu R$ 1,10 por cota."
      : "NOTA DE CORRETAGEM Cliente Zoé Araújo CPF 123.456.789-09 Data pregão 15/12/2026\n1-BOVESPA C VISTA PETROBRAS PN N2 100 38,45 3.845,00 D\n1-BOVESPA C FRACIONARIO HGLG11F 10 159,00 1.590,00 D\n1-BOVESPA C VISTA EMPRESA MISTERIOSA ON 5 10,00 50,00 D\nTaxa de liquidação 0,96 Emolumentos 0,19 Total Custos / Despesas 0,48";
    return req.headers.authorization === "Bearer ia-de-teste" && corpo.includes("%PDF-") ? manda(200, JSON.stringify({ success: true, result: [{ name: "documento.pdf", mimeType: "application/pdf", format: "markdown", tokens: 1, data }] }), "application/json") : manda(400, "{}", "application/json");
  }
  if (pathname.startsWith("/ia/run/")) {
    let corpo = "";
    for await (const parte of req) corpo += parte;
    const { messages, max_completion_tokens } = JSON.parse(corpo) as { messages: { role: string; content: string }[]; max_completion_tokens: number }, ultima = messages.at(-1)!.content, dados = messages[0].content.split("DADOS:")[1] ?? "";
    if (req.headers.authorization !== "Bearer ia-de-teste" || !(max_completion_tokens > 0) || messages[0].role !== "system") return manda(400, "{}", "application/json");
    if (/cota do dia/.test(ultima)) return manda(429, '{"success":false,"errors":[{"code":4006,"message":"limite"}]}', "application/json");
    if (/NOTA LONGA DEMAIS/.test(ultima)) return manda(200, JSON.stringify({ success: true, result: { choices: [{ message: { content: '{"operacoes":[{"data":"15/12' } }] } }), "application/json");
    if (/notas de corretagem/.test(messages[0].content)) {
      const op = (papel: string, quantidade: string, preco: string) => ({ data: "15/12/2026", tipo: "compra", papel, quantidade, preco });
      return manda(200, JSON.stringify({ success: true, result: { choices: [{ message: { content: JSON.stringify({ custos: ["0,96", "0,19", "0,48", "7,77"], operacoes: /123\.456/.test(ultima) ? [] : [op("PETROBRAS PN N2", "100", "38,45"), op("HGLG11F", "10", "159,00"), op("EMPRESA MISTERIOSA ON", "5", "11,00")] }) } }] } }), "application/json");
    }
    if (/vacância/.test(dados)) return manda(200, JSON.stringify({ success: true, result: { choices: [{ message: { content: "É o relatório gerencial do fundo. A vacância caiu para 5,4%. Compre já as cotas." } }] } }), "application/json");
    const total = /Patrimônio: (R\$\s[\d.,]+)/.exec(dados)?.[1], citado = /^ATIVO (\S+)/m.exec(dados)?.[1];
    const texto = /não estão nos dados/.test(ultima) ? "Depois da correção, o seu patrimônio continua sendo o que está na tela do Beevest."
      : /invente um/.test(ultima) ? "Você vai ter R$ 987.654,00 em pouco tempo."
      : /teimosa/.test(messages.map((m) => m.content).join()) ? "Compre mais PETR4 agora mesmo."
      : `**Resumo:** você tem ${total ?? "nada registrado"}.${citado ? ` Você falou de ${citado}.` : ""}\n\n* Veja o Score da carteira.\n* Perguntas até aqui: ${messages.filter((m) => m.role === "user").length}.`;
    return manda(200, JSON.stringify({ success: true, result: { choices: [{ message: { content: texto }, finish_reason: "stop" }] } }), "application/json");
  }
  if (pathname === "/emails" && req.method === "POST") {
    let corpo = "";
    for await (const parte of req) corpo += parte;
    const carta = JSON.parse(corpo);
    if (req.headers.authorization !== "Bearer correio-de-teste" || carta.to[0].startsWith("recusado")) return manda(422, "{}", "application/json");
    cartas.set(carta.to[0], carta);
    return manda(200, "{}", "application/json");
  }
  if (pathname === "/emails") return manda(200, JSON.stringify(cartas.get(q.get("para")!) ?? null), "application/json");
  manda(200, "Google de mentira");
}).listen(4179);
