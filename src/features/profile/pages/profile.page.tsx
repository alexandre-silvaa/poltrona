import { RotateCw } from "lucide-react";
import { useAuth } from "@/app/providers/auth.provider";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { isDemo } from "@/shared/demo/demo-mode";
import { ProfileForm } from "../components/profile-form";
import { useProfile } from "../hooks/use-profile";

export function ProfilePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl leading-tight font-bold tracking-tight">Perfil</h1>
        <p className="mt-1 max-w-[70ch] text-base text-muted-foreground">
          É o que vai assinar os recibos, que chegam em uma próxima versão.
          {!isDemo && " Tudo aqui é cifrado com a sua frase."}
        </p>
      </div>
      <ProfileContent />
    </div>
  );
}

function ProfileContent() {
  const { user } = useAuth();
  const { data, isLoading, error, refetch } = useProfile();

  if (isLoading) return <Skeleton className="h-96" aria-label="Carregando perfil" />;

  if (error || data === undefined) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-base">Não foi possível carregar o perfil.</p>
        <Button variant="outline" onClick={() => refetch()}>
          <RotateCw className="size-3.5" />
          Tentar novamente
        </Button>
      </div>
    );
  }

  if (data && !data.content) {
    return (
      <p role="alert" className="max-w-[70ch] rounded-md border border-danger/40 p-4 text-base">
        O seu perfil não abre com a chave do cofre. Ele pode ter sido alterado fora da Poltrona. A
        edição está bloqueada para não apagar o que está guardado.
      </p>
    );
  }

  const name: unknown = user?.user_metadata?.name;
  return <ProfileForm profile={data?.content ?? null} accountName={typeof name === "string" ? name : ""} />;
}
