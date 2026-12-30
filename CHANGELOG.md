# Versões

O que mudou em cada versão, da mais nova para a mais antiga. A numeração segue o [versionamento semântico](https://semver.org/lang/pt-BR/). A `1.0.0` é a primeira para dados reais de pacientes.

## 1.1.0 (30/12/2026)

### Novo

- **Anamnese:** texto formatado na aba Cadastro do paciente, para os dados iniciais. Dá para colar de outro formulário. É cifrada no cofre e entra na cópia de segurança.
- **Excluir sessão:** na janela da sessão. No horário fixo, só aquele dia sai. Sessão com evolução não pode ser excluída, e a tela explica.
- **Aviso de versão nova:** a aba aberta desde antes de uma atualização mostra "Saiu uma versão nova da Poltrona" e um botão para recarregar, no lugar de um erro em inglês.

### Mudou

- Desmarcar sessão, inativar paciente, remover aparelho, reabrir cobrança e descartar correção agora pedem confirmação.
- Ao colar no editor, os títulos são mantidos e as células de tabela não grudam.

### Atenção ao atualizar

- Aplique a migration `20261231100000_anamnesis_and_session_removal.sql` **antes** de publicar o site.
- A cópia de segurança passa à versão 5. As antigas continuam abrindo; as novas não abrem em um site anterior à 1.1.0.

## 1.0.0 (30/12/2026)

Primeira versão para dados reais de pacientes, depois de uma revisão de segurança do banco, do login, do cofre e da publicação. Siga "Antes de usar com pacientes de verdade" no README.

### Segurança

- Trocar o e-mail da conta desfaz a autorização dos aparelhos. Antes, quem pegasse um aparelho com a conta conectada poderia trocar o e-mail e receber o código no próprio.
- As tabelas mais antigas só liberam o que o aplicativo usa, e nada para quem não entrou. O RLS já impedia o acesso; agora são duas barreiras.
- Plano, situação e forma de pagamento só aceitam valores conhecidos: um erro no código não grava texto livre neles.
- A página não pode ser alcançada por outro site aberto a partir dela.

### Novo

- `supabase/checks/security.sql`: confere o banco publicado, sem alterar nada, e diz o que está errado.

### Corrigido

- Sair da conta sem internet e com o login vencido deixava a sessão no navegador. Agora sai sempre.
- A tela que cria a frase orienta a recusar quando o navegador oferecer para salvá-la.
- Saiu uma dependência que não era usada.

### Atenção ao atualizar

- Aplique a migration `20261230230000_security_review.sql` **antes** de publicar o site.
- Aparelhos autorizados na 0.10.0 precisam ser autorizados de novo, com a frase.

## 0.10.0 (30/12/2026)

### Novo

- **Aparelhos autorizados:** ao abrir o cofre com a frase, dá para autorizar o aparelho. A opção vem marcada e pode ser recusada.
- **Esqueci a frase:** em um aparelho autorizado, a pessoa recebe um código por e-mail e cria outra frase, sem o código impresso.
- A página Cofre lista os aparelhos e remove o que se perdeu.

### Segurança

- Cada aparelho tem uma cópia própria da chave, que só abre com um segredo que não sai dele e uma parte guardada no servidor. O servidor só a entrega depois de um código por e-mail nos últimos 10 minutos.

### Atenção ao atualizar

- Aplique a migration `20261230220000_vault_devices.sql` **antes** de publicar o site.
- Cole `supabase/templates/magic_link.html` no modelo de link mágico do Supabase, com o assunto "Código para abrir o cofre da Poltrona".

## 0.9.0 (30/12/2026)

### Novo

- **Recibo em PDF e em Word**, a partir de uma cobrança paga, com prévia antes de baixar. Traz valor por extenso, forma de pagamento e datas das sessões.
- As sessões pagas já vêm marcadas e podem ser trocadas. O texto do atendimento também.
- O número é sugerido em sequência, pode ser alterado e não se repete. Emitir de novo mantém o mesmo.
- Se o paciente era menor de idade no dia do pagamento, o recibo sai no nome do responsável.
- O perfil ganhou registro profissional para psicanálise, cidade e logotipo.
- Psicologia com CRP ativo: aviso de que a Receita Federal exige o Receita Saúde, com um botão que copia os dados que ele pede.

### Privacidade

- O recibo é feito no navegador e não é enviado a lugar nenhum. O número, a cidade e o logotipo ficam cifrados.
- O arquivo baixado sai sem cifra, com nome e CPF. O nome do arquivo não traz o do paciente.

### Atenção ao atualizar

- Não tem migration.

## 0.8.0 (30/12/2026)

### Novo

- **Evolução das sessões:** editor com título, negrito, itálico, listas e citação, aberto pela sessão ou pela aba "Evoluções" do paciente.
- O rascunho é salvo sozinho. Sem internet, com a aba fechada ou com o cofre trancado no meio da frase, o texto continua guardado e cifrado neste aparelho.
- Evolução concluída pode ser corrigida, e cada correção guarda o texto anterior.
- Quando a mesma evolução muda em dois lugares, a tela avisa e junta os dois textos.
- A tela Hoje lista as evoluções que faltam escrever, dos últimos 14 dias, e as que ainda não chegaram ao servidor.

### Mudou

- A cópia de segurança leva as evoluções e as versões anteriores. As cópias antigas continuam abrindo; as novas não abrem na 0.7.0.
- Falha de conexão tem mensagem em português.

### Removido

- O assistente de IA, que nunca foi ao ar. Ele leria os dados no servidor, o que o cofre impede.

### Privacidade

- O texto da evolução é cifrado no navegador. O servidor sabe quais sessões têm evolução, se foi concluída, quando foi salva e o tamanho aproximado.
- O corretor ortográfico do navegador fica desligado em todas as telas, porque alguns mandam o texto digitado para fora.

### Atenção ao atualizar

- Exige a migration `20261230180000_session_notes.sql`, aplicada **antes** de publicar o site e depois da `20261230140000_professional_profile.sql`. O site da 0.7.0 continua funcionando com ela.

## 0.7.0 (29/12/2026)

### Novo

- **Perfil profissional:** nome, CPF ou CNPJ, atuação, registro e nome do atendimento, com prévia da assinatura. É o que os recibos vão usar.
- O CNPJ com letras, emitido desde julho de 2026, é aceito.
- Nascimento e CPF do paciente, com a idade no cadastro.
- Nome e CPF do responsável quando o paciente tem menos de 18 anos. Continuam guardados depois.

### Mudou

- A cópia de segurança leva o perfil e os dados novos. As cópias das versões anteriores continuam abrindo; as novas não abrem na 0.6.0.

### Privacidade

- Tudo o que entrou nesta versão é cifrado no navegador. O servidor só sabe se o perfil existe.

### Atenção ao atualizar

- Exige a migration `20261230140000_professional_profile.sql`, aplicada **antes** de publicar o site. O site da 0.6.0 continua funcionando com ela.

## 0.6.0 (29/12/2026)

### Novo

- **Agenda:** a semana em colunas no computador e um dia por vez no celular, com sessões de 1 hora.
- Horário fixo semanal, que pode mudar ou terminar a partir de um dia sem alterar o que já passou.
- Sessão avulsa, remarcação de uma só ou de todas as próximas, e aviso quando a hora já está ocupada.
- Situação da sessão: marcada, aconteceu, faltou ou desmarcada.
- A tela Hoje mostra as sessões do dia e confirma cada uma com um toque.
- Aba "Sessões" na página do paciente, com os horários fixos e as próximas quatro semanas.

### Mudou

- Inativar um paciente encerra os horários fixos dele.
- A cópia de segurança leva a agenda. As cópias da 0.5.0 continuam abrindo; as novas não abrem na 0.5.0.

### Privacidade

- Dia, hora e situação das sessões ficam legíveis no banco, como já acontece com as cobranças. O nome continua cifrado.

### Atenção ao atualizar

- Exige a migration `20261230100000_schedule.sql`, aplicada **antes** de publicar o site. O site da 0.5.0 continua funcionando com ela.

## 0.5.0 (29/12/2026)

### Novo

- **Cópia de segurança:** baixa um arquivo cifrado com pacientes, planos, cobranças e observações. Abre com a frase ou o código do dia, mesmo sem o servidor.
- Conferir uma cópia mostra a data e os totais, sem mudar nada na conta.
- Restaurar em uma conta sem pacientes, tudo ou nada.
- A tela Hoje avisa quando a última cópia tem mais de 30 dias.

### Corrigido

- Erros nas janelas do cofre não aparecem mais em dobro.

### Atenção ao atualizar

- Exige a migration `20261229180000_backup.sql`. Ela só acrescenta: pode ser aplicada antes de publicar o site.

## 0.4.0 (29/12/2026)

### Novo

- **Cofre:** nome, contato e observações passam a ser cifrados no navegador, com uma frase que só a pessoa conhece. O banco guarda conteúdo que nem quem administra consegue ler.
- Código de recuperação para imprimir, que abre o cofre se a frase for esquecida.
- Tranca por botão, ao sair, em todas as abas e depois de um tempo sem uso.
- A busca encontra nomes com ou sem acento.

### Segurança

- O banco recusa nome, contato ou observação que chegue sem cifrar.
- As cópias da chave não podem ser alteradas nem apagadas, nem por quem tiver o login.
- A conta que recebe a frase roda isolada, sem acesso à rede.

### Mudou

- O e-mail com o código para trocar a senha ganhou a identidade da Poltrona. Exige colar o modelo de novo no painel do Supabase.
- O navegador não guarda nem sugere mais os dados digitados no cadastro de pacientes.

### Atenção ao atualizar

- Exige a migration `20261229120000_vault.sql`, aplicada junto com a publicação do site: a versão antiga não funciona com o banco novo, nem o contrário.
- A migration não converte dados antigos. Se houver pacientes gravados em texto aberto, ela para sem mudar nada.

## 0.3.0 (28/12/2026)

### Novo

- "Esqueci minha senha": um código por e-mail permite criar outra senha e desconecta os outros aparelhos. Depende de um SMTP configurado no Supabase.
- As tabelas principais nascem das migrations. Dá para criar o banco do zero sem usar o painel.
- Rotina diária que evita a pausa do banco no plano gratuito.

### Segurança

- A página só carrega arquivos próprios e só envia dados para o Supabase do projeto.
- O site não pode ser aberto dentro de outro, e não informa a outros sites de onde a pessoa veio.

## 0.2.1 (28/12/2026)

### Segurança

- Remove regras de acesso antigas, criadas pelo painel do Supabase, que anulavam a conferência de plano e de paciente ao gravar cobranças.

## 0.2.0 (28/12/2026)

O Psi Payments passa a se chamar **Poltrona**.

### Novo

- Demonstração em `/demo`: o sistema inteiro com pacientes inventados, sem criar conta.
- Tela Hoje, com o que entrou no mês, o que está em aberto, o que está em atraso e os próximos vencimentos.
- Página do paciente em abas: Pagamentos e Cadastro.
- Identidade própria nos temas claro e escuro, e telas ajustadas para celular e tablet.

### Segurança

- Sair ou trocar de conta apaga da memória os dados da conta anterior. Antes, quem entrasse em seguida na mesma aba podia vê-los.
- Uma cobrança não pode mais usar o plano de outra conta. Exige a migration `20261228120000_payment_plan_ownership.sql`.
- Login e cadastro não prometem mais uma criptografia de ponta a ponta que ainda não existe.
- Dependências atualizadas: de 32 falhas conhecidas para nenhuma.

### Mudou

- "Dar baixa" e "Marcar como pago" agora são "Registrar pagamento".
- "Inativar" fica na aba Cadastro do paciente.
- O cadastro de conta mostra a regra real da senha.

### Bastidores

- Testes das regras do banco com as migrations reais, sem Docker, e CI em cada PR.

## 0.1.0 (28/12/2026)

Primeira versão marcada, ainda como Psi Payments: cadastro de pacientes com plano de cobrança, geração das cobranças do mês, registro de pagamentos e painel com os totais.
