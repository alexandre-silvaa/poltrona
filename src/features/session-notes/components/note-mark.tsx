/** Marca de uma evolução que ainda pede algo. */
export function NoteMark({ children }: { children: string }) {
  return (
    <span className="rounded-md bg-highlight px-2 py-0.5 font-semibold text-highlight-foreground">
      {children}
    </span>
  );
}
