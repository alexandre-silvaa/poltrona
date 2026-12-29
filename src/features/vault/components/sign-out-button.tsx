import { useAuth } from "@/app/providers/auth.provider";
import { Button } from "@/shared/components/ui/button";

export function SignOutButton() {
  const { user, signOut } = useAuth();

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-muted-foreground">
      <span className="min-w-0 truncate">{user?.email}</span>
      <Button variant="ghost" className="h-11" onClick={() => signOut()}>
        Sair da conta
      </Button>
    </div>
  );
}
