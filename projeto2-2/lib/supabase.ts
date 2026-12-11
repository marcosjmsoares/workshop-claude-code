import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Cliente Supabase SOMENTE no servidor. Dono: líder.
// Usa a chave PÚBLICA (SUPABASE_KEY), que respeita RLS. Nunca usar service role aqui.
// As variáveis vêm do .env existente na raiz (carregado pelo Next.js).

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (client) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_KEY;
  if (!url || !key) {
    throw new Error("SUPABASE_URL / SUPABASE_KEY ausentes no .env");
  }
  client = createClient(url, key, { auth: { persistSession: false } });
  return client;
}

const PAGE = 1000;

/**
 * Lê a tabela inteira paginando, com ordenação estável.
 * Usa count exato e avança pelo nº de linhas REALMENTE retornadas, então não trunca
 * silenciosamente se o max-rows do PostgREST for menor que PAGE (QA-01.05).
 */
export async function fetchAll<T>(table: string, columns: string, orderBy: string): Promise<T[]> {
  const sb = getSupabase();
  const rows: T[] = [];
  let total: number | null = null;
  while (total === null || rows.length < total) {
    const { data, error, count } = await sb
      .from(table)
      .select(columns, { count: "exact" })
      .order(orderBy, { ascending: true })
      .range(rows.length, rows.length + PAGE - 1);
    if (error) throw new Error(`Supabase [${table}]: ${error.message}`);
    if (total === null) total = count ?? 0;
    if (!data || data.length === 0) break;
    rows.push(...(data as T[]));
  }
  if (total !== null && rows.length !== total) {
    throw new Error(`Supabase [${table}]: leitura incompleta (${rows.length}/${total} linhas)`);
  }
  return rows;
}
