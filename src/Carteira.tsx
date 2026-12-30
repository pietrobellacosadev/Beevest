import { Button, Dialog, Menu, Modal } from "glisse";
import { type FormEvent, type ReactNode, useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router";
import { type Ativo, avalia, diaBr, hoje, type Movimentacao, nomeDe, quantos } from "../motor/carteira.ts";
import { faltaRegistrar } from "../motor/evolucao.ts";
import { ehTitulo } from "../motor/rendafixa.ts";
import { doAtivo } from "./areas.ts";
import { useHistorico } from "./busca.ts";
import { type Carteira as Dados, excluiCarteira, excluiMovimentacao, renomeiaCarteira } from "./carteiras.ts";
import { ComCarteiras } from "./Carteiras.tsx";
import { Flor } from "./Colmeia.tsx";
import { Lados } from "./Inicio.tsx";
import { Movimento, NOMES } from "./Movimento.tsx";
import { Registro } from "./Registro.tsx";
import { Volta } from "./volta.tsx";
import { DeQuinze, CAMPO, Dinheiro, Erro, Icone, MostraMais, type NomeDoIcone, POR_VEZ, preco, Quantos, Resultado, tamanho, useAcao } from "./ui.tsx";

export function Carteira() {
  const id = Number(useParams().id);
  return (
    <ComCarteiras fora={<Navigate to="/carteira" replace />}>
      {({ carteiras, ativos }) => {
        const carteira = carteiras.find((k) => k.id === id);
        return carteira ? <Dentro key={id} carteira={carteira} ativos={ativos} /> : <Navigate to="/carteira" replace />;
      }}
    </ComCarteiras>
  );
}

type Janela = { qual: "novo" } | { qual: "movimento"; inicial: Partial<Movimentacao> } | { qual: "apagar"; mov: Movimentacao } | { qual: "renomear" } | { qual: "excluir" };
const ICONES: Record<Movimentacao["tipo"], NomeDoIcone> = { compra: "mais", venda: "trocas", aporte: "baixar", resgate: "sair", desdobramento: "replay" };
const TIPOS: Record<string, string> = { acao: "Ação", fii: "FII", fiagro: "Fiagro", etf: "ETF", bdr: "BDR", fundo: "Fundo", cripto: "Cripto", tesouro: "Tesouro", rendafixa: "Renda fixa" };

const EVENTOS: Record<string, string> = { desdobramento: "desdobramento", grupamento: "grupamento", bonificacao: "bonificação" };

const curto = (codigo: string, ativos: Record<string, Ativo>) => nomeDe(ativos[codigo]);

function Dentro({ carteira, ativos }: { carteira: Dados; ativos: Record<string, Ativo> }) {
  const [janela, setJanela] = useState<Janela>();
  const fecha = () => setJanela(undefined);
  const registra = (inicial?: Partial<Movimentacao>) => setJanela(inicial ? { qual: "movimento", inicial } : { qual: "novo" });
  const { id, nome, simulada, movimentacoes } = carteira;
  useEffect(() => { document.title = `${nome} · Beevest`; }, [nome]);
  const { dados: historico } = useHistorico(movimentacoes.flatMap((m) => m.codigo ?? []), Number(movimentacoes.reduce((d, m) => (m.data < d ? m.data : d), hoje()).slice(0, 4)) - 1);
  const janelas = <>
    {janela?.qual === "novo" && <Registro carteiras={[carteira]} ativos={ativos} fecha={fecha} />}
    {janela?.qual === "movimento" && <Movimento carteira={carteira} ativos={ativos} inicial={janela.inicial} fecha={fecha} />}
    {janela?.qual === "renomear" && <Renomear carteira={carteira} fecha={fecha} />}
    {janela?.qual === "excluir" && <Apagar titulo={`Excluir “${nome}”?`} texto={`${movimentacoes.length ? `${movimentacoes.length === 1 ? "A movimentação dela é apagada" : `As ${movimentacoes.length} movimentações dela são apagadas`} junto${carteira.titulos.length ? ", com os títulos de renda fixa" : ""}. ` : ""}Não dá para desfazer.`} botao="Excluir carteira" acao={() => excluiCarteira(id)} fecha={fecha} />}
    {janela?.qual === "apagar" && <Apagar titulo="Excluir esta movimentação?" texto={`${NOMES[janela.mov.tipo]}${janela.mov.codigo ? ` de ${curto(janela.mov.codigo, ativos)}` : ""} em ${diaBr(janela.mov.data)}. As contas da carteira são refeitas sem ela.`} botao="Excluir" acao={() => excluiMovimentacao(id, janela.mov.id)} fecha={fecha} />}
  </>;

  if (!movimentacoes.length) return (
    <div className="malha colmeia inicio">
      <Flor>
        <h1 className="line-clamp-2 text-[min(1.75rem,var(--c)*0.2)]! wrap-anywhere lg:text-3xl!">{nome}</h1>
        <p className="mx-auto mt-1 max-w-[min(20rem,var(--c)*1.8)] text-[min(1.0625rem,3.7vw)] leading-snug text-balance">{simulada ? "Compre no preço de qualquer dia e veja no que daria." : "Ações, FIIs, Tesouro Direto, CDB: registre o que você tem."}</p>
        <Button size="lg" variant="filled" tint="var(--color-noite)" className="mt-3 text-branco!" onClick={() => registra()}>Registrar investimento</Button>
      </Flor>
      <h2 className="sr-only">O que fazer</h2>
      <Lados itens={[
        { nome: "Aporte", icone: "baixar", frase: "Dinheiro que ainda não foi investido.", ao: () => registra({ tipo: "aporte" }) },
        { nome: "Carteiras", icone: "volta", frase: "Voltar para todas elas.", para: "/carteira" },
        { nome: "Renomear", icone: "lapis", frase: "Trocar o nome da carteira.", ao: () => setJanela({ qual: "renomear" }) },
        { nome: "Excluir", icone: "lixeira", frase: "Apagar esta carteira.", ao: () => setJanela({ qual: "excluir" }) },
      ]} />
      {janelas}
    </div>
  );

  const { itens, caixa, custo, total, lucro } = avalia(movimentacoes, ativos);
  const faltam = historico ? faltaRegistrar(movimentacoes, historico) : [];
  return (
    <div className="malha area carteira">
      <section className="painel painel-mel xl:col-span-3">
        <div className="flex items-center justify-between gap-2">
          <Volta area="/carteira" nome="Carteiras" className="min-w-0" />
          <Menu aria-label="Opções da carteira" align="end" items={[
            { label: "Renomear", icon: <Icone nome="lapis" />, onSelect: () => setJanela({ qual: "renomear" }) },
            { label: "Excluir carteira", icon: <Icone nome="lixeira" />, destructive: true, onSelect: () => setJanela({ qual: "excluir" }) },
          ]} />
        </div>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
          <div className="min-w-0">
            <h1 className="flex flex-wrap items-center gap-x-3 text-2xl! wrap-anywhere">{nome}{simulada && <span className="inline-flex items-center gap-1 rounded-full bg-noite px-3 py-1 text-sm font-semibold tracking-normal text-ambar"><Icone nome="frasco" className="size-4" />Virtual</span>}</h1>
            <p className={`mt-1 leading-tight font-bold tracking-tight ${tamanho(total)}`}><Dinheiro valor={total} /></p>
            {custo > 0 && <p className="mt-2"><Resultado className="placa" lucro={lucro} custo={custo} /> <span className="sr-only">no que está na carteira</span></p>}
          </div>
          <dl className="flex flex-wrap gap-x-8 gap-y-2 *:flex *:flex-col-reverse [&_dd]:text-xl [&_dd]:leading-tight [&_dd]:font-bold">
            <div><dt>Investido</dt><dd><Dinheiro valor={custo} /></dd></div>
            <div><dt>Em dinheiro</dt><dd><Dinheiro valor={caixa} /></dd></div>
          </dl>
          <Button size="lg" variant="filled" tint="var(--color-noite)" className="text-branco! max-sm:w-full" icon={<Icone nome="mais" />} onClick={() => registra()}>Nova movimentação</Button>
        </div>
      </section>

      {!!faltam.length && (
        <section className="painel aviso xl:col-span-3">
          <h2 className="flex items-center gap-2 text-xl!"><Icone nome="alerta" className="size-6 shrink-0 text-destaque" />Falta registrar</h2>
          <p className="mt-1 leading-snug">A bolsa mudou a quantidade destes papéis. Sem o registro, a conta da carteira fica errada.</p>
          <ul className="mt-2 divide-y divide-linha">
            {faltam.map((e) => (
              <li key={e.codigo + e.data} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2">
                <p className="leading-snug"><b>{e.codigo}</b>: {EVENTOS[e.tipo]} em {diaBr(e.dia)}. De cada {quantos(e.valor)}, passou a ter {quantos(e.vira)}.</p>
                <Button size="lg" variant="filled" className="text-noite!" aria-label={`Registrar ${EVENTOS[e.tipo]} de ${e.codigo}`} onClick={() => registra({ tipo: "desdobramento", codigo: e.codigo, data: e.dia, quantidade: e.vira, valor: e.valor })}>Registrar</Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="painel xl:col-span-2">
        <h2>Investimentos</h2>
        {!itens.length && <p className="mt-2 text-suave">Nenhum ativo na carteira agora.</p>}
        <DeQuinze itens={itens} className="divide-y divide-linha">
          {({ codigo, ativo, quantidade, custo: pago, valor, lucro: ganho }) => (
            <li key={codigo} className="ativo">
              <div className="min-w-0"><h3 className="leading-tight font-bold"><Link to={ehTitulo(codigo) ? `${doAtivo(codigo)}?carteira=${id}` : doAtivo(codigo)}>{curto(codigo, ativos)}</Link></h3><p className="line-clamp-2 text-[0.9375rem] leading-snug text-suave">{TIPOS[ativo.tipo]}{nomeDe(ativo) === codigo && ` · ${ativo.nome}`}</p></div>
              {ehTitulo(codigo) ? <dl className="detalhes"><div><dt>Aplicado</dt><dd><Dinheiro valor={pago} /></dd></div><div><dt>Vencimento</dt><dd>{diaBr(ativo.vencimento!)}</dd></div></dl> : <dl className="detalhes">
                <div><dt>Quantidade</dt><dd><Quantos n={quantidade} /></dd></div>
                <div><dt>Preço médio</dt><dd><Dinheiro cada valor={pago / quantidade} /></dd></div>
                <div><dt>Em {diaBr(ativo.data).slice(0, ativo.data.slice(0, 4) === String(new Date().getFullYear()) ? 5 : 10)}</dt><dd className="tabular-nums">{preco(ativo.valor)}</dd></div>
              </dl>}
              <div className="text-right"><p className="font-bold"><Dinheiro valor={valor} /></p><p className="text-[0.9375rem] leading-snug"><Resultado lucro={ganho} custo={pago} /></p></div>
              {!ehTitulo(codigo) && <Opcoes nome={curto(codigo, ativos)} itens={[
                { label: "Comprar mais", icon: <Icone nome="mais" />, onSelect: () => registra({ tipo: "compra", codigo }) },
                { label: "Vender", icon: <Icone nome="trocas" />, onSelect: () => registra({ tipo: "venda", codigo }) },
                { label: "Desdobramento", icon: <Icone nome="replay" />, onSelect: () => registra({ tipo: "desdobramento", codigo }) },
              ]} />}
            </li>
          )}
        </DeQuinze>
        {!!itens.length && <p className="mt-auto pt-4 text-[0.9375rem] leading-snug text-suave">Preços de fechamento, e a renda fixa antes do imposto. Os dividendos e o que já foi vendido estão em Resultados.</p>}
      </section>

      <Historico id={id} movimentacoes={movimentacoes} ativos={ativos} corrige={(m) => registra(m)} apaga={(mov) => setJanela({ qual: "apagar", mov })} />
      {janelas}
    </div>
  );
}

export const Opcoes = ({ nome, itens }: { nome: string; itens: Parameters<typeof Menu>[0]["items"] }) => <Menu align="end" aria-label={`Opções de ${nome}`} items={itens} />;

function Historico({ id, movimentacoes, ativos, corrige, apaga }: { id: number; movimentacoes: Movimentacao[]; ativos: Record<string, Ativo>; corrige: (m: Movimentacao) => void; apaga: (m: Movimentacao) => void }) {
  const [quantas, setQuantas] = useState(POR_VEZ);
  const lista = movimentacoes.toSorted((a, b) => b.data.localeCompare(a.data) || b.id - a.id);
  return (
    <section className="painel">
      <h2>Movimentações</h2>
      <ul className="mt-2 divide-y divide-linha">
        {lista.slice(0, quantas).map((m) => (
          <li key={m.id} className="flex items-center gap-3 py-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-ambar/15 text-destaque"><Icone nome={ICONES[m.tipo]} /></span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap justify-between gap-x-3 leading-tight">
                <h3 className="font-bold">{m.id < 0 ? <Link to={`${doAtivo(m.codigo!)}?carteira=${id}`}>{curto(m.codigo!, ativos)}</Link> : m.codigo ? curto(m.codigo, ativos) : NOMES[m.tipo]}</h3>
                {m.tipo !== "desdobramento" && <p className="ml-auto font-semibold"><Dinheiro valor={m.quantidade * m.valor + (m.tipo === "venda" ? -m.taxas : m.taxas)} /></p>}
              </div>
              <p className="mt-0.5 text-[0.9375rem] leading-snug text-suave">{m.codigo && `${m.id > 0 ? NOMES[m.tipo] : m.tipo === "compra" ? "Aplicação" : "Resgate"} · `}{diaBr(m.data)}{m.codigo && m.id > 0 && <> · {detalhe(m)}</>}</p>
            </div>
            {m.id < 0 ? <span className="w-10 shrink-0" /> : <Opcoes nome={`${NOMES[m.tipo]}${m.codigo ? ` de ${curto(m.codigo, ativos)}` : ""} em ${diaBr(m.data)}`} itens={[
              { label: "Corrigir", icon: <Icone nome="lapis" />, onSelect: () => corrige(m) },
              { label: "Excluir", icon: <Icone nome="lixeira" />, destructive: true, onSelect: () => apaga(m) },
            ]} />}
          </li>
        ))}
      </ul>
      <MostraMais vistos={quantas} total={lista.length} ao={setQuantas} />
    </section>
  );
}
const detalhe = (m: Movimentacao): ReactNode => <span className="inline-block">{m.tipo === "desdobramento" ? `de ${quantos(m.valor)} para ${quantos(m.quantidade)}` : <><Quantos n={m.quantidade} /> × <Dinheiro cada valor={m.valor} /></>}</span>;

function Renomear({ carteira, fecha }: { carteira: Dados; fecha: () => void }) {
  const [nome, setNome] = useState(carteira.nome);
  const { ocupado, erro, tenta } = useAcao();
  const salva = (e: FormEvent) => { e.preventDefault(); void tenta(async () => { await renomeiaCarteira(carteira.id, nome); fecha(); }); };
  return (
    <Modal open onOpenChange={(abre) => abre || ocupado || fecha()} title="Renomear carteira" size="lg" className="janela">
      <form onSubmit={salva} className="grid gap-4">
        <label className="grid gap-1 font-semibold">Nome<input required autoFocus maxLength={40} pattern=".*\S.*" title="Escreva um nome" value={nome} onChange={(e) => setNome(e.target.value)} className={CAMPO} /></label>
        <Erro>{erro}</Erro>
        <Button type="submit" variant="filled" size="lg" className="text-noite!" loading={ocupado}>Salvar</Button>
      </form>
    </Modal>
  );
}

export function Apagar({ titulo, texto, botao, acao, fecha }: { titulo: string; texto: string; botao: string; acao: () => Promise<unknown>; fecha: () => void }) {
  const { ocupado, erro, tenta } = useAcao();
  return (
    <Dialog
      open onOpenChange={(abre) => abre || ocupado || fecha()} title={titulo} description={texto}
      actions={<>
        <Button disabled={ocupado} onClick={fecha}>Cancelar</Button>
        <Button variant="filled" tint="var(--color-bronze)" className="text-branco!" loading={ocupado} onClick={() => tenta(() => acao().then(fecha))}>{botao}</Button>
      </>}
    ><Erro>{erro}</Erro></Dialog>
  );
}
