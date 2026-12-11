"use client";
// Fronteira de erro da página (QA-01.11). Dono: líder.
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="text-2xl font-semibold">Não foi possível carregar o dashboard</h1>
      <p className="mt-2 text-secondary">{error.message || "Erro inesperado ao ler os dados."}</p>
      <button onClick={reset} className="mt-6 rounded-lg border border-line bg-surface px-4 py-2 text-sm hover:bg-surface-2">
        Tentar novamente
      </button>
    </main>
  );
}
