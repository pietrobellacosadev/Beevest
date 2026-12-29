import type { D1Database, RateLimit } from "@cloudflare/workers-types";
import { type Context, Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { csrf } from "hono/csrf";
import { HTTPException } from "hono/http-exception";
import { type Correio, enviaCodigo } from "./email.ts";

type Env = Correio & {
  DB: D1Database;
  LIMITE: RateLimit;
  GOOGLE_CLIENTE?: string;
  GOOGLE_SEGREDO?: string;
  /** Só os testes trocam estes dois, para um Google de mentira (.dev.vars.e2e). */
  GOOGLE_ENTRADA?: string;
  GOOGLE_TROCA?: string;
};
type C = Context<{ Bindings: Env }>;

const DIA = 86_400;
const agora = () => Math.floor(Date.now() / 1000);
const falha = (status: 400 | 409 | 429 | 503, erro: string) => new HTTPException(status, { res: Response.json({ erro }, { status }) });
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

const volta = (c: C) => new URL("/api/google/volta", c.req.url).href;
const aviso = (c: C, qual: "cancelou" | "falhou" | "desligado" | "codigo") => c.redirect(`/conta?aviso=${qual}`);

/** Manda para a página do Google. O cookie guarda três sorteios que só este navegador tem, e a volta só vale se combinar com eles. */
app.get("/api/google", async (c) => {
  if (!c.env.GOOGLE_CLIENTE || !c.env.GOOGLE_SEGREDO) return aviso(c, "desligado");
  const [estado, nonce, prova] = [sorteia(), sorteia(), sorteia()];
  setCookie(c, "entrada", `${estado}.${nonce}.${prova}`, { ...SO_NO_SERVIDOR, maxAge: 600 });
  return c.redirect(`${c.env.GOOGLE_ENTRADA ?? "https://accounts.google.com/o/oauth2/v2/auth"}?${new URLSearchParams({
    client_id: c.env.GOOGLE_CLIENTE, redirect_uri: volta(c), response_type: "code", scope: "openid email profile",
    state: estado, nonce, code_challenge: await hash(prova), code_challenge_method: "S256", prompt: "select_account",
  })}`);
});

app.get("/api/google/volta", async (c) => {
  const [estado, nonce, prova] = getCookie(c, "entrada", "host")?.split(".") ?? [];
  deleteCookie(c, "entrada", SO_NO_SERVIDOR);
  if (!estado || c.req.query("state") !== estado) return aviso(c, "falhou");
  if (c.req.query("error") === "access_denied") return aviso(c, "cancelou");
  try {
    const p = await quemEntrou(c, prova, nonce);
    const id = await contaDoGoogle(c.env.DB, p);
    if (!id) return aviso(c, "codigo");
    await abreSessao(c, id);
    return c.redirect("/conta");
  } catch (e) {
    console.error("Entrada com o Google:", String(e));
    return aviso(c, "falhou");
  }
});

async function abreSessao(c: C, usuario: number) {
  const token = sorteia();
  await c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM sessao WHERE vence_em <= ? OR hash = ?").bind(agora(), await sessao(c)),
    c.env.DB.prepare("INSERT INTO sessao (hash, usuario_id, vence_em) VALUES (?, ?, ?)").bind(await hash(token), usuario, agora() + 30 * DIA),
  ]);
  setCookie(c, "sessao", token, { ...SO_NO_SERVIDOR, maxAge: 30 * DIA });
}

/** Quem já entrou com este Google, ou a conta criada antes com o mesmo e-mail. Sem retorno, a pessoa precisa provar o e-mail pelo código. */
async function contaDoGoogle(db: D1Database, { sub, email, name = null, picture = null, hd }: Google) {
  // A senha é embaralhada junto com o e-mail: se ele mudar no Google, ela deixa de valer e a pessoa cria outra.
  const conhecida = await db.prepare(
    `UPDATE usuario SET nome = ?2, foto = ?3, senha = iif(email = ?4 OR EXISTS (SELECT 1 FROM usuario outra WHERE outra.email = ?4 AND outra.id <> usuario.id), senha, NULL), email = iif(EXISTS (SELECT 1 FROM usuario outra WHERE outra.email = ?4 AND outra.id <> usuario.id), email, ?4)
     WHERE google = ?1 RETURNING id`,
  ).bind(sub, name, picture, email).first<number>("id");
  if (conhecida) return conhecida;
  // Fora do Gmail e das empresas no Google, ele conferiu o e-mail só no dia em que a conta de lá foi criada: é pouco para abrir uma conta que já existe aqui.
  const dono = email.endsWith("@gmail.com") || !!hd;
  // O e-mail de uma empresa pode ter mudado de dono: ligar o Google encerra os acessos abertos antes e tira a foto que estava lá.
  const [, conta] = await db.batch<{ id: number }>([
    db.prepare("DELETE FROM sessao WHERE ? AND usuario_id = (SELECT id FROM usuario WHERE email = ? AND google IS NULL AND email NOT LIKE '%@gmail.com')").bind(dono ? 1 : 0, email),
    db.prepare(
      `INSERT INTO usuario (google, nome, foto, email, criado_em) VALUES (?1, ?2, ?3, ?4, ?5)
       ON CONFLICT (email) DO UPDATE SET google = ?1, nome = ?2, foto = ?3, foto_propria = iif(email LIKE '%@gmail.com', foto_propria, NULL) WHERE ?6 AND usuario.google IS NULL RETURNING id`,
    ).bind(sub, name, picture, email, agora(), dono ? 1 : 0),
  ]);
  return conta.results[0]?.id;
}

type Google = { iss: string; aud: string; exp: number; nonce: string; sub: string; email: string; email_verified: boolean; hd?: string; name?: string | null; picture?: string | null };

/** Troca o código por quem a pessoa é. A resposta vem direto do Google, por conexão segura: por isso basta conferir os campos, sem a assinatura. */
async function quemEntrou(c: C, prova: string, nonce: string) {
  const r = await fetch(c.env.GOOGLE_TROCA ?? "https://oauth2.googleapis.com/token", {
    method: "POST", signal: AbortSignal.timeout(10_000),
    body: new URLSearchParams({ grant_type: "authorization_code", code: c.req.query("code") ?? "", redirect_uri: volta(c), client_id: c.env.GOOGLE_CLIENTE!, client_secret: c.env.GOOGLE_SEGREDO!, code_verifier: prova }),
  });
  if (!r.ok) throw new Error(`o Google respondeu ${r.status}`);
  const { id_token } = await r.json() as { id_token: string };
  const meio = atob(id_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"));
  const p = JSON.parse(new TextDecoder().decode(Uint8Array.from(meio, (l) => l.charCodeAt(0)))) as Google;
  if (!/^(https:\/\/)?accounts\.google\.com$/.test(p.iss) || p.aud !== c.env.GOOGLE_CLIENTE || p.exp * 1000 < Date.now() || p.nonce !== nonce || !p.sub || !p.email || p.email_verified !== true) throw new Error("a identificação não confere");
  return { ...p, email: p.email.toLowerCase() };
}

/** O aparelho já manda a senha embaralhada (src/conta.ts). Aqui ela ganha um sorteio e mais um hash: quem lesse o banco não conseguiria usá-la. */
const guarda = async (senha: string, sal = sorteia()) => `${sal}.${await hash(sal + senha)}`;

/** Com a senha certa, manda o código que termina a entrada. Com `nova`, cadastra ou troca a senha, e ela só passa a valer com o código. */
app.post("/api/codigo", async (c) => {
  const corpo = await c.req.json<{ email?: unknown; senha?: unknown; nome?: unknown; nova?: unknown }>().catch(() => null);
  const email = String(corpo?.email ?? "").trim().toLowerCase(), senha = String(corpo?.senha ?? ""), nome = String(corpo?.nome ?? "").trim().slice(0, 80) || null;
  if (email.length > 254 || !/^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/.test(email)) throw falha(400, "Confira o e-mail digitado.");
  if (!/^[0-9a-f]{64}$/.test(senha)) throw falha(400, "Confira a senha digitada.");
  await limita(c);
  if (corpo?.nova === true) return mandaCodigo(c, { email, nome, senha: await guarda(senha) });
  const certa = await c.env.DB.prepare("SELECT senha FROM usuario WHERE email = ?").bind(email).first<string | null>("senha");
  if (!certa || certa !== await guarda(senha, certa.split(".")[0])) throw falha(400, "E-mail ou senha errados. Se a conta foi criada com o Google, continue por ele.");
  return mandaCodigo(c, { email, nome: null, senha: null });
});

/** Repete o último pedido deste navegador, sem precisar da senha de novo. */
app.post("/api/codigo/outro", async (c) => {
  const pedido = await c.env.DB.prepare("SELECT email, nome, senha FROM codigo WHERE pedido = ? AND criado_em > ?").bind(await hash(getCookie(c, "pedido", "host") ?? ""), agora() - 3600).first<Pedido>();
  if (!pedido) throw falha(400, "Este pedido venceu. Volte e comece de novo.");
  await limita(c);
  return mandaCodigo(c, pedido);
});

async function limita(c: C) {
  // shortcut: um programa ainda gasta os envios do dia ou os 5 códigos por hora de outra pessoa; pôr o Turnstile antes de publicar o site.
  // Em IPv6 cada casa tem um bloco inteiro de endereços: conta só o começo, igual em todos eles.
  const { success } = await c.env.LIMITE.limit({ key: c.req.header("cf-connecting-ip")?.split("::")[0].split(":").slice(0, 4).join(":") ?? "local" });
  if (!success) throw falha(429, "Muitos pedidos seguidos. Espere um minuto e tente de novo.");
}

type Pedido = { email: string; nome: string | null; senha: string | null };
/** Os 6 números chegam por e-mail e só valem no navegador que pediu: o cookie guarda o sorteio que falta para conferir. */
async function mandaCodigo(c: C, { email, nome, senha }: Pedido) {
  const semCorreio = !c.env.RESEND_SEGREDO;
  if (semCorreio && !import.meta.env.DEV) throw falha(503, "O envio de códigos ainda não foi configurado neste site.");
  const db = c.env.DB, pedido = sorteia(), codigo = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");
  await db.prepare("DELETE FROM codigo WHERE criado_em <= ?").bind(agora() - 3600).run();
  // Contar e gravar no mesmo comando impede que pedidos ao mesmo tempo furem o limite.
  const { meta } = await db.prepare(
    "INSERT INTO codigo (pedido, email, hash, criado_em, nome, senha) SELECT ?1, ?2, ?3, ?4, ?5, ?6 WHERE (SELECT count(*) FROM codigo WHERE email = ?2) < 5",
  ).bind(await hash(pedido), email, await hash(pedido + codigo), agora(), nome, senha).run();
  if (!meta.changes) throw falha(429, "Já foram pedidos 5 códigos para este e-mail na última hora. Espere um pouco para pedir outro.");
  if (!semCorreio)
    try {
      await enviaCodigo(c.env, new URL(c.req.url).origin, email, codigo);
    } catch (e) {
      console.error("Resend:", String(e));
      await db.prepare("DELETE FROM codigo WHERE pedido = ?").bind(await hash(pedido)).run(); // não saiu: não conta no limite
      throw falha(503, "Não deu para enviar o e-mail agora. Tente de novo em alguns minutos.");
    }
  setCookie(c, "pedido", pedido, { ...SO_NO_SERVIDOR, maxAge: 3600 }); // o código vale 10 minutos; o cookie dura mais para "Enviar outro" funcionar depois
  // Sem o Resend, o código aparece na tela, só no `npm run dev`: ao compilar, DEV vira `false` e isto some do site publicado.
  return c.json(import.meta.env.DEV && semCorreio ? { codigo } : {});
}

app.post("/api/entrar", async (c) => {
  const { codigo } = await c.req.json<{ codigo?: unknown }>().catch(() => ({ codigo: "" }));
  const db = c.env.DB, pedido = getCookie(c, "pedido", "host") ?? "";
  // Cada chamada gasta uma das 5 tentativas, antes de conferir.
  const guardado = await db.prepare("UPDATE codigo SET tentativas = tentativas + 1 WHERE pedido = ? AND tentativas < 5 AND criado_em > ? RETURNING email, hash, nome, senha")
    .bind(await hash(pedido), agora() - 600).first<Pedido & { hash: string }>();
  if (!guardado) throw falha(400, "Este código venceu. Peça outro.");
  if (guardado.hash !== await hash(pedido + String(codigo))) throw falha(400, "Código errado. Confira no e-mail.");
  const { email, nome, senha } = guardado;
  const [conta] = (await db.batch<{ id: number }>([
    // Só o cadastro manda o nome. Sem ele, é uma entrada ou uma troca de senha, e a conta já tem de existir.
    nome
      ? db.prepare("INSERT INTO usuario (email, nome, senha, criado_em) VALUES (?, ?, ?, ?) ON CONFLICT (email) DO UPDATE SET senha = excluded.senha, nome = coalesce(nome, excluded.nome) RETURNING id").bind(email, nome, senha, agora())
      : db.prepare("UPDATE usuario SET senha = coalesce(?, senha) WHERE email = ? RETURNING id").bind(senha, email),
    db.prepare("DELETE FROM codigo WHERE email = ?").bind(email),
    ...(senha ? [
      // Senha nova encerra os acessos abertos com a antiga.
      db.prepare("DELETE FROM sessao WHERE usuario_id = (SELECT id FROM usuario WHERE email = ?)").bind(email),
      // Fora do Gmail, um e-mail pode trocar de dono: quem prova que ele é seu agora solta o Google ligado antes, com as fotos.
      db.prepare("UPDATE usuario SET google = NULL, nome = coalesce(?, nome), foto = NULL, foto_propria = NULL WHERE email = ? AND google IS NOT NULL AND email NOT LIKE '%@gmail.com'").bind(nome, email),
    ] : []),
  ]))[0].results;
  if (!conta) throw falha(400, "Não há conta com este e-mail. Volte e cadastre-se.");
  await abreSessao(c, conta.id);
  deleteCookie(c, "pedido", SO_NO_SERVIDOR);
  return c.body(null, 204);
});

/** Só o hash fica no banco: quem lesse a tabela não conseguiria entrar na conta de ninguém. */
const sessao = async (c: C) => hash(getCookie(c, "sessao", "host") ?? "");

/** A conta aberta neste navegador, se for a do e-mail que está na tela: em outra aba, a pessoa pode ter saído ou entrado em outra. */
const DONO = "(SELECT id FROM usuario JOIN sessao ON usuario_id = id WHERE hash = ? AND vence_em > unixepoch() AND email = ?)";

app.get("/api/conta", async (c) => {
  const conta = await c.env.DB.prepare(
    "SELECT nome, email, coalesce(foto_propria, foto) AS foto, google IS NOT NULL AS google, criado_em AS criadaEm FROM usuario JOIN sessao ON usuario_id = id WHERE hash = ? AND vence_em > unixepoch()",
  ).bind(await sessao(c)).first();
  return c.json(conta && { ...conta, google: !!conta.google });
});

/** O navegador já manda a foto pequena (src/conta.ts). */
app.put("/api/foto", async (c) => {
  const { email, foto } = await c.req.json<{ email?: unknown; foto?: unknown }>().catch(() => ({ email: "", foto: "" }));
  if (typeof foto !== "string" || foto.length > 100_000 || !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(foto)) throw falha(400, "Não deu para usar essa foto. Tente com outra.");
  const { meta } = await c.env.DB.prepare(`UPDATE usuario SET foto_propria = ? WHERE id = ${DONO}`).bind(foto, await sessao(c), String(email)).run();
  if (!meta.changes) throw falha(409, "A foto não mudou: esta conta não está mais aberta neste navegador. Atualize a página e entre de novo.");
  return c.body(null, 204);
});

app.post("/api/sair", async (c) => {
  await c.env.DB.prepare("DELETE FROM sessao WHERE hash = ?").bind(await sessao(c)).run();
  deleteCookie(c, "sessao", SO_NO_SERVIDOR);
  return c.body(null, 204);
});

/** Tudo o que é da pessoa aponta para `usuario` com ON DELETE CASCADE: apagar a linha dela apaga o resto, em todos os aparelhos. */
app.delete("/api/conta", async (c) => {
  const { email } = await c.req.json<{ email?: unknown }>().catch(() => ({ email: "" }));
  const db = c.env.DB, quem = [await sessao(c), String(email)];
  const [, apagada] = await db.batch([
    db.prepare(`DELETE FROM codigo WHERE email = (SELECT email FROM usuario WHERE id = ${DONO})`).bind(...quem),
    db.prepare(`DELETE FROM usuario WHERE id = ${DONO}`).bind(...quem),
  ]);
  if (!apagada.meta.changes) throw falha(409, "Nada foi apagado: esta conta não está mais aberta neste navegador. Atualize a página e entre de novo.");
  deleteCookie(c, "sessao", SO_NO_SERVIDOR);
  return c.body(null, 204);
});

export default app;
