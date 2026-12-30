import { Pagina, Painel } from "./Pagina.tsx";

/** A política de privacidade. O Google pede uma para abrir a entrada a todos: mudou o que o site guarda ou envia, mude aqui também. */
const PARTES: [string, string[]][] = [
  ["O que fica guardado", [
    "Da sua conta: nome, e-mail e a foto, se houver. A senha é embaralhada, e ninguém consegue lê-la.",
    "O que você registra: carteiras, movimentações, títulos, metas, ativos favoritos e alertas.",
    "As últimas conversas com a BeeAI e as explicações que ela escreveu.",
    "Um cookie que mantém você conectado por 30 dias. Não há cookie de propaganda nem de rastreamento.",
  ]],
  ["Entrar com o Google", [
    "O Google informa ao Beevest seu nome, e-mail e foto, e só isso. Eles servem para criar e mostrar a sua conta.",
    "O Beevest não vê sua senha do Google nem acessa seus e-mails, contatos ou arquivos.",
  ]],
  ["Quem recebe dados", [
    "A Cloudflare hospeda o site e o banco de dados.",
    "O Resend envia os códigos de entrada e os alertas para o seu e-mail.",
    "A BeeAI roda na Cloudflare. Quando você usa, ela recebe a pergunta e os números da tela. O PDF que você envia é lido na hora e não fica guardado.",
    "Esses serviços podem guardar os dados fora do Brasil. Nada é vendido nem usado em anúncios.",
  ]],
  ["Você decide", [
    "Dá para corrigir ou excluir cada carteira, movimentação, meta, alerta e conversa na própria tela.",
    "“Excluir a conta”, em Minha conta, apaga tudo na hora. As cópias de segurança automáticas da Cloudflare somem em até 30 dias.",
    "Quem administra o Beevest tem acesso técnico ao banco de dados e só o usa para manter o site funcionando.",
  ]],
];

export const SeusDados = () => (
  <Pagina titulo="Privacidade" area="/conta" frase="O que o Beevest guarda, para que serve e como apagar. Vale desde 30 de dezembro de 2026.">
    {PARTES.map(([titulo, itens], i) => (
      <Painel key={titulo} titulo={titulo} className={i === 3 ? "xl:col-span-3" : ""}><ul className="mt-3 list-disc space-y-2 pl-5 leading-snug">{itens.map((t) => <li key={t}>{t}</li>)}</ul></Painel>
    ))}
    <section className="painel xl:col-span-3"><p className="leading-snug text-suave">Dúvidas ou pedidos sobre os seus dados: <a href="https://github.com/pietrobellacosadev/Beevest/issues" target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-4">fale com quem faz o Beevest</a>. A página é pública: não escreva dados pessoais nela.</p></section>
  </Pagina>
);
