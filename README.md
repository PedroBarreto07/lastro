<div align="center">

<img src="docs/logo.svg" width="88" height="88" alt="Logo do Lastro" />

# Lastro

### Dinheiro de mentira. Mercado de verdade.

Uma **corretora simulada da B3**, completa, com cotações reais, ordens a mercado e limitadas, gráfico profissional desde o IPO de cada ativo, Imposto de Renda apurado mês a mês e uma interface feita para parecer o app de uma corretora de verdade.

<br />

![NestJS](https://img.shields.io/badge/NestJS-11-E0234E?logo=nestjs&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-6-2D3748?logo=prisma&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-local-003B57?logo=sqlite&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind-3-06B6D4?logo=tailwindcss&logoColor=white)
<br />
![Testes](https://img.shields.io/badge/testes-120_automatizados-2ea44f)
![E2E](https://img.shields.io/badge/E2E-desktop_%2B_mobile-2ea44f?logo=playwright&logoColor=white)
![OWASP](https://img.shields.io/badge/seguran%C3%A7a-OWASP_Top_10-1f6feb)
![WCAG](https://img.shields.io/badge/acessibilidade-WCAG_AA-1f6feb)

<br />

<!-- TODO: trocar pelo link real depois do primeiro deploy no Render -->
🌐 **Ver online:** [https://SEU-SERVICO.onrender.com](https://SEU-SERVICO.onrender.com) · conta demo `demo@lastro.dev` / `Demo@2026`<br />
<sub>Servidor gratuito: o primeiro acesso depois de um tempo parado leva cerca de 1 minuto.</sub>

<br />

[**Testar em 2 minutos**](#-início-rápido) · [**Fork e deploy**](#-como-fazer-fork-e-rodar) · [**Ver a arquitetura**](#️-arquitetura) · [**Regras de negócio**](#-regras-de-negócio) · [**API**](#-api-rest) · [**Missões**](#-missões-para-quem-está-testando)

<br />

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/carteira-dark.png" />
  <img alt="Tela da carteira do Lastro: patrimônio total, saldo disponível, gráfico de evolução do patrimônio e ordens abertas" src="docs/screenshots/carteira-light.png" width="100%" />
</picture>

<sub>🌗 Esta imagem acompanha o tema do seu GitHub. Troque entre claro e escuro nas configurações e veja o Lastro mudar junto.</sub>

</div>

---

## 🧭 Escolha sua trilha

Este README é longo porque documenta o projeto inteiro. Você não precisa ler tudo: comece pelo que você veio buscar.

| Se você é… | Comece por | Tempo |
| :-- | :-- | :-: |
| 👀 **Curioso**, só quer ver o que é | [Tour visual](#-tour-visual) | 1 min |
| 🧪 **Quer rodar** na sua máquina | [Início rápido](#-início-rápido) → [Missões](#-missões-para-quem-está-testando) | 5 min |
| 🍴 **Da turma**, quer o seu próprio Lastro | [Como fazer fork e rodar](#-como-fazer-fork-e-rodar) | 15 min |
| 🏗️ **Dev ou recrutador** avaliando o código | [Arquitetura](#️-arquitetura) → [Decisões de projeto](#-decisões-de-projeto-adivinhe-antes-de-abrir) | 15 min |
| 🧮 **Interessado em finanças** | [Regras de negócio](#-regras-de-negócio) (saldo, taxas, preço médio, IR) | 10 min |
| 🔐 **Preocupado com segurança** | [Segurança](#-segurança) | 5 min |

<details>
<summary><b>📑 Índice completo</b></summary>

1. [Tour visual](#-tour-visual)
2. [O que o Lastro faz](#-o-que-o-lastro-faz)
3. [Início rápido](#-início-rápido)
   - [Como fazer fork e rodar](#-como-fazer-fork-e-rodar)
4. [Missões para quem está testando](#-missões-para-quem-está-testando)
5. [Atalhos de teclado](#️-atalhos-de-teclado)
6. [Arquitetura](#️-arquitetura)
   - [Visão geral](#visão-geral)
   - [Back-end: módulos](#back-end-módulos-nestjs)
   - [A vida de uma ordem](#a-vida-de-uma-ordem)
   - [Tempo real](#tempo-real-um-tick-várias-consequências)
   - [Dados de mercado](#dados-de-mercado-provedores-e-fallback)
   - [Front-end](#front-end-camadas-de-estado)
   - [Modelo de dados](#modelo-de-dados)
   - [Estrutura de pastas](#estrutura-de-pastas)
7. [Decisões de projeto](#-decisões-de-projeto-adivinhe-antes-de-abrir)
8. [Regras de negócio](#-regras-de-negócio)
9. [API REST](#-api-rest)
10. [Segurança](#-segurança)
11. [Interface, animações e acessibilidade](#-interface-animações-e-acessibilidade)
12. [Testes e qualidade](#-testes-e-qualidade)
13. [Configuração](#️-configuração)
14. [Deploy no Render](#️-deploy-no-render-plano-grátis)
15. [Problemas comuns](#-problemas-comuns)
16. [Roadmap](#️-roadmap)
17. [Licença](#-licença)

</details>

---

## 📸 Tour visual

<table>
  <tr>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/ativo-dark.png" />
        <img alt="Página do ativo PETR4 com gráfico de candles desde 2000, média móvel de 50 dias e boleta de compra ao lado" src="docs/screenshots/ativo-light.png" />
      </picture>
      <p align="center"><b>Página do ativo</b><br /><sub>Gráfico desde a estreia na bolsa (PETR4: desde 2000), médias móveis, volume e a boleta sempre à mão.</sub></p>
    </td>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/mercado-dark.png" />
        <img alt="Página Mercado com status do pregão, Ibovespa, dólar, favoritos com mini-gráficos e maiores altas do dia" src="docs/screenshots/mercado-light.png" />
      </picture>
      <p align="center"><b>Mercado</b><br /><sub>Pregão com contagem regressiva, Ibovespa, dólar, favoritos e destaques do dia.</sub></p>
    </td>
  </tr>
</table>

<table>
  <tr>
    <td width="25%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/mobile-carteira-dark.png" />
        <img alt="Carteira no celular" src="docs/screenshots/mobile-carteira-light.png" />
      </picture>
      <p align="center"><sub><b>Carteira</b></sub></p>
    </td>
    <td width="25%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/mobile-ativo-dark.png" />
        <img alt="Página do ativo VALE3 no celular com botões fixos de comprar e vender" src="docs/screenshots/mobile-ativo-light.png" />
      </picture>
      <p align="center"><sub><b>Ativo</b></sub></p>
    </td>
    <td width="25%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/mobile-boleta-dark.png" />
        <img alt="Boleta de compra no celular com quantidade, emolumentos e saldo após a ordem" src="docs/screenshots/mobile-boleta-light.png" />
      </picture>
      <p align="center"><sub><b>Boleta</b></sub></p>
    </td>
    <td width="25%">
      <img alt="Carteira no celular com os valores borrados pelo modo ocultar valores" src="docs/screenshots/mobile-privado-light.png" />
      <p align="center"><sub><b>Ocultar valores</b></sub></p>
    </td>
  </tr>
</table>

<details>
<summary><b>🧾 Ver também: Imposto de Renda</b></summary>
<br />
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/ir-dark.png" />
  <img alt="Página de Imposto de Renda com DARF do ano, ganhos isentos e apuração mês a mês" src="docs/screenshots/ir-light.png" width="100%" />
</picture>
</details>

---

## ✨ O que o Lastro faz

<table>
<tr>
<td width="50%" valign="top">

### 💰 Conta na corretora
- Saldo virtual alimentado por **depósitos via Pix simulado** (com QR Code animado) e saques.
- O saldo **nunca é uma coluna no banco**: é sempre calculado a partir dos lançamentos. [Por quê?](#-decisões-de-projeto-adivinhe-antes-de-abrir)
- Extrato agrupado por mês, com o saldo após cada lançamento.

### 📈 Negociação
- Ordens **a mercado** e **limitadas**.
- A boleta mostra em tempo real: total, emolumentos da B3 (0,03%), corretagem zero, **lote padrão × fracionário** e o saldo depois da ordem.
- Atalhos de 25% / 50% / 75% / Máx calculam quanto cabe no seu saldo.
- Ordem limitada fora do preço **fica aberta reservando saldo (compra) ou ações (venda)** e executa sozinha quando o preço chega, com aviso na tela.
- Passo de revisão antes de enviar. Na venda, é preciso **segurar o botão** para confirmar.

### 🛡️ Sem negócio inválido
O servidor recusa com **HTTP 422** e mensagem exata:
- venda de ativo que você não tem;
- venda acima da quantidade livre (descontando vendas abertas);
- compra sem saldo, informando a quantidade máxima possível.

A boleta avisa antes e oferece **depositar a diferença** com um clique.

</td>
<td width="50%" valign="top">

### 🔎 A B3 inteira
- Busca global (<kbd>Ctrl</kbd> <kbd>K</kbd> ou <kbd>/</kbd>) em todas as ações, FIIs e ETFs.
- Cotações reais via Yahoo Finance (~15 min de atraso).

### 📊 Gráfico profissional
Feito com TradingView Lightweight Charts:
- candles, linha ou área, volume, MM20, MM50 e MM200;
- comparação com o Ibovespa em %;
- de **1 dia até Máx**: diário desde o primeiro pregão;
- zoom por roda, pinça ou teclado, tela cheia e último candle ao vivo.

### 🧾 Imposto de Renda
Apuração mensal com as regras de 2026: isenção de R$ 20 mil, day trade, FIIs, ETFs, compensação de prejuízo por categoria e DARF. [Detalhes](#imposto-de-renda).

### 🎨 Experiência
- Tema **claro, escuro ou do sistema**, com transição circular a partir do botão.
- **Ocultar valores** (<kbd>Shift</kbd> <kbd>H</kbd>) para usar em público.
- Responsivo do celular ao monitor ultrawide.
- Alertas de preço, favoritos, metas por setor, sons opcionais.

</td>
</tr>
</table>

---

## 🚀 Início rápido

> **Pré-requisitos:** Node.js 20+ e npm. Não precisa de Docker, banco externo nem chave de API.

```bash
git clone <url-do-repositório> lastro && cd lastro
npm run install:all   # instala raiz, backend e frontend
npm run setup         # gera backend/.env com segredos aleatórios, cria o banco e a conta demo
npm run dev           # API em :3000 e site em :5173
```

Abra **http://localhost:5173** e clique em **"Preencher com a conta demo"**.

| O quê | Onde |
| :-- | :-- |
| 🌐 Aplicação | http://localhost:5173 |
| ⚙️ API | http://localhost:3000/api |
| 📚 Swagger (documentação interativa da API) | http://localhost:3000/api/docs |
| 👤 Conta demo | `demo@lastro.dev` / `Demo@2026` |

A conta demo já vem com cerca de 2 anos de histórico: 9 posições, depósitos mensais, uma ordem limitada aberta, favoritos, metas por setor, alertas e meses de IR com DARF, isenção e prejuízo acumulado.

<details>
<summary><b>Sem internet?</b> Use o provedor simulado</summary>

No `backend/.env`, troque `MARKET_DATA_PROVIDER=yahoo` por `MARKET_DATA_PROVIDER=simulated`. Os 24 ativos do catálogo fixo passam a ter preços fictícios e determinísticos, que funcionam offline. É o modo usado nos testes E2E.

</details>

<details>
<summary><b>Passo a passo manual</b> (sem os scripts da raiz)</summary>

```bash
cd backend
npm install
cp .env.example .env              # depois troque JWT_SECRET e ENCRYPTION_KEY
npx prisma migrate deploy         # cria prisma/dev.db
npx prisma generate
npm run db:seed                   # opcional: conta demo
npm run start:dev

cd ../frontend                    # em outro terminal
npm install
npm run dev
```

Para gerar os segredos:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"   # JWT_SECRET
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"         # ENCRYPTION_KEY (64 hex)
```

</details>

---

## 🍴 Como fazer fork e rodar

**Quer só ver funcionando?** Acesse o site hospedado (link no topo deste README) e entre com `demo@lastro.dev` / `Demo@2026`. A conta demo é recriada sempre que o servidor reinicia, então pode mexer à vontade. Prefira criar a sua própria conta: a demo é compartilhada, e só 4 abas abertas nela ao mesmo tempo recebem cotações ao vivo.

### 1. Rodar o seu fork na sua máquina

1. No GitHub, clique em **Fork** (canto superior direito deste repositório).
2. Clone o **seu** fork e rode:

   ```bash
   git clone https://github.com/<seu-usuario>/<nome-do-repositorio>.git lastro
   cd lastro
   npm run install:all   # instala raiz, backend e frontend
   npm run setup         # gera backend/.env com segredos NOVOS, cria o banco e a conta demo
   npm run dev           # API em :3000 e site em :5173
   ```

3. Abra **http://localhost:5173** e clique em **"Preencher com a conta demo"**.

O `npm run setup` cria o `backend/.env` com um `JWT_SECRET` e uma `ENCRYPTION_KEY` aleatórios, só seus. Esse arquivo está no `.gitignore`: **nunca faça commit dele**.

### 2. Publicar o seu fork no Render (grátis)

O [`render.yaml`](render.yaml) já descreve tudo: um serviço só, com a API em `/api` e o site no mesmo endereço.

1. Crie uma conta em [render.com](https://render.com). Entrar com o GitHub é o mais fácil.
2. No painel: **New → Blueprint** → autorize o Render a ler o seu fork → selecione o repositório.
3. O Render lê o `render.yaml` e pede três valores. **Gere segredos novos** e não reaproveite os do seu `.env` nem os de outra pessoa:

   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"   # JWT_SECRET
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"         # ENCRYPTION_KEY
   ```

   | Variável | Valor |
   | :-- | :-- |
   | `JWT_SECRET` | saída do primeiro comando (64 caracteres) |
   | `ENCRYPTION_KEY` | saída do segundo comando (64 caracteres hexadecimais) |
   | `FRONTEND_URL` | `https://<nome-do-servico>.onrender.com`: o endereço do seu serviço, sem `/` no final |

4. Clique em **Apply**. O primeiro build leva alguns minutos. Quando o status ficar **Live**, abra o endereço do serviço.

> **Nome do serviço:** o `name: lastro` do `render.yaml` vira o endereço `lastro.onrender.com`. Como esse nome provavelmente já foi usado por outra pessoa da turma, troque-o no seu fork (ex.: `lastro-seunome`) **antes** de criar o Blueprint. Se o Render ainda assim mostrar outro endereço no topo da página do serviço, ajuste o `FRONTEND_URL` em **Environment** para ficar igual: se não bater, o login responde "Origem não permitida".

Detalhes técnicos do deploy (build, headers, banco temporário): [Deploy no Render](#️-deploy-no-render-plano-grátis).

---

## 🎯 Missões para quem está testando

Um roteiro de 5 minutos que passa pelas partes mais interessantes. Crie uma conta nova para começar do zero.

- [ ] **1. Primeiro depósito.** Na carteira, clique em **Depositar** e coloque R$ 10.000 via Pix simulado.
- [ ] **2. Tente trapacear.** Abra a WEGE3 e tente **vender** 10 ações que você não tem. O botão trava e explica por quê.
- [ ] **3. Gaste demais.** Agora tente **comprar** 100.000 ações. Veja a boleta oferecer o depósito da diferença.
- [ ] **4. Compre de verdade.** Compre 100 WEGE3, revise e confirme. Depois tente vender 150 e veja a mensagem com o que você tem disponível.
- [ ] **5. Segure firme.** Venda 40 ações: solte o botão antes do fim (nada acontece) e depois segure até completar.
- [ ] **6. Viaje no tempo.** Aperte <kbd>Ctrl</kbd> <kbd>K</kbd>, busque **Embraer** e escolha **Máx** no gráfico. São décadas de pregão.
- [ ] **7. Ordem paciente.** Envie uma ordem **limitada** de compra bem abaixo do preço. Ela aparece em **Ordens** reservando seu saldo. Cancele e veja o saldo voltar.
- [ ] **8. Modo café.** Aperte <kbd>Shift</kbd> <kbd>H</kbd> e mostre a tela para alguém sem revelar quanto você tem.
- [ ] **9. Apague as luzes.** Troque para o tema escuro e repare de onde a transição começa.
- [ ] **10. Leve no bolso.** Abra no celular (ou no modo responsivo do navegador, <kbd>F12</kbd>).

<sub>Essas missões não são só um tutorial: as de 1 a 7 são exatamente o que o teste E2E <code>trading.spec.ts</code> faz automaticamente, no desktop e no celular.</sub>

---

## ⌨️ Atalhos de teclado

| Atalho | Onde | O que faz |
| :-- | :-- | :-- |
| <kbd>Ctrl</kbd> <kbd>K</kbd> / <kbd>⌘</kbd> <kbd>K</kbd> ou <kbd>/</kbd> | Qualquer tela | Abre a busca de ativos |
| <kbd>Shift</kbd> <kbd>H</kbd> | Qualquer tela | Oculta ou mostra os valores da conta |
| <kbd>+</kbd> <kbd>−</kbd> | Gráfico focado | Zoom |
| <kbd>←</kbd> <kbd>→</kbd> | Gráfico focado | Navega no tempo |
| <kbd>0</kbd> | Gráfico focado | Ajusta o gráfico ao período inteiro |
| <kbd>Esc</kbd> | Gráfico em tela cheia, sheets e diálogos | Fecha |
| <kbd>←</kbd> <kbd>→</kbd> <kbd>Home</kbd> <kbd>End</kbd> | Gráfico de evolução do patrimônio | Percorre os dias |
| Segurar <kbd>Espaço</kbd> / <kbd>Enter</kbd> | Botão de confirmar venda | Confirma a venda sem mouse |

---

## 🏛️ Arquitetura

### Visão geral

Monorepo com duas aplicações TypeScript: uma API **NestJS** e uma SPA **React**. Em desenvolvimento, o Vite faz proxy de `/api` para a API, então o navegador fala com uma origem só.

```mermaid
flowchart LR
    subgraph Browser["🌐 Navegador: React SPA"]
        UI["Páginas e componentes<br/>Framer Motion · Tailwind"]
        RQ["TanStack Query<br/>estado do servidor"]
        QS["Store de cotações<br/>useSyncExternalStore"]
        SSE["Leitor SSE<br/>fetch + Authorization"]
        UI --> RQ
        UI --> QS
        SSE --> QS
        SSE -->|"order / alert"| RQ
    end

    subgraph API["⚙️ API NestJS"]
        direction TB
        GUARD["Helmet · CORS · Throttler<br/>JwtAuthGuard · ValidationPipe"]
        MODS["Módulos de domínio<br/>Account · Orders · Portfolio<br/>Tax · Alerts · Watchlist"]
        MKT["MarketService<br/>tick e ticks$"]
        GUARD --> MODS
        MODS --> MKT
    end

    subgraph Data["💾 Dados"]
        DB[("SQLite<br/>via Prisma")]
    end

    subgraph Ext["📡 Cotações"]
        Y["Yahoo Finance"]
        B["brapi.dev"]
        S["Simulado<br/>offline"]
    end

    RQ -->|"REST /api"| GUARD
    SSE -->|"GET /api/market/stream"| GUARD
    MODS --> DB
    MKT --> Y
    MKT -.-> B
    MKT -.-> S
```

**Em uma frase:** o navegador nunca decide nada sobre dinheiro. Ele mostra, sugere e avisa, mas toda regra financeira é revalidada no servidor, dentro de uma trava por usuário e de uma transação no banco.

### Back-end: módulos NestJS

```mermaid
flowchart TB
    App["AppModule"] --> Config["ConfigModule<br/>env validado no boot"]
    App --> Common["CommonModule<br/>crypto · datas B3 · lock"]
    App --> Prisma["PrismaModule"]
    App --> Auth["AuthModule"]
    App --> Users["UsersModule"]
    App --> Account["AccountModule<br/>global"]
    App --> MarketApi["MarketApiModule"]
    App --> Portfolio["PortfolioModule"]
    App --> Tax["TaxModule"]
    App --> Alerts["AlertsModule"]

    MarketApi --> Market["MarketModule<br/>provedores + catálogo"]
    MarketApi --> Orders["OrdersModule"]
    MarketApi --> Watchlist["WatchlistModule"]
    Orders --> Portfolio
    Orders --> Account
    Orders --> Market
    Portfolio --> Market
    Tax --> Portfolio
    Alerts --> Market
```

| Módulo | Responsabilidade | Peças-chave |
| :-- | :-- | :-- |
| `auth` / `users` | Cadastro, login, sessões e perfil | `PasswordService` (scrypt), `SessionsService` (refresh token), `JwtAuthGuard`, `CsrfGuard` |
| `account` | Saldo, depósitos, saques e extrato | `cash.ts` (taxas, fluxo de caixa, reserva), `AccountService` |
| `orders` | Envio, cancelamento e casamento de ordens | `order.rules.ts` (**puro**), `OrdersService.matchPending` |
| `portfolio` | Posições, preço médio, desempenho, metas e teses | `engine/portfolio.engine.ts` e `engine/rebalance.ts` (**puros**) |
| `tax` | Apuração mensal de IR | `tax.engine.ts` (**puro**) |
| `market` | Catálogo, cotações, candles, busca e stream SSE | `MarketService`, provedores `yahoo` / `brapi` / `simulated` |
| `alerts` | Alertas de preço avaliados a cada tick | `alert.rules.ts` (**puro**) |
| `watchlist` | Favoritos do usuário | até 50 por usuário |
| `common` | Infraestrutura compartilhada | AES-256-GCM, calendário da B3, `withUserLock`, sanitização |

> 💡 **Padrão do projeto:** toda regra de negócio importante mora num arquivo **puro** (sem banco, sem Nest, sem I/O): `order.rules`, `portfolio.engine`, `tax.engine`, `alert.rules`, `cash`. Os services só buscam dados, chamam a regra e gravam. É isso que permite testar IR e preço médio em milissegundos, com dezenas de cenários.

### A vida de uma ordem

```mermaid
sequenceDiagram
    autonumber
    actor U as Você
    participant T as Boleta (React)
    participant API as OrdersController
    participant L as withUserLock
    participant S as OrdersService
    participant R as order.rules
    participant M as MarketService
    participant DB as SQLite

    U->>T: Comprar 100 WEGE3
    T->>T: Pré-validação local (saldo, posição, lote)
    T->>API: POST /api/orders
    API->>L: trava do usuário
    activate L
    L->>S: place(dto)
    S->>M: cotação atual
    S->>DB: saldo disponível + posição livre
    S->>R: checkOrder(...)
    alt inválida
        R-->>S: INSUFFICIENT_FUNDS / NO_POSITION / INSUFFICIENT_SHARES
        S-->>T: 422 + mensagem + máximo possível
    else a mercado ou limitada que já cruza o preço
        S->>DB: transação: cria Trade + Order FILLED
        S-->>T: 201 FILLED
    else limitada fora do preço
        S->>DB: cria Order PENDING (reserva saldo ou ações)
        S-->>T: 201 PENDING
    end
    deactivate L
    T->>T: invalida saldo, carteira e ordens (React Query)
```

**Por que a trava?** Sem ela, dois cliques rápidos (ou duas abas) poderiam ler o mesmo saldo antes de qualquer um gravar e gastar o dinheiro duas vezes. O `withUserLock` enfileira as operações financeiras **de um mesmo usuário**, sem bloquear os outros.

#### Estados de uma ordem

```mermaid
stateDiagram-v2
    [*] --> FILLED: a mercado, ou limitada que já cruza o preço
    [*] --> PENDING: limitada fora do preço
    PENDING --> FILLED: um tick cruzou o limite e a revalidação passou
    PENDING --> REJECTED: um tick cruzou o limite, mas faltou saldo ou ação
    PENDING --> CANCELLED: você cancelou, e a reserva é liberada
    FILLED --> [*]
    REJECTED --> [*]
    CANCELLED --> [*]
```

### Tempo real: um tick, várias consequências

A cada tick (15 s com Yahoo, 2 s no simulado), o `MarketService` publica no `ticks$` (RxJS). Três consumidores reagem de forma independente:

```mermaid
flowchart LR
    Tick(("⏱️ tick")) --> Q["MarketService<br/>atualiza cotações"]
    Q --> TS{{"ticks$"}}
    TS --> A["AlertsService<br/>alerta cruzou o alvo?"]
    TS --> O["OrdersService.matchPending<br/>ordem limitada cruzou?"]
    TS --> ST["/market/stream<br/>por usuário"]
    A -->|"evento alert"| ST
    O -->|"evento order"| ST
    ST -->|"SSE"| B["Navegador<br/>toast · som · patrimônio ao vivo"]
```

Cada conexão do stream recebe só o que interessa ao usuário: índices, ativos da carteira, favoritos, ativos com alertas, ativos com ordens abertas e o ativo da tela atual.

> 🔐 O stream é lido com `fetch` e header `Authorization`, **não** com `EventSource`. O `EventSource` não aceita headers e obrigaria a colocar o JWT na URL, onde ele vazaria em logs de servidor e de proxy.

### Dados de mercado: provedores e fallback

Os provedores implementam a mesma interface (`MarketProvider`), então trocar a fonte é só mudar uma variável de ambiente.

```mermaid
flowchart TD
    Req["Pedido de cotação"] --> P{"MARKET_DATA_PROVIDER"}
    P -->|"yahoo · padrão"| Y["Yahoo Finance<br/>cache 15 s · dedupe de requisições<br/>até 20 ativos por chamada"]
    P -->|"brapi"| B["brapi.dev<br/>cache 60 s"]
    P -->|"simulated"| S["Simulado<br/>determinístico, offline"]
    Y -->|"falhou"| ST{"Tem última<br/>cotação válida?"}
    ST -->|"sim"| STALE["Usa a última<br/>fonte = STALE"]
    ST -->|"não, e o ativo<br/>é do catálogo fixo"| S
```

**Histórico completo:** no período **Máx**, o Yahoo rebaixaria os dados para candles mensais. O Lastro pede `period1=0` com intervalo diário, então você vê cada pregão desde a estreia na bolsa. O `period2` é arredondado para 10 minutos, para que a URL (e o cache) fiquem estáveis.

**Ativos sob demanda:** qualquer ticker válido da B3 (`/^[A-Z0-9]{4}\d{1,2}$/`) entra no catálogo na primeira vez em que é usado: o servidor registra, busca a cotação e grava o ativo com nome, setor (traduzido para português) e tipo (ação, FII ou ETF).

### Front-end: camadas de estado

O front separa o estado em três camadas, cada uma com a ferramenta certa:

| Camada | Ferramenta | Exemplos | Por quê |
| :-- | :-- | :-- | :-- |
| **Estado do servidor** | TanStack Query | carteira, saldo, ordens, extrato, IR | cache, revalidação e **atualizações otimistas** (cancelar ordem, favoritar) |
| **Cotações ao vivo** | Store externo + `useSyncExternalStore` | preço de cada ticker | um tick a cada poucos segundos **não pode** re-renderizar a árvore inteira: só re-renderiza quem usa aquele ticker |
| **Estado de interface** | React Context | tema, privacidade, busca, boleta, sons, toasts | preferências globais, algumas persistidas no `localStorage` |

<details>
<summary><b>🌳 Árvore de providers</b></summary>

```text
ThemeProvider            tema claro/escuro/sistema + transição circular (View Transitions API)
└─ PrivacyProvider       ocultar valores (Shift+H), persistido
   └─ QueryClientProvider
      └─ BrowserRouter
         └─ ToastProvider
            └─ SoundProvider          sons sintetizados com Web Audio (começam desligados)
               └─ AuthProvider        JWT só em memória + cookie HttpOnly
                  └─ MarketProvider   conexão SSE, store de cotações, eventos de ordem e alerta
                     └─ TradeSheetProvider   boleta e depósito/saque em sheets
                        └─ App → Shell → SearchProvider (Ctrl+K)
```

O tema e o modo privado são aplicados por um script inline no `index.html` **antes da primeira pintura**, então a página nunca "pisca" no tema errado ou com os valores visíveis.

</details>

<details>
<summary><b>🗺️ Rotas</b></summary>

| Rota | Página | Destaques |
| :-- | :-- | :-- |
| `/` | Carteira | patrimônio ao vivo, composição ações × saldo, evolução, posições, alocação |
| `/mercado` | Mercado | pregão, Ibovespa, dólar, favoritos, maiores altas e baixas |
| `/ativo/:ticker` | Ativo | gráfico profissional, indicadores, sua posição, boleta, tese cifrada |
| `/indice/:ticker` | Índice | Ibovespa (`IBOV`) e dólar (`USDBRL`) |
| `/ordens` | Ordens | filtros por status, detalhes, cancelamento |
| `/conta` | Extrato | saldo, depósitos, saques e extrato por mês |
| `/ir` | Imposto de Renda | apuração mensal e DARF |
| `/alertas` | Alertas | criar e excluir alertas de preço |

Todas as páginas são carregadas sob demanda (`React.lazy`), assim como o gráfico profissional, a boleta e o diálogo de depósito.

</details>

### Modelo de dados

Todas as tabelas seguem o padrão `tbl_NNN_nome`, e **todo valor monetário é um inteiro em centavos**.

```mermaid
erDiagram
    tbl_001_usuarios ||--o{ tbl_003_operacoes : "executa"
    tbl_001_usuarios ||--o{ tbl_007_movimentacoes : "deposita e saca"
    tbl_001_usuarios ||--o{ tbl_008_ordens : "envia"
    tbl_001_usuarios ||--o{ tbl_009_favoritos : "favorita"
    tbl_001_usuarios ||--o{ tbl_006_alertas : "cria"
    tbl_001_usuarios ||--o{ tbl_004_teses : "escreve"
    tbl_001_usuarios ||--o{ tbl_005_metas_alocacao : "define"
    tbl_002_ativos ||--o{ tbl_003_operacoes : "negociado em"
    tbl_002_ativos ||--o{ tbl_008_ordens : "alvo de"
    tbl_002_ativos ||--o{ tbl_009_favoritos : "favoritado em"
    tbl_002_ativos ||--o{ tbl_006_alertas : "monitorado por"
    tbl_002_ativos ||--o{ tbl_004_teses : "analisado em"
    tbl_008_ordens |o--o| tbl_003_operacoes : "gera (tradeId)"

    tbl_001_usuarios {
        string id PK
        string emailHash UK "HMAC"
        string emailEnc "AES-GCM"
        string nameEnc "AES-GCM"
        string passwordHash "scrypt"
    }
    tbl_002_ativos {
        int id PK
        string ticker UK
        string sector
        string type "ACAO FII ETF"
    }
    tbl_003_operacoes {
        string id PK
        string side "BUY SELL"
        int quantity
        int priceCents
        int feesCents
        datetime tradedAt
        string noteCipher "AES-256-GCM"
    }
    tbl_007_movimentacoes {
        string id PK
        string kind "DEPOSIT WITHDRAWAL"
        int amountCents
    }
    tbl_008_ordens {
        string id PK
        string type "MARKET LIMIT"
        string status "PENDING FILLED CANCELLED REJECTED"
        int limitPriceCents
        int filledPriceCents
        string tradeId UK
    }
    tbl_004_teses {
        string ciphertext "AES-256-GCM"
    }
    tbl_005_metas_alocacao {
        int targetBps "10000 = 100%"
    }
    tbl_006_alertas {
        string direction "ABOVE BELOW"
        int targetCents
    }
```

<details>
<summary><b>📋 Tabelas em detalhe</b></summary>

| Tabela | Model | Conteúdo |
| :-- | :-- | :-- |
| `tbl_001_usuarios` | `User` | nome e e-mail cifrados, `emailHash` único (índice cego), `passwordHash` (scrypt) |
| `tbl_002_ativos` | `Asset` | catálogo da B3: ticker, nome, setor, tipo (ACAO/FII/ETF). Cresce sob demanda |
| `tbl_003_operacoes` | `Trade` | compra/venda executada: quantidade, preço e taxas em centavos, data do pregão, nota **cifrada** |
| `tbl_004_teses` | `Thesis` | tese de investimento por ativo, **cifrada** (AAD = usuário + ticker) |
| `tbl_005_metas_alocacao` | `AllocationTarget` | meta por setor em basis points (10000 = 100%) |
| `tbl_006_alertas` | `PriceAlert` | direção, preço-alvo, estado e quando disparou |
| `tbl_007_movimentacoes` | `CashMovement` | depósitos e saques |
| `tbl_008_ordens` | `Order` | ordens a mercado e limitadas, status, preço executado, motivo de rejeição e operação gerada |
| `tbl_009_favoritos` | `WatchItem` | watchlist (único por usuário + ativo) |

Migrations versionadas em `backend/prisma/migrations`: `init` (tabelas 001–006) e `corretora` (tabelas 007–009).

</details>

### Estrutura de pastas

<details>
<summary><b>📁 Abrir a árvore do monorepo</b></summary>

```text
lastro/
├── package.json                  # install:all · setup · dev · build · test · e2e
├── render.yaml                   # deploy no Render (um serviço: API + front)
├── scripts/setup-env.mjs         # gera backend/.env com segredos fortes
├── docs/                         # logo e capturas de tela deste README
│
├── backend/                      # API NestJS 11
│   ├── prisma/
│   │   ├── schema.prisma         # tabelas tbl_001…tbl_009 (centavos)
│   │   ├── migrations/           # init + corretora
│   │   └── seed.ts               # conta demo com ~2 anos de histórico
│   └── src/
│       ├── main.ts               # Helmet, CORS, limite de corpo, ValidationPipe, Swagger
│       ├── web/                  # serve frontend/dist com os headers do vite.config + fallback SPA
│       ├── app.module.ts         # módulos + Throttler global
│       ├── config/               # validação das variáveis de ambiente
│       ├── common/               # crypto AES-GCM · datas da B3 · user-lock · sanitização · @CurrentUser
│       ├── prisma/               # PrismaService
│       ├── auth/  users/         # JWT, sessões, scrypt, perfil, watchlist padrão no cadastro
│       ├── account/              # saldo derivado, depósito, saque, extrato · cash.ts (puro)
│       ├── orders/               # ordens · order.rules.ts (puro) · casamento de limitadas
│       ├── portfolio/
│       │   ├── engine/           # preço médio, day trade, rebalanceamento (puros)
│       │   ├── portfolio.service # resumo, desempenho, metas
│       │   ├── trades.service    # operações executadas e notas cifradas
│       │   └── theses.service    # teses cifradas
│       ├── tax/                  # tax.engine.ts (puro) + relatório anual
│       ├── market/
│       │   ├── providers/        # yahoo · brapi · simulated (mesma interface)
│       │   ├── catalog.ts        # catálogo fixo, índices, universo de destaques
│       │   ├── assets.service    # busca + registro sob demanda
│       │   └── market.controller # cotações, candles, destaques, stream SSE
│       ├── alerts/               # alert.rules.ts (puro) + avaliação a cada tick
│       ├── watchlist/            # favoritos
│       └── health/               # /api/health
│
└── frontend/                     # SPA React 18 + Vite 6
    ├── index.html                # script de tema/privacidade antes da primeira pintura
    ├── tailwind.config.js        # cores como variáveis CSS (claro/escuro)
    ├── playwright.config.ts      # sobe API (banco e2e.db + seed) e Vite
    ├── e2e/                      # auth · corretora · carteira demo · responsividade
    └── src/
        ├── context/              # Theme · Privacy · Auth · Market · Search · TradeSheet · Toast · Sound
        ├── hooks/usePortfolio.ts # queries e mutations (com updates otimistas)
        ├── lib/                  # api + leitor SSE · format · session (pregão) · audio · types
        ├── components/
        │   ├── charts/           # ProChart · LineChart · Donut · Sparkline
        │   ├── OrderTicket       # boleta: formulário → revisão → executada
        │   ├── MoneySheet        # depósito Pix simulado / saque
        │   ├── SearchDialog      # busca global com recentes
        │   ├── HoldToConfirm     # segurar para confirmar
        │   ├── RollingNumber     # dígitos em rolagem
        │   └── layout/           # Header · BottomNav (mobile)
        └── pages/                # Dashboard · Market · Asset · Index · Orders · Account · Tax · Alerts · Auth
```

</details>

---

## 🤔 Decisões de projeto: adivinhe antes de abrir

Cada pergunta abaixo é uma escolha que o projeto fez. Tente responder antes de clicar.

<details>
<summary><b>1. Por que o dinheiro é guardado em centavos inteiros, e não em <code>decimal</code> ou <code>float</code>?</b></summary>
<br />

Porque `0.1 + 0.2 === 0.30000000000000004` em JavaScript. Em ponto flutuante, somar centenas de operações acumula erros de arredondamento que aparecem como "R$ 0,01 sumido" no extrato. Com inteiros em centavos, toda soma é exata. O arredondamento acontece em um único lugar e de forma explícita: no cálculo dos emolumentos (`Math.round`). A formatação para `R$ 1.234,56` só acontece na interface.

</details>

<details>
<summary><b>2. Por que o saldo não é uma coluna na tabela de usuários?</b></summary>
<br />

Porque uma coluna de saldo é uma **segunda fonte da verdade**, que pode divergir do histórico. O saldo do Lastro é sempre **derivado**:

```text
saldo em conta  = depósitos − saques − compras (com taxas) + vendas (líquidas de taxas)
disponível      = saldo em conta − reservado por ordens de compra abertas
```

Assim o extrato sempre fecha com o saldo, por construção. Esse é o mesmo princípio de um livro-caixa (daí o nome do projeto e o visual de papel pautado).

</details>

<details>
<summary><b>3. A boleta já valida tudo. Por que o servidor valida de novo?</b></summary>
<br />

Porque o front é só uma sugestão: qualquer pessoa pode chamar a API direto, com `curl`, e pular a interface. Além disso, entre o momento em que você abre a boleta e o momento em que confirma, o preço muda, outra aba pode ter gastado seu saldo, ou uma ordem de venda pode ter reservado suas ações. A validação do front existe para dar **feedback instantâneo**. A do servidor existe para garantir que **nenhum negócio inválido entre no banco**.

</details>

<details>
<summary><b>4. Por que uma ordem limitada "reserva" saldo ou ações?</b></summary>
<br />

Imagine: você tem R$ 1.000 e envia uma ordem limitada de compra de R$ 900. Ela fica aberta. Em seguida, compra R$ 800 a mercado. Se a limitada executar depois, seu saldo fica negativo. Corretoras reais resolvem isso bloqueando o valor da ordem aberta, e o Lastro faz o mesmo: o disponível desconta compras abertas, e a quantidade livre para venda desconta vendas abertas. Quando a limitada finalmente executa, ela ainda é **revalidada**. Se algo mudou, vira `REJECTED` com o motivo.

</details>

<details>
<summary><b>5. Por que SSE e não WebSocket?</b></summary>
<br />

O fluxo é de mão única: o servidor empurra cotações e eventos e o cliente só escuta. As ordens continuam sendo REST comum. O SSE roda sobre HTTP normal, passa por proxies sem configuração extra e se reconecta com simplicidade. Ele é lido com `fetch` (não com `EventSource`) para poder mandar o JWT no header em vez de na URL.

</details>

<details>
<summary><b>6. Por que as regras de negócio ficam em funções puras?</b></summary>
<br />

`checkOrder`, `runPortfolioEngine`, `computeTaxReport` e companhia recebem dados e devolvem resultados, sem banco e sem framework. Isso torna os testes rápidos e expressivos (dezenas de cenários de IR em milissegundos), permite reutilizar a mesma lógica em vários lugares (o seed usa as mesmas funções de taxa da API) e deixa a regra legível para quem entende de finanças, não só de NestJS.

</details>

<details>
<summary><b>7. Por que as cotações não ficam no React Query como todo o resto?</b></summary>
<br />

Com o mercado aberto, chegam cotações de dezenas de ativos a cada tick. Se elas estivessem num contexto ou numa query compartilhada, cada tick re-renderizaria a página inteira. Num store externo lido por `useSyncExternalStore`, o componente da PETR4 só re-renderiza quando a PETR4 muda.

</details>

---

## 🧮 Regras de negócio

### Conta e saldo

| Conceito | Regra |
| :-- | :-- |
| Depósito | de R$ 1,00 até R$ 100 milhões por operação, disponível na hora |
| Saque | até o **disponível**. Acima disso, **422** |
| Reservado | soma das ordens de compra abertas (quantidade × preço limite + taxas) |
| Disponível | saldo em conta − reservado |

### Ordens

| Tipo | Comportamento |
| :-- | :-- |
| **A mercado** | executa pela cotação atual. Com o pregão fechado, executa pelo último preço, para dar para testar fora do horário (a boleta avisa) |
| **Limitada de compra** | executa na hora se a cotação ≤ limite. Senão fica `PENDING` e executa no primeiro tick em que cruzar |
| **Limitada de venda** | executa na hora se a cotação ≥ limite. Senão fica `PENDING` |

| Validação (servidor) | Código | Exemplo de mensagem |
| :-- | :-- | :-- |
| Compra acima do disponível | `INSUFFICIENT_FUNDS` | "Saldo insuficiente: a ordem custa R$ 5.729,72 e você tem R$ 3.000,00 disponível." |
| Venda sem posição | `NO_POSITION` | "Você não tem WEGE3 em carteira. Venda a descoberto não é permitida." |
| Venda acima da quantidade livre | `INSUFFICIENT_SHARES` | "Você tem 100 WEGE3 disponíveis para venda e tentou vender 150." |

### Custos

- **Corretagem:** zero.
- **Emolumentos B3:** 0,03% do valor bruto (3 basis points), arredondado ao centavo. Na compra, entram no custo. Na venda, saem do valor recebido.
- **Lote padrão:** 100 ações. Quantidades quebradas são indicadas como **fracionário**, como no home broker.

### Preço médio (padrão da Receita)

- As taxas da compra **entram no custo** e, portanto, no preço médio.
- A venda **não altera** o preço médio: ela realiza lucro ou prejuízo contra ele.
- Compra e venda do mesmo ativo **no mesmo dia** são separadas automaticamente como **day trade**.

### Imposto de Renda

Apuração mensal com as regras em vigor em 2026:

| Categoria | Alíquota | Isenção |
| :-- | :-: | :-- |
| Ações, operações comuns | 15% | ganho isento se as **vendas** de ações no mês somarem até **R$ 20.000** |
| ETFs | 15% | sem isenção |
| Day trade | 20% | sem isenção |
| FIIs | 20% | sem isenção |

- **Prejuízo** é compensado só dentro da mesma categoria (comum × day trade × FII). Prejuízo em mês isento também acumula.
- **DARF**: código 6015, vencimento no último dia útil do mês seguinte. Valores abaixo de R$ 10 são acumulados para o mês seguinte.

> ⚠️ O cálculo de IR é uma estimativa de apoio. Ele não deduz o IRRF ("dedo-duro") e não trata BDRs, opções, subscrições, bonificações e desdobramentos. A própria interface avisa disso.

### Pregão da B3 (horário de Brasília)

| Fase | Horário |
| :-- | :-- |
| Pré-abertura | 09:45 – 10:00 |
| Pregão aberto | 10:00 – 16:55 |
| Leilão de fechamento | 16:55 – 17:00 |
| Fechado | fins de semana, feriados da B3 (2026–2027) e fora do horário |

---

## 🔌 API REST

Prefixo `/api`. Todas as rotas, exceto auth e health, exigem `Authorization: Bearer <token>`. A documentação interativa completa está no **Swagger** em `/api/docs`.

<details open>
<summary><b>Rotas</b></summary>

| Método | Rota | Descrição |
| :-- | :-- | :-- |
| `POST` | `/auth/register`, `/auth/login` | Conta e JWT (limite de 10 req/min) |
| `GET` | `/users/me` | Perfil |
| `GET` | `/account/balance` | Saldo em conta, reservado, disponível, total depositado e sacado |
| `GET` | `/account/statement` | Extrato com saldo após cada lançamento |
| `POST` | `/account/deposit`, `/account/withdraw` | Depósito simulado / saque (**422** acima do disponível) |
| `GET` | `/orders?status=` | Ordens (filtro opcional por status) |
| `POST` | `/orders` | Envia ordem a mercado ou limitada (**422** sem saldo ou sem ações) |
| `DELETE` | `/orders/:id` | Cancela ordem aberta e libera a reserva |
| `GET` | `/trades`, `/trades/:id` | Operações executadas / detalhe com nota decifrada |
| `GET` | `/portfolio/summary` | Posições, preço médio, resultado, alocação, saldo e patrimônio |
| `GET` | `/portfolio/performance?days=90` | Série diária de patrimônio × depósitos líquidos |
| `GET` `PUT` | `/portfolio/targets` | Metas por setor (soma = 100%) |
| `GET` | `/portfolio/rebalance?contributionCents=` | Distribuição de um aporte pelas metas |
| `GET` `PUT` | `/portfolio/theses/:ticker` | Tese de investimento cifrada |
| `GET` `PUT` `DELETE` | `/watchlist`, `/watchlist/:ticker` | Favoritos |
| `GET` | `/tax/report?year=2026` | Apuração mensal de IR |
| `GET` `POST` `DELETE` | `/alerts` | Alertas de preço |
| `GET` | `/market/assets?q=` | Busca em toda a B3 |
| `GET` | `/market/assets/:ticker` | Ativo + estatísticas (abertura, máx./mín. do dia e de 52 semanas, volume, estreia) |
| `GET` | `/market/candles/:ticker?range=1d…max` | Candles OHLCV (aceita `IBOV` e `USDBRL`) |
| `GET` | `/market/quotes`, `/market/sparklines`, `/market/movers` | Cotações, mini-gráficos e maiores altas/baixas |
| `GET` | `/market/stream` | **SSE**: `quotes`, `alert` e `order` |
| `GET` | `/health` | Status, data do pregão e provedor |

</details>

<details>
<summary><b>🧪 Experimente com curl: um fluxo completo em 5 comandos</b></summary>

```bash
API=http://localhost:3000/api

# 1. Login com a conta demo
TOKEN=$(curl -s -X POST $API/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"demo@lastro.dev","password":"Demo@2026"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).accessToken')

# 2. Quanto tenho disponível?
curl -s $API/account/balance -H "Authorization: Bearer $TOKEN"

# 3. Comprar 10 VALE3 a mercado
curl -s -X POST $API/orders -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"ticker":"VALE3","side":"BUY","type":"MARKET","quantity":10}'

# 4. Tentar vender 1.000.000 de VALE3 → 422 INSUFFICIENT_SHARES
curl -s -X POST $API/orders -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"ticker":"VALE3","side":"SELL","type":"MARKET","quantity":1000000}'

# 5. Ouvir o stream ao vivo (Ctrl+C para sair)
curl -N $API/market/stream -H "Authorization: Bearer $TOKEN"
```

No Swagger: faça login em `POST /auth/login`, clique em **Authorize** e cole o `accessToken`.

</details>

---

## 🔐 Segurança

| Risco (OWASP Top 10) | Como o Lastro trata |
| :-- | :-- |
| **A01** Controle de acesso | Toda consulta filtra pelo `userId` do JWT. Recurso de outro usuário retorna 404, não 403 (anti-IDOR, não revela que existe) |
| **A02** Falhas criptográficas | **Nome, e-mail, notas e teses em AES-256-GCM** com IV aleatório e authTag. O AAD amarra cada valor ao dono e à coluna, então copiar um registro para outro usuário invalida a decifração. O login busca o e-mail por um **índice cego HMAC-SHA256** (subchave derivada por HKDF), sem guardá-lo em claro. Senhas com **scrypt** (32 MiB por hash, sem o limite de 72 bytes do bcrypt; hashes bcrypt antigos migram no próximo login). Refresh tokens guardados só como SHA-256 |
| **A03** Injeção e XSS | Prisma parametrizado. `ValidationPipe` com `whitelist` + `forbidNonWhitelisted`. DTOs com `class-validator`. Sanitização de HTML nos textos livres. React escapa a saída. CSP no front com hash do único script inline (sem `unsafe-inline` em scripts) |
| **A04** Design inseguro | Regras financeiras só no servidor, trava por usuário contra condição de corrida, transações atômicas (operação + ordem), datas de pregão validadas |
| **A05** Configuração | Helmet com CSP fechada na API (`default-src 'none'`), HSTS, `Cache-Control: no-store` em todas as respostas, `Permissions-Policy`, CORS restrito a origens exatas, corpo limitado a 64 KB, timeouts contra slowloris, Swagger desligado em produção. A API não sobe com segredo de exemplo/previsível nem com CORS não-HTTPS em produção |
| **A07** Autenticação | Access token de 15 min **só em memória** + refresh token opaco em cookie **HttpOnly, SameSite=Strict**, girado a cada uso, com detecção de reuso (token roubado revoga a sessão). Logout e "sair de todos os dispositivos" invalidam o access token na hora. Bloqueio progressivo após 5 erros por e-mail (inclusive inexistentes, sem enumeração), rate limit por IP, senhas vazadas recusadas, mensagem genérica e hash "falso" contra enumeração por tempo de resposta. JWT sem dados pessoais, com `aud`/`iss` e algoritmo fixo |
| CSRF | Rotas com cookie exigem o header `X-Requested-With: lastro` e conferem `Origin`/`Referer`. O resto da API não usa cookie |
| Privacidade | Nenhum dado do usuário é enviado aos provedores de cotação. Logs de segurança usam id do usuário ou prefixo do hash do e-mail, nunca o e-mail |

<details>
<summary><b>Notas para produção</b></summary>

- **Guarde a `ENCRYPTION_KEY` num cofre de segredos.** Se ela for trocada ou perdida, nome, e-mail, notas e teses existentes não podem mais ser lidos.
- Sirva tudo por HTTPS e configure `TRUST_PROXY` com o número de proxies na frente da API (para o rate limit ver o IP real).
- Os headers das páginas vêm de `SECURITY_HEADERS` e da CSP em `frontend/vite.config.ts`: o build grava `frontend/dist/.security-headers.json` e a API os envia ao servir o front (incluindo `frame-ancestors`/`X-Frame-Options`, que não funcionam via `<meta>`). Se o front ficar em outro servidor, envie esses mesmos headers por lá.
- A trava por usuário, o rate limit e o limite de streams SSE são em memória (um processo). Com várias instâncias da API, troque por Redis, ou `SELECT … FOR UPDATE` num banco como PostgreSQL.
- Valores financeiros (quantidades, preços, saldos) não são cifrados por campo: as somas e os relatórios dependem deles no banco. Para proteger o arquivo inteiro, use criptografia de disco/volume (ou um banco gerenciado com criptografia em repouso).
- O Yahoo Finance não tem API oficial. Para uso comercial, contrate um provedor licenciado: basta implementar a interface `MarketProvider`.

</details>

---

## 🎨 Interface, animações e acessibilidade

<details open>
<summary><b>Design</b></summary>

- **Identidade:** papel de livro-caixa com tinta azul como acento. Verde e vermelho aparecem só para ganho e perda, e verde/vermelho também nos botões de comprar e vender, como nos home brokers.
- **Temas:** as cores são variáveis CSS em canais RGB, consumidas pelo Tailwind (`rgb(var(--tinta) / <alpha>)`). Os temas claro e escuro são só dois conjuntos de variáveis, e até o gráfico profissional lê as cores do tema atual.
- **Tipografia:** Schibsted Grotesk com **números tabulares**, para que os dígitos não "dancem" quando o preço muda.

</details>

<details>
<summary><b>Animações e microinterações</b></summary>

- Patrimônio com **dígitos em rolagem** e lampejo verde ou vermelho na direção do tick.
- Troca de tema com **revelação circular** a partir do botão (View Transitions API).
- Olho de **ocultar valores** que pisca. Os valores ficam borrados, não substituídos, então a tela mantém o formato.
- Depósito com **QR Code Pix animado** e passos de confirmação.
- **Segurar para confirmar** a venda, com anel de progresso e som opcional.
- Seletores em "pílula" com mola, botão magnético, toasts, skeletons e transição de elemento compartilhado entre a posição e a página do ativo.

</details>

<details>
<summary><b>Mobile</b></summary>

- Barra inferior com botão central de **Negociar** e menu **Mais** (saldo, depósito, tema, sons, sair).
- Boleta, depósito e busca abrem como **sheets** que fecham arrastando a alça.
- Botões fixos de **Comprar / Vender** na página do ativo.
- Respeita a área segura do iPhone (`env(safe-area-inset-*)`).
- Gráfico com pinça para zoom e arrasto horizontal sem travar a rolagem vertical.

</details>

<details>
<summary><b>Acessibilidade (WCAG AA)</b></summary>

- **Movimento reduzido:** todas as animações respeitam `prefers-reduced-motion`, e a faixa de cotações vira uma lista estática.
- **Teclado:** tudo é operável sem mouse, inclusive o gráfico (atalhos), a venda (segurar <kbd>Espaço</kbd>) e os seletores (`radiogroup`). Sheets prendem o foco e o devolvem ao fechar.
- **Leitores de tela:** valores animados têm `aria-label` com o texto completo. Status do stream, toasts e erros da boleta ficam em `aria-live` / `role="alert"`. A tabela de IR tem `caption` e `scope`.
- **Contraste** verificado nos dois temas.

</details>

---

## ✅ Testes e qualidade

```bash
npm test               # Jest (back) + Vitest (front)
npm run e2e:install    # uma vez: baixa o Chromium do Playwright
npm run e2e            # sobe API (banco e2e.db + seed) e Vite automaticamente
```

| Camada | Ferramenta | Testes | O que cobre |
| :-- | :-- | :-: | :-- |
| Back-end | Jest | **108** | motores de preço médio, day trade, IR e rebalanceamento · regras de ordem · casamento de limitadas · saldo e taxas · trava por usuário · provedor simulado · alertas · datas da B3 · AES-GCM e índice cego · scrypt · sessões e reuso de token · CSRF · política de senha · validação do ambiente · auth · sanitização |
| Front-end | Vitest + Testing Library | **22** | formatação BRL · horário do pregão e feriados · RollingNumber · LineChart (teclado) · Donut · HoldToConfirm |
| E2E | Playwright (desktop + Pixel 7) | **19** | cadastro e login · fluxo completo da corretora · ordem limitada e cancelamento · carteira demo ao vivo · gráfico profissional · tese cifrada · ocultar valores · tema · IR · alertas · responsividade |

<details>
<summary><b>Os 4 fluxos E2E</b></summary>

1. **Autenticação:** cadastro, login, senha errada, senha fraca, rota protegida.
2. **Corretora:** depósito → venda sem posição bloqueada → compra sem saldo bloqueada → compra → venda acima da posição bloqueada → soltar cedo não vende, segurar vende → ordens → extrato → IR sem DARF. E uma ordem limitada aberta e cancelada.
3. **Carteira demo:** stream ao vivo, gráfico pelo teclado, página do ativo com gráfico Máx, tese cifrada, ocultar valores (com recarga e atalho), tema, IR com DARF e prejuízo, alertas otimistas.
4. **Responsividade:** carrossel e barra inferior no celular, tabela e menu no desktop, sem rolagem horizontal, boleta em sheet que fecha com Esc.

Variáveis úteis: `PW_CHANNEL=chrome` (usa o Chrome instalado) e `PW_VIDEO=off`.

</details>

---

## ⚙️ Configuração

Variáveis do `backend/.env` (o `npm run setup` gera tudo com valores seguros):

| Variável | Padrão | Descrição |
| :-- | :-- | :-- |
| `NODE_ENV` | `development` | `development` · `production` · `test` |
| `PORT` | `3000` | Porta da API |
| `DATABASE_URL` | `file:./dev.db` | Arquivo SQLite |
| `FRONTEND_URL` | `http://localhost:5173` | Origens permitidas no CORS e no anti-CSRF (HTTPS em produção) |
| `JWT_SECRET` | *gerado* | Mínimo de 32 caracteres (48 em produção); valores de exemplo são recusados |
| `JWT_EXPIRES_IN` | `15m` | Validade do access token |
| `REFRESH_TOKEN_TTL_DAYS` | `7` | Validade da sessão (cookie HttpOnly) |
| `ENCRYPTION_KEY` | *gerado* | Exatamente 64 caracteres hex (AES-256) |
| `SCRYPT_LOG_N` | `15` | Custo do scrypt para senhas (N = 2^valor) |
| `TRUST_PROXY` | `0` | Nº de proxies reversos confiáveis (IP real no rate limit) |
| `SWAGGER_ENABLED` | *auto* | Swagger ligado em dev, desligado em produção |
| `MARKET_DATA_PROVIDER` | `yahoo` | `yahoo` · `brapi` · `simulated` |
| `BRAPI_TOKEN` | — | Token gratuito de https://brapi.dev (só para `brapi`) |
| `MARKET_TICK_MS` | *por provedor* | Intervalo do stream. Vazio = 15000 (yahoo), 60000 (brapi), 2000 (simulado) |

<details>
<summary><b>📜 Scripts disponíveis</b></summary>

| Onde | Script | O que faz |
| :-- | :-- | :-- |
| raiz | `npm run install:all` | Instala as dependências das três pastas |
| raiz | `npm run setup` | Gera o `.env`, aplica migrations e cria a conta demo |
| raiz | `npm run dev` | Sobe API e front juntos |
| raiz | `npm run build` | Build de produção dos dois |
| raiz | `npm test` / `npm run e2e` | Testes unitários / E2E |
| backend | `npm run db:reset` | Recria o banco do zero e roda o seed |
| backend | `npm run prisma:studio` | Abre o Prisma Studio para ver as tabelas |
| backend | `npm run lint:types` | Checagem de tipos |
| frontend | `npm run e2e:ui` | Playwright em modo interativo |

</details>

---

## ☁️ Deploy no Render (plano grátis)

Um serviço só: o NestJS responde em `/api` e serve o build do React (`frontend/dist`), com fallback do React Router para o `index.html`. A configuração está em [`render.yaml`](render.yaml).

- **Build:** `npm ci` nas duas pastas (com devDependencies), `prisma generate`, `nest build` e `vite build`.
- **Start:** `npm --prefix backend run start:prod` → `prisma migrate deploy`, seed da conta demo e `node dist/main`.
- **Headers:** `/api` usa a CSP fechada da API (`default-src 'none'`). As páginas usam `SECURITY_HEADERS` e a CSP com hash do `vite.config.ts`. Assets com hash ficam em cache por 1 ano; o `index.html` é sempre revalidado.
- **Disco temporário:** no plano free o SQLite some a cada deploy, restart ou spin-down (após 15 min sem acesso). Por isso o start recria o banco e a conta demo (`demo@lastro.dev` / `Demo@2026`). Contas criadas por visitantes duram até o serviço dormir.
- **Variáveis no painel:** `JWT_SECRET` (48+ caracteres), `ENCRYPTION_KEY` (64 hex) e `FRONTEND_URL` (`https://<nome>.onrender.com`). As demais já estão no `render.yaml`.

Para testar como produção localmente: `npm run build` e depois, em `backend/`, `NODE_ENV=production … npm run start:prod`. Em produção a API exige `FRONTEND_URL` em HTTPS, então o login no navegador precisa de um proxy HTTPS na frente.

---

## 🩺 Problemas comuns

<details>
<summary><b>"Configuração de ambiente inválida" ao subir a API</b></summary>

O `backend/.env` não existe ou tem um segredo fraco. Rode `npm run setup` na raiz ou ajuste o arquivo seguindo o `.env.example`.

</details>

<details>
<summary><b>O indicador fica em "Reconectando…"</b></summary>

A API precisa estar rodando em `localhost:3000`: o Vite faz proxy de `/api` para lá. Confira o terminal da API e acesse http://localhost:3000/api/health.

</details>

<details>
<summary><b>Os preços não mudam</b></summary>

Normal fora do horário do pregão (veja o status no topo da tela). Com o mercado aberto, o Yahoo atualiza com cerca de 15 minutos de atraso, e a API consulta a cada 15 segundos.

</details>

<details>
<summary><b>Uma ação não aparece na busca</b></summary>

A busca cobre os ativos listados na B3 que o Yahoo Finance conhece. Tickers muito novos ou deslistados podem não aparecer. Se o Yahoo estiver fora do ar, a busca mostra só o catálogo local.

</details>

<details>
<summary><b>Quero zerar todos os dados</b></summary>

```bash
npm --prefix backend run db:reset
```

Recria o banco e roda o seed de novo, com a conta demo.

</details>

---

## 🗺️ Roadmap

- [x] Conta com depósito, saque e extrato
- [x] Ordens a mercado e limitadas com reserva
- [x] Cotações e histórico reais da B3 inteira
- [x] Gráfico profissional com indicadores
- [x] Tema claro e escuro
- [x] Ocultar valores
- [x] Imposto de Renda mensal
- [ ] Proventos (dividendos e JCP creditados no saldo)
- [ ] Ordens stop (stop loss e stop gain)
- [ ] Eventos corporativos (desdobramentos e bonificações)
- [ ] PWA instalável com notificações de alerta
- [ ] Ranking entre amigos com carteiras públicas

---

## 📄 Licença

[MIT](LICENSE): pode usar, copiar, modificar e distribuir, mantendo o aviso de copyright.

---

<div align="center">

<img src="docs/logo.svg" width="40" height="40" alt="" />

**Lastro** é um projeto educacional. Nada aqui é recomendação de investimento.<br />
As cotações vêm de fontes públicas não oficiais, com atraso, e podem conter erros.

<sub>Feito com NestJS, React e muito café ☕ · Se este projeto te ajudou, deixe uma ⭐</sub>

</div>
