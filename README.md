# Poltrona

[![CI](https://github.com/alexandre-silvaa/poltrona/actions/workflows/ci.yml/badge.svg)](https://github.com/alexandre-silvaa/poltrona/actions/workflows/ci.yml)

Agenda, pacientes, evolução das sessões e pagamentos para quem atende por conta própria: psicanalistas, psicólogos e terapeutas.

Quem atende sozinho costuma se organizar em planilha ou caderno, e perde de vista respostas simples: **quem vem hoje, quem já pagou, quem está devendo e quanto entrou no mês**. A Poltrona responde a todas na primeira tela.

**Ver sem criar conta:** https://usepoltrona.vercel.app/demo (pacientes inventados)

![Tela Hoje, com as sessões do dia, o que entrou no mês, o que está em atraso e os próximos vencimentos](docs/imagens/hoje.png)

| Agenda da semana | Evolução da sessão |
| --- | --- |
| ![Agenda com as sessões de segunda a sexta, cada uma no seu horário](docs/imagens/agenda.png) | ![Editor da evolução, com a barra de formatação e o texto de uma sessão](docs/imagens/evolucao.png) |

| Recibo |
| --- |
| ![Recibo com número, valor por extenso e datas das sessões, em prévia antes de baixar](docs/imagens/recibo.png) |

<img src="docs/imagens/celular.png" alt="Tela Hoje no celular, no tema escuro" width="260">

## O que faz

- **Agenda:** a semana em colunas no computador e um dia por vez no celular. Horário fixo semanal, sessão avulsa, remarcação de uma ou de todas as próximas, falta e desmarcação. Sessão sem evolução pode ser excluída.
- **Pacientes:** cadastro com plano de cobrança (pacote mensal ou sessão avulsa), anamnese em texto formatado, responsável quando é menor de idade, busca, filtros e inativação sem perder o histórico.
- **Evolução das sessões:** texto formatado, salvo sozinho enquanto a pessoa escreve. A concluída pode ser corrigida, e cada correção guarda o texto anterior.
- **Cobranças:** gera as do mês a partir dos planos, registra pagamento, cancela e reabre.
- **Recibos:** em PDF e em Word, a partir de uma cobrança paga, com valor por extenso, datas das sessões, numeração e logotipo. Paciente menor de idade sai no nome do responsável.
- **Hoje:** as sessões do dia, as evoluções que faltam escrever, o recebido no mês, o que está a receber, em atraso e os próximos vencimentos, com o registro ali mesmo.
- **Perfil:** nome, documento, atuação, registro, cidade e logotipo de quem atende, com prévia da assinatura.
- **Cofre:** os dados pessoais e as observações dos pacientes, a anamnese, as evoluções e o perfil de quem atende são cifrados no navegador, com uma frase que só a pessoa conhece. Veja [Como o cofre funciona](#como-o-cofre-funciona).
- **Cópia de segurança:** um arquivo cifrado com tudo o que está na conta, que pode ser restaurado em outra conta.
- **Demonstração:** o sistema inteiro com dados inventados, sem login.
- **Conta:** login com senha forte, senha recuperada com código por e-mail, tema claro e escuro.

## Decisões que valem explicar

| Decisão | Por quê |
| --- | --- |
| A geração de cobranças fica no banco e pode ser repetida | Um índice único por plano, mês e posição impede duplicar, mesmo com dois cliques ou duas abas. Cobrança cancelada não volta sozinha. |
| "Atrasado" não é gravado | É calculado a partir do vencimento. Não depende de rotina diária e nunca fica desatualizado. |
| O isolamento entre contas é do banco (RLS) | O navegador não é barreira de segurança. Mesmo chamando a API direto, uma conta não lê nem altera os dados de outra. |
| Horário fixo é uma regra, não uma lista de sessões | "Toda terça às 14h" ocupa uma linha no banco, e a tela calcula as semanas. Só viram linha as sessões que fogem da regra: movidas, desmarcadas, com falta ou confirmadas. Não há rotina para criar as do mês que vem, e mudar o horário não mexe no passado. |
| A assinatura não mostra registro inativo | Com o CRP inativo, saem o número **e** o título de psicologia, porque exercer a profissão exige inscrição ativa. Quem atende como psicanalista assina como psicanalista. |
| Paciente e plano são salvos na mesma transação | Não sobra paciente sem plano se algo falhar no meio. |
| Nada financeiro é apagado | Cobrança é cancelada e paciente é inativado, para preservar o histórico. |
| Evolução não se apaga, nem por cima | O banco guarda a versão anterior a cada correção e não aceita exclusão. Nem um erro no site consegue apagar o que foi concluído. A sessão que tem evolução, mesmo em rascunho, também não pode ser excluída. |
| Excluir um dia do horário fixo deixa uma marca | A sessão avulsa sai do banco. A do horário fixo é calculada, então a linha fica marcada como excluída: sem ela, a sessão apareceria de novo. |
| O site não recarrega sozinho quando sai versão nova | Recarregar tranca o cofre e descarta formulário aberto. A tela avisa, e a pessoa escolhe a hora. |
| O que está sendo escrito vai para dois lugares | Uma cópia cifrada fica neste aparelho em menos de um segundo, e o servidor recebe a cada cinco. A cópia só sai quando o servidor confirma: queda de internet, aba fechada ou cofre trancado no meio da frase não perdem o texto. |
| Dois aparelhos na mesma evolução não se atropelam | O banco só aceita quem partiu da versão atual. O outro é avisado e junta os dois textos. |
| O corretor do navegador fica desligado | O corretor avançado do Chrome e o do Edge [mandam o texto digitado para fora](https://www.schneier.com/blog/archives/2022/09/leaking-passwords-through-the-spellchecker.html), o que furaria o cofre. |
| Pagamentos são paginados no servidor; pacientes, no navegador | O servidor não conhece os nomes e não tem como ordenar nem procurar por eles. Quem atende sozinho tem dezenas ou centenas de pacientes, e isso cabe na memória. |
| O banco recusa texto aberto | A coluna só aceita o formato cifrado. Se um erro no código tentar gravar um nome sem cifrar, a gravação falha em vez de vazar. |
| A senha é recuperada com código, não com link | Leitores de e-mail abrem os links sozinhos e gastam o acesso antes da pessoa. Trocar a senha também desconecta os outros aparelhos. |
| A página só envia dados para o próprio Supabase | Uma política de conteúdo gerada no build bloqueia qualquer outro destino. Se uma dependência for adulterada, não tem para onde mandar os dados. A conta que recebe a frase do cofre roda isolada e não acessa rede nenhuma. |
| A demonstração usa as telas de verdade | Só a origem dos dados muda: em vez do Supabase, a memória da aba. Ninguém vê um protótipo, e nada do que a pessoa digita sai do navegador. |

## Como o cofre funciona

1. Ao criar o cofre, o navegador sorteia uma chave de 256 bits. É ela que cifra os dados, com AES-GCM.
2. A frase passa pelo Argon2id, uma conta lenta de propósito e que ocupa 64 MiB de memória, e o resultado embrulha a chave. Um código impresso de 128 bits embrulha uma segunda cópia, para quando a frase for esquecida. Cada aparelho autorizado tem a sua: veja [Esqueci a frase](#esqueci-a-frase).
3. O servidor guarda só as cópias embrulhadas e os dados cifrados. A frase, o código e a chave aberta nunca saem do navegador.
4. Cada conteúdo é amarrado à tabela, à linha e à conta. Copiado para outro lugar, ele não abre.
5. A chave aberta fica só na memória da aba. Recarregar, sair, clicar em "Trancar" ou ficar um tempo sem usar pede a frase de novo, em todas as abas.

**O que o cofre não resolve**, e é justo saber antes de confiar:

- **Nem tudo é cifrado.** Valores, datas e situação das cobranças, dia, hora e situação das sessões, plano e quantidade de pacientes ficam legíveis para quem administra o banco. Das evoluções, dá para saber quais sessões têm, se foi concluída, quando foi salva e o tamanho aproximado. O mesmo vale para a anamnese de cada paciente. Os nomes e os textos, não.
- **O código vem do servidor.** Quem conseguir trocar o site publicado consegue trocar também a cifra. A política de conteúdo reduz o risco, mas não o elimina.
- **Aparelho invadido é cofre aberto.** Um programa malicioso no computador lê a tela e o teclado.
- **A frase antiga continua abrindo.** As cópias antigas da chave não são apagadas, para que alguém com o login não consiga destruir o acesso do dono. Se a frase vazar, a senha da conta também precisa ser trocada.
- **O login ainda permite estragar.** Quem descobrir a senha da conta não lê os pacientes, mas pode gravar por cima deles e excluir sessões sem evolução, e não há histórico para desfazer. A exceção é a evolução concluída, que guarda as versões anteriores.
- **O recibo baixado não é cifrado.** O arquivo traz nome e CPF e fica na pasta de downloads do aparelho.
- **Trancar descarta o formulário que não foi salvo.** Vale para a tranca por falta de uso também. A evolução e a anamnese são a exceção: o texto volta quando o cofre abre.
- **A anamnese guarda só o texto atual.** Diferente da evolução, salvar uma mudança substitui o anterior.
- **Evolução escrita sem internet depende da sessão.** Se outro aparelho excluir a sessão avulsa antes de o texto chegar ao servidor, ele fica só no aparelho em que foi escrito.
- **O servidor pode esconder ou voltar no tempo.** Ele não lê nem falsifica um conteúdo, mas pode devolver uma versão anterior dele.
- **Aparelho autorizado com o e-mail aberto abre o cofre.** Quem pegar os dois, com a conta conectada, consegue criar outra frase. Por isso a autorização pode ser recusada em computador de uso comum e desfeita na página Cofre.
- **Sem a frase, sem aparelho autorizado e sem o código, não há recuperação.** Nem para quem administra, nem com a cópia de segurança.

A revisão de segurança foi feita dentro do projeto, sem auditoria externa. Siga [Antes de usar com pacientes de verdade](#antes-de-usar-com-pacientes-de-verdade).

### Esqueci a frase

Ao abrir o cofre com a frase, a pessoa pode autorizar o aparelho. Nele, quem esquecer a frase cria outra com um código que chega por e-mail.

- A cópia da chave desse aparelho só abre com **duas metades**: um segredo que o navegador não deixa exportar e uma parte que fica no servidor.
- A tabela não mostra a parte do servidor nem para o dono. Só uma função do banco a entrega, e só a um login feito com código por e-mail nos últimos 10 minutos.
- O código abre um login à parte, só na memória, encerrado em seguida. A sessão de uso não ganha essa permissão.
- A autorização vale para o e-mail que a conta tinha na hora. Trocar o e-mail da conta desfaz a de todos os aparelhos, para que ninguém receba o código em outro endereço.
- Em **Cofre → Aparelhos autorizados** dá para remover um celular perdido: sem a parte do servidor, o que sobrou nele não abre nada. Trocar a senha da conta o desconecta.
- Limpar os dados do navegador desfaz a autorização. O Safari pode fazer isso sozinho depois de 7 dias sem uso.

| O que se perdeu | Como voltar |
| --- | --- |
| A frase | código por e-mail, em um aparelho autorizado |
| O aparelho | a frase, em outro |
| A frase e os aparelhos | o código impresso |
| Os três | não há como |

### Cópia de segurança

Em **Cofre → Baixar cópia**, a pessoa recebe um arquivo com pacientes, planos, cobranças, observações, anamneses, agenda, evoluções com as versões anteriores e perfil. O arquivo inteiro é cifrado, inclusive valores e datas, e leva as cópias embrulhadas da chave: abre sem depender do servidor, com a frase ou o código de recuperação **do dia em que foi baixado**.

- Antes de entregar o arquivo, o navegador o abre de novo e compara com os dados da conta.
- **Abrir uma cópia** mostra a data e os totais sem mudar nada. Serve para conferir se o arquivo está bom.
- A restauração só funciona em conta sem pacientes, vai tudo ou nada, e cifra de novo com a chave da conta atual.
- A tela Hoje avisa quando a última cópia tem mais de 30 dias.
- Guarde o arquivo fora do aparelho. Quem o tiver pode tentar adivinhar a frase sem limite de tentativas, então a força da frase é a proteção.

## Testes

`npm test` sobe um PostgreSQL em memória ([PGlite](https://pglite.dev)), aplica as **migrations reais** e testa como usuário comum, com o RLS valendo. Não precisa de Docker nem de conta no Supabase.

Os testes do cofre incluem um registro cifrado fixo, que precisa continuar abrindo em toda versão, e um servidor falso que confere se algum nome sai aberto do navegador.

O salvamento da evolução é testado com relógio falso: queda de rede, resposta do servidor que se perde, texto aberto em dois lugares e cofre trancado no meio da escrita.

Os testes de cobrança cobrem repetição da geração, mês curto (dia 31 em fevereiro), divisão de centavos, resumo financeiro e isolamento entre contas. O isolamento é testado em dois bancos: um criado do zero e um com as tabelas e regras antigas do painel do Supabase, que precisam terminar iguais.

A demonstração precisa repetir em TypeScript regras que vivem no banco: gerar cobranças e trocar o horário fixo. Um **teste de paridade** roda os dois lados com os mesmos dados e falha se derem resultados diferentes. Outro teste mede o contraste das cores nos dois temas, pela regra da WCAG.

## Como o código se organiza

React 19, TypeScript, Vite, Tailwind CSS 4, shadcn/ui, TanStack Query, React Hook Form com Yup, Tiptap no editor, e Supabase (PostgreSQL e autenticação). A cifra usa o WebCrypto do navegador; o Argon2id vem do [hash-wasm](https://github.com/Daninet/hash-wasm), e a lista de palavras, do [@scure/bip39](https://github.com/paulmillr/scure-bip39).

```text
src/
├── app/         providers e rotas
├── features/    auth, backup, customers, dashboard, demo, payments, profile, schedule, session-notes, vault
└── shared/      componentes, hooks e infraestrutura sem regra de negócio
supabase/
├── migrations/  tabelas, regras de acesso e funções do banco
├── checks/      conferência de segurança do banco publicado
└── templates/   e-mails
tests/
├── build/       política de conteúdo da página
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

**Banco:** aplique os arquivos de `supabase/migrations`, em ordem, pelo SQL Editor ou com `npx supabase db push`. Eles criam tudo do zero e podem ser repetidos. Depois, rode `supabase/checks/security.sql`.

**E-mail:** para "Esqueci minha senha" funcionar, configure um SMTP em Authentication e cole `supabase/templates/recovery.html` no modelo de redefinição de senha. Para "Esqueci a frase", cole também `supabase/templates/magic_link.html` no modelo de link mágico: sem ele, o e-mail chega sem o código. O envio embutido do Supabase só atende a equipe do projeto.

**Projeto gratuito:** o Supabase pausa o banco depois de 7 dias com pouco uso. A rotina `keep-database-awake.yml` consulta o banco uma vez por dia. Ela precisa das variáveis `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY` no GitHub Actions, só roda na `main` e é desligada pelo GitHub após 60 dias sem atividade no repositório.

| Comando | O que faz |
| --- | --- |
| `npm run dev` | servidor de desenvolvimento |
| `npm test` | testes |
| `npm run lint` | ESLint |
| `npm run build` | typecheck e build |

## Antes de usar com pacientes de verdade

O código protege a parte dele. O resto depende de como o projeto e as contas estão configurados.

1. **Confira o banco.** Rode `supabase/checks/security.sql` no SQL Editor. Ele só lê e aponta tabela sem proteção, regra antiga, permissão sobrando ou migration que faltou. O esperado é uma linha: "Tudo certo.".
2. **Crie a conta, o cofre e guarde o código de recuperação** fora do computador.
3. **Ajuste o login**, em Authentication, no painel do Supabase:

   | Opção | Valor | Por quê |
   | --- | --- | --- |
   | Allow new users to sign up | desligada, depois de criar as contas | um estranho não vê nada, mas poderia encher o banco gratuito e parar o sistema |
   | Confirm email e Secure email change | ligadas | ninguém troca o e-mail da conta sem confirmar no atual |
   | Secure password change | ligada | trocar a senha exige um login recente |
   | Senha mínima | 8, com maiúscula, minúscula, número e símbolo | a regra da tela sozinha não vale para quem chama a API direto |
   | Tamanho do código por e-mail | 8 | cem vezes mais difícil de adivinhar do que com 6 |
   | Outras formas de entrar (telefone, anônimo, redes sociais) | desligadas | não são usadas |

4. **Ligue a verificação em duas etapas** no GitHub, na Vercel, no Supabase e no e-mail da conta. Quem entra no GitHub ou na Vercel consegue trocar o site, e o cofre depende dele.
5. **Teste "Esqueci a frase" e a cópia de segurança** antes do primeiro paciente: baixe uma cópia e use "Abrir uma cópia" para conferir.

## O que fica para depois

- Pacientes e contas não são apagados pela tela, só inativados. Quem precisar excluir de vez pede a quem administra o banco.
- Auditoria externa da cifra.

O desenho completo está em [docs/superpowers/specs](docs/superpowers/specs/2026-12-28-poltrona-design.md).
