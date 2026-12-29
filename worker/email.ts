import { html } from "hono/html";

export type Correio = { RESEND_SEGREDO?: string; REMETENTE: string; /** Só os testes trocam, para um Resend de mentira. */ RESEND_ENDERECO?: string };

export async function enviaCodigo(env: Correio, site: string, email: string, codigo: string) {
  const r = await fetch(env.RESEND_ENDERECO ?? "https://api.resend.com/emails", {
    method: "POST", signal: AbortSignal.timeout(10_000),
    // Sem user-agent o Resend recusa o pedido, e o Worker não manda um sozinho.
    headers: { authorization: `Bearer ${env.RESEND_SEGREDO}`, "content-type": "application/json", "user-agent": "beevest/1.0" },
    body: JSON.stringify({
      from: env.REMETENTE, to: [email], subject: `${codigo} é o seu código do Beevest`, html: String(await mensagem(site, codigo)),
      text: `Seu código para entrar no Beevest é ${codigo}. Ele vale por 10 minutos. Se você não pediu, não passe o código para ninguém: sem ele, a conta não abre.`,
    }),
  });
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
}

/** Tabelas e estilos em cada peça porque os programas de e-mail ignoram o resto. */
const mensagem = (site: string, codigo: string) => html`<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light" />
    <title>Código de acesso</title>
  </head>
  <body style="margin: 0; padding: 0; background: #040b25;">
    <div style="display: none; max-height: 0; overflow: hidden;">Digite no site para entrar. Vale por 10 minutos.</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background: #040b25;">
      <tr>
        <td align="center" style="padding: 32px 16px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 480px; font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #040b25;">
            <tr>
              <td align="center" bgcolor="#ffa300" style="background: #ffa300; border-radius: 24px 24px 0 0; padding: 28px 24px;">
                <img src="${site}/marca/icone-192.png" width="72" height="72" alt="" style="display: block; border-radius: 16px;" />
                <p style="margin: 14px 0 0; font-size: 22px; line-height: 1.2; font-weight: 700;">Beevest</p>
              </td>
            </tr>
            <tr>
              <td align="center" bgcolor="#fffbff" style="background: #fffbff; border-radius: 0 0 24px 24px; padding: 32px 24px 36px;">
                <p style="margin: 0; font-size: 16px; line-height: 1.5;">Seu código para entrar:</p>
                <p style="margin: 18px 0; font-size: 42px; line-height: 1; font-weight: 700; letter-spacing: 8px; padding-left: 8px;">${codigo}</p>
                <p style="margin: 0; font-size: 15px; line-height: 1.5; color: #4b5062;">Ele vale por 10 minutos e só funciona no aparelho em que você pediu. Não passe para ninguém.</p>
                <p style="margin: 14px 0 0; font-size: 15px; line-height: 1.5; color: #4b5062;">Se você não pediu, pode ignorar: sem o código, a conta não abre.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
