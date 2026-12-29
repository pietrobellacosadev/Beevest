/** O que a BeeAI escreve passa por aqui antes de chegar à tela: todo número tem de existir nos dados que ela recebeu, e nenhuma frase pode mandar comprar ou vender. */
const ESCALA: Record<string, number> = { mil: 1e3, mi: 1e6, milhão: 1e6, milhões: 1e6, bi: 1e9, bilhão: 1e9, bilhões: 1e9, tri: 1e12, trilhão: 1e12, trilhões: 1e12 };
const NUMERO = /(?<![\p{L}\d.,])(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+)|\.(\d{1,2})(?!\d))?(?:\s?(mil|milhão|milhões|mi|bilhão|bilhões|bi|trilhão|trilhões|tri))?(?![\p{L}\d])/gu;

/** Os números de um texto. `parte` é a menor parte que cada um mostra: "1,2 mil" vale 1.200 e mostra até a centena, e "87.700" pode ser um arredondamento, de até 1%. */
export const numerosDe = (texto: string) => [...texto.replace(/S&P\s?500/gi, (t) => " ".repeat(t.length)).matchAll(NUMERO)].map((m) => {
  const [escrito, inteiro, virgula, ponto, escala] = m, casas = virgula ?? ponto ?? "", vezes = ESCALA[escala] ?? 1, valor = Number(`${inteiro.replaceAll(".", "")}.${casas || 0}`) * vezes;
  const antes = texto.slice(0, m.index), zeros = !casas && !escala && inteiro.includes(".") ? /0*$/.exec(inteiro.replaceAll(".", ""))![0].length : 0;
  return {
    escrito, valor, parte: zeros ? Math.min(10 ** zeros, valor * 0.01) : vezes / 10 ** casas.length,
    conta: /R\$\s?[+-]?$/.test(antes) ? "R$" : /^\s?(%|por cento)/.test(texto.slice(m.index + escrito.length)) ? "%" : "",
    sinal: /(?<![\p{L}\d])([+-])(?:R\$\s?)?$/u.exec(antes)?.[1] ?? /R\$\s?([+-])$/.exec(antes)?.[1] ?? "", solto: !Number(casas) && !escala,
  };
});

const regra = (texto: string) => new RegExp(texto, "iu");
const COMECO = "(?:^|[.!?;:,–—]\\s*|\\be\\s+|\\bent[ãa]o\\s+)(?:n[ãa]o\\s+)?";
/** Uma ordem direta não passa nem ao lado de uma ressalva. */
const ORDEM = [
  regra(`${COMECO}(?:compre|invista|aplique|troque|fuja|aproveite|reduza|diminua|aumente|coloque|mantenha|evite|prefira|opte|migre|diversifique|rebalanceie)(?!\\p{L})`),
  regra(`${COMECO}(?:venda|resgate|aporte)\\s+(?:as?|os?|uma|suas?|seus?|mais|menos|tud[oa]|j[áa]|agora|parte|metade|[A-Z]{4}\\d)(?!\\p{L})`),
];
// "Se vender", "quando você vender" e "ao vender" contam o que acontece, não o que fazer.
const NEGOCIAR = "(?<!(?<!\\p{L})(?:se|quando|ao)\\s+(?:você\\s+)?)(?<!\\p{L})(?:comprar|vender|investir|aplicar|resgatar|trocar|aportar|comprando|vendendo|investindo)(?!\\p{L})", BOM = "(?:bom|boa|ótima?|interessante)";
const CONSELHO = `(?:o ideal é|o melhor é|convém|vale a pena|vale considerar|considere|faz sentido|que tal|(?:pode|seria|seria uma) (?:ser )?(?:uma )?${BOM})`;
const MANDA = [
  /(?<!\p{L})(?:recomend(?:o|amos|a-se|ável|ad[oa])|sugiro|aconselho|minha (?:recomendação|sugestão)|oportunidade de (?:compra|venda)|(?:boa|ótima|excelente) (?:compra|venda)|consider(?:e|ar) a (?:compra|venda))(?!\p{L})/iu,
  regra(`(?<!\\p{L})(?:deve|deveria|devia|melhor|(?<!^n[ao] )(?:hora de|momento (?:de|para))|pense em|${CONSELHO})(?!\\p{L})[^.!?]{0,40}${NEGOCIAR}`),
  regra(`${NEGOCIAR}[^.!?]{0,40}(?<!\\p{L})seria (?:uma )?${BOM}(?!\\p{L})`),
  // "Você precisa aumentar o aporte" é o resultado de uma conta do simulador.
  regra(`(?<!\\p{L})(?:você (?:deve|deveria|precisa|pode|poderia)|${CONSELHO}) (?:\\p{L}+ )?(?:reduzir|diminuir|aumentar|diversificar|rebalancear|migrar)(?!\\p{L}|\\s+(?:os? |seus? )?(?:aportes?|prazos?|valor))`),
  /(?<!\p{L})você pode (?:comprar|vender|resgatar) (?:uma parte|metade|mais|tudo|(?:as |suas )?[A-Z]{4}\d)/iu,
  // "Você precisa investir R$ 1.200,00 por mês" também é, e o valor é conferido como os outros.
  /(?<!\p{L})(?:precisa(?!\s+de)|poderia)(?!\p{L})[^.!?]{0,40}(?<!(?<!\p{L})(?:se|quando|ao)\s+(?:você\s+)?)(?<!\p{L})(?:comprar|vender|resgatar|trocar|(?:investir|aplicar|aportar|investindo)(?!\s+(?:até juntar\s+)?R\$))(?!\p{L})/iu,
];
const PREVE = /(?<!\p{L})(?:(?:vai|vão|deve|devem|irá|irão|tende a|tendem a) (?:continuar )?(?:a )?(?:subir|cair|subindo|caindo|valorizar|desvalorizar|se valorizar|disparar)|subir[áã]o?|cair[áã]o?)(?!\p{L})/iu;
const PAGO = "(?:proventos?|dividendos?|rendimentos?|jcp)", JUROS = "(?:juros|selic|cdi|inflação|ipca|dólar)", CODIGO = /[A-Z]{4}\d/;
/** Provento que cai na conta, o efeito dos juros e a conta do "se cair 30%" não são previsão. */
const NAO_PREVE = (parte: string) => (!/subi|valoriz|dispar/i.test(parte) && (
  regra(`${PAGO}(?:\\s+(?!(?:as?|os?)\\s)[^\\s,]+){0,6}\\s+(?:vai|vão|deve|devem|irá|irão) cair`).test(parte) || regra(`cair (?:(?:os?|mais) )?${PAGO}|cair na conta|(?<!\\p{L})eles? (?:vai|vão|deve|devem) cair em \\d`).test(parte)
  || (/cair (?:mais )?R\$/i.test(parte) && !/[A-Z]{4}\d|(?<!\p{L})(?:ação|ações|cotas?)(?!\p{L})/u.test(parte.slice(0, parte.search(/cair/i)))) || /(?<!\p{L})se [^.]*cair \d+%[^.]*carteira/iu.test(parte)))
  || (!CODIGO.test(parte) && (regra(`(?<!\\p{L})(?:quando|se|caso)\\s[^.]*${JUROS}`).test(parte) || (regra(`(?<!\\p{L})com\\s[^.]*${JUROS}`).test(parte) && /tendem? a/i.test(parte) && !/(?<!\p{L})(?:vai|vão|devem?)(?!\p{L})/iu.test(parte))));
/** "Não posso dizer se vale a pena comprar" é o contrário de mandar. "Não recomendo vender" não é: aconselha a ficar. */
const RECUSA = /(?<!\p{L})(?:não|nem|nunca) (?:\p{L}+ ){0,3}(?:posso|devo|digo|dizer|faço|cabe|recomendar|sei|prevê|prever|saber)(?!\p{L})|(?<!\p{L})não recomend(?:o|amos) (?:investimentos|ativos|(?:a )?(?:compra|venda|comprar|vender) (?:nem|ou|e) )|ninguém sabe|decisão (?:é|fica) (?:sua|com você)/iu;
/** A ressalva vale só até o "mas": "a decisão é sua, mas o melhor é vender" continua mandando. */
export const manda = (frase: string) => frase.split(/;|,?\s(?:mas|porém|no entanto|contudo|só que)\s/iu).map((p) => p.trim()).some((parte) => ORDEM.some((r) => r.test(parte)) || (!RECUSA.test(parte) && (MANDA.some((r) => r.test(parte)) || (PREVE.test(parte) && !NAO_PREVE(parte)))));

/**
 * Separa em frases, sem o realce que o modelo às vezes põe, e tira as que não passam. `dados` é o que o sistema calculou: um valor em R$ ou em % só vale se estiver lá em R$ ou em %, e a data de hoje não serve de fonte para ele.
 * `livres` é o que a pessoa escreveu ou mandou, em que o número pode vir sem o R$.
 */
export function confere(resposta: string, dados: string, livres = "") {
  const semDatas = (t: string) => t.replace(/\d{1,2}\/\d{1,2}\/\d{4}/g, " "), todos = numerosDe(`${dados}\n${livres}`), contas = [...numerosDe(semDatas(dados)).filter((d) => d.conta), ...numerosDe(semDatas(livres))], inventados: string[] = [], mandou: string[] = [];
  const existe = (n: ReturnType<typeof numerosDe>[number], frase: string) => (n.solto && (n.conta ? n.conta === "%" && n.valor === 100 : n.valor <= 12 || n.valor === 100))
    || (n.conta ? contas : todos).some((d) => Math.abs(d.valor - n.valor) <= n.parte / 2 + 1e-9 && (!d.conta || !n.conta || d.conta === n.conta) && !(n.sinal && d.sinal && n.sinal !== d.sinal))
    || (n.valor === 500 && !n.conta && /S&P\s?500/i.test(frase)) // "as 500 maiores empresas"
    || (n.conta === "R$" && /cada R\$\s?100(?![\d.,]\d)/.test(frase) && (n.valor === 100 || contas.some((d) => d.conta === "%" && Math.abs(d.valor - n.valor) < 0.005))); // "para cada R$ 100, R$ 3,39" é o mesmo que 3,39%
  const linhas = resposta.replace(/\r/g, "").replace(/[*_`#]{2,}|^\s*#+\s*|`/gm, "").split("\n").map((linha) => linha.trimEnd().replace(/^\s*[*•–-]\s+/, "- ").split(/(?<=[.!?])\s+/).filter((frase) => {
    const falsos = numerosDe(frase).filter((n) => !existe(n, frase)), ordem = manda(frase.replace(/^- /, ""));
    inventados.push(...falsos.map((n) => n.escrito));
    if (ordem) mandou.push(frase);
    return !falsos.length && !ordem;
  }).join(" ")).filter((l, i, todas) => l !== "-" && (l || todas[i - 1]));
  return { texto: linhas.join("\n").trim(), inventados: [...new Set(inventados)], mandou };
}
