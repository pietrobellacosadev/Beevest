import { Button, Dialog, Spinner } from "glisse";
import { type ReactNode, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { Lista, Selo } from "./Area.tsx";
import { abreConta, type Conta as Dados, excluiConta, sair, useConta } from "./conta.ts";
import { TelaVazia } from "./Inicio.tsx";
import { Icone } from "./ui.tsx";

/** O que o servidor avisa pelo endereço quando a pessoa volta do Google (worker/index.ts), e a despedida de quem excluiu a conta. */
const AVISOS: Record<string, ReactNode> = {
  cancelou: "Você saiu da página do Google antes de terminar. É só tentar de novo.",
  falhou: "Não deu para confirmar sua conta do Google. Tente de novo.",
  desligado: "A entrada com o Google ainda não foi configurada neste site.",
  excluida: <>Sua conta foi excluída. Se quiser, tire também o Beevest da lista de <a className="font-semibold underline" href="https://myaccount.google.com/connections" target="_blank" rel="noreferrer">apps conectados ao Google</a>.</>,
};

export function Conta() {
  const conta = useConta();
  if (conta === "abrindo") return <TelaVazia titulo="Minha conta" className="demora"><p role="status" className="flex items-center justify-center gap-2"><Spinner />Abrindo…</p></TelaVazia>;
  if (conta === "falhou") return (
    <TelaVazia titulo="Minha conta">
      <p role="alert">Não deu para abrir sua conta. Confira a internet.</p>
      <Button size="lg" variant="filled" tint="var(--color-noite)" className="mt-3 text-branco!" onClick={abreConta}>Tentar de novo</Button>
    </TelaVazia>
  );
  return conta ? <Dentro {...conta} /> : <Fora />;
}

/** O painel âmbar, igual ao das outras áreas, com o resto da página ao lado. */
const Moldura = ({ foto, children, lado }: { foto?: ReactNode; children: ReactNode; lado?: ReactNode }) => (
  <div className="malha area">
    <section className="painel painel-mel md:max-lg:col-span-2">
      {foto ?? <Selo icone="pessoa" className="w-16 lg:w-20 alto:w-32" />}
      <h1 className="mt-4 lg:mt-auto lg:pt-6 alto:text-6xl">Minha conta</h1>
      {children}
    </section>
    {lado}
  </div>
);

function Fora() {
  const aviso = AVISOS[useSearchParams()[0].get("aviso") ?? ""];
  return (
    <Moldura lado={<>
      <section className="painel">
        <h2>O que o Google envia</h2>
        <Lista itens={[
          ["Seu nome", "pessoa", "Para chamar você pelo nome."],
          ["Seu e-mail", "carta", "Mostra com qual conta você entrou."],
          ["Sua foto", "foto", "Aparece no menu e nesta página."],
        ]} />
      </section>
      <section className="painel">
        <h2>O que nunca chega aqui</h2>
        <Lista itens={[
          ["Sua senha", "cadeado", "Só é digitada na página do Google."],
          ["Suas mensagens", "balao", "O Beevest não pede para ler."],
          ["Arquivos e contatos", "documento", "Continuam só no Google."],
        ]} />
      </section>
    </>}>
      {aviso && <p role="alert" className="mt-4 rounded-2xl bg-noite px-4 py-3 leading-snug text-branco">{aviso}</p>}
      <p className="mt-2 text-lg leading-snug">Com ela, suas carteiras vão ficar guardadas e abrir em qualquer aparelho.</p>
      <a href="/api/entrar" className="mt-6 inline-flex min-h-12 self-start items-center gap-3 rounded-full bg-noite py-2 pr-6 pl-2 font-semibold text-branco transition-transform hover:scale-[1.03] active:scale-[0.98]">
        <span className="grid size-9 place-items-center rounded-full bg-branco"><Google /></span>Entrar com o Google
      </a>
    </Moldura>
  );
}

function Dentro({ nome, email, foto, criadaEm }: Dados) {
  const irPara = useNavigate();
  const [excluindo, setExcluindo] = useState(false);
  const [ocupado, setOcupado] = useState<"sair" | "excluir">();
  const [erro, setErro] = useState("");
  const faz = async (qual: "sair" | "excluir") => {
    setOcupado(qual);
    setErro("");
    try {
      await (qual === "sair" ? sair() : excluiConta());
      irPara(qual === "sair" ? "/conta" : "/conta?aviso=excluida", { replace: true });
    } catch {
      setErro(qual === "sair" ? "Não deu para sair. Confira a internet e tente de novo." : "Não deu para excluir. Confira a internet e tente de novo.");
      setExcluindo(false);
      setOcupado(undefined);
    }
  };
  return (
    <Moldura
      foto={foto ? <Retrato foto={foto} className="w-16 lg:w-20 alto:w-32" /> : undefined}
      lado={<>
        <section className="painel">
          <h2>O que guardamos</h2>
          <Lista itens={[
            ["Nome, e-mail e foto", "pessoa", "Vêm do Google a cada entrada."],
            ["Seus acessos", "cadeado", "Cada um vale por 30 dias."],
            ["Data de criação", "calendario", new Date(criadaEm * 1000).toLocaleDateString("pt-BR", { dateStyle: "long" })],
          ]} />
        </section>
        <section className="painel">
          <h2>Sair ou excluir</h2>
          {erro && <p role="alert" className="mt-3 font-semibold">{erro}</p>}
          <div className="flex flex-1 flex-col divide-y divide-linha *:flex *:flex-1 *:flex-col *:items-start *:justify-center *:gap-3 *:py-5 *:last:pb-0">
            <div>
              <p className="leading-snug text-suave">Ao sair, sua conta continua guardada. É só entrar de novo.</p>
              <Button size="lg" loading={ocupado === "sair"} disabled={!!ocupado} icon={<Icone nome="sair" />} onClick={() => faz("sair")}>Sair deste aparelho</Button>
            </div>
            <div>
              <p className="leading-snug text-suave">Ao excluir, tudo o que guardamos sobre você é apagado.</p>
              <Button size="lg" disabled={!!ocupado} icon={<Icone nome="lixeira" />} onClick={() => setExcluindo(true)}>Excluir a conta</Button>
            </div>
          </div>
        </section>
      </>}
    >
      <p className="mt-3 text-xl leading-snug font-bold wrap-anywhere">{nome}</p>
      <p className="leading-snug wrap-anywhere">{email}</p>
      <Dialog
        open={excluindo} onOpenChange={(abre) => ocupado || setExcluindo(abre)} title="Excluir sua conta?"
        description="Seus dados no Beevest são apagados agora, em todos os aparelhos, e não dá para desfazer. Sua conta do Google continua como está."
        actions={<>
          <Button disabled={!!ocupado} onClick={() => setExcluindo(false)}>Cancelar</Button>
          <Button variant="filled" tint="var(--color-bronze)" className="text-branco!" loading={ocupado === "excluir"} onClick={() => faz("excluir")}>Excluir a conta</Button>
        </>}
      />
    </Moldura>
  );
}

/** A foto no formato de um favo. Se ela não abrir, fica o desenho de uma pessoa. */
export function Retrato({ foto, className = "" }: { foto: string; className?: string }) {
  const [quebrada, setQuebrada] = useState(false);
  return quebrada ? <Icone nome="pessoa" className={className} /> : <img src={foto} alt="" referrerPolicy="no-referrer" onError={() => setQuebrada(true)} className={`retrato ${className}`} />;
}

const Google = () => (
  <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);
