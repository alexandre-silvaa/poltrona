# Poltrona

[![CI](https://github.com/alexandre-silvaa/psi-payments/actions/workflows/ci.yml/badge.svg)](https://github.com/alexandre-silvaa/psi-payments/actions/workflows/ci.yml)

Controle de pacientes e pagamentos para quem atende por conta própria: psicanalistas, psicólogos e terapeutas.

Quem atende sozinho costuma controlar pagamentos em planilha ou caderno, e perde de vista três respostas simples: **quem já pagou, quem está devendo e quanto entrou no mês**. O Poltrona responde às três na primeira tela.

**Ver sem criar conta:** https://psi-payments.vercel.app/demo (pacientes inventados)

![Tela Hoje, com o que entrou no mês, o que está em atraso e os próximos vencimentos](docs/imagens/hoje.png)

| Pagamentos de um paciente | No celular, tema escuro |
| --- | --- |
| ![Página de um paciente com o plano em uma frase e o histórico de pagamentos](docs/imagens/paciente.png) | <img src="docs/imagens/celular.png" alt="Tela Hoje no celular, no tema escuro" width="260"> |

## O que faz

- **Pacientes:** cadastro com plano de cobrança (pacote mensal ou sessão avulsa), busca, filtros e inativação sem perder o histórico.
- **Cobranças:** gera as do mês a partir dos planos, registra pagamento, cancela e reabre.
- **Hoje:** recebido no mês, a receber, em atraso e próximos vencimentos, com o registro do pagamento ali mesmo.
- **Demonstração:** o sistema inteiro com dados inventados, sem login.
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
| A demonstração usa as telas de verdade | Só a origem dos dados muda: em vez do Supabase, a memória da aba. Ninguém vê um protótipo, e nada do que a pessoa digita sai do navegador. |

## Testes

`npm test` sobe um PostgreSQL em memória ([PGlite](https://pglite.dev)), aplica as **migrations reais** e testa como usuário comum, com o RLS valendo. Não precisa de Docker nem de conta no Supabase.

Os testes cobrem repetição da geração, mês curto (dia 31 em fevereiro), divisão de centavos, resumo financeiro e isolamento entre contas.

A demonstração precisa repetir em TypeScript a regra que gera cobranças no banco. Um **teste de paridade** roda as duas com os mesmos planos e falha se derem resultados diferentes. Outro teste mede o contraste das cores nos dois temas, pela regra da WCAG.

## Como o código se organiza

React 19, TypeScript, Vite, Tailwind CSS 4, shadcn/ui, TanStack Query, React Hook Form com Yup, e Supabase (PostgreSQL e autenticação).

```text
src/
├── app/         providers e rotas
├── features/    auth, customers, dashboard, demo, payments, session-reports
└── shared/      componentes, hooks e infraestrutura sem regra de negócio
supabase/
├── migrations/  regras de acesso e funções do banco
├── pending/     migration do assistente de IA, ainda não aplicada
└── functions/   Edge Functions do assistente de IA
tests/
├── db/          regras do banco e paridade da demonstração
└── styles/      contraste das cores
```

Cada tela segue o mesmo caminho: `página → hook → TanStack Query → repository → Supabase`. Páginas e componentes nunca falam direto com o Supabase. As convenções completas estão em [AGENTS.md](AGENTS.md).

## Rodar no seu computador

Precisa de Node.js 22.13 ou mais novo e de um projeto no Supabase.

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

## O que vem depois

Planejado, ainda não existe:

1. **Cofre:** nome, contato e anotações cifrados no navegador, antes de ir para o banco. Hoje os dados são protegidos por login e isolamento entre contas, **sem** criptografia de ponta a ponta.
2. **Evolução das sessões**, com texto formatado.
3. **Recibos** em PDF e DOCX, inclusive com responsável.
4. **Agenda** da semana.

O desenho completo está em [docs/superpowers/specs](docs/superpowers/specs/2026-12-28-poltrona-design.md).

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
