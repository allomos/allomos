// Desktop-only top banners (Task-A07-12, Task-A07-16, Task-A04-husky259):
// `AlmOffer` and `UpdateOffer` depend solely on `UpdatesMessenger`, decoupled from `App.tsx`.

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { almDismissFor, almOffer } from "./almOfferFlow";
import { useI18n } from "./i18n";
import type { UpdatesMessenger } from "./messengerPorts";
import type { AlmStatus, UpdateStatus } from "./types";
import { UPDATE_LOOK_MS, updateMenuItem, updateNote } from "./updateFlow";

/** A message above the task list, with a button that clears it (owner, 2026-10-10). */
export function Banner({ kind, onClose, children }: { kind: "ok" | "error"; onClose: () => void; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className={`banner ${kind}`} role={kind === "error" ? "alert" : "status"}>
      <span>{children}</span>
      <button type="button" className="banner-close" aria-label={t("banner.close")} title={t("banner.close")} onClick={onClose}>
        ×
      </button>
    </div>
  );
}

/** The offers show in the tab in front, so they start again when another tab comes forward: what
 * × hid stays hidden in this window (Task-A01-marble320). */
let almHidden = false;
let updateHidden: string | null = null;

/** **Install the alm command** (Task-A07-12, A07-14): in a built app (Mac or Windows) whose own `alm`
 * is not the one Terminal finds. Asked once when the window opens. */
export function AlmOffer({ messenger, onError }: { messenger: UpdatesMessenger; onError: (e: unknown) => void }) {
  const { t } = useI18n();
  const [status, setStatus] = useState<AlmStatus | null>(null);
  const [hidden, setHiddenNow] = useState(almHidden);
  const setHidden = (h: boolean) => {
    almHidden = h;
    setHiddenNow(h);
  };
  const [busy, setBusy] = useState(false);
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    let live = true;
    messenger
      .almCommandStatus()
      .then((s) => live && setStatus(s))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [messenger]);
  if (installed) {
    return (
      <Banner kind="ok" onClose={() => setInstalled(false)}>
        {t("alm.installed")}
      </Banner>
    );
  }
  const offer = almOffer(status);
  if (hidden || !offer) return null;
  const install = () => {
    setBusy(true);
    messenger
      .installAlmCommand()
      .then((r) => {
        if (r.cancelled) return;
        setStatus(r.status);
        setInstalled(true);
      })
      .catch(onError)
      .finally(() => setBusy(false));
  };
  const dismiss = () => {
    void messenger.dismissAlmOffer(almDismissFor(status)).catch(() => undefined);
    setHidden(true);
  };
  return (
    <div className="banner update" role="status">
      <span>
        {offer.lines.map((l) => t(l.key, l.params)).join(" ")}
        {offer.paths.map((l) => (
          <span key={l.key} className="alm-path">
            {t(l.key, l.params)}
          </span>
        ))}
      </span>
      <button type="button" className="primary" onClick={install} disabled={busy}>
        {t(offer.button)}
      </button>
      <button type="button" onClick={dismiss} disabled={busy} title={t("alm.dismiss_hint")}>
        {t("alm.dismiss")}
      </button>
      <button type="button" className="banner-close" aria-label={t("banner.close")} title={t("banner.close")} onClick={() => setHidden(true)}>
        ×
      </button>
    </div>
  );
}

/** **A newer Allomos is available** (Task-A07-16). The app asks GitHub at start and then once a
 * day; Check for Updates… asks now and always answers. */
export function UpdateOffer({ messenger, onError }: { messenger: UpdatesMessenger; onError: (e: unknown) => void }) {
  const { t } = useI18n();
  const [status, setStatus] = useState<UpdateStatus | null>(null);
  const [asked, setAsked] = useState(false);
  // How much of the installer is downloaded, in percent, while it downloads (A07-fact210).
  const [percent, setPercent] = useState<number | null>(null);
  const [hidden, setHiddenNow] = useState<string | null>(updateHidden);
  const setHidden = (h: string | null) => {
    updateHidden = h;
    setHiddenNow(h);
  };
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  useEffect(() => {
    let live = true;
    const look = (ask: boolean) =>
      messenger
        .updateStatus(ask)
        .then((s) => {
          if (!live) return;
          setStatus(s);
          setAsked(ask);
        })
        .catch(() => undefined);
    void look(false);
    const timer = window.setInterval(() => void look(false), UPDATE_LOOK_MS);
    const stopMenu = messenger.onCheckUpdatesMenu(() => void look(true));
    // The installer was downloaded and checked: ask again, so the menu offers Restart to Update.
    const stopReady = messenger.onUpdateReady(() => void look(false));
    const stopFailed = messenger.onUpdateFailed((problem) => onErrorRef.current(problem));
    return () => {
      live = false;
      window.clearInterval(timer);
      for (const stop of [stopMenu, stopReady, stopFailed]) void stop.then((f) => f()).catch(() => undefined);
    };
  }, [messenger]);
  // While the installer downloads, its percentage is read every second (A07-fact210). Only the
  // progress is asked for: `updateStatus` would ask GitHub again after Check for Updates….
  const downloading = status?.preparing ?? null;
  useEffect(() => {
    if (!downloading) {
      setPercent(null);
      return;
    }
    let live = true;
    const tick = () =>
      messenger
        .updateProgress()
        .then((p) => {
          if (live) setPercent(p);
        })
        .catch(() => undefined);
    void tick();
    const timer = window.setInterval(() => void tick(), 1000);
    return () => {
      live = false;
      window.clearInterval(timer);
    };
  }, [messenger, downloading]);
  // The menu item: Check for Updates…, Download Allomos <version>… once one is known (with its
  // percentage while it downloads), or Restart to Update to Allomos <version> once its installer
  // is downloaded and checked.
  const item = updateMenuItem(status, percent);
  const itemLatest = item.action === "check" ? null : item.latest;
  // Download waits, greyed out, while the installer downloads (A07-glove300).
  const itemEnabled = !(item.action === "download" && item.waiting);
  const itemPercent = item.action === "download" ? item.percent : null;
  useEffect(() => {
    const text =
      item.action === "restart"
        ? t("menu.restart_update", { latest: itemLatest ?? "" })
        : item.action === "download"
          ? itemPercent !== null
            ? t("menu.downloading_update", { latest: itemLatest ?? "", percent: itemPercent })
            : t("menu.download_update", { latest: itemLatest ?? "" })
          : t("menu.check_updates");
    void messenger.setUpdateItem(text, item.action, itemEnabled).catch(() => undefined);
  }, [messenger, t, item.action, itemLatest, itemEnabled, itemPercent]);
  const note = updateNote(status, asked, hidden, percent);
  if (!note) return null;
  const close = () => {
    setAsked(false);
    if (note.kind === "offer" || note.kind === "downloading") setHidden(note.latest);
  };
  if (note.kind === "preparing") {
    return (
      <Banner kind="ok" onClose={close}>
        {t("update.preparing", { latest: note.latest })}
      </Banner>
    );
  }
  if (note.kind === "current") {
    return (
      <Banner kind="ok" onClose={close}>
        {t("update.up_to_date", { current: note.current })}
      </Banner>
    );
  }
  if (note.kind === "failed") {
    return (
      <Banner kind="error" onClose={close}>
        {t("update.check_failed")}
      </Banner>
    );
  }
  const skip = () => {
    void messenger.skipUpdate(note.latest).catch(() => undefined);
    close();
  };
  return (
    <div className="banner update" role="status">
      <svg className="banner-icon" viewBox="0 0 20 20" aria-hidden="true">
        <path d="M10 3v10M5.5 8.5 10 13l4.5-4.5M4 16.5h12" />
      </svg>
      <span>
        {note.kind === "downloading"
          ? note.percent === null
            ? t("update.preparing", { latest: note.latest })
            : t("update.downloading", { latest: note.latest, percent: note.percent })
          : t("update.available", { latest: note.latest, current: note.current })}
      </span>
      {note.kind === "offer" ? (
        <button type="button" className="primary" onClick={() => messenger.restartToUpdate().catch(onError)}>
          {t("menu.restart_update", { latest: note.latest })}
        </button>
      ) : (
        <button type="button" onClick={() => messenger.cancelUpdateDownload().catch(onError)}>
          {t("update.cancel_download")}
        </button>
      )}
      {note.kind === "offer" && (
        <button type="button" onClick={skip}>
          {t("update.skip")}
        </button>
      )}
      <button type="button" className="banner-close" aria-label={t("banner.close")} title={t("banner.close")} onClick={close}>
        ×
      </button>
    </div>
  );
}
