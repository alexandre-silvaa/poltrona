# Poltrona, etapa 1: nome, visual e demonstração

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: superpowers:executing-plans ou superpowers:subagent-driven-development, tarefa por tarefa. Os passos usam caixas (`- [ ]`).

**Objetivo:** corrigir a falha de segurança conhecida e pôr no ar o Poltrona com o visual do mockup e uma demonstração que qualquer pessoa abre sem conta.

**Arquitetura:** a demonstração troca os repositórios do Supabase por versões em memória, escolhidas uma vez, quando a página carrega. Hooks e telas não mudam por causa dela. O visual novo entra pelos tokens de `index.css`, e as telas passam a usá-los.

**Tecnologias:** as que já existem. Únicas dependências novas: `@fontsource-variable/instrument-sans` e `@fontsource-variable/literata`. Sai `@fontsource-variable/inter`.

**Desenho:** `docs/superpowers/specs/2026-12-28-poltrona-design.md`

## Regras globais

- Branch `poltrona-etapa-1`, criada a partir de `testes-e-ci`. Nada de push, PR ou deploy sem autorização na hora.
- Commits em português, no padrão Conventional Commits, sem menção a IA nem coautoria.
- Antes de cada commit: `npm run lint`, `npm test` e `npm run build`.
- Usar npm. `package.json` tem uma linha não commitada do dono (`packageManager`), e `yarn.lock`, `.claude/` e `src/shared/styles/App.css` também são dele: ficam fora de todo commit. Para commitar `package.json`, gravar no índice só as próprias linhas, com `git apply --cached`.
- Nunca ler `.env*`.
- Sem Zod. Páginas e componentes não importam `supabase`.
- Só dados inventados: e-mails `@exemplo.com`, telefones `(11) 90000-00NN`.
- Nenhum texto promete criptografia nesta etapa.
- Contraste mínimo de 4,5:1 para texto e 3:1 para borda de campo, nos dois temas.
- Botões e campos com pelo menos 44 px de altura no celular.

## Foco da revisão

1. **Demonstração no primeiro ou no último dia do mês:** ainda precisa mostrar algo recebido, a receber e atrasado. Teste na tarefa 3.
2. **Pessoa logada que abre `/demo`:** não pode ver nem alterar dados reais, e a conta segue logada nas outras abas. Conferência na tarefa 4.
3. **Conta nova, com tudo zerado:** a barra de pagamentos não pode dividir por zero nem parecer erro. Teste na tarefa 7.
4. **Regra de cobrança copiada para a demonstração:** pode se afastar da regra do banco com o tempo. Teste de paridade na tarefa 3.
5. **Link antigo ou aba inválida** (`/customers/:id?aba=xyz`): abre a aba Pagamentos, sem tela de erro. Teste na tarefa 8.

---

### Tarefa 1: fechar a falha do plano de outra conta

**Arquivos:**
- Criar: `supabase/migrations/20261228120000_payment_plan_ownership.sql`
- Alterar: `tests/db/isolation.test.ts`, `README.md` (sai o parágrafo "Falha conhecida")

**Interfaces:** nenhuma tarefa depende desta.

- [ ] **1. Testes que falham.** Em `isolation.test.ts`, trocar `it.fails` por `it` no teste "não usa plano de outra conta numa cobrança", apagar o comentário acima dele e acrescentar:

```ts
it("não troca o plano de uma cobrança pelo de outra conta", async () => {
  const own = await saveCustomer(db, BIA);
  await generate(db, BIA, own.planId, "2026-06-01");
  await expect(
    queryAs(db, BIA, "update public.payments set billing_plan_id = $1 where billing_plan_id = $2", [
      planId,
      own.planId,
    ]),
  ).rejects.toThrow("row-level security");
});

it("aceita cobrança avulsa e cobrança do próprio plano", async () => {
  const own = await saveCustomer(db, BIA);
  const insert = `insert into public.payments (customer_id, billing_plan_id, amount, due_date)
                  values ($1, $2, 1, '2026-07-01') returning id`;
  expect(await queryAs(db, BIA, insert, [own.customerId, null])).toHaveLength(1);
  expect(await queryAs(db, BIA, insert, [own.customerId, own.planId])).toHaveLength(1);
});
```

- [ ] **2.** `npx vitest run tests/db/isolation.test.ts`. Esperado: 2 falhas, as dos planos de outra conta.
- [ ] **3. Migration.** Recriar `payments_insert_own` e `payments_update_own` com `drop policy if exists`, mantendo as condições atuais e somando ao `with check`:

```sql
and (
  billing_plan_id is null
  or exists (
    select 1 from public.billing_plans bp
    where bp.id = payments.billing_plan_id and bp.owner_id = (select auth.uid())
  )
)
```

- [ ] **4.** `npm test`. Esperado: tudo passa, sem falha esperada.
- [ ] **5.** Commit: `fix: impede cobrança com plano de outra conta`.

---

### Tarefa 2: tirar a promessa falsa e corrigir as dependências

**Arquivos:** `src/features/auth/login/pages/login.page.tsx`, `src/features/auth/signup/pages/signup.page.tsx`, `package-lock.json` e, se o npm mudar, `package.json`.

- [ ] **1.** Trocar "Ambiente seguro com criptografia de ponta a ponta" e "Seus dados e de seus clientes totalmente seguros" por "Cada conta só acessa os próprios dados."
- [ ] **2.** `grep -rniE "ponta a ponta|totalmente segur" src index.html`. Esperado: nada.
- [ ] **3.** Commit: `fix: remove promessa de criptografia que ainda não existe`.
- [ ] **4.** `npm audit fix`, sem `--force`. Depois, `npm audit`. Esperado: nenhuma crítica. Hoje são 32 (3 críticas, 11 altas e 18 moderadas). Se sobrar alguma, registrar qual e por quê.
- [ ] **5.** Lint, testes e build. Commit: `chore: atualiza dependências com falhas conhecidas`.

---

### Tarefa 3: dados da demonstração

**Arquivos:**
- Criar: `src/shared/demo/demo-mode.ts`, `src/features/demo/demo.store.ts`, `src/features/customers/repository/customer.demo.repository.ts`, `src/features/payments/repository/payment.demo.repository.ts`
- Alterar: `customer.repository.ts` e `payment.repository.ts`
- Testar: `src/features/demo/demo.store.test.ts`, `src/features/customers/repository/customer.demo.repository.test.ts`, `src/features/payments/repository/payment.demo.repository.test.ts`, `tests/db/demo-parity.test.ts`

**Interfaces (produz):**

```ts
// demo-mode.ts: decidido uma vez por carregamento, por aba (sessionStorage "poltrona-demo")
export const isDemo: boolean;
export function enterDemo(): void; // grava e vai para "/"
export function exitDemo(): void;  // apaga e vai para "/login"

// demo.store.ts
export type DemoStore = { customers: Customer[]; plans: Tables<"billing_plans">[]; payments: PaymentRow[] };
export function createDemoStore(today: string): DemoStore;
export const demoStore: DemoStore; // createDemoStore(todayISODate()), usado pelos dois repositórios

// repositórios
export type CustomerRepository = typeof supabaseCustomerRepository;
export function createDemoCustomerRepository(store: DemoStore): CustomerRepository;
export type PaymentRepository = typeof supabasePaymentRepository;
export function createDemoPaymentRepository(store: DemoStore, today?: () => string): PaymentRepository;
export function planPayments(plan: DemoStore["plans"][number], month: string):
  { due_date: string; amount: number; reference_month: string; sequence: number }[];
```

`customerRepository` e `paymentRepository` continuam com o mesmo nome e passam a ser `isDemo ? versão demo : versão Supabase`. Os arquivos `*.demo.repository.ts` importam das versões do Supabase **apenas tipos**, porque o cliente falha sem as variáveis de ambiente dos testes.

- [ ] **1. Teste do conjunto de dados:**

```ts
describe.each(["2026-12-01", "2026-12-31", "2027-02-28", "2028-02-29"])("em %s", (today) => {
  const repo = createDemoPaymentRepository(createDemoStore(today), () => today);
  it("tem algo recebido, a receber e atrasado no mês", async () => {
    const month = today.slice(0, 7);
    const s = await repo.getSummary({ from: `${month}-01`, to: `${month}-31` });
    expect(s.receivedCount).toBeGreaterThan(0);
    expect(s.pendingCount).toBeGreaterThan(0);
    expect(s.overdueCount).toBeGreaterThan(0);
  });
});

it("tem 12 pacientes, um deles inativo, e só contatos inventados", () => {
  const { customers } = createDemoStore("2026-12-28");
  expect(customers).toHaveLength(12);
  expect(customers.filter((c) => !c.is_active)).toHaveLength(1);
  for (const c of customers) {
    if (c.email) expect(c.email).toMatch(/@exemplo\.com$/);
    if (c.phone) expect(c.phone).toMatch(/^\(11\) 90000-00\d{2}$/);
  }
});
```

- [ ] **2. Testes dos repositórios.** Pacientes: a lista vem por nome, em páginas de 10 com `total` 12; a busca "téo" acha Téo Almeida e ignora maiúsculas; os filtros de situação e modalidade funcionam; `save` sem id cria e com id altera; `getById` inexistente lança erro com `code: "PGRST116"`. Pagamentos: `list` filtra por paciente, situação, período e nome, do vencimento mais novo para o mais antigo; `markAsPaid`, `cancel` e `reopen` mudam a situação e o resumo; `generateForMonth` chamado duas vezes devolve `n > 0` e depois `0`; uma cobrança cancelada não é recriada.
- [ ] **3. Teste de paridade com o banco,** em `tests/db/demo-parity.test.ts`:

```ts
it.each([
  { startDate: "2026-01-10", month: "2026-03-01" },
  { startDate: "2026-01-31", month: "2026-02-01" }, // mês curto
  { startDate: "2026-03-20", month: "2026-03-01" }, // começa no meio
  { startDate: "2026-05-01", month: "2026-03-01" }, // ainda não começou
  { type: "SINGLE" as const, startDate: "2026-01-10", month: "2026-03-01" },
])("gera na demonstração o mesmo que o banco: %o", async ({ month, ...plan }) => {
  const { planId } = await saveCustomer(db, ANA, plan);
  await generate(db, ANA, planId, month);
  const [row] = await queryAs<DemoStore["plans"][number]>(
    db, ANA, "select * from public.billing_plans where id = $1", [planId]);
  const expected = await listPayments(db, ANA, planId);
  const actual = planPayments({ ...row, amount: Number(row.amount) }, month);
  expect(actual.map((p) => [p.due_date, p.amount])).toEqual(
    expected.map((p) => [p.due_date, Number(p.amount)]));
});
```

- [ ] **4.** `npx vitest run src/features tests/db/demo-parity.test.ts`. Esperado: falha por módulo inexistente.
- [ ] **5. Implementar.** Pacientes: Marina Lopes, Téo Almeida, Rafael Nunes, Helena Cruz, João Prado, Bruna Reis, Lia Campos, Caio Dias, Nina Sá (inativa), Otto Lima, Alice Melo e Davi Rocha. Nove com pacote e três avulsos. Cobranças dos 3 meses anteriores e do atual, com datas relativas a `today`: sempre uma paga em `today`, duas vencidas ontem ou antes e duas a vencer. Mutações trocam o item no array da `store`; a leitura devolve cópias.
- [ ] **6.** Os mesmos testes passam. Lint, testes e build. Commit: `feat: cria os dados da demonstração`.

---

### Tarefa 4: entrar e sair da demonstração

**Arquivos:**
- Criar: `src/features/demo/pages/demo.page.tsx`, `src/features/demo/components/demo-banner.tsx`
- Alterar: `src/app/providers/auth.provider.tsx`, `src/app/routes/app.routes.tsx`, `src/shared/layouts/dashboard.layout.tsx`

**Interfaces:** consome `isDemo`, `enterDemo` e `exitDemo`. Produz a rota pública `/demo`, usada na tarefa 6. `useAuth()` mantém o contrato.

- [ ] **1.** `AuthProvider` passa a ser `isDemo ? DemoAuthProvider : SupabaseAuthProvider`. O da demonstração entrega um usuário fixo (`user_metadata.name` "Visitante"), `isAuthenticated: true`, `isInitializing: false` e `signOut` igual a `exitDemo`, sem tocar no Supabase.
- [ ] **2.** `/demo` fica fora de `PublicRoute` e `ProtectedRoute` e chama `enterDemo()` em um efeito. Quem está logado também pode abrir.
- [ ] **3.** Faixa no topo do layout quando `isDemo`: "Demonstração com pacientes inventados. O que você mudar some ao recarregar a página." e o botão "Sair da demonstração".
- [ ] **4. Conferir no navegador,** com `npm run build` e `npm run preview`: abrir `/demo`, criar paciente, gerar o mês e registrar um pagamento. Esperado: a tela muda, a aba de rede não mostra pedido a `supabase.co`, recarregar volta aos dados iniciais e sair leva ao login.
- [ ] **5.** Lint, testes e build. Commit: `feat: abre a demonstração sem conta`.

---

### Tarefa 5: identidade

**Arquivos:**
- Criar: `src/shared/components/brand/brand-mark.tsx`, `src/shared/styles/contrast.test.ts`, `public/manifest.webmanifest`, `public/icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` e `apple-touch-icon.png` (180)
- Alterar: `src/shared/styles/index.css`, `src/shared/config/config.ts`, `index.html`, `public/favicon.svg`, `package.json`, `package-lock.json`

**Interfaces (produz):** `config.appName = "Poltrona"`, `BrandMark({ className }: { className?: string })`, `--font-serif` (Literata) e os tokens `highlight`, `highlight-foreground` e `now`.

| Token | Claro | Escuro |
| --- | --- | --- |
| background | `#EEF3EC` | `#141B16` |
| card, popover | `#FFFFFF` | `#1C2620` |
| foreground e os de card e popover | `#1E2A22` | `#EAF1E8` |
| primary, ring | `#2F4B3A` | `#A8CDB3` |
| primary-foreground | `#FFFFFF` | `#12201A` |
| secondary, muted, accent | `#E3EBE1` | `#28342C` |
| secondary-foreground, accent-foreground | `#1E2A22` | `#EAF1E8` |
| muted-foreground | `#526157` | `#A3B4A7` |
| border | `#D3DDD1` | `#324036` |
| input | `#82958A` | `#6F8276` |
| success | `#25603C` | `#86CFA0` |
| warning | `#7A5600` | `#F0B93A` |
| danger, destructive | `#9C3327` | `#F0998C` |
| highlight / highlight-foreground | `#FBEFCF` / `#634500` | `#4A3A10` / `#FBE3A6` |
| now | `#F0B93A` | `#F0B93A` |
| sidebar / sidebar-foreground | `#2F4B3A` / `#FFFFFF` | `#1A2A20` / `#EAF1E8` |
| sidebar-ring | `#F0B93A` | `#F0B93A` |
| sidebar-accent / sidebar-accent-foreground | `#FFFFFF` / `#2F4B3A` | `#A8CDB3` / `#12201A` |

- [ ] **1. Teste de contraste.** Lê `index.css`, extrai os tokens de `:root` e `.dark` e confere, nos dois temas, 4,5:1 para: foreground, muted-foreground, success, warning e danger sobre background e sobre card; primary-foreground sobre primary; muted-foreground sobre muted; highlight-foreground sobre highlight; sidebar-foreground sobre sidebar; sidebar-accent-foreground sobre sidebar-accent. E 3:1 para input sobre card. Esperado agora: falha.
- [ ] **2.** Instalar as duas fontes, remover a Inter e trocar os tokens. `--font-sans`: Instrument Sans. `--radius: 0.625rem` continua.
- [ ] **3.** `BrandMark` usa o desenho aprovado, com corpo em `currentColor` e encosto em `var(--now)`:

```svg
<svg viewBox="0 0 40 40" aria-hidden="true">
  <path d="M10 34v3M30 34v3" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
  <rect x="9" y="4" width="22" height="22" rx="8" fill="var(--now)"/>
  <path d="M3 20a4.5 4.5 0 0 1 9 0v4h16v-4a4.5 4.5 0 0 1 9 0v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z" fill="currentColor"/>
</svg>
```

- [ ] **4.** Favicon e ícones com o símbolo branco sobre `#2F4B3A`. Manifesto: `name` e `short_name` "Poltrona", `lang` "pt-BR", `start_url` "/", `display` "standalone", `theme_color` "#2F4B3A", `background_color` "#EEF3EC". Sem service worker. `index.html`: título "Poltrona", descrição "Pacientes e pagamentos de quem atende por conta própria" (agenda, evolução e recibo só entram no texto quando existirem), manifesto, `theme-color` e `apple-touch-icon`.
- [ ] **5.** `npm test`. Esperado: contraste passa. `npm run build` e conferir que `dist/` contém os quatro ícones e o manifesto.
- [ ] **6.** Commit: `feat: aplica a identidade do Poltrona`.

---

### Tarefa 6: menu, topo, login e cadastro

**Arquivos:**
- Criar: `src/features/auth/components/auth-shell.tsx`
- Alterar: `app-sidebar.tsx`, `dashboard.layout.tsx`, `login.page.tsx`, `signup.page.tsx`

**Interfaces:** consome `BrandMark`, `config.appName` e `/demo`. Produz `AuthShell({ title, description, children, footer }: { title: string; description: string; children: ReactNode; footer?: ReactNode })`.

- [ ] **1.** Menu "Hoje", "Pacientes" e "Pagamentos", com o item atual em branco sobre o verde. Agenda, perfil e cofre só entram quando existirem. Tema e sair continuam no menu da conta.
- [ ] **2.** `AuthShell`: painel verde com o símbolo e "O divã é de quem fala. A poltrona é de quem escuta."; ao lado, o formulário. No celular, o painel vira um cabeçalho baixo e o formulário aparece sem rolar em 390 × 844.
- [ ] **3.** Login com o botão secundário "Ver demonstração", que leva a `/demo`, e a linha "Pacientes inventados, sem criar conta."
- [ ] **4.** `grep -rn "Psi Payments" src index.html`. Esperado: nada.
- [ ] **5.** Conferir fotos em 1280 e 390 px, claro e escuro, e a navegação só por teclado. Lint, testes e build. Commit: `feat: redesenha menu, login e cadastro`.

---

### Tarefa 7: tela Hoje

**Arquivos:**
- Criar: `src/features/payments/components/payment-month-panel.tsx`, `src/features/payments/constants/payment-summary.ts` e `payment-summary.test.ts`
- Alterar: `dashboard.page.tsx`, `payments.page.tsx`
- Remover, com confirmação do dono: `payment-summary-cards.tsx`, que fica sem uso

**Interfaces (produz):** `summaryShares(s: PaymentSummary): { received: number; pending: number; overdue: number } | null`, em porcentagem do total, e `PaymentMonthPanel({ reference, action }: { reference?: Date; action?: ReactNode })`.

- [ ] **1. Testes de `summaryShares`:** 3240, 1680 e 360 somam 100 e mantêm a ordem; tudo zero devolve `null`; só atrasado devolve `overdue: 100`. Rodar e ver falhar.
- [ ] **2.** Painel com o título "Pagamentos de março", a barra única dividida e os três valores, cada um com a quantidade. A barra tem `role="img"` e um texto com os três valores. Com `null`, mostra "Nenhum pagamento em março." no lugar da barra. Em erro, some, como hoje.
- [ ] **3.** Hoje: título com a data ("Segunda, 28 de dezembro"), quantos pacientes ativos, o painel, "Em atraso" com o botão "Registrar pagamento" em cada linha e "Próximos vencimentos". Seletor de mês e "Gerar cobranças" continuam. Nada sobre sessões até a etapa 5.
- [ ] **4.** Pagamentos usa o mesmo painel. Lint, testes e build. Fotos em 1280 e 390 px. Commit: `feat: cria a tela Hoje`.

---

### Tarefa 8: página do paciente em abas

**Arquivos:**
- Criar: `src/features/customers/constants/customer-tabs.ts` e `customer-tabs.test.ts`
- Alterar: `customer-details.page.tsx`, `customers.page.tsx`

**Interfaces (produz):** `type CustomerTab = "pagamentos" | "cadastro"` e `parseCustomerTab(value: string | null): CustomerTab`. A etapa 3 acrescenta `"evolucao"`.

- [ ] **1. Teste:** `null`, `""` e `"xyz"` viram `"pagamentos"`; `"cadastro"` fica. Rodar e ver falhar.
- [ ] **2.** Abas como links (`?aba=cadastro`), com `aria-current="page"`, para voltar e compartilhar funcionarem. Pagamentos: plano em uma frase e o histórico. Cadastro: contato, plano, observações e "Editar". Trocar de paciente volta à primeira aba.
- [ ] **3.** Sai o cartão "Relatórios de atendimento com IA, em breve". Os componentes ligados a `config.features.aiReports` ficam até a etapa 3.
- [ ] **4.** Lista de pacientes com o visual novo, sem mudar busca, filtros nem paginação. Lint, testes e build. Fotos em 1280 e 390 px. Commit: `feat: separa pagamentos e cadastro do paciente em abas`.

---

### Tarefa 9: conferência final e documentação

**Arquivos:** `README.md`, `AGENTS.md`, `package.json` (nome `poltrona`), `docs/imagens/hoje.png`, `paciente.png` e `celular.png`.

- [ ] **1. Percorrer a demonstração** em 360, 390, 768 e 1280 px, claro e escuro: todas as telas, janelas de cadastro, cobrança, pagamento e cancelamento. Esperado: sem rolagem lateral, texto cortado nem erro no console.
- [ ] **2. README:** nome, o que faz, link da demonstração, imagens, a decisão da demonstração com o teste de paridade e o que vem depois. Só o que existe.
- [ ] **3. AGENTS.md:** nome, estado atual, tokens novos, regra da demonstração (todo repositório novo tem versão demo) e correção dos trechos vencidos sobre autenticação, pastas e provedores.
- [ ] **4.** Lint, testes e build. Commit: `docs: apresenta o Poltrona e a demonstração`.
- [ ] **5. Entrega ao dono,** com o passo a passo de cada item, que só ele faz ou autoriza:
  1. aplicar a migration da tarefa 1 no Supabase;
  2. enviar as branches e abrir o PR;
  3. trocar o nome do repositório e o endereço na Vercel, se quiser.
