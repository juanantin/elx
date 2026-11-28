import "server-only";
import { config } from "@/config/site";
import { FileStore } from "./file";
import { SupabaseStore } from "./supabase";
import type { Store } from "./types";

let store: Store | null = null;

/** Supabase when configured, otherwise a local JSON file under `.data/`. */
export function getStore(): Store {
  if (store) return store;
  const { url, serviceRoleKey } = config.supabase;
  // On Vercel only /tmp is writable; it lives as long as the function instance.
  store = url && serviceRoleKey ? new SupabaseStore(url, serviceRoleKey) : new FileStore(process.env.VERCEL ? "/tmp/elx-index" : undefined);
  return store;
}

export type { Store } from "./types";
