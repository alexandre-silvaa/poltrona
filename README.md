# Psi Payments

[![CI](https://github.com/alexandre-silvaa/psi-payments/actions/workflows/ci.yml/badge.svg)](https://github.com/alexandre-silvaa/psi-payments/actions/workflows/ci.yml)

Controle de pacientes e cobranças para psicólogas e psicólogos que atendem por conta própria.

Quem atende sozinho costuma controlar pagamentos em planilha ou caderno, e perde de vista três respostas simples: **quem já pagou, quem está devendo e quanto entrou no mês**. O Psi Payments responde às três na primeira tela.

**No ar:** https://psi-payments.vercel.app

## O que faz

- **Pacientes:** cadastro com plano de cobrança (pacote mensal ou sessão avulsa), busca, filtros e inativação sem perder o histórico.
- **Cobranças:** gera as do mês a partir dos planos, registra pagamento, cancela e reabre.
- **Painel:** recebido no mês, pendente, atrasado e próximos vencimentos.
- **Conta:** login com senha forte, tema claro e escuro.

O repositório também tem um assistente de IA para relatórios de sessão, **desligado**. Veja [Assistente de IA](#assistente-de-ia-desligado).

## Decisões que valem explicar

| Decisão | Por quê |
| --- | --- |
| A geração de cobranças fica no banco e pode ser repetida | Um índice único por plano, mês e posição impede duplicar, mesmo com dois cliques ou duas abas. Cobrança cancelada não volta sozinha. |
| "Atrasado" não é gravado | É calculado a partir do vencimento. Não depende de rotina diária e nunca fica desatualizado. |
| O isolamento entre contas é do banco (RLS) | O navegador não é barreira de segurança. Mesmo chamando a API direto, uma conta não lê nem altera os dados de outra. |
| Paciente e plano são salvos na mesma transação | Não sobra paciente sem plano se algo falhar no meio. |
| Nada financeiro é apagado | Cobrança é cancelada e paciente é inativado, para preservar o histórico. |
| Paginação e filtros no servidor | A tela não carrega tudo para filtrar no navegador. |

## Testes

`npm test` sobe um PostgreSQL em memória ([PGlite](https://pglite.dev)), aplica as **migrations reais** e testa como usuário comum, com o RLS valendo. Não precisa de Docker nem de conta no Supabase.

Os testes cobrem repetição da geração, mês curto (dia 31 em fevereiro), divisão de centavos, resumo financeiro e isolamento entre contas.

**Falha conhecida**, registrada em `tests/db/isolation.test.ts`: a regra do banco confere o dono do paciente, mas não o do plano, ao criar uma cobrança.

## Como o código se organiza

React 19, TypeScript, Vite, Tailwind CSS 4, shadcn/ui, TanStack Query, React Hook Form com Yup, e Supabase (PostgreSQL e autenticação).

```text
src/
├── app/         providers e rotas
├── features/    auth, customers, dashboard, payments, session-reports
└── shared/      componentes, hooks e infraestrutura sem regra de negócio
supabase/
├── migrations/  regras de acesso e funções do banco
├── pending/     migration do assistente de IA, ainda não aplicada
└── functions/   Edge Functions do assistente de IA
tests/db/        testes das regras do banco
```

Cada tela segue o mesmo caminho: `página → hook → TanStack Query → repository → Supabase`. Páginas e componentes nunca falam direto com o Supabase. As convenções completas estão em [AGENTS.md](AGENTS.md).

## Rodar no seu computador

Precisa de Node.js 22.12 ou mais novo e de um projeto no Supabase.

```bash
npm install
cp .env.example .env   # preencha com os dados do seu projeto
npm run dev
```

> As tabelas principais (`profiles`, `customers`, `billing_plans` e `payments`) foram criadas pelo painel do Supabase e ainda não têm migration. A estrutura usada nos testes está em `tests/db/base-schema.sql`.

| Comando | O que faz |
| --- | --- |
| `npm run dev` | servidor de desenvolvimento |
| `npm test` | testes |
| `npm run lint` | ESLint |
| `npm run build` | typecheck e build |

## Assistente de IA (desligado)

O fluxo é: áudio da sessão, transcrição, rascunho de relatório e revisão pela profissional. Também responde perguntas sobre o histórico do paciente. As funções usam o login da pessoa, nunca a chave de serviço, e não enviam nome, e-mail nem telefone do paciente.

Para ativar:

1. Mova `supabase/pending/20261129200000_session_reports_ai.sql` para `supabase/migrations/` e rode `npx supabase db push`.
2. Configure os segredos com `npx supabase secrets set NOME=valor`:

   | Segredo | Uso |
   | --- | --- |
   | `ANTHROPIC_API_KEY` | relatório e perguntas |
   | `TRANSCRIPTION_API_KEY` | transcrição (formato OpenAI `/audio/transcriptions`) |
   | `TRANSCRIPTION_API_URL` e `TRANSCRIPTION_MODEL` | opcionais, para usar outro provedor |

3. Publique com `npx supabase functions deploy process-session-audio ask-patient-history`.
4. Mude `features.aiReports` para `true` em `src/shared/config/config.ts`.
