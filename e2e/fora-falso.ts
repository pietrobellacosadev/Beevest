import { createHash, randomUUID } from "node:crypto";
import { createServer } from "node:http";

/** Um Google e um Resend de mentira para os testes: a página de escolher a conta, a troca do código, com as mesmas conferências do verdadeiro, e uma caixa de entrada. */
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
