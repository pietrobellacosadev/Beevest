<p align="center"><img src="public/marca/icone-192.png" width="96" alt=""></p>
<h1 align="center">Beevest</h1>
<p align="center"><b>Inteligência financeira e gestão de investimentos.</b><br>O sistema calcula. A abelha explica. Você decide.</p>
<p align="center">
  <a href="https://beevest.pages.dev"><b>Abrir o site</b></a> · <a href="#rodar-no-computador">Como rodar</a> · <a href="docs/CONFIGURAR.md">Como publicar</a>
</p>
<p align="center">
  <img src="https://img.shields.io/badge/TypeScript_7-3178C6?logo=typescript&logoColor=white" alt="TypeScript 7">
  <img src="https://img.shields.io/badge/React_19-20232A?logo=react&logoColor=61DAFB" alt="React 19">
  <img src="https://img.shields.io/badge/Tailwind_CSS_4-0F172A?logo=tailwindcss&logoColor=38BDF8" alt="Tailwind CSS 4">
  <img src="https://img.shields.io/badge/Vite_8-646CFF?logo=vite&logoColor=white" alt="Vite 8">
  <img src="https://img.shields.io/badge/Hono_5-E36002?logo=hono&logoColor=white" alt="Hono 5">
  <img src="https://img.shields.io/badge/Cloudflare_Workers_+_D1_+_IA-F38020?logo=cloudflare&logoColor=white" alt="Cloudflare Workers, D1 e Workers AI">
  <br>
  <a href="https://github.com/pietrobellacosadev/Beevest/actions/workflows/testes.yml"><img src="https://github.com/pietrobellacosadev/Beevest/actions/workflows/testes.yml/badge.svg?branch=main" alt="Situação dos testes"></a>
</p>

![Início do Beevest, com o patrimônio no centro da colmeia](docs/telas/inicio.png)

O Beevest reúne em um lugar só o que hoje fica espalhado entre corretoras, planilhas e sites de cotação: as carteiras, a rentabilidade de verdade, os proventos, os indicadores de cada ativo e o planejamento. Os dados vêm de fontes públicas e gratuitas, como a B3, o Banco Central e a CVM.

Veja também [como cada número é calculado](docs/CALCULOS.md).

## Vídeo

As telas funcionando, no computador e no celular, em uma carteira de exemplo com preços reais: do registro de um investimento às metas, passando pelos resultados, pelo mercado e pela BeeAI.

https://github.com/user-attachments/assets/3c71256b-60d1-4bd8-996a-1d4b144c0338

## Sumário

- [Como funciona](#como-funciona)
- [As telas](#as-telas): [Início](#início) · [Carteira](#carteira) · [Mercado](#mercado) · [Planejar](#planejar) · [BeeAI](#beeai) · [Conta e aparência](#conta-e-aparência)
- [Linguagens e tecnologias](#linguagens-e-tecnologias)
- [Rodar no computador](#rodar-no-computador)
- [Arquitetura](#arquitetura)
- [Testes](#testes)
- [GitHub Actions](#github-actions): como funciona e como fazer um
- [A IA na Cloudflare](#a-ia-na-cloudflare): como criar e usar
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

São cinco áreas no menu. Cada uma é uma colmeia, e cada favo abre uma função.

### Início

O patrimônio e o resultado no centro da colmeia, com o botão para registrar um investimento: bolsa e cripto, Tesouro Direto ou renda fixa. Em volta, um favo para cada área.

### Carteira

| Tela | O que ela faz |
|---|---|
| **Minhas carteiras** | Quantas carteiras você quiser, por corretora ou objetivo. Elas ficam em dois grupos, Real e Virtual: toque em um e escolha em qual entrar, com o total e o resultado de cada uma |
| **Movimentações** | Compras, vendas, aportes, resgates e desdobramentos, registrados do Início ou de dentro da carteira. O preço médio, o custo e o lucro saem sozinhos |
| **Renda fixa** | Tesouro Direto, CDB, LCI, LCA, CRI, CRA e debêntures, com o valor de hoje, o imposto e o vencimento. No Tesouro, basta dizer quanto aplicou |
| **Carteira virtual** | Para testar ideias com preços reais, sem entrar no patrimônio |
| **Resultados** | Como o dinheiro está dividido, o desempenho contra o CDI, o IPCA e o Ibovespa, sem o efeito dos aportes, e o resultado de cada ativo |
| **Histórico patrimonial** | Quanto a carteira valia e quanto foi colocado, dia a dia e mês a mês |
| **Dividendos** | O que já caiu, o que está anunciado e quem mais paga |
| **Replay financeiro** | A carteira como ela estava em qualquer dia, com um botão para ver o filme inteiro |
| **Score da carteira** | Uma nota de 0 a 100 para diversificação, concentração e liquidez |

| Escolher a carteira | Registrar um Tesouro Direto |
|---|---|
| ![Janela para escolher entre as carteiras reais e virtuais](docs/telas/carteira.png) | ![Registro de um Tesouro Selic pelo valor aplicado](docs/telas/tesouro.png) |

| Resultados | Replay financeiro |
|---|---|
| ![Rentabilidade da carteira contra o CDI, o IPCA e o Ibovespa, e como o dinheiro está dividido](docs/telas/resultados.png) | ![Replay financeiro em uma data passada](docs/telas/replay.png) |

### Mercado

| Tela | O que ela faz |
|---|---|
| **Cotações** | Ações, FIIs, ETFs, BDRs, criptomoedas e Tesouro, com busca e ordem por negócios, alta, queda ou nome |
| **Favoritos** | Só os ativos em que você tocou na estrela |
| **Mapa de calor** | O que mais subiu e caiu, do mais ao menos negociado, no dia, na semana, no mês e em 12 meses. Junto dele, o que mais mexeu nas suas carteiras no último pregão |
| **Indicadores econômicos** | Selic, CDI, IPCA, IGP-M, dólar e euro, com o que o mercado espera no Focus |
| **Análise de ativos** | Preço ajustado, P/L, P/VP, dividend yield, ROE, margem, balanços e proventos |
| **Comparador** | Até quatro investimentos lado a lado, com os proventos reinvestidos |
| **Notícias** | Manchetes do InfoMoney, do Money Times, da Exame e do Banco Central, com os seus ativos marcados |
| **Alertas de preço** | Aviso no site e por e-mail quando um ativo fecha no valor que você escolheu |

| Mapa de calor | Análise de ativos |
|---|---|
| ![Mapa de calor da bolsa, com o que mais mexeu nas carteiras ao lado](docs/telas/mapa.png) | ![Análise de uma ação, com gráfico e indicadores](docs/telas/ativo.png) |

### Planejar

| Tela | O que ela faz |
|---|---|
| **Metas** | Quanto juntar e até quando, com o que já tem, o que falta e quanto guardar por mês. No cofrinho, a meta fica numa renda fixa (% do CDI, CDI +, prefixado ou IPCA +): mostra quanto vira se você guardar todo mês, com e sem o imposto, e cada depósito entra na carteira |
| **Simulador de investimentos** | Aonde os aportes chegam com juros compostos, imposto e inflação, e quanto falta para uma meta |
| **Renda passiva** | Quanto juntar para receber o valor que você quer por mês e em quanto tempo chega lá |
| **Calendário financeiro** | Dividendos, JCP, vencimentos e reuniões do Copom no mesmo mês |

| Metas | Simulador de investimentos | Calendário financeiro |
|---|---|---|
| ![Metas com o quanto já foi juntado, o que falta e um cofrinho em renda fixa](docs/telas/metas.png) | ![Simulador com o crescimento do patrimônio](docs/telas/simulador.png) | ![Calendário com dividendos, JCP e reuniões do Copom](docs/telas/calendario.png) |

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

<p align="center"><img src="docs/telas/celular.png" width="860" alt="No celular: Início e Carteira em colmeia, a janela para escolher a carteira, o Mapa de calor e o registro de um Tesouro Direto"></p>

## Linguagens e tecnologias

| Linguagem | Onde é usada |
|---|---|
| **TypeScript** | Em quase tudo: telas, servidor, contas, coleta e testes |
| **CSS** | A colmeia, os temas claro e escuro e os campos do site, com Tailwind |
| **SQL** | O desenho do banco e as consultas |
| **JavaScript** | O aplicativo sem internet e o repasse do `/api` na publicação |
| **HTML** | A página que carrega as telas |

| Parte | Ferramentas |
|---|---|
| Telas | React 19, React Router 8, Tailwind CSS 4, [Glisse](https://glisse.kelvinzhang.ca), Motion e ECharts |
| Servidor | Hono 5, em um Cloudflare Worker |
| Banco de dados | Cloudflare D1 (SQLite) |
| Inteligência artificial | Workers AI, com o Gemma 4 |
| Entrada e e-mail | Google e Resend |
| Coleta e testes | GitHub Actions, Playwright e o testador do próprio Node |
| Montagem e publicação | Vite 8, Wrangler e Cloudflare Pages |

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

Depois de [ligada](#ligar-a-coleta), a coleta roda sozinha pelo GitHub Actions: cotações à noite, tudo de manhã e notícias de hora em hora. Se uma fonte falhar, as outras seguem. Veja [cada fonte e o que ela traz](docs/CONFIGURAR.md#dados-do-mercado).

## Testes

- **Contas**: preço médio, rentabilidade, imposto, indicadores, simuladores, score, radares e a trava da BeeAI, em `motor/*.test.ts`.
- **Telas**: cada função é testada no Chrome em tamanho de computador e de celular, sobre o site compilado.
- **Tamanhos**: as telas são abertas em várias larguras e alturas, para nenhum texto sair da caixa.

Os testes têm um banco só deles e rodam em todo pull request. A `main` só recebe o que passou.

## GitHub Actions

O GitHub Actions é um computador do GitHub que segue uma receita sozinho quando algo acontece no repositório. Cada receita é um arquivo `.yml` em `.github/workflows/`. Em repositório público, é de graça.

O Beevest tem duas:

| Receita | Quando roda | O que faz |
|---|---|---|
| [`testes.yml`](.github/workflows/testes.yml) | Em todo pull request e quando a `main` muda | Instala, testa as contas e abre as telas no Chrome. Se algo falha, guarda o relatório por sete dias |
| [`coleta.yml`](.github/workflows/coleta.yml) | De hora em hora, de manhã e à noite, ou por um botão | Busca os dados do mercado e grava no banco do site |

### Como ler uma receita

```yaml
name: Testes              # o nome que aparece na aba Actions
on:                       # quando rodar
  pull_request:
  push:
    branches: [main]
permissions:
  contents: read          # só pode ler o código
jobs:
  e2e:
    runs-on: ubuntu-latest           # um computador novo, com Linux
    steps:                           # os passos, em ordem: se um falha, para ali
      - uses: actions/checkout@v4    # "uses" é um passo pronto: este baixa o código
      - uses: actions/setup-node@v4  # este instala o Node
        with:
          node-version: 24
      - run: npm ci                  # "run" é um comando, como no terminal
      - run: npm run teste
```

### Como fazer uma

1. Crie um arquivo em `.github/workflows/`, como `ola.yml`, com `name`, `on` e `jobs`, como acima.
2. Escolha quando ela roda. `workflow_dispatch:` dá um botão **Run workflow** na aba **Actions**. Para rodar com hora marcada:

   ```yaml
   on:
     workflow_dispatch:
     schedule:
       - cron: "0 11 * * *"   # minuto, hora, dia, mês e dia da semana, no horário UTC, três horas à frente de Brasília: aqui, 8h
   ```
3. Envie para o GitHub e abra a aba **Actions**. Cada passo mostra o que escreveu: verde passou, vermelho falhou. O botão e a hora marcada só valem depois que o arquivo chega à `main`.

**Chaves nunca vão no arquivo.** Elas ficam em **Settings > Secrets and variables > Actions**, e a receita só cita o nome: `${{ secrets.CLOUDFLARE_API_TOKEN }}`. O que não é segredo pode ir em **Variables**, como `${{ vars.CLOUDFLARE_ACCOUNT_ID }}`.

### Ligar a coleta

Até este passo, os preços do site publicado não se atualizam sozinhos.

1. Na página de [tokens da Cloudflare](https://dash.cloudflare.com/?to=/:account/settings/profile/api-tokens), crie um token do zero com uma permissão só, a da conta para **D1 > Edit**.
2. No repositório, em **Settings > Secrets and variables > Actions**, crie o segredo `CLOUDFLARE_API_TOKEN` com o token e, depois, a variável `CLOUDFLARE_ACCOUNT_ID` com o Account ID, que aparece na página **Workers & Pages** da Cloudflare.
3. Em **Actions > Coleta > Run workflow**, rode uma vez à mão. Num banco novo, ou parado há mais de dez dias, preencha o ano de onde começar, como 2017: vazio, ela busca só os últimos dez dias.

## A IA na Cloudflare

A BeeAI usa o [Workers AI](https://developers.cloudflare.com/workers-ai/), os modelos que a própria Cloudflare roda. Não há servidor para montar nem modelo para treinar: criar a IA é escolher um modelo, ligá-lo ao Worker e escrever as instruções dela.

**1. Crie um projeto**, se ainda não tiver um, e entre na sua conta da Cloudflare:

```sh
npm create cloudflare@latest minha-ia
cd minha-ia
npx wrangler login
```

**2. Ligue a IA**, no `wrangler.jsonc`. Essa linha basta, sem chave:

```jsonc
"ai": { "binding": "AI" }
```

**3. Use no Worker**, em `src/index.ts`. O `system` diz quem ela é e o que não pode fazer; o `user` é a pergunta:

```ts
export default {
  async fetch(request, env) {
    const pergunta = new URL(request.url).searchParams.get("pergunta") ?? "O que é o CDI?";
    const resposta = await env.AI.run("@cf/google/gemma-4-26b-a4b-it", {
      messages: [
        { role: "system", content: "Você explica finanças em português simples e nunca recomenda investimentos." },
        { role: "user", content: pergunta },
      ],
      max_completion_tokens: 800,
      chat_template_kwargs: { enable_thinking: false }, // sem isto, o rascunho dela gasta o limite da resposta
    });
    return new Response(resposta.choices[0].message.content);
  },
};
```

**4. Teste e publique.** Rode `npx wrangler dev` e abra `http://localhost:8787/?pergunta=O que é CDB?` no navegador. O código roda no seu computador, mas a IA é a da Cloudflare e gasta da mesma cota:

```sh
npx wrangler dev
npx wrangler deploy
```

Para trocar de modelo, troque o nome dentro de `env.AI.run`. A lista está no [catálogo](https://developers.cloudflare.com/workers-ai/models/), e dá para conversar com cada um antes em [playground.ai.cloudflare.com](https://playground.ai.cloudflare.com).

**Quanto custa.** O plano gratuito dá 10 mil neurônios por dia, a unidade que mede o uso, e eles voltam às 21h de Brasília. Quando acabam, a IA responde com erro até lá; não há cobrança sem um plano pago. Por isso quem abre uma IA na internet precisa de login e de um limite por pessoa.

### Como o Beevest faz

| Passo | Onde |
|---|---|
| Junta os números já calculados que a pergunta precisa, sem nome nem e-mail | `src/fatos.ts` |
| Confere a entrada e o limite de 30 perguntas por dia | `worker/beeai.ts` |
| Diz quem ela é e o que não pode fazer | `worker/beeai.ts` |
| Chama o modelo e, nos PDFs, `env.AI.toMarkdown`, que tira o texto do arquivo | `worker/beeai.ts` |
| Tira número inventado e recomendação antes de mostrar | `motor/guarda.ts` |

Os testes usam uma IA de mentira (`e2e/fora-falso.ts`), para não gastar a cota nem depender da internet.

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
- A leitura de documentos ainda não foi testada com notas de corretoras reais. Confira cada operação antes de gravar.
- As datas do Copom precisam ser incluídas a cada ano em `motor/calendario.ts`.

---

O Beevest organiza e explica informações. Ele não é uma consultoria e não recomenda investimentos.
