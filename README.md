# Beevest

Plataforma de inteligência financeira e gestão de investimentos, com tema de abelhas e colmeias.

## Como funciona

- **Market Intelligence**: busca cotações, juros, inflação e fundos em fontes oficiais.
- **Financial Engine**: faz todos os cálculos, com testes automáticos.
- **BeeAI**: lê os números já calculados e explica. Ela nunca faz contas nem recomenda comprar ou vender.

## Andamento

- [x] Base: visual, modo claro e escuro, modo privacidade, aplicativo instalável e testes
- [x] Minha conta: cadastro com senha e código no e-mail, entrada com o Google, foto, sair e excluir
- [x] Coleta de dados do mercado: B3, Banco Central, Tesouro Direto, Binance e CVM
- [x] Carteiras e movimentações: várias carteiras, carteira virtual, compras, vendas, aportes, resgates e desdobramentos
- [x] Dashboard, rentabilidade, histórico patrimonial e replay
- [x] Mercado, indicadores, mapa de calor e favoritos
- [x] Análise e comparador de ativos
- [x] Renda fixa, dividendos e calendário
- [x] Simuladores e score da carteira
- [x] Notícias e alertas de preço
- [ ] BeeAI: conversa (no computador, também num botão flutuante nas outras telas), resumos e explicações
- [ ] BeeAI: radares, notícias da carteira e leitura de documentos

## Tecnologias

TypeScript, React, Tailwind CSS, Motion, [Glisse](https://glisse.kelvinzhang.ca), Vite e Playwright. O servidor é um Worker da Cloudflare com Hono, e o banco é o D1.

## Rodar no computador

Precisa do Node 22.22 ou mais novo. Os testes usam o Google Chrome instalado.

```sh
npm install
npm run dev      # cria o banco deste computador e abre http://localhost:5177
npm run coleta   # busca os dados do mercado dos últimos dez dias
npm run teste    # testa a leitura desses dados e o cálculo das carteiras
npm run e2e      # compila e testa em tamanho de computador e de celular
```

### Dados do mercado

Nenhuma das fontes pede chave. O `npm run coleta` grava no banco deste computador; na primeira vez, peça também o histórico:

```sh
npm run coleta -- --desde=2017       # dez anos, uns quatro minutos
npm run coleta -- --so=b3,indices    # só algumas fontes
```

| Fonte | O que traz |
|---|---|
| `b3` | Fechamento e volume de ações, FIIs, ETFs, BDRs e outros fundos da bolsa |
| `indices` | Ibovespa e IFIX |
| `bancoCentral` | Selic, CDI, poupança, IPCA, IGP-M, dólar, euro e as expectativas do Focus |
| `tesouro` | Preço e taxa dos títulos do Tesouro Direto |
| `binance` | Fechamento das criptomoedas negociadas em real |
| `empresas` | CNPJ e setor de cada empresa da bolsa |
| `fiis` | Valor patrimonial da cota e rendimento de cada mês de FIIs, e valor patrimonial dos Fiagros, informados à CVM |
| `balancos` | Receita, lucro, patrimônio e quantidade de ações, dos balanços entregues à CVM |
| `proventos` | Dividendos, JCP, rendimentos de FIIs e devoluções de capital, por papel, e os desdobramentos, grupamentos e bonificações, da B3 |
| `agenda` | Dias em que o IBGE divulga IPCA, PIB, desemprego, indústria, comércio e serviços |
| `noticias` | Manchetes do InfoMoney, do Money Times, da Exame e do Banco Central: só o título, o endereço e a hora, dos últimos 60 dias |

No fim de cada coleta, `coleta/variacoes.sql` calcula quanto cada ativo mudou no dia, na semana (7 dias), no mês (30 dias) e em 12 meses, já descontados os desdobramentos. É o que as cotações e o mapa de calor mostram. A B3 não lista os desdobramentos de BDRs, ETFs e outros fundos: quando o preço deles salta como em um, o período fica sem variação. Em um banco coletado antes desta versão, rode `npm run coleta` uma vez para preencher as variações.

O que saber antes de usar os números:

- O preço da bolsa é o de fechamento, **sem ajuste** por dividendos, desdobramentos e grupamentos.
- O valor de um título do Tesouro é o de venda antes do vencimento.
- O que é claramente erro de preenchimento fica de fora: rendimento de FII negativo ou acima de 20% no mês, e quantidade de ações que não bate com o lucro nem com o patrimônio.

Depois de publicado o site, o GitHub Actions faz a coleta sozinho, de noite e de manhã, e as notícias de três em três horas (`.github/workflows/coleta.yml`). Para ligar, em **Settings > Secrets and variables > Actions** do repositório, crie a variável `CLOUDFLARE_ACCOUNT_ID` e o segredo `CLOUDFLARE_API_TOKEN`, com permissão só de editar o D1. Depois, na aba **Actions**, rode a Coleta à mão uma vez com o ano 2017, para trazer o histórico: o agendamento só busca os últimos dez dias.

Se uma fonte falhar, as outras seguem e o GitHub avisa por e-mail. Cada coleta refaz os últimos dez dias, então uma falha se corrige na seguinte. Com 60 dias sem atividade no repositório, o GitHub desliga o agendamento: ligue de novo na aba **Actions**. Se a coleta ficou parada mais de dez dias, rode-a à mão ali mesmo, com o ano em que parou.

### Como a carteira é calculada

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

### Como os indicadores são calculados

Saem de `motor/indicadores.ts`, com o preço do último fechamento e o último balanço entregue à CVM:

- **Doze meses**: no meio do ano, o lucro e a receita são os do ano até agora, mais os do ano passado inteiro, menos os do mesmo trecho dele.
- **P/L, P/VP, lucro por ação e valor patrimonial**: usam o total de ações fora da tesouraria, já com os desdobramentos feitos depois do balanço. Nas units, contam quantas ações há em cada uma; unit que o Beevest não conhece fica sem esses números.
- **Dividend yield**: os proventos dos últimos 12 meses sobre o preço atual, antes do imposto.
- **FIIs e Fiagros**: o valor patrimonial vem do informe mensal à CVM. Um informe com mais de seis meses não é comparado com o preço de hoje.
- **Comparador**: considera os proventos reinvestidos no próprio papel, a partir do primeiro dia em que todos os escolhidos já tinham preço.

O que não dá para calcular não aparece: nenhum número é estimado.

A lista da B3 deixa de fora alguns desdobramentos. Os que encontramos estão em `FALTAM`, em `coleta/fontes.ts`: os de SEQL3, VIVR3, LUXM4, SHUL4 e HGAG11 saem do salto do preço, e não de um comunicado.

### Como a renda fixa é calculada

Sai de `motor/rendafixa.ts`, dia útil por dia útil, com os feriados nacionais:

- **Valor de hoje**: a taxa contratada sobre o que foi aplicado, com o CDI e o IPCA já publicados. É a curva do título: vender antes do prazo pode dar mais ou menos.
- **Imposto**: 22,5% a 15% do rendimento, conforme o prazo, e IOF nos primeiros 30 dias. LCI, LCA, CRI e CRA são isentos quando emitidos até 31/12/2026 e pagam 5% depois disso, pela Lei 15.588/2026. Debênture incentivada é isenta.
- **No vencimento**: a única estimativa do sistema, e a tela diz isso. Supõe que o CDI de agora e o IPCA dos últimos 12 meses continuem iguais.

### Como são a nota da carteira e os simuladores

A nota sai de `motor/score.ts`, de 0 a 100, e mede só o equilíbrio:

- **Diversificação, 40%**: quantos tipos de investimento e quantas posições de peso parecido. Três tipos e dez posições iguais valem a nota inteira. Um ETF que reúne muitos papéis conta como dez posições; um que segue uma coisa só, como bitcoin ou ouro, conta como uma.
- **Concentração, 35%**: perde pontos quando uma posição passa de 10% ou três passam de 30%. Tesouro, ETFs de muitos papéis e dinheiro não contam.
- **Liquidez, 25%**: quanto vira dinheiro em poucos dias. Um papel da bolsa só conta se a posição é até 10% do que ele negociou no último pregão.

Os limites são escolhas do projeto, e não uma regra do mercado.

Os simuladores saem de `motor/simula.ts`: juros compostos com o aporte no fim de cada mês e a mesma taxa o tempo todo. O imposto segue a idade de cada aporte. Com a inflação descontada, os valores saem no dinheiro de hoje e o aporte sobe junto com os preços.

As datas do Copom ficam em `motor/calendario.ts` e precisam ser incluídas a cada ano, quando o Banco Central publica o calendário.

### Como funcionam os alertas de preço

O alerta olha o preço de fechamento, porque é o que as fontes gratuitas trazem: o que acontece durante o pregão não conta. Cada fechamento novo é conferido uma vez, quando a pessoa abre o site ou de hora em hora, pelo agendamento da Cloudflare (`triggers` no `wrangler.jsonc`). Se houver desdobramento, o valor pedido muda junto.

O aviso aparece no topo do site e, se a pessoa quiser, vai por e-mail, pelo mesmo Resend do código de entrada. Depois de publicar, escreva o endereço do site em `SITE`, dentro de `vars` no `wrangler.jsonc`: é o link do e-mail.

### Entrar com o Google

O login precisa de uma credencial gratuita do Google. Sem ela, o resto do site funciona e o botão do Google avisa que ainda não foi configurado.

1. Em [console.cloud.google.com](https://console.cloud.google.com/auth/overview), crie um projeto e preencha a tela de consentimento, com público **Externo**.
2. Em **Público-alvo**, inclua seu e-mail nos usuários de teste. Enquanto o projeto estiver em teste, só quem está nessa lista entra.
3. Em **Clientes**, crie um do tipo **Aplicativo da Web** com este URI de redirecionamento: `http://localhost:5177/api/google/volta`. Para o site publicado, inclua outro com o endereço dele e o mesmo final.
4. Copie `.dev.vars.exemplo` para `.dev.vars`, preencha com o ID e a chave secreta do cliente e reinicie o `npm run dev`. Esse arquivo não vai para o Git.

### Entrar com e-mail e senha

A pessoa cria a conta com nome, e-mail e senha e confirma um código que chega no e-mail. Para entrar, são a senha e outro código. Pelo Google, nenhum dos dois é pedido.

Sem configurar nada, o `npm run dev` mostra o código na própria tela. Para enviar o e-mail de verdade:

1. Crie uma chave em [resend.com/api-keys](https://resend.com/api-keys) e coloque em `RESEND_SEGREDO`, no `.dev.vars`.
2. O remetente de teste, `onboarding@resend.dev`, só entrega para o e-mail do dono da conta no Resend. Para entregar a qualquer pessoa, confirme um domínio no Resend e troque o `REMETENTE` no `wrangler.jsonc`.

Antes de publicar o site, falta pôr o [Turnstile](https://developers.cloudflare.com/turnstile/) no pedido do código: sem ele, um programa conseguiria gastar os envios do dia.

### O que fica guardado

Nome, e-mail, data de criação, o hash de cada acesso, que vale por 30 dias, e, de quem entra pelo Google, o número da conta de lá e o endereço da foto. A senha é embaralhada no aparelho, com PBKDF2, e de novo no servidor: ela mesma nunca é enviada nem guardada. A foto que a pessoa escolhe em **Minha conta** é cortada e reduzida no aparelho dela antes de ser guardada, e vale no lugar da do Google. Um código que não foi usado fica no banco, com o e-mail e o que foi preenchido no cadastro, até alguém pedir outro código depois de passada uma hora. Excluir a conta apaga tudo.
