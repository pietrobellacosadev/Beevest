import { Button, Modal } from "glisse";
import { type FormEvent, type ReactNode, useState } from "react";
import { Link, Navigate } from "react-router";
import { avalia, diaBr, hoje, type Movimentacao, numero as le } from "../motor/carteira.ts";
import { pontosDe } from "../motor/evolucao.ts";
import { curva, imposto, noVencimento, RENDE, type TipoDeTitulo, TITULOS, type Titulo } from "../motor/rendafixa.ts";
import { doAtivo } from "./areas.ts";
import { Apagar, Opcoes } from "./Carteira.tsx";
import { type Carteira, type Dados, excluiTitulo, gravaTitulo, type MeuTitulo } from "./carteiras.ts";
import { ComCarteiras } from "./Carteiras.tsx";
import { TelaVazia } from "./Inicio.tsx";
import { Numero, Numeros, Pagina, Painel } from "./Pagina.tsx";
import { usePrivado } from "./preferencias.ts";
import { useEscolha } from "./Resultados.tsx";
import { CAMPO, DeQuinze, Dinheiro, emReais, Erro, escreve, Icone, MostraMais, POR_VEZ, Quantos, Resultado, taxa, tamanho, useAcao } from "./ui.tsx";
import { CampoData, CampoNumero, Lista } from "./campos.tsx";
import { metas } from "./metas.ts";
import { Movimento } from "./Movimento.tsx";
import { type Acao, Janela, Registro } from "./Registro.tsx";
import { tempo } from "./Simulador.tsx";

export const RendaFixa = () => <ComCarteiras fora={<Navigate to="/carteira" replace />}>{(dados) => <Dentro {...dados} />}</ComCarteiras>;

export const quanto = (t: Pick<Titulo, "indice" | "taxa">) => { const v = `${t.taxa.toLocaleString("pt-BR", { maximumFractionDigits: 4 })}%`; return t.indice === "cdi" ? `${v} do CDI` : t.indice === "pre" ? `${v} ao ano` : `${t.indice === "ipca" ? "IPCA" : "CDI"} + ${v} ao ano`; };
/** "em 12 dias", "em 1 ano e 2 meses". */
export function falta(dia: string, de = hoje()) {
  const dias = Math.round((Date.parse(dia) - Date.parse(de)) / 864e5);
  if (dias < 45) return dias === 0 ? "hoje" : dias === 1 ? "amanhã" : `em ${dias} dias`;
  return `em ${tempo(Math.round(dias / 30.44))}`;
}

type Avaliado = ReturnType<typeof avalia>["itens"][number];
type Meu = MeuTitulo & { carteira: Carteira; bruto: number };
type Aberta = { qual: "novo" } | { qual: "titulo" | "resgate" | "apagar"; titulo: Meu } | { qual: "movimento"; carteira: Carteira; inicial: Partial<Movimentacao> };

function Dentro(dados: Dados) {
  const { escolhidas, seletor } = useEscolha(dados), [janela, setJanela] = useState<Aberta>(), [quantos, setQuantos] = useState(POR_VEZ);
  const fecha = () => setJanela(undefined), dia = hoje();
  const todos: Meu[] = escolhidas.flatMap((carteira) => carteira.titulos.map((t) => ({ ...t, carteira, bruto: dados.ativos[t.codigo].valor })));
  const abertos = todos.filter((t) => !t.fim).sort((a, b) => (a.vencimento < b.vencimento ? -1 : 1)), resgatados = todos.filter((t) => t.fim).sort((a, b) => (a.fim! > b.fim! ? -1 : 1));
  const tesouro = escolhidas.flatMap((carteira) => avalia(carteira.movimentacoes, dados.ativos).itens.map((i) => ({ ...i, carteira }))).filter((i) => i.ativo.tipo === "tesouro").sort((a, b) => ((a.ativo.vencimento ?? "") < (b.ativo.vencimento ?? "") ? -1 : 1));
  const janelas = <>
    {janela?.qual === "novo" && <Registro carteiras={dados.carteiras} ativos={dados.ativos} de={escolhidas[0]?.id} comeca="fixa" fecha={fecha} />}
    {janela?.qual === "movimento" && <Movimento carteira={janela.carteira} ativos={dados.ativos} inicial={janela.inicial} fecha={fecha} />}
    {janela?.qual === "titulo" && <Corrige titulo={janela.titulo} fecha={fecha} />}
    {janela?.qual === "resgate" && <Resgate titulo={janela.titulo} indices={dados.indices} fecha={fecha} />}
    {janela?.qual === "apagar" && <Apagar titulo={`Excluir “${janela.titulo.nome}”?`} texto="Ele sai da carteira e dos resultados, como se nunca tivesse existido. Se você resgatou, use Resgatar." botao="Excluir" acao={() => excluiTitulo(janela.titulo.carteira.id, janela.titulo.id)} fecha={fecha} />}
  </>;
  if (!dados.carteiras.length) return <TelaVazia titulo="Renda fixa"><p>Crie uma carteira em <Link to="/carteira" className="font-semibold underline underline-offset-4">Carteira</Link> para guardar seus títulos.</p></TelaVazia>;
  if (!todos.length && !tesouro.length) return (
    <><TelaVazia titulo="Renda fixa">
      <p>Registre CDB, LCI, debênture ou Tesouro Direto e veja o valor de cada dia aqui.</p>
      <Button size="lg" variant="filled" tint="var(--color-noite)" className="mt-3 text-branco!" onClick={() => setJanela({ qual: "novo" })}>Adicionar título</Button>
      <div className="mt-3">{seletor}</div>
    </TelaVazia>{janelas}</>
  );
  const bruto = abertos.reduce((s, t) => s + t.bruto, 0), aplicado = abertos.reduce((s, t) => s + t.valor, 0), liquido = abertos.reduce((s, t) => s + imposto(t, t.bruto, dia < t.vencimento ? dia : t.vencimento).liquido, 0);
  const grupos = [["Segue os juros", (t?: Titulo, nome = "") => (t ? /cdi/.test(t.indice) : /Selic/.test(nome))], ["Prefixado", (t?: Titulo, nome = "") => (t ? t.indice === "pre" : /Prefixado/.test(nome))], ["Protege da inflação", (t?: Titulo, nome = "") => (t ? t.indice === "ipca" : !/Selic|Prefixado/.test(nome))]] as const;
  const total = bruto + tesouro.reduce((s, i) => s + i.valor, 0), custo = aplicado + tesouro.reduce((s, i) => s + i.custo, 0);
  const vencem = [...abertos.map((t) => ({ chave: t.codigo, nome: t.nome, dia: t.vencimento, valor: t.bruto, para: "" })), ...tesouro.filter((i) => i.ativo.vencimento).map((i, n) => ({ chave: `${i.codigo} ${n}`, nome: i.ativo.nome, dia: i.ativo.vencimento!, valor: i.valor, para: doAtivo(i.codigo) }))].sort((a, b) => (a.dia < b.dia ? -1 : 1));
  return (
    <Pagina titulo="Renda fixa" area="/carteira" topo={<>
      {total > 0 && <>
        <p className={`mt-1 leading-tight font-bold tracking-tight ${tamanho(total)}`}><Dinheiro valor={total} /></p>
        <p className="mt-2"><Resultado className="placa" lucro={total - custo} custo={custo} /></p>
        <Numeros className="mt-4"><Numero nome="Aplicado"><Dinheiro valor={custo} /></Numero>{abertos.length > 0 && <Numero nome={tesouro.length ? "Fora o Tesouro, se resgatasse hoje, já sem o imposto" : "Se resgatasse hoje, já sem o imposto"}><Dinheiro valor={liquido} /></Numero>}</Numeros>
      </>}
      <div className="mt-4 flex flex-wrap items-center gap-3">{seletor}<Button size="lg" variant="filled" tint="var(--color-noite)" className="text-branco! max-sm:w-full" icon={<Icone nome="mais" />} onClick={() => setJanela({ qual: "novo" })}>Adicionar título</Button></div>
    </>}>
      <div className="coluna xl:col-span-2">
      {tesouro.length > 0 && <Tesouro lista={tesouro} varias={escolhidas.length > 1} abre={setJanela} />}
      {(abertos.length > 0 || !tesouro.length) && <Painel titulo="Seus títulos">
        {!abertos.length && <p className="mt-2 text-suave">Nenhum título rendendo agora.</p>}
        <ul className="mt-2 divide-y divide-linha">
          {abertos.slice(0, quantos).map((t) => {
            const agora = imposto(t, t.bruto, dia < t.vencimento ? dia : t.vencimento), venceu = t.vencimento <= dia, fim = venceu ? undefined : noVencimento(t, t.bruto, dados.indices, dia);
            const passou = Math.min(1, (Date.parse(dia) - Date.parse(t.inicio)) / (Date.parse(t.vencimento) - Date.parse(t.inicio)));
            return (
              <li key={t.id} className="py-4">
                <div className="ativo py-0!">
                  <div className="min-w-0"><h3 className="leading-tight font-bold wrap-anywhere">{t.nome}</h3><p className="text-[0.9375rem] leading-snug text-suave">{TITULOS[t.tipo]} · {quanto(t)}{escolhidas.length > 1 && ` · ${t.carteira.nome}`}</p></div>
                  <dl className="detalhes">
                    <div><dt>Aplicado</dt><dd><Dinheiro valor={t.valor} /></dd></div>
                    <div><dt>{t.diaria ? "Se resgatar" : "Sem o imposto"}</dt><dd><Dinheiro valor={agora.liquido} /></dd></div>
                    {fim && <div><dt>No vencimento</dt><dd><Dinheiro valor={fim.liquido} /></dd></div>}
                  </dl>
                  <div className="text-right"><p className="font-bold"><Dinheiro valor={t.bruto} /></p><p className="text-[0.9375rem] leading-snug"><Resultado lucro={t.bruto - t.valor} custo={t.valor} /></p></div>
                  <Opcoes nome={t.nome} itens={[
                    { label: "Resgatar", icon: <Icone nome="sair" />, onSelect: () => setJanela({ qual: "resgate", titulo: t }) },
                    { label: "Corrigir", icon: <Icone nome="lapis" />, onSelect: () => setJanela({ qual: "titulo", titulo: t }) },
                    { label: "Excluir", icon: <Icone nome="lixeira" />, destructive: true, onSelect: () => setJanela({ qual: "apagar", titulo: t }) },
                  ]} />
                </div>
                <div aria-hidden className="mt-3 h-1.5 rounded-full bg-linha"><div className="h-full rounded-full bg-ambar" style={{ width: `${passou * 100}%` }} /></div>
                <p className="mt-1 flex flex-wrap justify-between gap-x-3 text-[0.9375rem] leading-snug text-suave"><span>Desde {diaBr(t.inicio)}</span><span>{venceu ? "Venceu" : "Vence"} em {diaBr(t.vencimento)}{!venceu && `, ${falta(t.vencimento)}`}</span></p>
                {venceu && <p className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ambar px-4 py-2 leading-snug"><span>Já venceu. Registre o que caiu na conta para o dinheiro voltar à carteira.</span><Button size="lg" variant="filled" className="text-noite!" onClick={() => setJanela({ qual: "resgate", titulo: t })}>Registrar resgate</Button></p>}
              </li>
            );
          })}
        </ul>
        <MostraMais vistos={quantos} total={abertos.length} ao={setQuantos} />
        {abertos.length > 0 && <p className="mt-auto pt-4 text-[0.9375rem] leading-snug text-suave">O valor de hoje segue a taxa contratada, com o CDI e o IPCA já publicados. O do vencimento, já sem o imposto, é uma estimativa: supõe o CDI de agora e o IPCA dos últimos 12 meses. Vender antes do prazo pode render mais ou menos do que isso.</p>}
      </Painel>}
      </div>
      <div className="coluna">
        <Painel titulo="Próximos vencimentos">
          <ul className="mt-2 divide-y divide-linha">
            {vencem.filter((v) => v.dia > dia).slice(0, 8).map((v) => <li key={v.chave} className="py-2 leading-snug"><p className="flex justify-between gap-3"><span className="min-w-0 font-semibold wrap-break-word">{v.para ? <Link to={v.para}>{v.nome}</Link> : v.nome}</span><span className="shrink-0"><Dinheiro curto valor={v.valor} /></span></p><p className="text-[0.9375rem] text-suave">{diaBr(v.dia)}, {falta(v.dia)}</p></li>)}
          </ul>
          <Link to="/planejar/calendario" className="mt-2 inline-flex min-h-11 items-center self-start font-semibold text-destaque underline underline-offset-4">Ver no calendário</Link>
        </Painel>
        <Painel titulo="Como rende">
          <ul className="mt-3 grid gap-3">
            {grupos.map(([nome, e]) => {
              const valor = abertos.filter((t) => e(t)).reduce((s, t) => s + t.bruto, 0) + tesouro.filter((i) => e(undefined, i.ativo.nome)).reduce((s, i) => s + i.valor, 0);
              return valor > 0.005 && (
                <li key={nome}>
                  <div className="flex flex-wrap justify-between gap-x-3 leading-snug"><span className="min-w-0 flex-1 basis-28 font-semibold">{nome}</span><span className="ml-auto shrink-0"><Dinheiro curto valor={valor} /> <b className="inline-block w-12 text-right tabular-nums">{Math.round((valor / total) * 100)}%</b></span></div>
                  <div aria-hidden className="mt-1 h-2 rounded-full bg-linha"><div className="h-full rounded-full bg-ambar" style={{ width: `${(valor / total) * 100}%` }} /></div>
                </li>
              );
            })}
          </ul>
        </Painel>
        {resgatados.length > 0 && <Resgatados lista={resgatados} abre={setJanela} />}
      </div>
      {janelas}
    </Pagina>
  );
}

function Tesouro({ lista, varias, abre }: { lista: (Avaliado & { carteira: Carteira })[]; varias: boolean; abre: (j: Aberta) => void }) {
  return (
    <Painel titulo="Tesouro Direto">
      <DeQuinze itens={lista} className="divide-y divide-linha">
        {({ codigo, ativo, carteira, quantidade, custo, valor, lucro }) => (
          <li key={`${carteira.id} ${codigo}`} className="ativo">
            <div className="min-w-0"><h3 className="leading-tight font-bold wrap-anywhere"><Link to={doAtivo(codigo)}>{ativo.nome}</Link></h3>{varias && <p className="line-clamp-2 text-[0.9375rem] leading-snug text-suave">{carteira.nome}</p>}</div>
            <dl className="detalhes">
              <div><dt>Quantidade</dt><dd><Quantos n={quantidade} /></dd></div>
              <div><dt>Aplicado</dt><dd><Dinheiro valor={custo} /></dd></div>
              {ativo.vencimento && <div><dt>Vence</dt><dd>{diaBr(ativo.vencimento)}</dd></div>}
            </dl>
            <div className="text-right"><p className="font-bold"><Dinheiro valor={valor} /></p><p className="text-[0.9375rem] leading-snug"><Resultado lucro={lucro} custo={custo} /></p></div>
            <Opcoes nome={ativo.nome} itens={[
              { label: "Comprar mais", icon: <Icone nome="mais" />, onSelect: () => abre({ qual: "movimento", carteira, inicial: { tipo: "compra", codigo } }) },
              { label: "Vender", icon: <Icone nome="trocas" />, onSelect: () => abre({ qual: "movimento", carteira, inicial: { tipo: "venda", codigo } }) },
            ]} />
          </li>
        )}
      </DeQuinze>
      <p className="mt-auto pt-4 text-[0.9375rem] leading-snug text-suave">Pelo preço de venda do Tesouro no último dia, antes do imposto.</p>
    </Painel>
  );
}

function Resgatados({ lista, abre }: { lista: Meu[]; abre: (j: Aberta) => void }) {
  const [quantos, setQuantos] = useState(POR_VEZ);
  return (
    <Painel titulo="Já resgatados">
      <ul className="mt-2 divide-y divide-linha">
        {lista.slice(0, quantos).map((t) => (
          <li key={t.id} className="flex items-center gap-3 py-2 leading-snug">
            <div className="min-w-0 flex-1"><p className="flex flex-wrap justify-between gap-x-3"><span className="min-w-0 font-semibold wrap-break-word">{t.nome}</span><Resultado lucro={t.recebido! - t.valor} /></p><p className="text-[0.9375rem] text-suave">{diaBr(t.fim!)} · recebeu <Dinheiro valor={t.recebido!} /></p></div>
            <Opcoes nome={t.nome} itens={[
              { label: "Corrigir resgate", icon: <Icone nome="lapis" />, onSelect: () => abre({ qual: "resgate", titulo: t }) },
              { label: "Corrigir título", icon: <Icone nome="lapis" />, onSelect: () => abre({ qual: "titulo", titulo: t }) },
              { label: "Excluir", icon: <Icone nome="lixeira" />, destructive: true, onSelect: () => abre({ qual: "apagar", titulo: t }) },
            ]} />
          </li>
        ))}
      </ul>
      <MostraMais vistos={quantos} total={lista.length} ao={setQuantos} />
    </Painel>
  );
}

/** Na internet, `codigo`, `serie` e o resto que a tela calcula não vão junto. */
const soOTitulo = ({ id, nome, tipo, indice, taxa, valor, inicio, vencimento, diaria, isento, fim, recebido, meta }: Titulo): Titulo => ({ id, nome, tipo, indice, taxa, valor, inicio, vencimento, diaria, isento, fim, recebido, meta });

/** O tipo do título e como ele rende: os mesmos campos no título e no cofrinho. */
export function ComoRende({ tipo, setTipo, indice, setIndice, taxa: t, setTaxa, className = CAMPO, children }: { tipo: TipoDeTitulo; setTipo: (t: TipoDeTitulo) => void; indice: Titulo["indice"]; setIndice: (i: Titulo["indice"]) => void; taxa: string; setTaxa: (t: string) => void; className?: string; /** O campo ao lado da taxa. */ children?: ReactNode }) {
  return <>
    <div className="col-span-2 grid gap-1 font-semibold"><span>Tipo</span><Lista nome="Tipo" valor={tipo} ao={(v) => setTipo(v as TipoDeTitulo)} itens={Object.entries(TITULOS).map(([value, label]) => ({ value, label }))} /></div>
    <fieldset className="col-span-2 flex flex-wrap gap-2">
      <legend className="mb-1 font-semibold">Como rende</legend>
      {(Object.keys(RENDE) as Titulo["indice"][]).map((k) => <label key={k} className="ficha"><input type="radio" name="indice" className="sr-only" checked={indice === k} onChange={() => setIndice(k)} />{RENDE[k]}</label>)}
    </fieldset>
    <label className="grid gap-1 font-semibold">{indice === "cdi" ? "% do CDI" : "% ao ano"}<CampoNumero required placeholder={indice === "cdi" ? "110" : indice === "pre" ? "13,5" : "6,2"} valor={t} ao={setTaxa} className={className} /></label>
    {children}
  </>;
}

function Corrige({ titulo, fecha }: { titulo: Meu; fecha: () => void }) {
  const acao = useAcao();
  return <Janela titulo="Corrigir título" ocupado={acao.ocupado} fecha={fecha}><FormTitulo carteira={titulo.carteira} inicial={titulo} acao={acao} fecha={fecha} /></Janela>;
}

export function FormTitulo({ carteira, inicial, acao: { ocupado, erro, tenta }, fecha }: { carteira: Carteira; inicial?: Titulo; acao: Acao; fecha: () => void }) {
  const [nome, setNome] = useState(inicial?.nome ?? ""), [tipo, setTipo] = useState<TipoDeTitulo>(inicial?.tipo ?? "cdb"), [indice, setIndice] = useState<Titulo["indice"]>(inicial?.indice ?? "cdi");
  const [quantoRende, setQuantoRende] = useState(escreve(inicial?.taxa)), [valor, setValor] = useState(emReais(inicial?.valor));
  const [inicio, setInicio] = useState(inicial?.inicio ?? hoje()), [vencimento, setVencimento] = useState(inicial?.vencimento ?? "");
  const [diaria, setDiaria] = useState(inicial?.diaria ?? false), [isento, setIsento] = useState(inicial?.isento ?? false);
  const minhas = metas.use(), virtual = carteira.simulada, cofrinhos = Array.isArray(minhas) && !virtual ? minhas.filter((m) => m.cofrinho) : [], [guarda, setGuarda] = useState(String(inicial?.meta ?? ""));
  const pergunta = /^(lci|lca|lig|cri|cra)$/.test(tipo) && inicio >= "2027-01-01";
  const envia = (e: FormEvent) => {
    e.preventDefault();
    void tenta(async () => {
      const t = le(quantoRende), v = le(valor);
      if (t === undefined) throw new Error("Confira a taxa.");
      if (!v) throw new Error("Confira o valor aplicado.");
      await gravaTitulo(carteira.id, { id: inicial?.id, nome, tipo, indice, taxa: t, valor: v, inicio, vencimento, diaria, isento: pergunta && isento, fim: inicial?.fim ?? null, recebido: inicial?.recebido ?? null, meta: guarda && !virtual ? Number(guarda) : null });
      fecha();
    });
  };
  return (
      <form onSubmit={envia} className="grid grid-cols-2 gap-4">
        <label className="col-span-2 grid gap-1 font-semibold">Nome<input required maxLength={60} autoComplete="off" pattern=".*\S.*" title="Escreva um nome" placeholder="CDB do banco, LCI da casa…" value={nome} onChange={(e) => setNome(e.target.value)} className={CAMPO} /></label>
        <ComoRende {...{ tipo, setTipo, indice, setIndice }} taxa={quantoRende} setTaxa={setQuantoRende} className={`${CAMPO} segredo`}>
          <label className="grid gap-1 font-semibold">Valor aplicado<CampoNumero required dinheiro placeholder="0,00" valor={valor} ao={setValor} className={`${CAMPO} segredo`} /></label>
        </ComoRende>
        <CampoData nome="Aplicado em" className="col-span-2 sm:col-span-1" min="1994-07-01" max={hoje()} valor={inicio} ao={setInicio} />
        <CampoData nome="Vence em" className="col-span-2 sm:col-span-1" min={inicio} max="2099-12-31" valor={vencimento} ao={setVencimento} />
        <label className="col-span-2 flex min-h-11 items-center gap-3 leading-snug"><input type="checkbox" checked={diaria} onChange={(e) => setDiaria(e.target.checked)} />Posso resgatar em qualquer dia</label>
        {pergunta && <label className="col-span-2 flex min-h-11 items-center gap-3 leading-snug"><input type="checkbox" checked={isento} onChange={(e) => setIsento(e.target.checked)} />O título foi emitido até 2026 e continua sem imposto</label>}
        {cofrinhos.length > 0 && <div className="col-span-2 grid gap-1 font-semibold"><span>Faz parte do cofrinho</span><Lista nome="Faz parte do cofrinho" valor={guarda} ao={setGuarda} itens={[{ value: "", label: "Nenhum" }, ...cofrinhos.map((m) => ({ value: String(m.id), label: m.nome }))]} /></div>}
        <div className="col-span-2 grid gap-4"><Erro>{erro}</Erro><Button type="submit" variant="filled" size="lg" className="text-noite!" loading={ocupado}>Salvar</Button></div>
      </form>
  );
}

function Resgate({ titulo: t, indices, fecha }: { titulo: Meu; indices: Dados["indices"]; fecha: () => void }) {
  const ultimo = t.vencimento < hoje() ? t.vencimento : hoje();
  const privado = usePrivado();
  const [dia, setDia] = useState(t.fim ?? ultimo), [texto, setTexto] = useState<string | undefined>(t.fim && !privado ? emReais(t.recebido!) : undefined), [usa, setUsa] = useState(false);
  const { ocupado, erro, tenta } = useAcao();
  const bruto = pontosDe(curva({ ...t, fim: null }, indices, dia)).at(-1)?.[1] ?? t.valor, conta = imposto(t, bruto, dia < t.vencimento ? dia : t.vencimento);
  const calculado = emReais(Math.round(conta.liquido * 100) / 100), recebido = texto ?? (privado && !usa ? "" : calculado), mantem = !!t.fim && recebido === "";
  const envia = (e: FormEvent) => {
    e.preventDefault();
    void tenta(async () => {
      const v = mantem ? t.recebido! : le(recebido);
      if (v === undefined) throw new Error("Confira o valor recebido.");
      await gravaTitulo(t.carteira.id, { ...soOTitulo(t), fim: dia, recebido: v });
      fecha();
    });
  };
  return (
    <Modal open onOpenChange={(abre) => abre || ocupado || fecha()} title={t.fim ? "Corrigir resgate" : `Resgatar ${t.nome}`} size="lg" className="janela">
      <form onSubmit={envia} className="grid gap-4">
        <CampoData nome="Data" min={t.inicio} max={hoje()} valor={dia} ao={setDia} />
        <label className="grid gap-1 font-semibold">Quanto caiu na conta<CampoNumero dinheiro required={!t.fim} valor={recebido} ao={setTexto} className={CAMPO} /></label>
        {privado && !recebido && <button type="button" className="-mt-2 min-h-11 justify-self-start font-semibold underline underline-offset-4" onClick={() => { setUsa(true); setTexto(undefined); }}>Preencher com o valor calculado</button>}
        {mantem && <p className="-mt-2 text-[0.9375rem] leading-snug text-suave">Deixe vazio para manter o valor que já está registrado.</p>}
        <p className="-mt-2 text-[0.9375rem] leading-snug text-suave">Pela taxa contratada seriam <Dinheiro valor={bruto} />, menos <Dinheiro valor={bruto - conta.liquido} /> de imposto{conta.aliquota > 0 && ` (${taxa(conta.aliquota, conta.aliquota % 1 ? 1 : 0)} do rendimento${conta.iof > 0.005 ? ", mais o IOF dos primeiros 30 dias" : ""})`}. Confira com o que o banco pagou.</p>
        <p className="leading-snug">{dia === t.inicio ? "Aplicado e resgatado no mesmo dia: o dinheiro não fica parado na carteira." : "O dinheiro fica parado na carteira, pronto para outra compra ou para um resgate."}</p>
        <Erro>{erro}</Erro>
        <Button type="submit" variant="filled" size="lg" className="text-noite!" loading={ocupado}>Salvar</Button>
        {t.fim && <Button size="lg" disabled={ocupado} onClick={() => tenta(() => gravaTitulo(t.carteira.id, { ...soOTitulo(t), fim: null, recebido: null }).then(fecha))}>Desfazer o resgate</Button>}
      </form>
    </Modal>
  );
}
