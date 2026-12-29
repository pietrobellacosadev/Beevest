import { html } from "hono/html";

export type Correio = { RESEND_SEGREDO?: string; REMETENTE: string; /** Só os testes trocam, para um Resend de mentira. */ RESEND_ENDERECO?: string; /** O endereço do site publicado, para o link dos e-mails de alerta. */ SITE?: string };

import { diaBr } from "../motor/carteira.ts";
import type { Aviso } from "./alertas.ts";

async function manda(env: Correio, carta: { to: string[]; subject: string; html: string; text: string }, unica = "") {
  const r = await fetch(env.RESEND_ENDERECO ?? "https://api.resend.com/emails", {
    method: "POST", signal: AbortSignal.timeout(10_000),
    // Sem user-agent o Resend recusa o pedido, e o Worker não manda um sozinho.
    headers: { authorization: `Bearer ${env.RESEND_SEGREDO}`, "content-type": "application/json", "user-agent": "beevest/1.0", ...(unica && { "idempotency-key": unica }) }, // com a mesma chave, o Resend não manda a carta de novo
    body: JSON.stringify({ from: env.REMETENTE, ...carta }),
  });
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
}

export const enviaCodigo = async (env: Correio, site: string, email: string, codigo: string) => manda(env, {
  to: [email], subject: `${codigo} é o seu código do Beevest`,
  html: String(await mensagem(site, "Código de acesso", "Digite no site para entrar. Vale por 10 minutos.", html`
                <p style="margin: 0; font-size: 16px; line-height: 1.5;">Seu código para entrar:</p>
                <p style="margin: 18px 0; font-size: 42px; line-height: 1; font-weight: 700; letter-spacing: 8px; padding-left: 8px;">${codigo}</p>
                <p style="margin: 0; font-size: 15px; line-height: 1.5; color: #4b5062;">Ele vale por 10 minutos e só funciona no aparelho em que você pediu. Não passe para ninguém.</p>
                <p style="margin: 14px 0 0; font-size: 15px; line-height: 1.5; color: #4b5062;">Se você não pediu, pode ignorar: sem o código, a conta não abre.</p>`)),
  text: `Seu código para entrar no Beevest é ${codigo}. Ele vale por 10 minutos. Se você não pediu, não passe o código para ninguém: sem ele, a conta não abre.`,
});

// Criar um destes custa caro, e o Worker grátis tem 10 ms: ficam prontos aqui.
const [REAIS, MIUDO] = [2, 8].map((casas) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: casas })), reais = (v: number) => (v < 0.1 ? MIUDO : REAIS).format(v), CABEM = 15;
const frase = (a: Aviso) => `${a.nome} ${a.acima ? "subiu" : "caiu"} até ${reais(a.valor)}: fechou em ${reais(a.preco)} em ${diaBr(a.data)}.${a.salto ? " É uma mudança grande demais para um dia: pode ser um desdobramento ou grupamento. Confira antes." : ""}`;
export const enviaAlertas = async (env: Correio, email: string, avisos: Aviso[], unica: string) => manda(env, {
  to: [email], subject: avisos.length === 1 ? `${avisos[0].nome} chegou a ${reais(avisos[0].valor)}` : `${avisos.length} alertas de preço no Beevest`,
  html: String(await mensagem(env.SITE, "Alerta de preço", frase(avisos[0]), html`
                ${avisos.slice(0, CABEM).map((a) => html`<p style="margin: 0 0 14px; font-size: 17px; line-height: 1.5;">${frase(a)}</p>`)}
                ${avisos.length > CABEM ? html`<p style="margin: 0 0 14px; font-size: 17px; line-height: 1.5;">E mais ${avisos.length - CABEM} no site.</p>` : ""}
                ${env.SITE ? html`<p style="margin: 22px 0;"><a href="${env.SITE}/mercado/alertas" style="display: inline-block; background: #ffa300; color: #040b25; border-radius: 99px; padding: 14px 26px; font-weight: 700; text-decoration: none;">Ver meus alertas</a></p>` : ""}
                <p style="margin: 0; font-size: 15px; line-height: 1.5; color: #4b5062;">Você pediu este aviso no Beevest. Ele olha só o preço de fechamento e não é uma recomendação de compra ou venda.</p>`)),
  text: `${avisos.slice(0, CABEM).map(frase).join("\n")}\n\nVocê pediu este aviso no Beevest. Ele olha só o preço de fechamento e não é uma recomendação de compra ou venda.`,
}, unica);

/** Tabelas e estilos em cada peça porque os programas de e-mail ignoram o resto. */
const mensagem = (site: string | undefined, titulo: string, resumo: string, corpo: unknown) => html`<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light" />
    <title>${titulo}</title>
  </head>
  <body style="margin: 0; padding: 0; background: #040b25;">
    <div style="display: none; max-height: 0; overflow: hidden;">${resumo}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background: #040b25;">
      <tr>
        <td align="center" style="padding: 32px 16px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 480px; font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #040b25;">
            <tr>
              <td align="center" bgcolor="#ffa300" style="background: #ffa300; border-radius: 24px 24px 0 0; padding: 28px 24px;">
                ${site ? html`<img src="${site}/marca/icone-192.png" width="72" height="72" alt="" style="display: block; border-radius: 16px;" />` : ""}
                <p style="margin: 14px 0 0; font-size: 22px; line-height: 1.2; font-weight: 700;">Beevest</p>
              </td>
            </tr>
            <tr>
              <td align="center" bgcolor="#fffbff" style="background: #fffbff; border-radius: 0 0 24px 24px; padding: 32px 24px 36px;">${corpo}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
