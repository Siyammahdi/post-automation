"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

type Lang = "bn" | "en";

const TEXT = {
  bn: {
    title: "Extension install kori, cholo!",
    subtitle: "Ami step by step dekhiye dicchi. Matro 1 minute lagbe.",
    download: "Extension download koro",
    downloaded: "Download hoyeche ✓",
    extractHint: "Ekhon zip ta extract koro, techwitpro-extension folder paba.",
    waiting: "Extension er jonno opekkha korchi",
    waitingHint: "Install hole ekhanei green hoye jabe, page refresh lagbe na.",
    connectedTitle: "Extension connected!",
    connectedBody: "Setup shesh 🎉 Ekhon theke upload form auto-fill hobe, Publish tumi nije click korba.",
    done: "Done",
    close: "Pore korbo",
    copy: "Copy koro",
    copied: "Copied ✓",
    copyFail: "Copy hoy ni, nije type koro: chrome://extensions",
    trouble: "Problem hocche?",
    markDone: "Hoyeche, porer step",
    stepOf: (a: number, b: number) => `Step ${a} / ${b}`,
    steps: [
      { title: "Zip download kore extract koro", body: "Button e click kore zip download koro, tarpor extract koro. techwitpro-extension name ekta folder paba.", short: "Download + extract" },
      { title: "Chrome er extensions page kholo", body: "Notun tab khule ei address ta paste kore Enter dao:", short: "Extensions page kholo" },
      { title: "Developer mode on koro", body: "Page er upore dan dike Developer mode switch ta on koro. Chobite jekhane dekhano, thik shekhane.", short: "Developer mode on" },
      { title: "Load unpacked diye folder select koro", body: "Load unpacked button e click kore extract kora techwitpro-extension folder ta select koro.", short: "Folder select koro" },
      { title: "Bas, hoye gelo!", body: "Ei page nijei bujhe jabe extension connect hoyeche. Kichu korte hobe na, shudhu ekhane thako.", short: "Connected!" },
    ],
    faqs: [
      { q: "Folder select korte vul hocche?", a: "Zip file ta na, extract korar por pawa techwitpro-extension folder tai select koro. Folder er vitore dhuke file select koro na, folder ta select korei Select Folder dao." },
      { q: "Developer mode switch khuje pacchi na?", a: "chrome://extensions page er ekdom upore dan dike switch ta ache. Na dekhle Chrome window ta boro (maximize) kore dekho." },
      { q: "Install korechi, kintu connected dekhacche na?", a: "chrome://extensions page e Techwitpro extension ta on (blue switch) ache kina dekho. Tarpor ei page ta ekbar refresh dao." },
      { q: "Extension update kivabe korbo?", a: "Notun zip download kore extract koro, purano techwitpro-extension folder ta notun ta diye replace koro, tarpor chrome://extensions page e extension er reload icon e click koro." },
    ],
  },
  en: {
    title: "Let's install the extension!",
    subtitle: "I'll walk you through it step by step. Takes about a minute.",
    download: "Download Extension",
    downloaded: "Downloaded ✓",
    extractHint: "Now extract the zip, you will get a techwitpro-extension folder.",
    waiting: "Waiting for the extension",
    waitingHint: "This turns green by itself once installed, no refresh needed.",
    connectedTitle: "Extension connected!",
    connectedBody: "Setup complete 🎉 Upload forms will auto-fill from now on, and you click Publish yourself.",
    done: "Done",
    close: "Later",
    copy: "Copy",
    copied: "Copied ✓",
    copyFail: "Could not copy, type it manually: chrome://extensions",
    trouble: "Having trouble?",
    markDone: "Done, next step",
    stepOf: (a: number, b: number) => `Step ${a} / ${b}`,
    steps: [
      { title: "Download and extract the zip", body: "Click the button to download the zip, then extract it. You will get a folder named techwitpro-extension.", short: "Download + extract" },
      { title: "Open Chrome's extensions page", body: "Open a new tab, paste this address, and press Enter:", short: "Open extensions page" },
      { title: "Turn on Developer mode", body: "Turn on the Developer mode switch at the top right, exactly where the picture shows.", short: "Developer mode on" },
      { title: "Click Load unpacked, select the folder", body: "Click Load unpacked and select the extracted techwitpro-extension folder.", short: "Select the folder" },
      { title: "That's it!", body: "This page detects the extension by itself. Just stay here, nothing else to do.", short: "Connected!" },
    ],
    faqs: [
      { q: "Folder selection not working?", a: "Select the extracted techwitpro-extension folder itself, not the zip file and not a file inside the folder." },
      { q: "Can't find the Developer mode switch?", a: "It is at the very top right of chrome://extensions. Maximize the Chrome window if you don't see it." },
      { q: "Installed, but it doesn't say connected?", a: "Check the Techwitpro extension is switched on at chrome://extensions, then refresh this page once." },
      { q: "How do I update the extension?", a: "Download and extract the new zip, replace the old folder, then click the reload icon at chrome://extensions." },
    ],
  },
} as const;

function BigIllustration({ step }: { step: number }) {
  const pulse = "animate-[assistPulse_1.6s_ease-in-out_infinite]";
  return (
    <svg viewBox="0 0 320 190" className="w-full" role="img" aria-hidden="true">
      <rect x="4" y="4" width="312" height="182" rx="16" className="fill-surface stroke-border" strokeWidth="1.5" />
      <path d="M4 20 a16 16 0 0 1 16 -16 h280 a16 16 0 0 1 16 16 v18 H4 Z" className="fill-surface-subtle" />
      <circle cx="24" cy="21" r="6" className="fill-red-400" />
      <circle cx="44" cy="21" r="6" className="fill-amber-400" />
      <circle cx="64" cy="21" r="6" className="fill-emerald-500" />
      {step === 0 && (
        <>
          <circle cx="160" cy="88" r="34" className="fill-accent-soft" />
          <path d="M160 66 v38 m0 0 l-14 -14 m14 14 l14 -14" className={`stroke-accent ${pulse}`} strokeWidth="7" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="96" y="140" width="128" height="28" rx="6" className="fill-amber-300" />
          <rect x="96" y="140" width="128" height="11" rx="5" className="fill-amber-400" />
          <text x="160" y="160" textAnchor="middle" fontSize="12" className="fill-foreground font-semibold">techwitpro-extension</text>
        </>
      )}
      {step === 1 && (
        <>
          <rect x="86" y="11" width="216" height="21" rx="10.5" className={`fill-surface stroke-accent ${pulse}`} strokeWidth="2.5" />
          <text x="100" y="26" fontSize="13" className="fill-foreground font-mono">chrome://extensions</text>
          <rect x="36" y="66" width="248" height="34" rx="8" className="fill-surface-subtle" />
          <rect x="36" y="114" width="180" height="34" rx="8" className="fill-surface-subtle" />
        </>
      )}
      {step === 2 && (
        <>
          <text x="150" y="27" fontSize="14" className="fill-foreground font-semibold">Developer mode</text>
          <rect x="258" y="10" width="44" height="24" rx="12" className="fill-accent" />
          <circle cx="290" cy="22" r="9" className="fill-white" />
          <rect x="250" y="3" width="60" height="38" rx="14" fill="none" className={`stroke-accent ${pulse}`} strokeWidth="3" strokeDasharray="6 4" />
          <rect x="36" y="66" width="248" height="34" rx="8" className="fill-surface-subtle" />
          <rect x="36" y="114" width="248" height="34" rx="8" className="fill-surface-subtle" />
        </>
      )}
      {step === 3 && (
        <>
          <rect x="36" y="58" width="150" height="42" rx="21" className="fill-accent" />
          <text x="111" y="85" textAnchor="middle" fontSize="16" className="fill-white font-bold">Load unpacked</text>
          <rect x="28" y="50" width="166" height="58" rx="26" fill="none" className={`stroke-accent ${pulse}`} strokeWidth="3" strokeDasharray="6 4" />
          <rect x="202" y="58" width="82" height="42" rx="21" className="fill-surface-subtle" />
          <rect x="36" y="128" width="248" height="34" rx="8" className="fill-surface-subtle" />
          <text x="52" y="150" fontSize="13" className="fill-muted font-mono">📁 techwitpro-extension</text>
        </>
      )}
      {step === 4 && (
        <>
          <circle cx="160" cy="108" r="42" className="fill-emerald-500" />
          <path d="M138 108 l16 16 l30 -32" className="stroke-white" strokeWidth="9" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="160" cy="108" r="52" fill="none" className={`stroke-emerald-400 ${pulse}`} strokeWidth="3" strokeDasharray="6 5" />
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
  const [done, setDone] = useState<boolean[]>([false, false, false, false, false]);
  const [active, setActive] = useState(0);
  const [downloaded, setDownloaded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const wasConnectedRef = useRef(connected);
  const t = TEXT[lang];

  useEffect(() => {
    if (connected) return;
    const ping = () => {
      if (document.documentElement.dataset.techwitproExtension === "connected") {
        window.dispatchEvent(new CustomEvent("techwitpro-extension-ready"));
        return;
      }
      window.postMessage({ source: "techwitpro-dashboard", type: "TECHWITPRO_EXT_PING" }, window.location.origin);
    };
    ping();
    const id = window.setInterval(ping, 2000);
    return () => window.clearInterval(id);
  }, [connected]);

  useEffect(() => {
    if (connected && !wasConnectedRef.current) {
      setDone([true, true, true, true, true]);
      setActive(4);
      const dialog = dialogRef.current;
      if (dialog?.open) {
        const id = window.setTimeout(() => dialog.close(), 3500);
        return () => window.clearTimeout(id);
      }
    }
    wasConnectedRef.current = connected;
  }, [connected, dialogRef]);

  const complete = (i: number) => {
    setDone((prev) => prev.map((v, j) => (j === i ? true : v)));
    setActive(Math.min(i + 1, 4));
  };
  const doneCount = done.filter(Boolean).length;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText("chrome://extensions");
      setCopied(true);
      setCopyError(false);
      window.setTimeout(() => setCopied(false), 2500);
      complete(1);
    } catch {
      setCopyError(true);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="install-ext-title"
      {...({ closedby: "any" } as Record<string, string>)}
      className="nice-scroll m-auto max-h-[94dvh] w-[min(96vw,64rem)] overflow-y-auto rounded-[2rem] border border-border bg-surface p-0 text-foreground shadow-2xl"
    >
      <div className="p-8 sm:p-12">
        {/* Header: live assistant */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-3xl">
              🧩
              <span className={`absolute -right-1 -top-1 h-4 w-4 rounded-full border-2 border-surface ${connected ? "bg-emerald-500" : "animate-pulse bg-amber-400"}`} />
            </div>
            <div>
              <h1 id="install-ext-title" className="text-2xl font-extrabold tracking-[-0.02em] sm:text-3xl">{t.title}</h1>
              <p className="mt-1 text-base text-muted">{t.subtitle}</p>
            </div>
          </div>
          <div className="flex overflow-hidden rounded-full border border-border text-sm font-semibold">
            {(["bn", "en"] as Lang[]).map((l) => (
              <button key={l} type="button" onClick={() => setLang(l)}
                className={`px-4 py-2 transition ${lang === l ? "bg-foreground text-surface" : "hover:bg-surface-subtle"}`}>
                {l === "bn" ? "Bangla" : "English"}
              </button>
            ))}
          </div>
        </div>

        {connected ? (
          <div className="animate-[assistFade_.5s_ease] py-14 text-center">
            <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-emerald-500 text-5xl font-bold text-white shadow-lg shadow-emerald-500/30">✓</div>
            <p className="mt-6 text-3xl font-extrabold text-emerald-600">{t.connectedTitle}</p>
            <p className="mx-auto mt-3 max-w-md text-base text-muted">{t.connectedBody}</p>
          </div>
        ) : (
          <>
            {/* Progress */}
            <div className="mt-10 flex items-center gap-4">
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-subtle">
                <div className="h-full rounded-full bg-accent transition-all duration-700 ease-out" style={{ width: `${(doneCount / 5) * 100}%` }} />
              </div>
              <span className="text-sm font-bold text-muted">{t.stepOf(Math.min(active + 1, 5), 5)}</span>
            </div>

            <div className="mt-8 grid gap-10 md:grid-cols-[240px_1fr]">
              {/* Step timeline */}
              <ol className="relative space-y-1">
                {t.steps.map((step, i) => (
                  <li key={i}>
                    <button type="button" onClick={() => setActive(i)}
                      className={`flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition ${i === active ? "bg-accent-soft" : "hover:bg-surface-subtle"}`}>
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-extrabold transition ${done[i] ? "bg-emerald-500 text-white" : i === active ? "bg-accent text-white shadow-md shadow-accent/40" : "bg-surface-subtle text-muted"}`}>
                        {done[i] ? "✓" : i + 1}
                      </span>
                      <span className={`text-[15px] leading-snug ${i === active ? "font-extrabold" : done[i] ? "font-semibold text-muted line-through" : "font-semibold text-muted"}`}>
                        {step.short}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>

              {/* Active step stage */}
              <div key={active} className="animate-[assistFade_.45s_ease]">
                <BigIllustration step={active} />
                <h2 className="mt-7 text-2xl font-extrabold tracking-[-0.01em]">{t.steps[active].title}</h2>
                <p className="mt-2 max-w-xl text-base leading-relaxed text-muted">{t.steps[active].body}</p>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  {active === 0 && (
                    <>
                      <a href="/techwitpro-extension.zip" download
                        onClick={() => { setDownloaded(true); complete(0); }}
                        className={`rounded-full px-8 py-4 text-base font-bold shadow-lg transition hover:scale-[1.02] ${downloaded ? "bg-emerald-500 text-white shadow-emerald-500/30" : "bg-accent text-white shadow-accent/30"}`}>
                        {downloaded ? t.downloaded : `⬇ ${t.download}`}
                      </a>
                      {downloaded && <span className="text-sm font-semibold text-muted">{t.extractHint}</span>}
                    </>
                  )}
                  {active === 1 && (
                    <>
                      <code className="rounded-2xl bg-surface-subtle px-5 py-4 font-mono text-base font-semibold">chrome://extensions</code>
                      <button type="button" onClick={handleCopy}
                        className="rounded-full bg-accent px-8 py-4 text-base font-bold text-white shadow-lg shadow-accent/30 transition hover:scale-[1.02]">
                        {copied ? t.copied : t.copy}
                      </button>
                      {copyError && <span className="text-sm font-semibold text-red-500">{t.copyFail}</span>}
                    </>
                  )}
                  {active >= 2 && active <= 3 && (
                    <button type="button" onClick={() => complete(active)}
                      className="rounded-full bg-accent px-8 py-4 text-base font-bold text-white shadow-lg shadow-accent/30 transition hover:scale-[1.02]">
                      {t.markDone} →
                    </button>
                  )}
                  {active === 4 && (
                    <span className="flex items-center gap-3 rounded-full bg-surface-subtle px-6 py-4 text-base font-bold">
                      <span className="flex gap-1.5">
                        {[0, 1, 2].map((d) => (
                          <span key={d} className="h-2.5 w-2.5 animate-[assistDot_1.2s_ease-in-out_infinite] rounded-full bg-accent" style={{ animationDelay: `${d * 0.18}s` }} />
                        ))}
                      </span>
                      {t.waiting}…
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Live status + help */}
            <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6">
              <p className="flex items-center gap-2.5 text-sm font-semibold text-muted">
                <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-amber-400" />
                {t.waitingHint}
              </p>
              <details className="group w-full sm:w-auto">
                <summary className="cursor-pointer list-none text-sm font-bold text-accent hover:underline">{t.trouble}</summary>
                <div className="nice-scroll mt-4 max-h-56 space-y-4 overflow-y-auto pr-2 sm:absolute sm:right-12 sm:w-96 sm:rounded-3xl sm:border sm:border-border sm:bg-surface sm:p-6 sm:shadow-2xl">
                  {t.faqs.map((faq) => (
                    <div key={faq.q}>
                      <p className="text-sm font-bold">{faq.q}</p>
                      <p className="mt-1 text-sm leading-relaxed text-muted">{faq.a}</p>
                    </div>
                  ))}
                </div>
              </details>
            </div>
          </>
        )}

        <form method="dialog" className="mt-8 flex justify-end">
          <button type="submit" className="rounded-full border border-border px-6 py-2.5 text-sm font-bold transition hover:bg-surface-subtle">
            {connected ? t.done : t.close}
          </button>
        </form>
      </div>
    </dialog>
  );
}
