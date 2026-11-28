"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ApiEnvelope } from "@/lib/types";

export interface ApiState<T> {
  env: ApiEnvelope<T> | null;
  data: T | null;
  loading: boolean;
  /** Last time the client successfully fetched this endpoint. */
  fetchedAt: number | null;
  /** True when the latest refresh failed and older data is shown. */
  failed: boolean;
  refresh: () => void;
}

/**
 * Fetches an API envelope and refreshes it periodically. Polling pauses while
 * the tab is hidden and resumes immediately when it becomes visible.
 * On a failed refresh the last good data stays on screen, flagged as failed.
 */
export function useApi<T>(url: string | null, intervalMs = 30_000): ApiState<T> {
  const [env, setEnv] = useState<ApiEnvelope<T> | null>(null);
  const [loading, setLoading] = useState(!!url);
  const [fetchedAt, setFetchedAt] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const urlRef = useRef(url);
  urlRef.current = url;

  const load = useCallback(async () => {
    const u = urlRef.current;
    if (!u) return;
    try {
      const res = await fetch(u, { cache: "no-store" });
      const body = (await res.json()) as ApiEnvelope<T>;
      if (urlRef.current !== u) return;
      if (body.status === "unavailable" || body.status === "error") {
        setFailed(true);
        setEnv((prev) => (prev?.data ? prev : body));
      } else {
        setEnv(body);
        setFailed(false);
        setFetchedAt(Date.now());
      }
    } catch {
      if (urlRef.current === u) setFailed(true);
    } finally {
      if (urlRef.current === u) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!url) {
      setEnv(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setEnv(null);
    load();
    if (!intervalMs) return;
    let timer = window.setInterval(load, intervalMs);
    const onVis = () => {
      window.clearInterval(timer);
      if (!document.hidden) {
        load();
        timer = window.setInterval(load, intervalMs);
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [url, intervalMs, load]);

  return { env, data: env?.data ?? null, loading, fetchedAt, failed, refresh: load };
}
