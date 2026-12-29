# Como o Beevest calcula

Todos os números saem de funções em `motor/`, iguais no navegador e no servidor e cobertas por testes. Este guia explica as regras de cada conta.

## Como a carteira é calculada

O banco guarda só as movimentações. O resto sai delas, em `motor/carteira.ts`, igual no navegador e no servidor:

- **Preço médio**: as taxas da compra entram no custo. A venda não muda o preço médio do que fica. No mesmo dia, compras e vendas valem na ordem em que foram anotadas; não há cálculo de day trade.
- **Dinheiro**: aportes e vendas somam, compras e resgates tiram. O que se compra além do que há conta como dinheiro de fora, então dá para anotar só as compras.
- **Resultado**: o que os ativos valem no último fechamento menos o que foi pago. Em Resultados entram também o lucro das vendas e os proventos.
- **Desdobramento, grupamento e bonificação**: o preço da B3 vem sem ajuste, e sem o registro a ação parece ter caído. A carteira avisa o que falta e deixa o registro preenchido, para a pessoa conferir e salvar.
- **Carteira virtual**: segue as mesmas contas e não entra no patrimônio.

A evolução sai de `motor/evolucao.ts`, um ponto por dia útil:

- **Rentabilidade**: é a de uma cota, como a de um fundo. Ela só muda com os preços e os proventos; aportes e resgates não mexem nela.
- **Proventos**: valem para quem tinha o papel no fim da data com e entram na rentabilidade no pregão seguinte, quando o preço cai, mesmo que ele seja só no ano que vem. São valores antes do imposto. Os de BDRs, ETFs e fundos que não estão na lista da B3 não aparecem.
- **Comparação**: CDI dia a dia, IPCA repartido pelos dias do mês e Ibovespa pelo fechamento, todos a partir do mesmo dia.

Uma mudança que deixasse a carteira vendendo o que não tinha, ou resgatando mais do que havia, é recusada.

## Como os indicadores são calculados

Saem de `motor/indicadores.ts`, com o preço do último fechamento e o último balanço entregue à CVM:

- **Doze meses**: no meio do ano, o lucro e a receita são os do ano até agora, mais os do ano passado inteiro, menos os do mesmo trecho dele.
- **P/L, P/VP, lucro por ação e valor patrimonial**: usam o total de ações fora da tesouraria, já com os desdobramentos feitos depois do balanço. Nas units, contam quantas ações há em cada uma; unit que o Beevest não conhece fica sem esses números.
- **Dividend yield**: os proventos dos últimos 12 meses sobre o preço atual, antes do imposto.
- **FIIs e Fiagros**: o valor patrimonial vem do informe mensal à CVM. Um informe com mais de seis meses não é comparado com o preço de hoje.
- **Comparador**: considera os proventos reinvestidos no próprio papel, a partir do primeiro dia em que todos os escolhidos já tinham preço.

O que não dá para calcular não aparece: nenhum número é estimado.

A lista da B3 deixa de fora alguns desdobramentos. Os que encontramos estão em `FALTAM`, em `coleta/fontes.ts`: os de SEQL3, VIVR3, LUXM4, SHUL4 e HGAG11 saem do salto do preço, e não de um comunicado.

## Como a renda fixa é calculada

Sai de `motor/rendafixa.ts`, dia útil por dia útil, com os feriados nacionais:

- **Valor de hoje**: a taxa contratada sobre o que foi aplicado, com o CDI e o IPCA já publicados. É a curva do título: vender antes do prazo pode dar mais ou menos.
- **Imposto**: 22,5% a 15% do rendimento, conforme o prazo, e IOF nos primeiros 30 dias. LCI, LCA, CRI e CRA são isentos quando emitidos até 31/12/2026 e pagam 5% depois disso, pela Lei 15.588/2026. Debênture incentivada é isenta.
- **No vencimento**: a única estimativa do sistema, e a tela diz isso. Supõe que o CDI de agora e o IPCA dos últimos 12 meses continuem iguais.

## Como são a nota da carteira e os simuladores

A nota sai de `motor/score.ts`, de 0 a 100, e mede só o equilíbrio:

- **Diversificação, 40%**: quantos tipos de investimento e quantas posições de peso parecido. Três tipos e dez posições iguais valem a nota inteira. Um ETF que reúne muitos papéis conta como dez posições; um que segue uma coisa só, como bitcoin ou ouro, conta como uma.
- **Concentração, 35%**: perde pontos quando uma posição passa de 10% ou três passam de 30%. Tesouro, ETFs de muitos papéis e dinheiro não contam.
- **Liquidez, 25%**: quanto vira dinheiro em poucos dias. Um papel da bolsa só conta se a posição é até 10% do que ele negociou no último pregão.

Os limites são escolhas do projeto, e não uma regra do mercado.

Os simuladores saem de `motor/simula.ts`: juros compostos com o aporte no fim de cada mês e a mesma taxa o tempo todo. O imposto segue a idade de cada aporte. Com a inflação descontada, os valores saem no dinheiro de hoje e o aporte sobe junto com os preços.

As datas do Copom ficam em `motor/calendario.ts` e precisam ser incluídas a cada ano, quando o Banco Central publica o calendário.

## Como são o resumo do dia e o relatório da semana

Saem de `motor/periodo.ts`. O resumo compara o último pregão com o anterior, e o relatório, os sete dias até ele. O resultado em reais e a rentabilidade contam os mesmos dias: o fim de semana das criptomoedas entra junto com a segunda-feira. Quem comprou no meio do período conta a partir do preço que pagou.

## Como são os radares

**Oportunidades** (`motor/radar.ts`): no fim de cada coleta, os indicadores de todas as ações e FIIs são calculados e guardados. A tela só compara cada um com os limites que a pessoa escolheu.

- Quem não tem o dado pedido fica de fora, e a tela diz quantos foram.
- P/L e P/VP negativos não contam como baixos: são prejuízo ou patrimônio negativo.
- Passar no filtro não quer dizer que o investimento é bom.

**Riscos** (`motor/riscos.ts`): confere a carteira contra limites escolhidos pelo projeto.

| O que confere | Atenção | Forte |
|---|---|---|
| Uma posição sozinha | mais de 20% | mais de 35% |
| Um tipo de investimento, fora o Tesouro | mais de 70% | |
| Criptomoedas | mais de 10% | mais de 25% |
| O que vira dinheiro em poucos dias | menos de 20% | menos de 10% |
| Títulos sem a garantia do FGC | mais de 20% | |
| Garantia do FGC, R$ 250 mil por banco | acima de 90% dela | acima dela |

Também avisa de título que vence em até 30 dias e de papel sem preço novo há mais de 15 dias. O banco de cada título é tirado do nome que a pessoa deu a ele.
