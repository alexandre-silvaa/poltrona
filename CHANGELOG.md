# Versões

O que mudou em cada versão, da mais nova para a mais antiga. A numeração segue o [versionamento semântico](https://semver.org/lang/pt-BR/). A `1.0.0` sai quando o Poltrona estiver pronto para dados reais de pacientes, com o cofre cifrado e a cópia de segurança.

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
