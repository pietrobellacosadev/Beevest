import type { D1Database } from "@cloudflare/workers-types";
import { type Context, Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { csrf } from "hono/csrf";
import { HTTPException } from "hono/http-exception";

type Env = {
  DB: D1Database;
  GOOGLE_CLIENTE?: string;
  GOOGLE_SEGREDO?: string;
  /** Só os testes trocam estes dois, para um Google de mentira (.dev.vars.e2e). */
  GOOGLE_ENTRADA?: string;
  GOOGLE_TROCA?: string;
};
type C = Context<{ Bindings: Env }>;

const DIA = 86_400;
/** O nome `__Host-` faz o navegador recusar o cookie fora do endereço exato do site ou sem conexão segura. */
const SO_NO_SERVIDOR = { path: "/", httpOnly: true, secure: true, sameSite: "Lax", prefix: "host" } as const;

const base64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
const sorteia = () => base64url(crypto.getRandomValues(new Uint8Array(32)));
const hash = async (t: string) => base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t))));

const app = new Hono<{ Bindings: Env }>();
app.use(async (c, next) => { await next(); c.header("Cache-Control", "no-store"); });
app.use(csrf()); // outro site não consegue mandar sair nem excluir em nome da pessoa
app.notFound((c) => c.json({ erro: "Endereço não encontrado." }, 404));
app.onError((e, c) => {
  if (e instanceof HTTPException) return e.getResponse(); // recusado de propósito, como no csrf
  console.error(e);
  return c.json({ erro: "Algo deu errado. Tente de novo." }, 500);
});

const volta = (c: C) => new URL("/api/entrar/volta", c.req.url).href;
const aviso = (c: C, qual: "cancelou" | "falhou" | "desligado") => c.redirect(`/conta?aviso=${qual}`);

/** Manda para a página do Google. O cookie guarda três sorteios que só este navegador tem, e a volta só vale se combinar com eles. */
app.get("/api/entrar", async (c) => {
  if (!c.env.GOOGLE_CLIENTE || !c.env.GOOGLE_SEGREDO) return aviso(c, "desligado");
  const [estado, nonce, prova] = [sorteia(), sorteia(), sorteia()];
  setCookie(c, "entrada", `${estado}.${nonce}.${prova}`, { ...SO_NO_SERVIDOR, maxAge: 600 });
  return c.redirect(`${c.env.GOOGLE_ENTRADA ?? "https://accounts.google.com/o/oauth2/v2/auth"}?${new URLSearchParams({
    client_id: c.env.GOOGLE_CLIENTE, redirect_uri: volta(c), response_type: "code", scope: "openid email profile",
    state: estado, nonce, code_challenge: await hash(prova), code_challenge_method: "S256", prompt: "select_account",
  })}`);
});

app.get("/api/entrar/volta", async (c) => {
  const [estado, nonce, prova] = getCookie(c, "entrada", "host")?.split(".") ?? [];
  deleteCookie(c, "entrada", SO_NO_SERVIDOR);
  if (!estado || c.req.query("state") !== estado) return aviso(c, "falhou");
  if (c.req.query("error") === "access_denied") return aviso(c, "cancelou");
  try {
    const p = await quemEntrou(c, prova, nonce);
    const agora = Math.floor(Date.now() / 1000), token = sorteia();
    const { id } = (await c.env.DB.prepare(
      `INSERT INTO usuario (google, nome, email, foto, criado_em) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (google) DO UPDATE SET nome = excluded.nome, email = excluded.email, foto = excluded.foto RETURNING id`,
    ).bind(p.sub, p.name || p.email, p.email, p.picture ?? null, agora).first<{ id: number }>())!;
    await c.env.DB.batch([
      c.env.DB.prepare("DELETE FROM sessao WHERE vence_em <= ? OR hash = ?").bind(agora, await hash(getCookie(c, "sessao", "host") ?? "")),
      c.env.DB.prepare("INSERT INTO sessao (hash, usuario_id, vence_em) VALUES (?, ?, ?)").bind(await hash(token), id, agora + 30 * DIA),
    ]);
    setCookie(c, "sessao", token, { ...SO_NO_SERVIDOR, maxAge: 30 * DIA });
    return c.redirect("/conta");
  } catch (e) {
    console.error("Entrada com o Google:", String(e));
    return aviso(c, "falhou");
  }
});

/** Troca o código por quem a pessoa é. A resposta vem direto do Google, por conexão segura: por isso basta conferir os campos, sem a assinatura. */
async function quemEntrou(c: C, prova: string, nonce: string) {
  const r = await fetch(c.env.GOOGLE_TROCA ?? "https://oauth2.googleapis.com/token", {
    method: "POST", signal: AbortSignal.timeout(10_000),
    body: new URLSearchParams({ grant_type: "authorization_code", code: c.req.query("code") ?? "", redirect_uri: volta(c), client_id: c.env.GOOGLE_CLIENTE!, client_secret: c.env.GOOGLE_SEGREDO!, code_verifier: prova }),
  });
  if (!r.ok) throw new Error(`o Google respondeu ${r.status}`);
  const { id_token } = await r.json() as { id_token: string };
  const meio = atob(id_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"));
  const p = JSON.parse(new TextDecoder().decode(Uint8Array.from(meio, (l) => l.charCodeAt(0)))) as { iss: string; aud: string; exp: number; nonce: string; sub: string; email: string; name?: string; picture?: string };
  if (!/^(https:\/\/)?accounts\.google\.com$/.test(p.iss) || p.aud !== c.env.GOOGLE_CLIENTE || p.exp * 1000 < Date.now() || p.nonce !== nonce || !p.sub || !p.email) throw new Error("a identificação não confere");
  return p;
}

/** Só o hash fica no banco: quem lesse a tabela não conseguiria entrar na conta de ninguém. */
const sessao = async (c: C) => hash(getCookie(c, "sessao", "host") ?? "");

app.get("/api/conta", async (c) => c.json(await c.env.DB.prepare(
  "SELECT nome, email, foto, criado_em AS criadaEm FROM usuario JOIN sessao ON usuario_id = id WHERE hash = ? AND vence_em > unixepoch()",
).bind(await sessao(c)).first()));

app.post("/api/sair", async (c) => {
  await c.env.DB.prepare("DELETE FROM sessao WHERE hash = ?").bind(await sessao(c)).run();
  deleteCookie(c, "sessao", SO_NO_SERVIDOR);
  return c.body(null, 204);
});

/** Tudo o que é da pessoa aponta para `usuario` com ON DELETE CASCADE: apagar a linha dela apaga o resto, em todos os aparelhos. */
app.delete("/api/conta", async (c) => {
  await c.env.DB.prepare("DELETE FROM usuario WHERE id = (SELECT usuario_id FROM sessao WHERE hash = ? AND vence_em > unixepoch())").bind(await sessao(c)).run();
  deleteCookie(c, "sessao", SO_NO_SERVIDOR);
  return c.body(null, 204);
});

export default app;
