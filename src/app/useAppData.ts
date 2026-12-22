import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import type { BootstrapPayload } from "../shared/contracts";
import { errorText, translations } from "../shared/i18n";
import { rememberAppearance } from "../shared/lib/appearance";
import { createBatcher } from "../shared/lib/batch";
import { api, isDesktop } from "../shared/tauri/client";
import { recordingNotifications } from "./recordingNotifications";

/** One engine check emits several events per source; they share one reload. */
const engineEventWindow = 250;

export function useAppData() {
  const [payload, setPayload] = useState<BootstrapPayload | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const payloadRef = useRef<BootstrapPayload | null>(null);
  const lastRequest = useRef(0);
  const lastApplied = useRef(0);

  const apply = useCallback((next: BootstrapPayload) => {
    const previous = payloadRef.current;
    payloadRef.current = next;
    setPayload(next);
    setFailure(null);
    rememberAppearance(next.settings);
    if (!isDesktop || !previous || !next.settings.notificationsEnabled) return;
    const messages = recordingNotifications(previous, next, translations[next.settings.locale]);
    for (const message of messages)
      void api.notify("Live Downloader", message).catch(() => undefined);
  }, []);

  const refresh = useCallback(async () => {
    if (!isDesktop) return;
    const request = ++lastRequest.current;
    const next = await api.bootstrap();
    // Reloads can finish out of order; never replace newer data with older.
    if (request < lastApplied.current) return;
    lastApplied.current = request;
    apply(next);
  }, [apply]);

  const load = useCallback(async () => {
    setFailure(null);
    try {
      if (isDesktop) await refresh();
      else apply((await import("../mocks/demoPayload")).demoPayload);
    } catch (reason) {
      setFailure(reason ?? "Unknown error");
    }
  }, [apply, refresh]);

  useEffect(() => {
    void load();
    if (!isDesktop) return;
    let disposed = false;
    let unlisten: (() => void) | undefined;
    const batcher = createBatcher(async () => {
      try {
        await refresh();
      } catch (reason) {
        const current = payloadRef.current;
        if (current)
          toast.error(errorText(reason, translations[current.settings.locale]), {
            toastId: "refresh-failed",
            autoClose: false,
            closeOnClick: false,
          });
      }
    }, engineEventWindow);
    void api.listenEngine(batcher.schedule).then((dispose) => {
      if (disposed) dispose();
      else unlisten = dispose;
    });
    return () => {
      disposed = true;
      batcher.cancel();
      unlisten?.();
    };
  }, [load, refresh]);

  /** Changes the sample data shown when the UI runs in a browser. */
  const updatePreview = useCallback(
    (change: (current: BootstrapPayload) => BootstrapPayload) => {
      if (payloadRef.current) apply(change(payloadRef.current));
    },
    [apply],
  );

  return { payload, failure, load, refresh, updatePreview };
}
