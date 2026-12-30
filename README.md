<p align="center"><img src="public/marca/icone-192.png" width="96" alt=""></p>
<h1 align="center">Beevest</h1>
<p align="center"><b>Inteligência financeira e gestão de investimentos.</b><br>O sistema calcula. A abelha explica. Você decide.</p>
<p align="center">
  <a href="https://github.com/pietrobellacosadev/Beevest/actions/workflows/testes.yml"><img src="https://github.com/pietrobellacosadev/Beevest/actions/workflows/testes.yml/badge.svg?branch=main" alt="Situação dos testes"></a>
</p>

![Início do Beevest, com o patrimônio no centro da colmeia](docs/telas/inicio.png)

O Beevest reúne em um lugar só o que hoje fica espalhado entre corretoras, planilhas e sites de cotação: as carteiras, a rentabilidade de verdade, os proventos, os indicadores de cada ativo e o planejamento. Os dados vêm de fontes públicas e gratuitas, como a B3, o Banco Central e a CVM.

**[Abrir o site](https://beevest.pages.dev)** · **[Vídeo de demonstração](#vídeo)** · [Como cada número é calculado](docs/CALCULOS.md) · [Como configurar e publicar](docs/CONFIGURAR.md)

## Vídeo

Três minutos com as telas funcionando, em uma carteira de exemplo com preços reais. Também dá para [baixar o arquivo](docs/beevest.mp4).

https://github.com/user-attachments/assets/721f684a-fdb1-4f95-afc5-a8d3bc7e37d7

## Sumário

- [Como funciona](#como-funciona)
- [As telas](#as-telas): [Carteira](#carteira) · [Mercado](#mercado) · [Planejar](#planejar) · [BeeAI](#beeai) · [Conta e aparência](#conta-e-aparência)
- [Rodar no computador](#rodar-no-computador)
- [Arquitetura](#arquitetura)
- [Testes](#testes)
- [Segurança e privacidade](#segurança-e-privacidade)
- [Limites conhecidos](#limites-conhecidos)

## Como funciona

Três partes, cada uma com um papel que não se mistura com o das outras:

| Parte | O que faz | O que nunca faz |
|---|---|---|
| **Market Intelligence** | Busca cotações, juros, inflação, balanços, proventos e notícias | Inventar um dado que a fonte não trouxe |
| **Financial Engine** | Faz todas as contas, com testes automáticos | Guardar um total: tudo sai das movimentações |
| **BeeAI** | Lê os números já calculados e explica em português simples | Fazer contas, prever preços ou recomendar comprar e vender |

O que não dá para calcular não aparece na tela. A única estimativa do sistema é o valor de um título no vencimento, e a tela diz isso.

## As telas

### Carteira

| Tela | O que ela faz |
|---|---|
| **Minhas carteiras** | Quantas carteiras você quiser, por corretora ou objetivo, com o total de cada uma |
| **Movimentações** | Compras, vendas, aportes, resgates e desdobramentos. O preço médio, o custo e o lucro saem sozinhos |
| **Renda fixa** | CDB, LCI, LCA, CRI, CRA e debêntures, com o valor de hoje, o imposto e o vencimento |
| **Carteira virtual** | Para testar ideias com preços reais, sem entrar no patrimônio |
| **Rentabilidade** | O desempenho contra o CDI, o IPCA e o Ibovespa, sem o efeito dos aportes, e o resultado de cada ativo |
| **Histórico patrimonial** | Quanto a carteira valia e quanto foi colocado, dia a dia e mês a mês |
| **Dividendos** | O que já caiu, o que está anunciado e quem mais paga |
| **Replay financeiro** | A carteira como ela estava em qualquer dia, com um botão para ver o filme inteiro |
| **Score da carteira** | Uma nota de 0 a 100 para diversificação, concentração e liquidez |

| Rentabilidade | Replay financeiro |
|---|---|
| ![Rentabilidade da carteira contra o CDI, o IPCA e o Ibovespa](docs/telas/resultados.png) | ![Replay financeiro em uma data passada](docs/telas/replay.png) |

### Mercado

| Tela | O que ela faz |
|---|---|
| **Cotações** | Ações, FIIs, ETFs, BDRs, criptomoedas e Tesouro, com busca, ordem e favoritos |
| **Mapa de calor** | O que mais subiu e caiu, do mais ao menos negociado, no dia, na semana, no mês e em 12 meses |
| **Indicadores econômicos** | Selic, CDI, IPCA, IGP-M, dólar e euro, com o que o mercado espera no Focus |
| **Análise de ativos** | Preço ajustado, P/L, P/VP, dividend yield, ROE, margem, balanços e proventos |
| **Comparador** | Até quatro investimentos lado a lado, com os proventos reinvestidos |
| **Notícias** | Manchetes do InfoMoney, do Money Times, da Exame e do Banco Central, com os seus ativos marcados |
| **Alertas de preço** | Aviso no site e por e-mail quando um ativo fecha no valor que você escolheu |

| Mapa de calor | Análise de ativos |
|---|---|
| ![Mapa de calor da bolsa](docs/telas/mapa.png) | ![Análise de uma ação, com gráfico e indicadores](docs/telas/ativo.png) |

### Planejar

| Tela | O que ela faz |
|---|---|
| **Simulador de investimentos** | Aonde os aportes chegam com juros compostos, imposto e inflação, e quanto falta para uma meta |
| **Renda passiva** | Quanto juntar para receber o valor que você quer por mês e em quanto tempo chega lá |
| **Calendário financeiro** | Dividendos, JCP, vencimentos e reuniões do Copom no mesmo mês |

| Simulador de investimentos | Calendário financeiro |
|---|---|
| ![Simulador com o crescimento do patrimônio](docs/telas/simulador.png) | ![Calendário com dividendos, JCP e reuniões do Copom](docs/telas/calendario.png) |

### BeeAI

A assistente do Beevest. Tem uma área só dela no menu e, no computador, um botão no canto de todas as telas que abre a mesma conversa.

| Tela | O que ela faz |
|---|---|
| **Conversa** | Responde sobre a sua carteira, um ativo ou um conceito. As conversas ficam guardadas |
| **Análise de ações e de FIIs** | Conta o que os indicadores e os balanços mostram |
| **Leitura de documentos** | Lê o PDF de uma nota de corretagem e prepara as operações para você conferir, ou resume um relatório |
| **Educação financeira** | Conceitos, impostos e garantias, em textos escritos por gente. Abre sem conta |
| **Resumo diário e relatório semanal** | O que mexeu na carteira, os proventos e o que vem pela frente |
| **Radar de oportunidades** | Procura entre todas as ações e FIIs os que passam nos limites que você escolheu |
| **Radar de riscos** | Confere concentração, prazos, liquidez e garantias, e mostra também o que está em ordem |
| **Notícias da carteira** | Só as manchetes que citam o que você tem |

| Radar de oportunidades | Leitura de documentos |
|---|---|
| ![Radar de oportunidades com filtros preenchidos](docs/telas/radar.png) | ![Operações lidas de uma nota, prontas para conferir](docs/telas/documentos.png) |

**Como o texto dela é conferido.** Antes de chegar à tela, cada resposta passa por uma trava (`motor/guarda.ts`):

1. Todo número precisa existir nos dados que ela recebeu.
2. Frase que manda comprar ou vender, ou que prevê preço, é retirada.
3. Se algo não passa, ela reescreve uma vez. O que continuar errado não aparece.

**O que sai do site.** Vão para a IA da Cloudflare os números da carteira e a pergunta. O nome, o e-mail e os nomes das carteiras não vão. Na leitura de documentos, o PDF vai inteiro, com o que estiver escrito nele; a tela avisa antes, e o Beevest não guarda o arquivo.

No site publicado ela já está ligada. No seu computador, precisa de uma chave gratuita da Cloudflare: veja [como ligar](docs/CONFIGURAR.md#ligar-a-beeai). Sem ela, todas as outras telas funcionam. Nas imagens e no vídeo, os textos dela são exemplos.

### Conta e aparência

- **Entrada** com o Google ou com e-mail e senha, com confirmação por código.
- **Minha conta**: trocar a foto, sair e excluir a conta com tudo o que há nela.
- **Modo privacidade**: um toque esconde valores e quantidades em todas as telas.
- **Claro e escuro**, conforme o aparelho ou a sua escolha.
- **Aplicativo**: instala no celular e no computador pelo próprio navegador.

<p align="center"><img src="docs/telas/celular.png" width="260" alt="Início do Beevest no celular"></p>

## Rodar no computador

Precisa do [Node](https://nodejs.org) 22.22 ou mais novo.

```sh
git clone https://github.com/pietrobellacosadev/Beevest.git
cd Beevest
npm install
npm run coleta -- --desde=2017   # dados do mercado, uns quatro minutos
npm run dev                      # abre em http://localhost:5177
```

O banco é criado sozinho, dentro da pasta do projeto. Para entrar sem configurar nada, crie a conta com e-mail e senha: o código aparece na própria tela.

| Comando | O que faz |
|---|---|
| `npm run dev` | Abre o site neste computador |
| `npm run coleta` | Atualiza os últimos dez dias do mercado |
| `npm run teste` | Testa os cálculos e a leitura das fontes |
| `npm run e2e` | Compila e testa as telas no computador e no celular |
| `npm run build` | Confere os tipos e compila |
| `npm run publica` | Publica o site na Cloudflare |

As chaves do Google, do e-mail e da BeeAI são opcionais e estão em [Como configurar](docs/CONFIGURAR.md).

## Arquitetura

```
fontes públicas ──► coleta/ ──► banco D1 ──► worker/ ──► src/
 B3, BC, CVM,       GitHub       SQLite da    API em      telas em
 Tesouro, Binance   Actions      Cloudflare   Hono        React
                                                 │           │
                                                 └─ motor/ ──┘
                                              as mesmas contas nos dois
```

| Pasta | O que tem |
|---|---|
| `motor/` | O Financial Engine: contas puras, sem banco nem tela |
| `coleta/` | O Market Intelligence: uma função por fonte |
| `worker/` | A API: contas, carteiras, mercado, alertas e BeeAI |
| `src/` | As telas |
| `pages/` | A publicação: o endereço do site e o repasse do `/api` |
| `db/migrations/` | O desenho do banco |
| `e2e/` | Os testes de tela, com Google, e-mail e IA de mentira |

**Tecnologias:** TypeScript, React, Tailwind CSS, Motion, [Glisse](https://glisse.kelvinzhang.ca), ECharts, Vite, Hono, Cloudflare Workers, D1 e Playwright.

A coleta roda sozinha pelo GitHub Actions: cotações à noite, tudo de manhã e notícias de hora em hora. Se uma fonte falhar, as outras seguem. Veja [cada fonte e o que ela traz](docs/CONFIGURAR.md#dados-do-mercado).

## Testes

- **Contas**: preço médio, rentabilidade, imposto, indicadores, simuladores, score, radares e a trava da BeeAI, em `motor/*.test.ts`.
- **Telas**: cada função é testada no Chrome em tamanho de computador e de celular, sobre o site compilado.
- **Tamanhos**: as telas são abertas em várias larguras e alturas, para nenhum texto sair da caixa.

Os testes têm um banco só deles e rodam em todo pull request. A `main` só recebe o que passou.

## Segurança e privacidade

- A senha é embaralhada no aparelho e de novo no servidor. Ela nunca é enviada nem guardada.
- A página [Privacidade](https://beevest.pages.dev/privacidade) diz o que fica guardado, quem recebe dados e como apagar.
- Cada pessoa só lê e muda o que é dela, e os testes conferem isso.
- As chaves ficam fora do Git.
- Excluir a conta apaga tudo.

Os detalhes estão em [O que fica guardado](docs/CONFIGURAR.md#o-que-fica-guardado).

## Limites conhecidos

- O preço da bolsa é o de **fechamento**: as fontes gratuitas não trazem o preço durante o pregão, e os alertas seguem a mesma regra.
- Os proventos de BDRs, ETFs e outros fundos que a B3 não lista não aparecem.
- As movimentações são registradas à mão ou pela leitura da nota. Não há ligação automática com corretoras.
- As regras de imposto são as de dezembro de 2026.
- A BeeAI foi testada com respostas de exemplo, ainda não com o modelo da Cloudflare, e a leitura de documentos ainda não foi testada com notas de corretoras reais. Confira cada operação antes de gravar.
- As datas do Copom precisam ser incluídas a cada ano em `motor/calendario.ts`.

---

O Beevest organiza e explica informações. Ele não é uma consultoria e não recomenda investimentos.
