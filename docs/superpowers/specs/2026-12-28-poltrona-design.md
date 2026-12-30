# Poltrona: desenho

O Psi Payments passa a se chamar **Poltrona**: o divã é de quem fala, a poltrona é de quem escuta.

## Intenção

Hoje o sistema controla só pagamentos. Quem atende por conta própria também precisa anotar a evolução de cada sessão, emitir recibo e ver a agenda, e tudo isso envolve dados sigilosos.

O projeto tem dois públicos:

- **Quem atende**, que vai usar no dia a dia, no computador e no celular.
- **Quem avalia o portfólio**, que precisa entender o valor em um clique, sem criar conta.

**Dá certo se** a pessoa trocar caderno e planilha pelo Poltrona sem medo de vazar ou perder o que escreveu.

## Metas

1. Nome e visual novos, conforme o mockup aprovado, com uma demonstração aberta.
2. Dados de pacientes e evoluções cifrados no navegador. Nem quem administra o sistema consegue ler.
3. Perfil profissional que define assinatura e texto do recibo: psicanálise, psicologia (com CRP ativo ou não) ou outra atuação.
4. Evolução por sessão, com data e texto formatado, separada dos pagamentos.
5. Recibo em PDF e DOCX, com dados do responsável quando o paciente é menor de idade.
6. Agenda simples com as próximas sessões.

## Fora do escopo

- Emitir pelo Receita Saúde. O Poltrona só copia os dados, e só para quem tem CRP ativo.
- Vários profissionais na mesma conta, área do paciente, teleconsulta e aviso por WhatsApp.
- Uso sem internet.
- Assistente de IA. Ele lia os relatórios no servidor, o que a criptografia impede. O código sai na etapa 3, com confirmação antes de apagar.

**O que faria o projeto falhar, mesmo funcionando:** perder uma evolução já escrita, prometer na tela uma proteção que não existe, ou ficar tão trabalhoso de abrir que a pessoa volte ao caderno.

## Abordagens consideradas

| Decisão | Escolhida | Descartadas |
| --- | --- | --- |
| Quem pode ler os dados | Cifrar no navegador, com chave que o servidor não tem | Cifrar no servidor (o dono do sistema leria tudo); só RLS (o banco guarda texto aberto) |
| Senha | Login e frase do cofre separados | Uma senha para os dois: mais cômodo, mas redefinir por e-mail apagaria o acesso aos dados sem a pessoa esperar |
| Esqueceu a frase | Chave dividida entre o aparelho e o servidor, que só entrega a parte dele com código por e-mail | Só o código por e-mail (o servidor teria a chave inteira); só o código impresso (rígido demais) |
| Demonstração | Repositórios que guardam os dados na memória do navegador | Conta pública compartilhada (um visitante estraga a do outro e fica no mesmo banco dos dados reais) |

## O cofre

### Chaves

Uma **chave de dados** aleatória (AES-GCM, 256 bits) é criada no navegador e cifra todo o conteúdo. Ela nunca sai do aparelho aberta. O servidor guarda só cópias embrulhadas:

| Cópia | Abre com | Como |
| --- | --- | --- |
| 1 | frase do cofre | Argon2id (64 MiB, 3 passagens) sobre a frase e um sal; os parâmetros ficam gravados para poder subir depois |
| 2 | código de recuperação impresso | HKDF sobre 128 bits aleatórios |
| 3, uma por aparelho | segredo do aparelho **e** parte do servidor | HKDF: o segredo é uma `CryptoKey` não exportável no IndexedDB, e a parte do servidor é o sal |

A frase é sugerida pelo sistema: cinco palavras sorteadas de uma lista de 2048. Quem preferir escreve a própria, com 16 caracteres ou mais. O tamanho importa porque quem tivesse uma cópia do banco poderia testar frases à vontade.

### Fluxos

- **Primeira vez:** cria a frase, mostra o código de recuperação para imprimir e só segue depois que a pessoa digita um trecho dele.
- **Dia a dia:** o login fica salvo; a pessoa digita a frase. A chave fica só na memória, então recarregar a página pede a frase de novo.
- **Tranca** após 15 minutos sem uso (ajustável), no botão, ao sair e em todas as abas. Antes de trancar, o texto em edição é salvo cifrado.
- **Esqueceu a frase:** pede o código por e-mail, o servidor libera a parte dele e a pessoa cria outra frase.
- **Aparelho novo:** digita a frase uma vez e o aparelho fica autorizado. A lista de aparelhos permite remover um celular perdido.
- **Esqueceu a senha do login:** redefine por e-mail, sem afetar o cofre. Hoje esse fluxo não existe e entra na etapa 2.

| O que se perdeu | Recupera com |
| --- | --- |
| Só a frase | código por e-mail, em um aparelho autorizado |
| O aparelho | a frase, no aparelho novo |
| A frase e todos os aparelhos | código impresso |
| A frase, os aparelhos e o impresso | não recupera |

### Regras no servidor

- A parte do servidor não pode ser lida pela tabela. Só sai por uma função que exige um código por e-mail validado nos últimos 10 minutos, conferido na claim `amr` do login.
- Trocar frase ou código guarda a versão anterior das cópias embrulhadas. Assim, alguém que invada só o login não consegue destruir o acesso aos dados.
- O próprio e-mail do código avisa que alguém pediu para abrir o cofre.

### O que é cifrado

Cada linha tem uma coluna `sealed` com versão, vetor e texto cifrado. A cifra é amarrada à tabela, à linha e à conta, para que o servidor não consiga trocar um conteúdo de lugar.

| Cifrado | Aberto, para o banco somar e filtrar |
| --- | --- |
| Paciente: nome, nascimento, CPF, e-mail, telefone, observações e responsável | Se está ativo, datas do registro |
| Evolução: todo o texto | Data, horário, presença e situação |
| Observações de cobranças e planos | Valor, vencimento, forma e situação |
| Perfil: nome, CPF ou CNPJ, atuação, CRP e texto do recibo | |

**Consequência para as telas:** com o nome cifrado, a lista de pacientes é carregada inteira e filtrada no navegador. É uma exceção à regra do AGENTS.md de filtrar no servidor, aceitável porque uma pessoa atende dezenas de pacientes, não milhares. Pagamentos continuam paginados no servidor: a busca por nome vira uma lista de ids.

### O que o cofre não resolve

- Quem controla o servidor ainda vê quantos pacientes existem, os horários e os valores, sem saber de quem são.
- Quem controla o site poderia entregar uma versão alterada dele. Reduzimos com CSP rígida, nenhum script de terceiros e dependências travadas.
- Um computador invadido, ou desbloqueado com o cofre aberto, expõe o que está na tela.
- O servidor pode devolver uma versão antiga de um registro sem ser notado.

Essa lista vai para o README. **Nenhuma tela promete criptografia antes de ela existir**: hoje o login já afirma "criptografia de ponta a ponta", o que é falso e sai na etapa 1.

### Dados que já existem

O banco ainda não tem dados importantes. Em vez de converter registros abertos em cifrados, a versão do cofre começa com o banco limpo e já sem as colunas de texto aberto. É menos código e não deixa cópia legível para trás. Apagar os registros de teste exige confirmação do dono na hora.

Se entrarem dados reais antes disso, a conversão volta ao plano: cifrar em lotes no navegador, podendo ser interrompida e retomada, e só depois remover as colunas antigas.

## Cópia de segurança

O plano gratuito do Supabase **não faz backup** e **pausa o projeto após 1 semana sem uso**, o que acontece em férias. Por isso, a etapa 2 inclui baixar uma cópia cifrada de tudo, que abre com a frase ou com o código impresso, e restaurá-la em uma conta vazia. O sistema lembra de baixar uma nova a cada 30 dias. Contra a pausa, uma rotina diária no GitHub consulta o banco.

Ninguém deve registrar evolução real antes de essa cópia funcionar.

## Poder sair do Supabase

O sistema precisa poder mudar para um servidor próprio sem ser reescrito. Isso já é quase verdade, e estas regras mantêm:

- **Banco:** só PostgreSQL comum, com a estrutura inteira em migrations. Hoje as quatro tabelas principais foram criadas pelo painel e não têm migration; a etapa 2 começa por isso.
- **Dados cifrados:** a cifra acontece no navegador e não usa nada do Supabase. O texto cifrado muda de banco sem ser aberto.
- **Telas:** nunca falam com o Supabase, só com os repositórios. A demonstração prova que eles podem ser trocados.
- **Login:** é o ponto mais preso. A conferência do código por e-mail fica em uma única função do banco, e a sessão, em um único provedor.

A cópia de segurança também serve de saída: contém tudo e abre fora do Supabase.

## As outras partes

**Perfil profissional.** Psicanálise não exige registro, mas aceita um. Psicologia pede o CRP e se ele está ativo; inativo, não aparece no recibo. Outra atuação tem título e registro livres. O nome do atendimento no recibo pode ser editado.

**Evolução.** Editor Tiptap, com título, negrito, itálico, lista e citação, guardado como JSON cifrado (nunca como HTML). Rascunho salvo sozinho. Evolução concluída pode ser corrigida, mas não apagada: a guarda mínima de 5 anos é regra para psicólogos e boa prática para os demais.

**Recibo.** Gerado no navegador, a partir de um pagamento registrado. Se a pessoa era menor de idade na data do pagamento, sai no nome do responsável. O texto segue o modelo do dono do projeto, com número em sequência, datas das sessões, cidade e logotipo.

**Agenda.** Semana com os dias da semana e horários de 1 hora, horário fixo semanal e situação da sessão: marcada, aconteceu, faltou ou desmarcada. Ao existir, a tela Hoje ganha a linha do tempo e a lista de evoluções que faltam.

**Celular.** Todas as telas funcionam a partir de 360 px. O site tem ícone para a tela inicial, sem modo offline.

## Etapas e versões

A etapa 1 foi ao ar na 0.2.0. As seguintes viram versões menores, cada uma com o próprio plano e aprovação. As versões se acumulam na `develop` e podem subir juntas para a `main`.

| Versão | Etapa | Entrega | Depende do dono |
| --- | --- | --- | --- |
| 0.3.0 | 2 | Tabelas principais em migration, senha esquecida, política de conteúdo, banco que não pausa | estrutura do banco real; e-mail próprio para valer no ar |
| 0.4.0 | 2 | Cofre: frase, código impresso, tranca, pacientes e observações cifrados | confirmar a limpeza dos registros de teste |
| 0.5.0 | 2 | Cópia de segurança: baixar e restaurar | nada |
| 0.6.0 | 5 | Agenda e tela Hoje com a linha do tempo | nada |
| 0.7.0 | 2 | Perfil profissional e responsável | nada |
| 0.8.0 | 3 | Evolução; remove o assistente de IA | confirmar a remoção |
| 0.9.0 | 4 | Recibo em PDF e DOCX | modelos sem dados reais |
| 0.10.0 | 2 | Aparelhos autorizados e frase recuperada com código por e-mail | e-mail próprio |
| 1.0.0 | | Revisão de segurança e liberação para dados reais | testar no dia a dia |

## A confirmar na etapa 2

- Se o login por código de e-mail aparece como `otp` na claim `amr`. A documentação lista o valor, mas não liga um ao outro. Um teste no projeto real decide; se não for assim, a função confere de outra forma.
- O tempo do Argon2id em um celular comum, com meta de até 2 segundos.
- O envio usa um e-mail próprio por SMTP. O embutido do Supabase manda 2 mensagens por hora e só para a equipe do projeto.

## Fontes

- [Claims do login no Supabase](https://supabase.com/docs/guides/auth/jwt-fields), [código por e-mail](https://supabase.com/docs/guides/auth/auth-email-passwordless), [SMTP](https://supabase.com/docs/guides/auth/auth-smtp) e [planos](https://supabase.com/pricing)
- [Receita Saúde: perguntas e respostas](https://www.gov.br/receitafederal/pt-br/assuntos/orientacao-tributaria/auditoria-fiscal/conformidade/perguntas-e-respostas-receita-saude)
- [Resolução CFP 001/2009](https://www.legisweb.com.br/legislacao/?id=112145)
