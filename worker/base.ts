import type { D1Database, RateLimit } from "@cloudflare/workers-types";
import type { Context } from "hono";
import { getCookie } from "hono/cookie";
import { HTTPException } from "hono/http-exception";
import type { Correio } from "./email.ts";

export type Env = Correio & {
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
