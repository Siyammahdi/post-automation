"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

type Lang = "bn" | "en";

const TEXT = {
  bn: {
    title: "Techwitpro Chrome Extension install koro",
    subtitle:
      "Ekbar setup, pray 1 minute. Extension upload form nije fill kore dibe, kintu Publish kokhonoi nije click korbe na.",
    download: "Extension download koro",
    downloaded: "Download hoyeche ✓ Ekhon zip ta extract koro",
    progress: (done: number, total: number) => `${done}/${total} step hoyeche`,
    waiting: "Extension er jonno opekkha korchi… install hole ekhanei green hoye jabe, page refresh lagbe na.",
    connectedTitle: "Extension connected ✓",
    connectedBody: "Setup shesh. Ekhon theke upload form auto-fill hobe, Publish tumi nije click korba.",
    done: "Done",
    close: "Bondho koro",
    copy: "Copy",
    copied: "Copied!",
    copyFail: "Copy hoy ni, nije type koro: chrome://extensions",
    trouble: "Problem hocche?",
    steps: [
      {
        title: "Zip download kore extract koro",
        body: "Uporer button theke zip download koro, tarpor extract koro. techwitpro-extension name ekta folder paba.",
      },
      {
        title: "Chrome er extensions page kholo",
        body: "Notun tab khule ei address ta paste kore Enter dao:",
      },
      {
        title: "Developer mode on koro",
        body: "Page er upore dan dike Developer mode switch ta on koro.",
      },
      {
        title: "Load unpacked diye folder select koro",
        body: "Load unpacked button e click kore extract kora techwitpro-extension folder ta select koro.",
      },
      {
        title: "Ekhane fire asho, bas!",
        body: "Ei page nijei bujhe jabe extension connect hoyeche. Refresh korte hobe na.",
      },
    ],
    faqs: [
      {
        q: "Folder select korte vul hocche?",
        a: "Zip file ta na, extract korar por pawa techwitpro-extension folder tai select koro. Folder er vitore dhuke file select koro na, folder ta select korei Select Folder dao.",
      },
      {
        q: "Developer mode switch khuje pacchi na?",
        a: "chrome://extensions page er ekdom upore dan dike switch ta ache. Na dekhle Chrome window ta boro (maximize) kore dekho.",
      },
      {
        q: "Install korechi, kintu connected dekhacche na?",
        a: "chrome://extensions page e Techwitpro extension ta on (blue switch) ache kina dekho. Tarpor ei page ta ekbar refresh dao.",
      },
      {
        q: "Extension update kivabe korbo?",
        a: "Notun zip download kore extract koro, purano techwitpro-extension folder ta notun ta diye replace koro, tarpor chrome://extensions page e extension er reload icon e click koro.",
      },
    ],
  },
  en: {
    title: "Install Techwitpro Chrome Extension",
    subtitle:
      "One-time setup, about a minute. The extension auto-fills upload forms for you. It never publishes by itself.",
    download: "Download Extension",
    downloaded: "Downloaded ✓ Now extract the zip",
    progress: (done: number, total: number) => `${done}/${total} steps done`,
    waiting: "Waiting for the extension… this turns green by itself once installed, no page refresh needed.",
    connectedTitle: "Extension connected ✓",
    connectedBody: "Setup complete. Upload forms will auto-fill from now on, and you click Publish yourself.",
    done: "Done",
    close: "Close",
    copy: "Copy",
    copied: "Copied!",
    copyFail: "Could not copy, type it manually: chrome://extensions",
    trouble: "Having trouble?",
    steps: [
      {
        title: "Download and extract the zip",
        body: "Download the zip with the button above, then extract it. You will get a folder named techwitpro-extension.",
      },
      {
        title: "Open Chrome's extensions page",
        body: "Open a new tab, paste this address, and press Enter:",
      },
      {
        title: "Turn on Developer mode",
        body: "Turn on the Developer mode switch at the top right of the page.",
      },
      {
        title: "Click Load unpacked and select the folder",
        body: "Click Load unpacked and select the extracted techwitpro-extension folder.",
      },
      {
        title: "Come back here, that's it!",
        body: "This page detects the extension by itself. No refresh needed.",
      },
    ],
    faqs: [
      {
        q: "Folder selection not working?",
        a: "Select the extracted techwitpro-extension folder itself, not the zip file and not a file inside the folder. Select the folder, then click Select Folder.",
      },
      {
        q: "Can't find the Developer mode switch?",
        a: "It is at the very top right of the chrome://extensions page. If you don't see it, maximize the Chrome window.",
      },
      {
        q: "Installed, but it doesn't say connected?",
        a: "Check the Techwitpro extension is switched on (blue toggle) on chrome://extensions, then refresh this page once.",
      },
      {
        q: "How do I update the extension?",
        a: "Download and extract the new zip, replace the old techwitpro-extension folder with the new one, then click the reload icon on the extension at chrome://extensions.",
      },
    ],
  },
} as const;

function StepIllustration({ step }: { step: number }) {
  const frame = "fill-surface-subtle stroke-border";
  const bar = "fill-border/60";
  const accent = "fill-[#ea4c89]";
  const green = "fill-emerald-500";
  return (
    <svg
      viewBox="0 0 128 72"
      className="h-16 w-full shrink-0 sm:h-[72px]"
      role="img"
      aria-hidden="true"
    >
      <rect x="2" y="2" width="124" height="68" rx="8" className={`${frame} stroke`} />
      <rect x="2" y="2" width="124" height="14" rx="7" className={bar} />
      <circle cx="12" cy="9" r="3" className="fill-red-400" />
      <circle cx="22" cy="9" r="3" className="fill-amber-400" />
      <circle cx="32" cy="9" r="3" className={green} />
      {step === 0 && (
        <>
          <path d="M64 24 v18 m0 0 l-8 -8 m8 8 l8 -8" className="stroke-[#ea4c89]" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="38" y="50" width="52" height="12" rx="3" className="fill-amber-300" />
          <rect x="38" y="50" width="52" height="5" rx="2" className="fill-amber-400" />
        </>
      )}
      {step === 1 && (
        <>
          <rect x="42" y="5" width="76" height="9" rx="4.5" className="fill-surface stroke-[#ea4c89]" strokeWidth="2" />
          <text x="48" y="12" fontSize="6.5" className="fill-foreground font-mono">chrome://extensions</text>
          <rect x="14" y="30" width="100" height="10" rx="3" className={bar} />
          <rect x="14" y="46" width="70" height="10" rx="3" className={bar} />
        </>
      )}
      {step === 2 && (
        <>
          <text x="52" y="13" fontSize="7" className="fill-foreground">Developer mode</text>
          <rect x="100" y="4" width="20" height="11" rx="5.5" className={accent} />
          <circle cx="114.5" cy="9.5" r="4" className="fill-white" />
          <rect x="96" y="1" width="28" height="17" rx="8" fill="none" className="stroke-[#ea4c89]" strokeWidth="2" strokeDasharray="3 2" />
          <rect x="14" y="30" width="100" height="12" rx="3" className={bar} />
          <rect x="14" y="48" width="100" height="12" rx="3" className={bar} />
        </>
      )}
      {step === 3 && (
        <>
          <rect x="12" y="24" width="52" height="16" rx="8" className={accent} />
          <text x="19" y="35" fontSize="8" className="fill-white font-semibold">Load unpacked</text>
          <rect x="8" y="20" width="60" height="24" rx="10" fill="none" className="stroke-[#ea4c89]" strokeWidth="2" strokeDasharray="3 2" />
          <rect x="76" y="24" width="40" height="16" rx="8" className={bar} />
          <path d="M30 56 h68" className="stroke-border" strokeWidth="3" strokeLinecap="round" />
        </>
      )}
      {step === 4 && (
        <>
          <circle cx="64" cy="42" r="16" className={green} />
          <path d="M55 42 l6 6 l12 -12" className="stroke-white" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
}

export function InstallExtensionDialog({
  dialogRef,
  connected,
}: {
  dialogRef: RefObject<HTMLDialogElement | null>;
  connected: boolean;
}) {
  const [lang, setLang] = useState<Lang>("bn");
  const [checked, setChecked] = useState<boolean[]>([false, false, false, false, false]);
  const [downloaded, setDownloaded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const wasConnectedRef = useRef(connected);
  const t = TEXT[lang];

  // Poll for the extension while not connected. The content script answers
  // PING with PONG; background injects it into open dashboard tabs on
  // install, so this works without a page refresh.
  useEffect(() => {
    if (connected) return;
    const ping = () => {
      if (document.documentElement.dataset.techwitproExtension === "connected") {
        window.dispatchEvent(new CustomEvent("techwitpro-extension-ready"));
        return;
      }
      window.postMessage(
        { source: "techwitpro-dashboard", type: "TECHWITPRO_EXT_PING" },
        window.location.origin
      );
    };
    ping();
    const id = window.setInterval(ping, 2000);
    return () => window.clearInterval(id);
  }, [connected]);

  // Auto-close shortly after a fresh connection while dialog is open.
  useEffect(() => {
    if (connected && !wasConnectedRef.current) {
      setChecked([true, true, true, true, true]);
      const dialog = dialogRef.current;
      if (dialog?.open) {
        const id = window.setTimeout(() => dialog.close(), 3000);
        return () => window.clearTimeout(id);
      }
    }
    wasConnectedRef.current = connected;
  }, [connected, dialogRef]);

  const toggleStep = (index: number) =>
    setChecked((prev) => prev.map((v, i) => (i === index ? !v : v)));

  const doneCount = checked.filter(Boolean).length;
  const nextStep = checked.findIndex((v) => !v);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText("chrome://extensions");
      setCopied(true);
      setCopyError(false);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyError(true);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="install-ext-title"
      {...({ closedby: "any" } as Record<string, string>)}
      className="m-auto max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-border bg-surface p-0 text-foreground shadow-2xl"
    >
      <div className="space-y-4 p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5">
            <h1 id="install-ext-title" className="text-lg font-bold tracking-[-0.02em] text-foreground">
              {t.title}
            </h1>
            <p className="text-sm text-muted">{t.subtitle}</p>
          </div>
          <div className="flex shrink-0 overflow-hidden rounded-full border border-border text-xs font-semibold">
            {(["bn", "en"] as Lang[]).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                className={`px-3 py-1.5 transition ${lang === l ? "bg-foreground text-surface" : "text-foreground hover:bg-surface-subtle"}`}
              >
                {l === "bn" ? "Bangla" : "English"}
              </button>
            ))}
          </div>
        </div>

        {connected ? (
          <div className="space-y-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-5 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-2xl font-bold text-white">✓</div>
            <p className="text-base font-bold text-emerald-600 dark:text-emerald-400">{t.connectedTitle}</p>
            <p className="text-sm text-muted">{t.connectedBody}</p>
          </div>
        ) : (
          <>
            <a
              href="/techwitpro-extension.zip"
              download
              onClick={() => {
                setDownloaded(true);
                setChecked((prev) => prev.map((v, i) => (i === 0 ? true : v)));
              }}
              className={`flex w-full items-center justify-center rounded-full px-5 py-3 text-sm font-semibold transition hover:opacity-90 ${downloaded ? "bg-emerald-500 text-white" : "bg-foreground text-surface"}`}
            >
              {downloaded ? t.downloaded : `⬇ ${t.download}`}
            </a>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-muted">
                <span>{t.progress(doneCount, t.steps.length)}</span>
                <span>{Math.round((doneCount / t.steps.length) * 100)}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-surface-subtle">
                <div
                  className="h-full rounded-full bg-[#ea4c89] transition-all duration-300"
                  style={{ width: `${(doneCount / t.steps.length) * 100}%` }}
                />
              </div>
            </div>

            <ol className="space-y-2.5">
              {t.steps.map((step, i) => {
                const isDone = checked[i];
                const isNext = i === nextStep;
                return (
                  <li
                    key={i}
                    className={`rounded-2xl border p-3 transition ${isNext ? "border-[#ea4c89] bg-[#ea4c89]/5 ring-1 ring-[#ea4c89]/30" : "border-border"} ${isDone ? "opacity-70" : ""}`}
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => toggleStep(i)}
                        aria-label={`Step ${i + 1}`}
                        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold transition ${isDone ? "border-emerald-500 bg-emerald-500 text-white" : isNext ? "border-[#ea4c89] text-[#ea4c89]" : "border-border text-muted"}`}
                      >
                        {isDone ? "✓" : i + 1}
                      </button>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className={`text-sm font-bold ${isDone ? "line-through" : ""}`}>{step.title}</p>
                        <p className="text-sm text-muted">{step.body}</p>
                        {i === 1 && (
                          <span className="flex flex-wrap items-center gap-2 pt-1">
                            <code className="rounded bg-surface-subtle px-2 py-1 font-mono text-xs">chrome://extensions</code>
                            <button
                              type="button"
                              onClick={handleCopy}
                              className="rounded-full border border-border px-3 py-1 text-xs font-semibold transition hover:bg-surface-subtle"
                            >
                              {copied ? t.copied : t.copy}
                            </button>
                            {copyError && <span className="text-xs text-red-500">{t.copyFail}</span>}
                          </span>
                        )}
                      </div>
                      <div className="hidden w-28 shrink-0 sm:block">
                        <StepIllustration step={i} />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>

            <p className="flex items-center gap-2 rounded-2xl bg-surface-subtle/60 px-4 py-3 text-sm text-muted">
              <span className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-amber-400" />
              {t.waiting}
            </p>

            <details className="rounded-2xl border border-border">
              <summary className="cursor-pointer px-4 py-3 text-sm font-bold">{t.trouble}</summary>
              <div className="space-y-3 px-4 pb-4">
                {t.faqs.map((faq) => (
                  <div key={faq.q} className="space-y-0.5">
                    <p className="text-sm font-semibold">{faq.q}</p>
                    <p className="text-sm text-muted">{faq.a}</p>
                  </div>
                ))}
              </div>
            </details>
          </>
        )}

        <form method="dialog" className="flex justify-end pt-1">
          <button
            type="submit"
            className="rounded-full bg-foreground px-5 py-2 text-sm font-semibold text-surface transition hover:opacity-90"
          >
            {connected ? t.done : t.close}
          </button>
        </form>
      </div>
    </dialog>
  );
}
