import type { D1Database, RateLimit } from "@cloudflare/workers-types";
import type { Context } from "hono";
import { getCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import type { IA } from "./beeai.ts";
import type { Correio } from "./email.ts";

export type Env = Correio & IA & {
  DB: D1Database;
  LIMITE: RateLimit;
  GOOGLE_CLIENTE?: string;
  GOOGLE_SEGREDO?: string;
  /** Só os testes trocam estes dois, para um Google de mentira (.dev.vars.e2e). */
  GOOGLE_ENTRADA?: string;
  GOOGLE_TROCA?: string;
};
export type C = Context<{ Bindings: Env }>;

export const falha = (status: 400 | 401 | 404 | 409 | 429 | 503, erro: string) => new HTTPException(status, { res: Response.json({ erro }, { status }) });

export const base64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
export const hash = async (t: string) => base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t))));

/** Só o hash fica no banco: quem lesse a tabela não conseguiria entrar na conta de ninguém. */
export const sessao = async (c: Context) => hash(getCookie(c, "sessao", "host") ?? "");
/** Na frente de tudo o que é da pessoa: só segue quem entrou, com o número dela em `dono`. */
export const soDono = createMiddleware<{ Bindings: Env; Variables: { dono: number } }>(async (c, next) => {
  // O navegador diz de quem é a tela: em outra aba, a pessoa pode ter entrado em outra conta, e a compra iria parar nela.
  const dono = await c.env.DB.prepare("SELECT usuario_id FROM sessao JOIN usuario ON usuario.id = usuario_id WHERE hash = ?1 AND vence_em > unixepoch() AND (?2 IS NULL OR email = ?2)").bind(await sessao(c), decodeURIComponent(c.req.header("conta") ?? "") || null).first<number>("usuario_id");
  if (!dono) throw falha(401, "Sua entrada venceu. Entre de novo em Minha conta.");
  c.set("dono", dono);
  await next();
});
