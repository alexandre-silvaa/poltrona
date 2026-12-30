import type { AuthError, PostgrestError } from "@supabase/supabase-js";

/**
 * Mapeamento de códigos de erro estáveis do Supabase / Postgres para PT-BR.
 */
const SUPABASE_ERROR_MESSAGES: Record<string, string> = {
  // Auth Errors (Supabase GoTrue Auth codes)
  invalid_credentials: "E-mail ou senha incorretos.",
  email_not_confirmed: "Por favor, confirme seu e-mail antes de entrar.",
  user_already_exists: "Este e-mail já está cadastrado.",
  user_not_found: "Usuário não encontrado.",
  weak_password: "A senha é muito fraca. Tente uma senha mais segura.",
  same_password: "A senha nova precisa ser diferente da atual.",
  otp_expired: "O código está errado ou venceu. Confira ou peça outro.",
  over_email_send_rate_limit:
    "Muitos e-mails em pouco tempo. Aguarde alguns minutos e peça de novo.",
  email_address_not_authorized: "Não foi possível enviar o e-mail para este endereço.",
  over_request_rate_limit: "Muitas tentativas. Aguarde alguns instantes.",
  signup_disabled:
    "O cadastro de novos usuários está temporariamente desativado.",
  bad_jwt: "Sua sessão expirou. Faça login novamente.",
  token_expired: "O link de confirmação expirou.",

  // Cofre (VaultError)
  vault_locked: "O cofre está trancado. Abra com a sua frase.",
  vault_unreadable: "Este conteúdo não abre com a chave do seu cofre.",
  vault_wrong_secret: "Não abriu. Confira se digitou tudo certo.",
  vault_device_removed:
    "Este aparelho não está mais autorizado. Volte e use o código de recuperação.",

  // Cópia de segurança (BackupError)
  backup_not_a_copy: "Este arquivo não é uma cópia da Poltrona.",
  backup_newer_version:
    "Esta cópia foi feita por uma versão mais nova. Recarregue a página e tente de novo.",
  backup_damaged: "Este arquivo está danificado. Use outra cópia.",
  backup_changed_while_reading: "Algo mudou durante a leitura. Tente de novo.",

  // Evolução (NoteChangedError)
  note_changed: "O texto mudou em outra aba ou aparelho.",

  // Parte do site que não chegou (PartNotLoadedError)
  new_version: "Saiu uma versão nova da Poltrona. Recarregue a página para continuar.",
  offline: "Não deu para carregar esta parte. Confira a conexão e recarregue a página.",

  // Postgres Database Errors (Postgrest codes)
  "23505": "Este registro já existe.", // unique_violation
  "54000": "O limite de trocas foi atingido. Fale com quem cuida do sistema.", // versões em vault_keys
  "55000": "Só dá para restaurar em uma conta sem pacientes.", // restore_backup
  PL001: "Este horário fixo já mudou. Recarregue a página e confira.", // change_weekly_slot
  PL002: "O código venceu. Peça outro.", // release_vault_device
  PL003: "Já são 20 aparelhos autorizados. Remova um na página Cofre.", // vault_devices
  PL004: "Esta sessão tem evolução e não pode ser excluída.", // appointments
  "23503": "Registro dependente não encontrado.", // foreign_key_violation
  "42501": "Você não tem permissão para realizar esta ação.", // RLS / permission_denied
  PGRST116: "Nenhum resultado encontrado.", // 0 rows returned
};

/**
 * Extrai uma mensagem amigável e segura a partir de erros do Supabase/Postgrest ou erros genéricos.
 */
export function getErrorMessage(
  error: unknown,
  fallback = "Erro ao realizar a operação. Tente novamente.",
): string {
  if (!error) {
    return fallback;
  }

  const err = error as (AuthError | PostgrestError | Error) & {
    code?: string;
    message?: string;
  };

  if (err.code && SUPABASE_ERROR_MESSAGES[err.code]) {
    return SUPABASE_ERROR_MESSAGES[err.code];
  }

  // O navegador só diz isto, em inglês, quando o servidor não responde.
  if (/failed to fetch|networkerror|load failed/i.test(err.message ?? "")) {
    return "Não deu para chegar ao servidor. Confira a conexão e tente de novo.";
  }

  // Fallback seguro evitando expor detalhes sensíveis da base de dados
  if (
    err.message &&
    !err.message.includes("database") &&
    !err.message.includes("relation")
  ) {
    return err.message;
  }

  return fallback;
}
