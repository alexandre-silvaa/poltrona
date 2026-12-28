import type { ReactNode } from "react";
import { BrandMark } from "@/shared/components/brand/brand-mark";
import { config } from "@/shared/config/config";

interface AuthShellProps {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}

/** Moldura das telas de entrada: marca de um lado, formulário do outro. */
export function AuthShell({ title, description, children, footer }: AuthShellProps) {
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <div className="flex flex-col justify-between gap-10 bg-sidebar px-5 py-5 text-sidebar-foreground sm:px-8 lg:w-1/2 lg:p-14 xl:p-18">
        <div className="flex items-center gap-2.5 text-xl font-bold lg:text-2xl">
          <BrandMark className="size-8 lg:size-10" />
          {config.appName}
        </div>
        <p className="hidden max-w-[15ch] text-5xl leading-[1.08] font-bold tracking-tight lg:block xl:text-6xl">
          O divã é de quem fala. A poltrona é de quem escuta.
        </p>
        <p className="hidden max-w-[46ch] text-lg lg:block">
          Pacientes e pagamentos em um lugar só, para quem atende por conta própria.
        </p>
      </div>

      <main className="flex flex-1 flex-col px-5 py-8 sm:px-8 lg:justify-center lg:p-14 xl:p-18">
        <div className="mx-auto w-full max-w-md space-y-6 lg:mx-0">
          <div>
            <h1 className="text-3xl leading-tight font-bold tracking-tight">{title}</h1>
            <p className="mt-2 text-base text-muted-foreground">{description}</p>
          </div>
          {children}
          {footer && <div className="border-t border-border pt-6">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
