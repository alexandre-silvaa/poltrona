# Escopo deste arquivo

> Este é o AGENTS.md raiz da aplicação. Suas regras se aplicam ao projeto inteiro. Futuramente poderão existir arquivos AGENTS.md dentro de módulos, features ou pastas específicas. Quando existirem, as regras mais específicas do diretório devem complementar ou sobrescrever as regras gerais deste arquivo quando houver conflito.

Leia este arquivo antes de analisar ou alterar código.

## Visão geral do projeto

Poltrona é uma aplicação React para quem atende por conta própria controlar agenda, pacientes, evolução das sessões e pagamentos. Chamava-se Psi Payments.

Estado atual: login e cadastro, pacientes, cobranças, agenda, evolução das sessões, anamnese, tela Hoje, perfil profissional, recibo em PDF e Word, cofre cifrado, aparelhos autorizados, cópia de segurança e demonstração sem login implementados. O desenho está em `docs/superpowers/specs`. Não tratar item planejado como pronto, nem prometer na interface mais do que o cofre faz (ver "O que o cofre não resolve" no README).

Na interface: "paciente", "cobrança", "registrar pagamento", "sessão", "horário fixo", "evolução", "anamnese". Um nome só para cada ação, do botão ao aviso.

Stack: React, TypeScript, Vite, npm, Tailwind CSS v4, shadcn/ui, Base UI, Vega, Lucide, React Router, TanStack Query, Supabase, React Hook Form, Yup, `@hookform/resolvers`, Tiptap, `@cantoo/pdf-lib`, `docx`, date-fns e Sonner. Não usar Zod.

## Regras gerais

- Entender fluxo, arquitetura e contratos antes de alterar.
- Buscar implementação semelhante antes de criar solução.
- Fazer a menor mudança que resolve a tarefa.
- Preservar comportamento e decisões existentes.
- Não inventar dependências, scripts, endpoints, tabelas ou funcionalidades.
- Marcar como planejado aquilo que ainda não existe.
- Revisar consumidores ao mudar contrato compartilhado.
- Não refatorar fora do escopo.

## Branches e versões

- `develop` junta o que está pronto; cada etapa entra por PR.
- `main` só recebe versão fechada, por PR da `develop`, e é o que vai ao ar. Usar "Create a merge commit".
- Cada versão tem número no `package.json`, seção no `CHANGELOG.md` e tag `vX.Y.Z` no commit que a fecha. Várias versões podem se acumular na `develop` e subir juntas.
- Correção urgente sai da `main`, volta para ela e é copiada para a `develop`.

## Arquitetura

Fluxo padrão:

```text
Page / Component
        ↓
Hook
        ↓
TanStack Query
        ↓
Repository
        ↓
Supabase
```

Regra complexa/orquestração real pode usar:

```text
Page / Component → Hook → Use Case → Repository → Supabase
```

- Não criar Use Case para CRUD simples.
- Não usar Facade por padrão.
- Não criar Adapter ou camada adicional sem necessidade concreta.
- Supabase/backend é fonte da verdade para dados e regras persistidas.
- Validação de UX não substitui validação definitiva.

## Cofre

- Dados pessoais e texto livre sobre pacientes, e o perfil de quem atende, **só** vão ao banco cifrados, em `sealed`. Campo novo desse tipo entra no conteúdo cifrado, nunca em coluna própria. O que fica legível (valor, data, hora, situação) está listado no README; mudou a lista, atualize lá.
- A cifra fica em `src/shared/vault/crypto`. A sessão (`vault-session.ts`) guarda a chave só na memória. Ninguém mais chama `crypto.subtle`.
- Repositories cifram ao gravar e abrem ao ler, pela sessão que recebem na fábrica (`createSupabaseXxxRepository(client, vault)`). O id nasce no navegador, porque a cifra é amarrada a ele.
- Registro que não abre aparece com `unreadable` e não pode ser editado: salvar por cima apagaria o original.
- Mudar formato, dado autenticado ou parâmetros do Argon2id exige continuar abrindo os antigos. O teste "dados já gravados" protege isso; nunca troque os valores fixos dele.
- `vault_keys` só aceita inclusão. Não criar regra de alteração nem de exclusão.
- As telas da conta ficam dentro de `VaultGate`. Trancar as desmonta e apaga o cache. `VaultLock` fica fora das rotas, para uma tela quebrada não desligar a tranca.
- Ao salvar um paciente, o conteúdo guardado é aberto e mesclado: campo que a versão não conhece não pode sumir.
- O worker do Argon2id não segue a política da página. A dele está em `vercel.json`; outra hospedagem precisa do mesmo cabeçalho.
- Mutação que recebe frase ou código usa `gcTime: 0`. Frase, código e chave nunca vão para log, aviso, URL ou armazenamento do navegador.
- A busca por nome acontece no navegador e não pode ir para o servidor, nem como filtro.

### Aparelhos autorizados

- A cópia da chave de cada aparelho precisa de duas metades: a `CryptoKey` não exportável no IndexedDB (`device-store.ts`) e `server_part`. Nunca juntar as duas no mesmo lugar, nem dar leitura de `sealed` ou `server_part` pela tabela.
- `server_part` só sai por `release_vault_device`. Se houve código por e-mail recente é decidido só em `has_recent_email_code`.
- O login do código usa `supabaseForEmailCode`, nunca a sessão de uso.
- `account_email` guarda o e-mail da conta na hora da autorização, tirado do token. A liberação exige que ainda seja o mesmo.
- Falhar ao autorizar não pode impedir o cofre de abrir.

### Cópia de segurança

- Coluna ou tabela nova com dado da pessoa entra na cópia, na mesma entrega: `backup-content.ts`, a leitura e a gravação em `create-backup-repository.ts`, a função `restore_backup` e o número `VERSION` em `backup-file.ts`. `tests/db/backup.test.ts` falha se faltar.
- Uma versão nova continua abrindo os arquivos das anteriores. Uma antiga recusa os mais novos.
- A restauração nunca mistura nem apaga: só em conta sem pacientes, com ids novos. Se a conta já tem perfil, fica o dela.
- O conteúdo da cópia é o que estava gravado: registro antigo pode não ter os campos novos (`StoredCustomerContent`).

### Erros

- Mutação que mostra o próprio erro na tela usa `meta: { showsOwnError: true }`, para o aviso do canto não repetir.

## Agenda

- Horário fixo (`weekly_slots`) é uma regra semanal: o dia da semana é o da `start_date`. As sessões são calculadas no navegador por `sessionsBetween`; nunca gerar linhas para as futuras.
- `appointments` só guarda a sessão avulsa e a que foge da regra. A chave é `weekly_slot_id` + `slot_date` (o dia original, mesmo que ela tenha sido movida): gravar de novo atualiza a mesma linha.
- Mudar um horário fixo encerra o antigo e cria outro (`change_weekly_slot`). Alterar dia ou hora do que já existe reescreveria o passado.
- Depois do fim do horário fixo, só ficam na agenda as sessões que aconteceram ou tiveram falta. `end_date` antes de `start_date` significa que ele nunca vale.
- Inativar um paciente encerra os horários fixos dele no mesmo dia. Reativar não os traz de volta.
- Datas e horas são texto local (`AAAA-MM-DD`, `HH:MM`), sem fuso. Toda sessão dura 1 hora e começa em :00 ou :30.
- Excluir (`removeSession`): a avulsa é apagada; a de horário fixo fica com `DELETED`, senão `sessionsBetween` a criaria de novo. `DELETED` nunca chega à tela. Com evolução, o banco recusa (`PL004`).
- Mudou a agenda ou o nome de um paciente? Invalidar `scheduleKeys.all`.

## Evolução das sessões

- Uma por sessão: `session_notes` usa o id da linha de `appointments`. Sem linha não há evolução, então escrever a de uma sessão "Marcada" a passa para "Aconteceu" (`useOpenNote`).
- O texto é o JSON do editor, cifrado. Nunca guardar nem desenhar HTML: `note-text.tsx` só desenha os elementos que conhece.
- `note-extensions.ts` (o que o editor aceita) e `note-text.tsx` (a leitura) mudam juntos. Texto com elemento desconhecido não abre para edição, porque o editor o apagaria.
- Só a tela de escrever importa o editor, e ela é carregada à parte. Importar `note-extensions.ts` em outro lugar põe o editor no arquivo principal.
- O banco sobe a versão a cada gravação, guarda a anterior de uma concluída e não aceita exclusão. A gravação diz de que versão partiu. Se outra passou na frente, a pessoa junta os textos; nunca sobrescrever.
- `note-autosave.ts` é o único lugar que decide quando gravar, e não depende do React. Rascunho vai sozinho; correção de concluída só quando a pessoa manda, porque cada uma vira uma versão guardada para sempre.
- O que o servidor não confirmou fica cifrado no `localStorage` (`poltrona-nota:`). É o único conteúdo do cofre que pode ir para o armazenamento do navegador, e sai com a confirmação.
- O editor não sabe o que está escrevendo: recebe um `NoteTarget` com o id, a gravação, as cópias deste aparelho e os textos da tela.
- `spellcheck="false"` fica no `<html>`: o corretor avançado dos navegadores manda o texto para fora. Não religar em campo nenhum.

## Anamnese

- Uma por paciente, em `customer_anamneses`, com o mesmo editor da evolução. Nos tipos de `session-notes`, `appointmentId` é o id do paciente.
- Rascunho vai sozinho. Depois de salva, a mudança só vale quando a pessoa salva de novo. Não guarda versões anteriores: não prometer isso na tela.
- As cópias deste aparelho usam outro prefixo (`poltrona-anamnese:`) e outra cifra, para nunca se misturarem com as da evolução.

## Confirmação e versão nova

- Excluir, encerrar, cancelar, inativar, remover, descartar e desfazer perguntam antes, com `ConfirmDialog` ou um passo na mesma janela. O botão da pergunta repete o nome da ação. Salvar e registrar pagamento não perguntam.
- Todo `import()` passa por `loadPart`: em aba aberta desde antes de uma publicação, o arquivo não existe mais, e a pessoa precisa saber que é só recarregar. Nunca recarregar sozinho.

## Recibo

- `receiptOf` monta o recibo inteiro. Prévia, PDF e Word só desenham o que ela devolve: nenhum dos três escreve texto próprio.
- `receipt-pdf.ts` e `receipt-docx.ts` são carregados no clique. Importar qualquer um deles em outro lugar põe a biblioteca no arquivo principal.
- O número fica no `sealed` da cobrança. Gravar a observação mescla com o que está guardado (`resealContent`); nunca cifrar só a observação em uma cobrança que já existe.
- Primeiro grava o número, depois entrega o arquivo.
- O texto não declara como realizada a sessão que ainda vai acontecer, nem usa "inscrito" ou "inscrita".
- A fonte do PDF não tem todas as letras. A que falta vira erro (`ReceiptLetterError`), nunca troca.
- Exemplos em teste, imagem e documento são sempre inventados.

## Perfil e responsável

- O perfil fica em `professional_profiles`, uma linha por conta. A tabela `profiles` é outra: guarda só o nome do cadastro, em texto aberto. Não misturar.
- `signatureOf` decide o que aparece na assinatura. Sem CRP ativo, não sai registro nem título de psicologia. Nenhuma tela ou documento monta a assinatura por conta própria.
- CPF e CNPJ são guardados sem pontuação (`normalizeDocument`) e mostrados por `formatDocument`. CNPJ pode ter letras: nunca tratar como número.
- O responsável continua guardado depois dos 18 anos. A idade que vale é a da data do documento: usar `isMinorOn(nascimento, dia)`, e não a de hoje.
- Conteúdo cifrado antigo não tem os campos novos: `openCustomerContent` completa com nulo. No perfil, os campos da 0.9.0 são opcionais no tipo.
- O logotipo é um PNG reduzido por `readLogo`: o perfil inteiro, cifrado, precisa caber em 100 mil letras.

## Demonstração

- `/demo` liga a demonstração na aba (`src/shared/demo/demo-mode.ts`). A escolha vale por carregamento da página.
- Ela usa as mesmas telas e hooks. Só o repository muda: `xxx.repository.ts` exporta a versão Supabase ou a `xxx.demo.repository.ts`, com o mesmo tipo.
- Todo repository novo precisa da versão demo, com testes. As exceções são `vault-key.repository.ts`, `vault-device.repository.ts` e `backup.repository.ts`: na demonstração não há cofre nem cópia. Nenhum caminho da demonstração pode chamar o Supabase.
- Arquivos demo e testes importam a fábrica (`xxx.supabase.repository.ts`) ou só tipos, nunca `xxx.repository.ts`, porque o client falha sem variáveis de ambiente.
- Regra de banco repetida em TypeScript exige teste de paridade em `tests/db`.
- Só dados inventados: e-mails `@exemplo.com` e telefones `(11) 90000-00xx`. Sem CPF nem CNPJ: um número válido poderia ser de alguém.

## Estrutura de pastas


```text
src/
├── app/
│   ├── providers/
│   ├── routes/
│   └── app.tsx
├── features/
│   ├── auth/
│   ├── backup/
│   ├── customers/
│   ├── payments/
│   ├── dashboard/
│   ├── demo/
│   ├── profile/
│   ├── schedule/
│   ├── session-notes/
│   └── vault/
├── shared/
│   ├── components/
│   ├── config/
│   ├── demo/
│   ├── hooks/
│   ├── infrastructure/
│   ├── layouts/
│   ├── lib/
│   ├── styles/
│   ├── types/
│   ├── utils/
│   └── vault/
└── main.tsx
```

Não criar pastas vazias antecipadamente. Novas primitivas de UI vão para `src/shared/components/ui`.

## Responsabilidades por camada

### `src/app`

- Providers, rotas, layouts globais e composição principal.
- Sem regra de domínio.
- Fluxo: `main.tsx` → `App` → `AppProvider` → `AppRoutes`.
- `main.tsx` deve permanecer mínimo.

### `src/features`

- Código específico do domínio.
- Pode conter `components`, `constants`, `pages`, `hooks`, `repository`, `schemas` e `types`.
- Criar somente subpastas necessárias.
- Componente/regra de domínio não pertence a `shared`.

### `src/shared`

- UI genérica, hooks genéricos, infraestrutura, estilos, tipos e utilitários realmente compartilháveis.
- Dois usos não tornam automaticamente um código genérico.
- Sem regra específica de cliente, pagamento ou autenticação.

## React

- Componentes pequenos, focados e com responsabilidade clara.
- Separar fetching e renderização quando melhorar clareza/teste.
- Estado local simples permanece no React.
- Estado remoto usa TanStack Query.
- Não adicionar Redux, Zustand ou equivalente sem necessidade concreta.
- Não acessar banco/Supabase em componente de apresentação.
- Evitar componentes que misturam consulta, transformação complexa, formulário e UI.

## Hooks

- Hooks de feature coordenam tela, TanStack Query e repositories.
- Reutilizar `useAppQuery` e `usePaginatedQuery` quando os contratos servirem.
- Não duplicar paginação.
- Não criar hook que apenas renomeia um retorno sem valor adicional.
- Manter regras dos hooks e dependências corretas.
- Defaults globais ficam no provider sempre que possível.

## TanStack Query

- Usar para queries, mutations, cache, loading, refetch, sincronização e invalidação.
- `queryKey` estável, determinística e específica.
- Invalidar somente recursos afetados.
- Diferenciar loading inicial, fetching, refetch e mutation.
- Não bloquear a interface em refetch de background.
- Não repetir default global em cada hook.
- Defaults atuais: `staleTime: 60_000`, `retry: 1`, `refetchOnWindowFocus: false`.
- Erros já viram aviso por `QueryCache` e `MutationCache` em `query.provider.tsx`; não repetir em cada hook.

## Queries paginadas

- Paginação tradicional server-side.
- Entrada: `page`, `pageSize`, `filters`.
- Saída: `data` e `pagination` com `page`, `pageSize`, `total`, `totalPages`.
- Reutilizar `src/shared/@types/pagination.types.ts` e `usePaginatedQuery`.
- `queryKey` inclui página, tamanho e filtros.
- Mudança de filtro ou `pageSize` → página 1.
- Enviar filtros à consulta Supabase e não carregar tudo para filtrar no frontend. A exceção é a lista de pacientes: os nomes são cifrados, então ela vem inteira (`fetchAll`) e é filtrada por `findCustomers`.
- Não usar `useInfiniteQuery` nas listagens administrativas atuais.
- Validar vazio, total zero, primeira/última página e conjunto reduzido por filtro.

## Repositories

- Isolam origem e detalhes de acesso a dados.
- Recebem/retornam contratos tipados.
- Pages/components não chamam `supabase.from(...)`.
- Reutilizar repository existente; não duplicar camada ou endpoint.
- Usar nomes descritivos coerentes com o domínio.
- Relacionamentos usam IDs validados contra a entidade correta.
- Use Case só entra quando houver regra/orquestração relevante.

## Supabase

- Client único em infraestrutura compartilhada, usado pelos repositories.
- Local: `src/shared/infrastructure/supabase/supabase.client.ts`.
- Não inventar variáveis de ambiente.
- Nunca expor service role key no frontend.
- A página gerada só conecta com o próprio site e com o Supabase do projeto (`build/content-security-policy.ts`). Recurso externo novo exige mudar a política, de propósito e com teste.
- Migrations criam o banco inteiro e podem ser repetidas. `tests/db/schema.test.ts` compara um banco novo com um que veio do painel.
- Segurança não depende da UI.
- `supabase/checks/security.sql` confere o banco publicado e só lê. Tabela nova entra na lista dele; permissão ou função `security definer` nova, também, com teste em `tests/db/security-check.test.ts`.
- Tabela nova começa com `revoke all` de `anon` e `authenticated` e libera só o que o aplicativo usa.
- Coluna de texto que não é cifrada tem lista de valores aceitos no banco.
- Toda tabela nova nasce com RLS e policies por `owner_id`, e com teste de isolamento em `tests/db`. Referência a outra tabela também confere o dono.
- Confirmar schema, colunas, relações, payload e resposta reais.
- Storage somente se surgir necessidade.

## shadcn/ui

- Base UI, preset `base-vega`, Lucide, Tailwind CSS v4 e CSS variables.
- Novos componentes: `src/shared/components/ui`.
- Comando: `npm exec shadcn -- add <componente>`; revisar diff.
- Reutilizar primitivas existentes.
- Componente de domínio fica na feature.
- Não alterar `components.json` sem necessidade.

## Estilos

- CSS global: `src/shared/styles/index.css`.
- Tailwind CSS v4 e tokens CSS.
- Dark mode via `.dark`.
- Fontes: Instrument Sans na interface; Literata (`font-serif`) só em textos longos, como observações e evoluções.
- `bg-highlight` para avisos; `--now` (âmbar) só para o símbolo e para o que está acontecendo agora.
- Mudou cor? `tests/styles/contrast.test.ts` exige 4,5:1 em texto e 3:1 na borda dos campos.
- No celular, botões e campos têm pelo menos 44 px de altura. Tabelas viram lista abaixo de `lg`, porque o menu lateral já ocupa espaço no tablet.
- Preferir `bg-background`, `text-foreground`, `bg-primary`, `border-border`, `text-muted-foreground`, `text-success`, `text-warning`, `text-danger`.
- Evitar cor hardcoded quando houver token semântico.
- Toda UI deve funcionar em light/dark.
- Não executar formatter/fix em massa sem verificar escopo.

## Formulários e Yup

- React Hook Form + Yup + `@hookform/resolvers/yup`.
- Não usar Zod.
- Schema específico fica na feature: `features/customers/schemas/customer-form.schema.ts`.
- Schema valida entrada/UX; regra real fica na camada adequada e no backend quando aplicável.
- Tipar valores, payload e retorno.
- Não duplicar mensagens de erro globais.

## Providers

- Globais atuais: `ThemeProvider`, `QueryProvider`, `AuthProvider`, agregados em `AppProvider`.
- Ordem atual: Theme → Query → Auth.
- Não criar provider global sem necessidade transversal.
- Provider de feature permanece na feature.
- Não mover estado local simples para Context.

## Tema

- Suportar `light`, `dark`, `system`.
- Persistir preferência em `localStorage`.
- Em `system`, observar `prefers-color-scheme` e mudanças.
- Alternar `.dark` no `<html>`.
- Não usar preferência do sistema como única fonte; respeitar escolha persistida.
- Usar tokens CSS.

## Autenticação

- Supabase Auth com sessão persistida, centralizada em `auth.provider.tsx`. Na demonstração, o provider é outro e não consulta o Supabase.
- Rotas em `ProtectedRoute` e `PublicRoute`.
- Sair ou trocar de conta recarrega a página (`account-guard.ts`), para nada de uma conta sobrar na memória para a próxima.
- `/forgot-password` fica fora de `PublicRoute`: aceitar o código já inicia a sessão, antes da troca da senha.
- O código por e-mail só vale uma vez. Senha recusada depois dele não pede outro código (`create-password-reset-repository.ts`).
- Proteção de rota não substitui RLS.
- Não inventar campos além do contrato real.

## Imports

- `@/*` = `src/*`, configurado em TypeScript e Vite.
- Preferir imports absolutos; evitar relativos longos.
- Respeitar aliases shadcn: `@/shared/components`, `@/shared/lib/utils`, `@/shared/components/ui`, `@/shared/lib`, `@/shared/hooks`.

## TypeScript

- Disciplina de TypeScript estrito.
- Evitar `any`; usar `unknown` + narrowing quando necessário.
- Tipar contratos públicos, repositories, payloads e respostas.
- Reutilizar tipos; não duplicar contratos.
- Manter tipos próximos da responsabilidade.
- Não criar enum temporário sem necessidade.
- Preservar checks de unused/fallthrough.
- O tsconfig ainda não declara `strict: true`; não alegar modo estrito ativo. Ativação deve ser deliberada e validada.

## Tratamento de erros

- Investigar mensagem, payload, contrato, origem, mapeamento e relações.
- Corrigir causa; não remover validação ou esconder erro com fallback genérico.
- Erros globais ficam em `QueryCache`/`MutationCache` + Sonner.
- Não espalhar `toast.error` idêntico.
- Erro contextual pode ser tratado localmente.
- Não exibir detalhes sensíveis do Supabase.

## Performance

- Evitar requests duplicados; verificar cache/dados existentes.
- Paginar e filtrar no servidor, exceto o que depende de conteúdo cifrado.
- Manter `queryKey` completa.
- Não invalidar todo cache sem necessidade.
- Não usar loading global para background refetch.
- Memoizar somente com benefício/identidade estável necessária.
- Evitar providers com rerender global desnecessário.
- Evitar consulta de relações registro a registro quando a origem pode resolver.

## Criação de novas features

1. Ler este arquivo e procurar `AGENTS.md` específico.
2. Inspecionar feature semelhante e contratos.
3. Criar somente diretórios necessários em `src/features/<nome>`.
4. Definir tipos/schemas próximos da feature.
5. Implementar repository sobre o client compartilhado, e a versão da demonstração.
6. Criar hooks de query/mutation.
7. Reutilizar recursos compartilhados.
8. Criar UI sem acesso direto à infraestrutura.
9. Registrar rota em `app`.
10. Validar loading, vazio, erro, sucesso e integração.

## Práticas proibidas

- Zod.
- Supabase direto em page/component.
- Paginação/filtros administrativos somente no frontend, exceto o que depende de conteúdo cifrado.
- Texto sobre paciente fora do cofre.
- `useInfiniteQuery` nas listagens atuais.
- Duplicar paginação ou erros globais.
- Use Case CRUD, Facade de repasse ou Adapter sem necessidade.
- Mock/hardcode para dado existente no backend (a demonstração é a única exceção).
- Fallback que mascara erro.
- Estado global/provider/dependência sem necessidade concreta.
- Arquivo vago como `helpers.ts`, `service.ts` ou `utils.ts` em feature sem responsabilidade clara.
- Mover código para `shared` só por dois usos.
- Refatoração fora do escopo.
- Mudança automática em massa sem revisar impacto.

## Checklist antes de finalizar

- [ ] Li este `AGENTS.md` antes de alterar o projeto.
- [ ] Verifiquei se existe um `AGENTS.md` mais específico na pasta em que estou trabalhando.
- [ ] Reutilizei componentes e hooks existentes antes de criar novos.
- [ ] Não coloquei chamada direta ao Supabase em componente de UI.
- [ ] Não dupliquei lógica de paginação.
- [ ] Não dupliquei tratamento global de erros.
- [ ] Mantive filtros e paginação server-side.
- [ ] Mantive regras específicas dentro da feature correta.
- [ ] Não criei abstrações desnecessárias.
- [ ] Não introduzi dependências novas sem necessidade.
- [ ] Utilizei os aliases do projeto.
- [ ] Mantive compatibilidade com o tema claro e escuro.
- [ ] Utilizei tokens semânticos de estilo quando disponíveis.
- [ ] Mantive tipagem adequada e evitei `any`.
- [ ] Validei os fluxos alterados antes de finalizar.

Também revisar diff, consumidores de contratos e integração request/response. Quando aplicável, validar criação, edição, listagem, vazio/nulo/inexistente e erros. Verificações disponíveis: `npm run lint`, `npm test` e `npm run build`. Mudança em migration ou regra de cobrança exige teste em `tests/db`.

## Evolução futura

Estratégia prevista:

```text
AGENTS.md
src/features/customers/AGENTS.md
src/features/payments/AGENTS.md
src/features/auth/AGENTS.md
```

Não criar arquivos locais antecipadamente. O raiz mantém regras gerais. Arquivos locais poderão definir domínio, nomenclatura, repositories, formulários, regras de negócio, componentes, testes e contratos. Em conflito, vale a instrução mais específica do diretório.
