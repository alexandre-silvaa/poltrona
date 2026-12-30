import { useState, type ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";
import { Label } from "@/shared/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/shared/components/ui/native-select";
import { isDemo } from "@/shared/demo/demo-mode";
import { DownloadBackupDialog } from "@/features/backup/components/download-backup-dialog";
import { RestoreBackupDialog } from "@/features/backup/components/restore-backup-dialog";
import { useLastBackup } from "@/features/backup/hooks/use-backup-status";
import { formatFullDay } from "@/shared/utils/date";
import { ChangePassphraseDialog } from "../components/change-passphrase-dialog";
import { DeviceList } from "../components/device-list";
import { NewRecoveryCodeDialog } from "../components/new-recovery-code-dialog";
import { getIdleMinutes, IDLE_MINUTES_OPTIONS, setIdleMinutes } from "../lib/idle-minutes";

export function VaultSettingsPage() {
  const [dialog, setDialog] = useState<"passphrase" | "code" | "download" | "restore" | null>(null);
  const [minutes, setMinutes] = useState(getIdleMinutes);
  const close = () => setDialog(null);

  if (isDemo) return <Navigate to="/" replace />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl leading-tight font-bold tracking-tight">Cofre</h1>
        <p className="mt-1 max-w-[70ch] text-base text-muted-foreground">
          Os dados pessoais e as observações dos pacientes e o seu perfil são cifrados neste aparelho
          com a sua frase. Não são cifrados: valores, datas e situação das cobranças, e dia, hora e
          situação das sessões.
        </p>
      </div>

      <Card className="gap-0 py-0">
        <Section
          title="Trancar sozinho"
          description="Vale para este navegador. Em um computador que outras pessoas usam, escolha menos tempo."
        >
          <Label htmlFor="idle-minutes" className="sr-only">
            Tempo sem uso até trancar
          </Label>
          <NativeSelect
            id="idle-minutes"
            value={minutes}
            onChange={(event) => {
              const value = Number(event.target.value);
              setIdleMinutes(value);
              setMinutes(value);
            }}
          >
            {IDLE_MINUTES_OPTIONS.map((option) => (
              <NativeSelectOption key={option} value={option}>
                {option === 60 ? "Depois de 1 hora sem uso" : `Depois de ${option} minutos sem uso`}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Section>

        <Section title="Frase" description="Digitada toda vez que você abre a Poltrona.">
          <Button variant="outline" onClick={() => setDialog("passphrase")}>
            Trocar a frase
          </Button>
        </Section>

        <Section
          title="Código de recuperação"
          description="Abre o cofre se você esquecer a frase. Se perdeu o seu, crie outro agora."
        >
          <Button variant="outline" onClick={() => setDialog("code")}>
            Criar outro código
          </Button>
        </Section>

        <Section
          title="Aparelhos autorizados"
          description="Neles, quem esqueceu a frase cria outra com um código por e-mail. Perdeu um celular? Remova-o e troque a senha da conta, que o desconecta."
        >
          <DeviceList />
        </Section>

        <Section title="Cópia de segurança" description={<LastBackup />}>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setDialog("download")}>
              Baixar cópia
            </Button>
            <Button variant="outline" onClick={() => setDialog("restore")}>
              Abrir uma cópia
            </Button>
          </div>
        </Section>
      </Card>

      <ChangePassphraseDialog open={dialog === "passphrase"} onClose={close} />
      <NewRecoveryCodeDialog open={dialog === "code"} onClose={close} />
      <DownloadBackupDialog open={dialog === "download"} onClose={close} />
      <RestoreBackupDialog open={dialog === "restore"} onClose={close} />
    </div>
  );
}

function LastBackup() {
  const { data } = useLastBackup();
  const last =
    data === undefined
      ? ""
      : data === null
        ? " Você ainda não baixou nenhuma."
        : ` A última foi baixada em ${formatFullDay(new Date(data))}.`;
  return <>Um arquivo cifrado com tudo o que está na conta.{last}</>;
}

interface SectionProps {
  title: string;
  description: ReactNode;
  children: ReactNode;
}

function Section({ title, description, children }: SectionProps) {
  return (
    <section className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-border px-5 py-5 last:border-b-0 sm:px-6">
      <div className="max-w-[60ch]">
        <h2 className="text-lg font-bold tracking-tight">{title}</h2>
        <p className="text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  );
}
