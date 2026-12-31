import { Button, Modal } from "glisse";
import { type CSSProperties, type FormEvent, type ReactNode, useState } from "react";
import { Link, useNavigate } from "react-router";
import { avalia } from "../motor/carteira.ts";
import { Area } from "./Area.tsx";
import { AREAS } from "./areas.ts";
import { criaCarteira, type Dados, useCarteiras } from "./carteiras.ts";
import { Favo, Flor, Forma } from "./Colmeia.tsx";
import { abreConta } from "./conta.ts";
import { Lados, TelaVazia } from "./Inicio.tsx";
import { Fichas } from "./Pagina.tsx";
import { CAMPO, DeQuinze, Dinheiro, Erro, Icone, Resultado, tamanho, useAcao, useDevolveFoco } from "./ui.tsx";

const AREA = AREAS.find((a) => a.para === "/carteira")!;
/** O que cada conta mostra antes de as carteiras chegarem. `pronto` só roda com elas. */
export function ComCarteiras({ fora, children }: { fora: ReactNode; children: (dados: Dados) => ReactNode }) {
  const dados = useCarteiras();
  if (dados === null) return fora;
  if (dados === "abrindo") return <TelaVazia titulo="Carteira" className="demora"><p role="status">Abrindo…</p></TelaVazia>;
  if (dados === "falhou") return (
    <TelaVazia titulo="Carteira">
      <p role="alert">Não deu para abrir suas carteiras. Confira a internet.</p>
      <Button size="lg" variant="filled" tint="var(--color-noite)" className="mt-3 text-branco!" onClick={abreConta}>Tentar de novo</Button>
    </TelaVazia>
  );
  return children(dados);
}

export const Carteiras = () => (
  <ComCarteiras fora={<Area {...AREA} aviso={<><Link to="/conta" className="underline underline-offset-4">Entre na sua conta</Link> para criar carteiras.</>} />}>
    {(dados) => <Colmeia {...dados} />}
  </ComCarteiras>
);

/** O lugar de cada favo: coluna e fileira na janela larga, e depois no celular e no tablet. */
const lugar = (x: number, y: number, cx: number, cy: number) => ({ "--x": x, "--y": y, "--cx": cx, "--cy": cy }) as CSSProperties;
/** As carteiras ficam guardadas nestes dois grupos, e a página não cresce com elas. */
const GRUPOS = [
  { virtual: false, nome: "De verdade", icone: "carteira", onde: lugar(1, 2, 5, 3) },
  { virtual: true, nome: "Virtuais", icone: "frasco", onde: lugar(11, 2, 7, 3) },
] as const;
/** O que as carteiras contam juntas. */
const FUNCOES = [
  { nome: "Resultados", icone: "grafico", para: "/carteira/resultados", onde: lugar(4, 1, 6, 4) },
  { nome: "Dividendos", icone: "moedas", para: "/carteira/dividendos", onde: lugar(4, 3, 8, 4) },
  { nome: "Renda fixa", icone: "cadeado", para: "/carteira/renda-fixa", onde: lugar(10, 3, 5, 5) },
  { nome: "Replay", icone: "replay", para: "/carteira/replay", onde: lugar(10, 1, 7, 5) },
  { nome: "Score", icone: "medidor", para: "/carteira/score", onde: lugar(2, 3, 9, 5) },
] as const;

function Colmeia({ carteiras, ativos }: Dados) {
  const [criando, setCriando] = useState<{ nome: string; simulada: boolean }>(), [virtual, setVirtual] = useState<boolean>();
  // Com a `key`, a janela continua a mesma quando a primeira carteira aparece por baixo dela: o aviso de que a resposta se perdeu não some.
  const janela = criando && <NovaCarteira key="nova" {...criando} fecha={() => setCriando(undefined)} />;
  if (!carteiras.length) return (
    <div className="malha colmeia inicio">
      <Flor>
        <h1 className="text-[min(1.75rem,var(--c)*0.26)]! lg:text-4xl!">Carteira</h1>
        <p className="mx-auto mt-1 max-w-[min(20rem,var(--c)*1.8)] text-[min(1.0625rem,3.7vw)] leading-snug text-balance">Separe seus investimentos por corretora, por objetivo ou como preferir.</p>
        <Button size="lg" variant="filled" tint="var(--color-noite)" className="mt-3 text-branco!" onClick={() => setCriando({ nome: "", simulada: false })}>Criar carteira</Button>
      </Flor>
      <h2 className="sr-only">Ideias para começar</h2>
      <Lados itens={[
        { nome: "Longo prazo", icone: "broto", frase: "Para deixar crescer.", ao: () => setCriando({ nome: "Longo prazo", simulada: false }) },
        { nome: "Reserva", icone: "cadeado", frase: "O dinheiro dos imprevistos.", ao: () => setCriando({ nome: "Reserva", simulada: false }) },
        { nome: "Renda", icone: "moedas", frase: "FIIs e bons dividendos.", ao: () => setCriando({ nome: "Renda", simulada: false }) },
        { nome: "Carteira virtual", icone: "frasco", frase: "Teste ideias sem dinheiro real.", ao: () => setCriando({ nome: "Ideias", simulada: true }) },
      ]} />
      {janela}
    </div>
  );
  const contas = carteiras.map((k) => ({ ...k, ...avalia(k.movimentacoes, ativos) }));
  const reais = contas.filter((k) => !k.simulada), soma = (qual: "total" | "lucro" | "custo") => reais.reduce((s, k) => s + k[qual], 0);
  return (
    <div className="malha colmeia inicio baixa">
      <Flor baixa="cinco">
        {/* No celular, o conteúdo sobe para a parte larga da flor. */}
        <h1 className="text-[min(1.125rem,var(--c)*0.19)]! leading-tight! font-semibold! tracking-normal!">Suas carteiras</h1>
        <p className={`leading-tight font-bold tracking-tight my-1 ${tamanho(soma("total"))}`}><Dinheiro valor={soma("total")} /></p>
        {soma("custo") > 0 && <p className="text-[min(1rem,3.7vw,var(--c)*0.125)]"><Resultado className="placa" lucro={soma("lucro")} custo={soma("custo")} /></p>}
        {!reais.length && <p className="mx-auto max-w-[calc(var(--c)*1.8)] text-[min(1rem,3.7vw)] leading-snug text-balance">A carteira virtual não entra nesta soma.</p>}
        <span aria-hidden className="block h-[calc(var(--c)*0.3)] lg:hidden" />
      </Flor>
      <h2 className="sr-only">Carteiras</h2>
      <ul className="contents">
        {GRUPOS.map((g) => {
          const n = contas.filter((k) => k.simulada === g.virtual).length;
          return (
            <Favo key={g.nome} ao={() => setVirtual(g.virtual)} className="casa bronze lg:col-end-[span_4] lg:*:last:flex-row lg:*:last:gap-4 lg:*:last:text-left" style={g.onde} forma={<><Forma de="favo" className="lg:hidden" /><Forma de="par" className="max-lg:hidden" /></>}>
              <Icone nome={g.icone} className="size-[calc(var(--c)*0.2)] lg:size-11" />
              <span className="text-[max(0.8125rem,var(--c)*0.1)] leading-tight font-bold lg:text-xl">{g.nome}<small className="mt-0.5 block text-[max(0.75rem,var(--c)*0.09)] leading-snug font-normal lg:text-base">{n === 0 ? "Nenhuma" : n === 1 ? "1 carteira" : `${n} carteiras`}</small></span>
            </Favo>
          );
        })}
        <Favo ao={() => setCriando({ nome: "", simulada: false })} className="casa nova" style={lugar(12, 3, 9, 3)}>
          <Icone nome="mais" className="size-[calc(var(--c)*0.2)]" />
          <span className="text-[max(0.8125rem,var(--c)*0.1)] leading-tight font-bold">Nova carteira</span>
        </Favo>
        {FUNCOES.map((f) => (
          <Favo key={f.nome} para={f.para} className="casa mel" style={f.onde}>
            <Icone nome={f.icone} className="size-[calc(var(--c)*0.2)]" />
            <span className="text-[max(0.8125rem,var(--c)*0.1)] leading-tight font-bold">{f.nome}</span>
          </Favo>
        ))}
        {[2, 12].map((x) => <Favo key={x} className="casa vazio max-lg:hidden" style={lugar(x, 1, x, 1)} />)}
      </ul>
      {virtual !== undefined && <Escolha contas={contas.filter((k) => k.simulada === virtual)} virtual={virtual} aoMudar={setVirtual} cria={() => { setVirtual(undefined); setCriando({ nome: "", simulada: virtual }); }} fecha={() => setVirtual(undefined)} />}
      {janela}
      {(criando || virtual !== undefined) && <DevolveFoco />}
    </div>
  );
}
/** De uma janela para a outra, quem abriu a primeira continua sendo o mesmo favo. */
function DevolveFoco() { useDevolveFoco(); return null; }

/** A janela em que se escolhe em qual carteira entrar. */
function Escolha({ contas, virtual, aoMudar, cria, fecha }: { contas: { id: number; nome: string; total: number; lucro: number; custo: number }[]; virtual: boolean; aoMudar: (virtual: boolean) => void; cria: () => void; fecha: () => void }) {
  return (
    <Modal open onOpenChange={(abre) => abre || fecha()} title="Escolha a carteira" size="lg" className="janela">
      <div className="grid gap-3">
        <Fichas nome="Quais carteiras" valor={virtual ? "virtual" : "real"} opcoes={[["real", "De verdade"], ["virtual", "Virtuais"]]} aoMudar={(v) => aoMudar(v === "virtual")} />
        {contas.length ? <DeQuinze key={String(virtual)} itens={contas} className="divide-y divide-linha">
          {(k) => (
            <li key={k.id} className="py-1">
              <Link to={`/carteira/${k.id}`} onClick={fecha} className="opcao relative py-2">
                <span className="min-w-0 flex-1 leading-snug"><span className="block font-bold wrap-anywhere">{k.nome}</span><span className="flex flex-wrap gap-x-3 text-[0.9375rem] font-normal"><Dinheiro valor={k.total} />{k.custo > 0 && <Resultado lucro={k.lucro} custo={k.custo} />}</span></span>
                <Icone nome="volta" className="size-5 shrink-0 rotate-180 text-destaque" />
              </Link>
            </li>
          )}
        </DeQuinze> : <p className="py-2 leading-snug">{virtual ? "Você ainda não tem carteira virtual. Nela dá para testar ideias sem dinheiro real." : "Você ainda não tem carteira de verdade. Nela fica o que você investe mesmo."}</p>}
        <Button size="lg" variant="filled" className="min-h-12 text-noite!" icon={<Icone nome="mais" />} onClick={cria}>{virtual ? "Nova carteira virtual" : "Nova carteira"}</Button>
      </div>
    </Modal>
  );
}

function NovaCarteira({ nome: sugerido, simulada: comeca, fecha }: { nome: string; simulada: boolean; fecha: () => void }) {
  const irPara = useNavigate();
  const [nome, setNome] = useState(sugerido);
  const [simulada, setSimulada] = useState(comeca);
  const { ocupado, erro, tenta } = useAcao();
  const cria = (e: FormEvent) => {
    e.preventDefault();
    void tenta(async () => { const nova = await criaCarteira(nome, simulada); fecha(); if (nova) irPara(`/carteira/${nova.id}`); });
  };
  return (
    <Modal open onOpenChange={(abre) => abre || ocupado || fecha()} title="Nova carteira" size="lg" className="janela">
      <form onSubmit={cria} className="grid gap-4">
        <Fichas nome="Tipo da carteira" valor={simulada ? "virtual" : "real"} opcoes={[["real", "De verdade"], ["virtual", "Virtual"]]} aoMudar={(v) => setSimulada(v === "virtual")} />
        <p className="text-[0.9375rem] leading-snug text-suave">{simulada ? "Para testar ideias: ela não entra no seu patrimônio." : "O que você tem mesmo: ela entra no seu patrimônio."}</p>
        <label className="grid gap-1 font-semibold">Nome<input required autoFocus maxLength={40} pattern=".*\S.*" title="Escreva um nome" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Corretora, aposentadoria…" className={CAMPO} /></label>
        <Erro>{erro}</Erro>
        <Button type="submit" variant="filled" size="lg" className="text-noite!" loading={ocupado}>Criar carteira</Button>
      </form>
    </Modal>
  );
}

