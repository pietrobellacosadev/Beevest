import { Button, Modal } from "glisse";
import { type CSSProperties, type FormEvent, type ReactNode, useState } from "react";
import { Link, useNavigate } from "react-router";
import { avalia } from "../motor/carteira.ts";
import { Area } from "./Area.tsx";
import { AREAS } from "./areas.ts";
import { criaCarteira, type Dados, useCarteiras } from "./carteiras.ts";
import { Favo, Flor } from "./Colmeia.tsx";
import { abreConta } from "./conta.ts";
import { Lados, TelaVazia } from "./Inicio.tsx";
import { Fichas } from "./Pagina.tsx";
import { CAMPO, Dinheiro, Erro, Icone, Resultado, tamanho, useAcao } from "./ui.tsx";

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

/** O que as carteiras contam juntas. No computador, os favos das pontas são destas funções. */
const FUNCOES = [
  { nome: "Resultados", icone: "grafico", para: "/carteira/resultados", onde: [2, 1] },
  { nome: "Replay", icone: "replay", para: "/carteira/replay", onde: [12, 1] },
  { nome: "Dividendos", icone: "moedas", para: "/carteira/dividendos", onde: [2, 3] },
  { nome: "Renda fixa", icone: "cadeado", para: "/carteira/renda-fixa", onde: [12, 3] },
  { nome: "Score", icone: "medidor", para: "/carteira/score", onde: [1, 2] },
] as const;
/** Onde cabe cada carteira. No computador, em volta da flor, começando pelos lados; no celular e no tablet, embaixo dela, três e duas por fileira. Daí em diante, fileiras inteiras. */
const EM_VOLTA = [[3, 2], [11, 2], [4, 1], [10, 1], [4, 3], [10, 3]], PONTAS = [[2, 1], [12, 1], [2, 3], [12, 3], [1, 2], [13, 2]];
const fileiras = (uma: number[], outra: number[], comeca = 4) => (i: number) => {
  const par = uma.length + outra.length, linha = i % par, y = comeca + 2 * Math.floor(i / par);
  return linha < uma.length ? [uma[linha], y] : [outra[linha - uma.length], y + 1];
};
const embaixo = fileiras([5, 7, 9], [6, 8]), sobDoNome = fileiras([5, 7, 9], [6, 8], 3), sobra = fileiras([7, 5, 9, 3, 11, 1, 13], [6, 8, 4, 10, 2, 12]);
/** Sem funções nas pontas, elas também recebem favos. */
export const lugar = (i: number, em: readonly (readonly number[])[] = [...EM_VOLTA, ...PONTAS], noCelular = embaixo) => {
  const [x, y] = em[i] ?? sobra(i - em.length), [cx, cy] = noCelular(i);
  return { "--x": x, "--y": y, "--cx": cx, "--cy": cy } as CSSProperties;
};

function Colmeia({ carteiras, ativos }: Dados) {
  const [criando, setCriando] = useState<{ nome: string; simulada: boolean }>();
  const janela = criando && <NovaCarteira {...criando} fecha={() => setCriando(undefined)} />;
  if (!carteiras.length) return (
    <div className="malha colmeia inicio">
      <Flor>
        <h1 className="text-[min(1.75rem,var(--c)*0.26)]! lg:text-4xl!">Carteira</h1>
        <p className="mx-auto mt-1 max-w-[min(20rem,var(--c)*1.8)] text-[min(1.0625rem,3.7vw)] leading-snug text-balance">Cada carteira é um favo. Separe por corretora, por objetivo ou como preferir.</p>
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
  const casa = (i: number) => ({ className: `casa ${i % 3 === 1 ? "bronze" : ""}`, style: lugar(i, EM_VOLTA, sobDoNome) });
  const livres = PONTAS.filter(([x, y]) => !FUNCOES.some(({ onde }) => onde[0] === x && onde[1] === y));
  return (
    <div className="malha colmeia inicio baixa">
      <Flor baixa="cinco">
        {/* No celular, o conteúdo sobe para a parte larga da flor. */}
        <h1 className="text-[min(1.125rem,var(--c)*0.19)]! leading-tight! font-semibold! tracking-normal!">Suas carteiras</h1>
        <p className={`leading-tight font-bold tracking-tight my-1 ${tamanho(soma("total"))}`}><Dinheiro valor={soma("total")} /></p>
        {soma("custo") > 0 && <p className="text-[min(1rem,3.7vw)]"><Resultado className="placa" lucro={soma("lucro")} custo={soma("custo")} /></p>}
        {!reais.length && <p className="mx-auto max-w-[calc(var(--c)*1.8)] text-[min(1rem,3.7vw)] leading-snug text-balance">A carteira virtual não entra nesta soma.</p>}
        <span aria-hidden className="block h-[calc(var(--c)*0.3)] lg:hidden" />
      </Flor>
      <h2 className="sr-only">Carteiras</h2>
      <ul className="contents">
        {contas.map((k, i) => (
          <Favo key={k.id} para={`/carteira/${k.id}`} {...casa(i)}>
            <Icone nome={k.simulada ? "frasco" : "carteira"} className="size-[calc(var(--c)*0.2)]" />
            <span className="line-clamp-2 text-[max(0.75rem,var(--c)*0.1)] leading-tight font-bold hyphens-auto wrap-anywhere">{k.nome}{k.simulada && <span className="sr-only">, virtual</span>}</span>
            <span className="text-[max(0.8125rem,var(--c)*0.09)] font-normal"><Dinheiro curto valor={k.total} /></span>
          </Favo>
        ))}
        <Favo ao={() => setCriando({ nome: "", simulada: false })} className="casa nova" style={lugar(contas.length, EM_VOLTA, sobDoNome)}>
          <Icone nome="mais" className="size-[calc(var(--c)*0.2)]" />
          <span className="text-[max(0.8125rem,var(--c)*0.1)] leading-tight font-bold">Nova carteira</span>
        </Favo>
        {FUNCOES.map((f, i) => (
          <Favo key={f.nome} para={f.para} className="casa mel" style={{ ...lugar(contas.length + 1 + i, EM_VOLTA, sobDoNome), "--x": f.onde[0], "--y": f.onde[1] } as CSSProperties}>
            <Icone nome={f.icone} className="size-[calc(var(--c)*0.2)]" />
            <span className="text-[max(0.8125rem,var(--c)*0.1)] leading-tight font-bold">{f.nome}</span>
          </Favo>
        ))}
        {[...EM_VOLTA.slice(contas.length + 1), ...livres].map(([x, y]) => <Favo key={`${x} ${y}`} className="casa vazio max-lg:hidden" style={{ "--x": x, "--y": y } as CSSProperties} />)}
      </ul>
      {janela}
    </div>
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

