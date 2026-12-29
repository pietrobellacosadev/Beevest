import { Spinner } from "glisse";
import { type ComponentProps, type CSSProperties, type FormEvent, type ReactNode, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useLocation, useSearchParams } from "react-router";
import { Flor } from "./Colmeia.tsx";
import { entraComCodigo, type NoComputador, pedeCodigo, pedeOutro, useEndereco } from "./conta.ts";
import { Lados } from "./Inicio.tsx";
import { Icone } from "./ui.tsx";

/** O que o servidor avisa pelo endereço quando a pessoa volta do Google (worker/index.ts), e a despedida de quem excluiu a conta. */
const AVISOS: Record<string, ReactNode> = {
  cancelou: "Você saiu da página do Google antes de terminar. É só tentar de novo.",
  falhou: "Não deu para confirmar sua conta do Google. Tente de novo.",
  codigo: "Já existe uma conta com esse e-mail. Entre com a sua senha ou crie uma em “Esqueci a senha”.",
  desligado: "A entrada com o Google ainda não foi configurada neste site.",
  excluida: <>Sua conta foi excluída. Se entrava com o Google, tire o Beevest dos <a className="font-semibold underline" href="https://myaccount.google.com/connections" target="_blank" rel="noreferrer">apps conectados</a>.</>,
};

const BOTAO = "inline-flex min-h-12 items-center justify-center gap-3 rounded-full font-semibold transition-transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-70";
const CHEIO = `${BOTAO} bg-noite px-4 text-branco`;
const CAMPO = "min-h-12 w-full rounded-full border-2 border-noite bg-branco px-5 text-noite";
const LINK = "min-h-11 font-bold underline underline-offset-4";

/** O nome do campo fica dentro dele: três campos com o nome em cima não cabem na flor. */
const Campo = ({ nome, children, ...resto }: ComponentProps<"input"> & { nome: string }) => (
  <div className="relative mt-2 text-left">
    <label><span className="absolute top-1.5 left-5.5 text-xs leading-none font-semibold text-noite">{nome}</span><input required {...resto} className={`${CAMPO} pt-4`} /></label>
    {children}
  </div>
);

/** Em celular pequeno, o aviso nasceria acima do que está na tela. */
const mostra = (aviso: HTMLElement | null) => aviso?.scrollIntoView({ block: "nearest" });

/** Entrar, criar a conta e trocar a senha são a mesma tela: os três terminam com o código do e-mail. */
const MODOS = {
  entrar: { titulo: "Entrar", botao: "Entrar", antes: "Ainda não tem conta?", troca: "Cadastre-se", para: "criar" },
  criar: { titulo: "Crie sua conta", botao: "Criar conta", antes: "Já tem conta?", troca: "Entre", para: "entrar" },
  esqueci: { titulo: "Crie outra senha", botao: "Trocar a senha", antes: "Lembrou?", troca: "Entre", para: "entrar" },
} as const;
type Modo = keyof typeof MODOS;

export function Entrar() {
  const [enderecos] = useSearchParams();
  const [email, setEmail] = useState("");
  const [trocando, setTrocando] = useState(false);
  const [nome, setNome] = useState("");
  const [visivel, setVisivel] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
  const mudaEndereco = useEndereco();
  // No histórico, e não na memória: o celular pode recarregar a página enquanto a pessoa busca o código no e-mail.
  const enviado: { email: string; modo: Modo; codigo?: string } | null = useLocation().state;
  const [modo, setModo] = useState<Modo>(enviado?.modo ?? "entrar");
  const recomeca = () => mudaEndereco();
  const [ocupado, setOcupado] = useState(false);
  const [resposta, setResposta] = useState<string>(); // enquanto a pessoa não faz nada aqui, vale o aviso do endereço
  const recado = resposta ?? AVISOS[enderecos.get("aviso") ?? ""];
  const tenta = async (acao: () => Promise<unknown>) => {
    setOcupado(true);
    setResposta("");
    try { await acao(); } catch (e) { setResposta((e as Error).message); }
    setOcupado(false);
    if (!campo.current) return;
    campo.current.value = ""; // cheio, ele não aceitaria o código novo por cima
    campo.current.focus();
  };
  const envia = (para: string, pedido: () => Promise<NoComputador>, depois = "") => tenta(async () => {
    mudaEndereco("", { email: para, modo, ...(await pedido()) });
    setResposta(depois);
  });
  const pede = (e: FormEvent<HTMLFormElement>) => {
    const senha = String(new FormData(e.currentTarget).get("senha"));
    aoEnviar(e, () => void envia(email, () => pedeCodigo({ email, senha, nova: modo !== "entrar", ...(modo === "criar" && { nome }) })));
  };
  const muda = (novo: Modo) => {
    flushSync(() => { setModo(novo); setResposta(""); });
    document.querySelector("h1")?.focus(); // o botão usado some ou muda de nome: o leitor de tela anuncia o título novo
  };
  const { titulo, botao, antes, troca, para } = MODOS[modo];
  const aoEnviar = (e: FormEvent, acao: () => void) => { e.preventDefault(); if (!ocupado) acao(); };
  const confere = (e: FormEvent<HTMLFormElement>) => {
    const codigo = String(new FormData(e.currentTarget).get("codigo"));
    aoEnviar(e, () => void tenta(() => entraComCodigo(codigo).then(recomeca)));
  };
  return (
    <div className="malha colmeia inicio entrar" style={{ "--minimo": `${10.25 + (modo === "criar" && !enviado ? 1.25 : 0) + (recado ? 2.25 : 0)}rem` } as CSSProperties}>
      <Flor>
        <h1 tabIndex={-1} className="text-[min(1.75rem,var(--c)*0.15)]! outline-none">{enviado ? "Confira seu e-mail" : titulo}</h1>
        {/* O recado toma o lugar da explicação: os dois juntos não cabem na flor. */}
        {recado && <p ref={mostra} role="alert" className="mt-2 scroll-mt-24 rounded-2xl bg-noite px-4 py-2 text-[0.9375rem] leading-snug text-branco">{recado}</p>}
        {enviado ? (
          <form key="codigo" onSubmit={confere} className="mt-2">
            {!recado && <p className="leading-snug text-balance wrap-anywhere">Enviamos um código de 6 números para <strong className="line-clamp-2">{enviado.email}</strong> Ele vale por 10 minutos.</p>}
            {enviado.codigo && <p className="mt-2 leading-snug">Neste computador, sem o Resend, o código é <strong>{enviado.codigo}</strong>.</p>}
            <label className="mt-4 block text-left font-semibold">Código
              <input ref={campo} name="codigo" required autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" onInput={({ currentTarget: c }) => { c.value = c.value.replace(/\D/g, "").slice(0, 6); }} title="Os 6 números do e-mail" className={`${CAMPO} mt-1 text-2xl font-bold tracking-[0.35em]`} />
            </label>
            <button className={`${CHEIO} mt-3 w-full`} aria-busy={ocupado}>{ocupado && <Spinner />}Continuar</button>
            <div className="mt-2 flex flex-wrap justify-between gap-x-4 *:min-h-11 *:font-semibold *:underline *:underline-offset-4">
              <button type="button" disabled={ocupado} onClick={() => envia(enviado.email, pedeOutro, "Enviamos outro código. O anterior não vale mais.")}>Enviar outro</button>
              <button type="button" disabled={ocupado} onClick={() => (setEmail(enviado.email), setTrocando(true), setResposta(""), recomeca())}>Trocar o e-mail</button>
            </div>
          </form>
        ) : (
          <form key="email" onSubmit={pede}>
            {modo === "criar" && <Campo nome="Nome" autoComplete="name" maxLength={80} pattern=".*\S.*" title="Escreva seu nome" value={nome} onChange={(e) => setNome(e.target.value)} />}
            <Campo nome="Seu e-mail" type="email" autoFocus={trocando} maxLength={254} autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Campo key={modo} nome={modo === "entrar" ? "Senha" : "Crie uma senha de 8 letras ou mais"} name="senha" type={visivel ? "text" : "password"} minLength={modo === "entrar" ? undefined : 8} maxLength={200} autoComplete={modo === "entrar" ? "current-password" : "new-password"} autoCapitalize="none" spellCheck={false}>
              <button type="button" aria-label="Mostrar a senha" aria-pressed={visivel} onClick={() => setVisivel(!visivel)} className="absolute top-0.5 right-1.5 grid size-11 place-items-center rounded-full text-noite"><Icone nome={visivel ? "olhoFechado" : "olho"} className="size-5" /></button>
            </Campo>
            {modo === "esqueci" && /@(?!gmail\.com$)./i.test(email) && <p className="mt-2 text-[0.9375rem] leading-snug">Se você entrava pelo Google, passe a usar esta senha.</p>}
            <button className={`${CHEIO} mt-2.5 w-full`} aria-busy={ocupado}>{ocupado && <Spinner />}{botao}</button>
            {modo !== "esqueci" && <>
              <p className="my-1 flex items-center gap-3 leading-snug before:h-px before:flex-1 before:bg-noite/40 after:h-px after:flex-1 after:bg-noite/40">ou</p>
              <a href="/api/google" className={`${BOTAO} w-full border-2 border-noite px-4`}>
                <span className="grid size-8 place-items-center rounded-full bg-branco"><Google /></span>Continuar com o Google
              </a>
            </>}
            <p className="mt-1 text-[0.9375rem] leading-snug">{antes} <button type="button" onClick={() => muda(para)} className={LINK}>{troca}</button></p>
            {modo === "entrar" && <button type="button" onClick={() => muda("esqueci")} className={`${LINK} -mt-2 text-[0.9375rem]`}>Esqueci a senha</button>}
          </form>
        )}
      </Flor>
      <Lados className="hidden lg:contents" itens={[
        { nome: "Senha e código", icone: "cadeado", frase: "Dois passos protegem a conta." },
        { nome: "Pelo Google", icone: "pessoa", frase: "Guardamos nome, e-mail e foto." },
        { nome: "Pelo e-mail", icone: "carta", frase: "Guardamos nome e e-mail." },
        { nome: "Você decide", icone: "lixeira", frase: "Exclua a conta quando quiser." },
      ]} />
      <p className="col-span-10 col-start-3 row-start-4 mx-auto mt-[calc(var(--c)*0.36)] max-w-[88vw] text-center text-[0.9375rem] leading-snug text-suave lg:hidden">Guardamos o seu nome e e-mail e, se você usar o Google, também a foto.</p>
    </div>
  );
}

const Google = () => (
  <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);
