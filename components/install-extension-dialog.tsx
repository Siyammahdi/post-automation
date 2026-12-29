"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

type Lang = "bn" | "en";

const TEXT = {
  bn: {
    title: "Extension install kori, cholo!",
    subtitle: "Ami ekta ekta kore dekhiye dicchi. Matro 1 minute lagbe.",
    download: "Extension download koro",
    downloaded: "Download hoyeche ✓",
    extractDone: "Extract korechi, porer step",
    copy: "Address copy koro",
    copied: "Copied ✓ Ekhon niche dekho",
    copyFail: "Copy hoy ni, nije type koro: chrome://extensions",
    openedDone: "Open korechi, porer step",
    pasteSteps: [
      { key: "Ctrl + T", label: "Notun tab kholo" },
      { key: "Ctrl + V", label: "Address bar e paste koro" },
      { key: "Enter", label: "Enter chap dao" },
    ],
    waiting: "Extension er jonno opekkha korchi",
    waitingHint: "Install hole ekhanei green hoye jabe, page refresh lagbe na.",
    connectedTitle: "Extension connected!",
    connectedBody: "Setup shesh 🎉 Ekhon theke upload form auto-fill hobe, Publish tumi nije click korba.",
    done: "Done",
    close: "Pore korbo",
    trouble: "Problem hocche?",
    markDone: "Hoyeche, porer step",
    stepOf: (a: number, b: number) => `Step ${a} / ${b}`,
    steps: [
      { title: "Age zip file ta download koro", body: "Nicher button e click korlei ekta zip file download hobe. Bas, ei step e etukui.", short: "Zip download" },
      { title: "Ekhon zip ta extract koro", body: "Download howa zip file tar upor right-click kore “Extract All...” e click koro, tarpor Extract dao. techwitpro-extension name ekta folder ber hobe. Folder ta dekhle nicher button e click koro.", short: "Zip extract koro" },
      { title: "Chrome er extensions page kholo", body: "Age address ta copy koro. Tarpor notun tab khule address bar e paste kore Enter dao. Page ta khulle nicher button e click koro.", short: "Extensions page kholo" },
      { title: "Developer mode on koro", body: "Page er upore dan dike Developer mode switch ta on koro. Chobite jekhane dekhano, thik shekhane.", short: "Developer mode on" },
      { title: "Load unpacked diye folder select koro", body: "Load unpacked button e click kore extract kora techwitpro-extension folder ta select koro. Zip file ta na, folder tai.", short: "Folder select koro" },
      { title: "Bas, hoye gelo!", body: "Ei page nijei bujhe jabe extension connect hoyeche. Kichu korte hobe na, shudhu ekhane thako.", short: "Connected!" },
    ],
    faqs: [
      { q: "Extract All option khuje pacchi na?", a: "Zip file tar upor right-click koro. Windows 11 e prothome “Show more options” e click korte hote pare, tarpor “Extract All...” paba." },
      { q: "Folder select korte vul hocche?", a: "Zip file ta na, extract korar por pawa techwitpro-extension folder tai select koro. Folder er vitore dhuke file select koro na, folder ta select korei Select Folder dao." },
      { q: "“Manifest file is missing” error dekhacche?", a: "Folder er vitore arekta techwitpro-extension folder ache kina dekho. Thakle vitore folder tai select koro. Na thakle purano zip delete kore dashboard theke notun zip download kore abar extract koro." },
      { q: "Developer mode switch khuje pacchi na?", a: "chrome://extensions page er ekdom upore dan dike switch ta ache. Na dekhle Chrome window ta boro (maximize) kore dekho." },
      { q: "Install korechi, kintu connected dekhacche na?", a: "chrome://extensions page e Techwitpro extension ta on (blue switch) ache kina dekho. Tarpor ei page ta ekbar refresh dao." },
      { q: "Extension update kivabe korbo?", a: "Notun zip download kore extract koro, purano techwitpro-extension folder ta notun ta diye replace koro, tarpor chrome://extensions page e extension er reload icon e click koro." },
    ],
  },
  en: {
    title: "Let's install the extension!",
    subtitle: "I'll show you one step at a time. Takes about a minute.",
    download: "Download Extension",
    downloaded: "Downloaded ✓",
    extractDone: "Extracted, next step",
    copy: "Copy the address",
    copied: "Copied ✓ Now follow below",
    copyFail: "Could not copy, type it manually: chrome://extensions",
    openedDone: "It's open, next step",
    pasteSteps: [
      { key: "Ctrl + T", label: "Open a new tab" },
      { key: "Ctrl + V", label: "Paste in the address bar" },
      { key: "Enter", label: "Press Enter" },
    ],
    waiting: "Waiting for the extension",
    waitingHint: "This turns green by itself once installed, no refresh needed.",
    connectedTitle: "Extension connected!",
    connectedBody: "Setup complete 🎉 Upload forms will auto-fill from now on, and you click Publish yourself.",
    done: "Done",
    close: "Later",
    trouble: "Having trouble?",
    markDone: "Done, next step",
    stepOf: (a: number, b: number) => `Step ${a} / ${b}`,
    steps: [
      { title: "First, download the zip file", body: "Click the button below and a zip file will download. That's all for this step.", short: "Download zip" },
      { title: "Now extract the zip", body: "Right-click the downloaded zip file, click “Extract All...”, then Extract. A folder named techwitpro-extension will appear. When you see it, click the button below.", short: "Extract the zip" },
      { title: "Open Chrome's extensions page", body: "First copy the address. Then open a new tab, paste it in the address bar, and press Enter. When the page opens, click the button below.", short: "Open extensions page" },
      { title: "Turn on Developer mode", body: "Turn on the Developer mode switch at the top right, exactly where the picture shows.", short: "Developer mode on" },
      { title: "Click Load unpacked, select the folder", body: "Click Load unpacked and select the extracted techwitpro-extension folder. The folder, not the zip file.", short: "Select the folder" },
      { title: "That's it!", body: "This page detects the extension by itself. Just stay here, nothing else to do.", short: "Connected!" },
    ],
    faqs: [
      { q: "Can't find Extract All?", a: "Right-click the zip file. On Windows 11 you may need “Show more options” first, then “Extract All...”." },
      { q: "Folder selection not working?", a: "Select the extracted techwitpro-extension folder itself, not the zip file and not a file inside the folder." },
      { q: "“Manifest file is missing” error?", a: "Check if there is another techwitpro-extension folder inside the one you selected — if so, select the inner folder. Otherwise delete the old zip, download the latest zip from the dashboard, and extract again." },
      { q: "Can't find the Developer mode switch?", a: "It is at the very top right of chrome://extensions. Maximize the Chrome window if you don't see it." },
      { q: "Installed, but it doesn't say connected?", a: "Check the Techwitpro extension is switched on at chrome://extensions, then refresh this page once." },
      { q: "How do I update the extension?", a: "Download and extract the new zip, replace the old folder, then click the reload icon at chrome://extensions." },
    ],
  },
} as const;

const TOTAL = 6;

function Illustration({ step }: { step: number }) {
  const pulse = "animate-[assistPulse_1.8s_ease-in-out_infinite]";
  return (
    <svg viewBox="0 0 320 180" className="mx-auto w-full max-w-[420px]" role="img" aria-hidden="true">
      <rect x="6" y="6" width="308" height="168" rx="18" className="fill-surface stroke-border" strokeWidth="1" />
      <path d="M6 24 a18 18 0 0 1 18 -18 h272 a18 18 0 0 1 18 18 v14 H6 Z" className="fill-surface-subtle/70" />
      <circle cx="26" cy="22" r="5" className="fill-red-300" />
      <circle cx="44" cy="22" r="5" className="fill-amber-300" />
      <circle cx="62" cy="22" r="5" className="fill-emerald-400" />
      {step === 0 && (
        <>
          <circle cx="160" cy="86" r="30" className="fill-accent-soft" />
          <path d="M160 68 v34 m0 0 l-12 -12 m12 12 l12 -12" className={`stroke-accent ${pulse}`} strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="104" y="134" width="112" height="24" rx="6" className="fill-amber-200" />
          <text x="160" y="150" textAnchor="middle" fontSize="11" className="fill-foreground font-semibold">techwitpro-extension.zip</text>
        </>
      )}
      {step === 1 && (
        <>
          {/* zip file */}
          <rect x="44" y="62" width="52" height="64" rx="8" className="fill-amber-200" />
          <path d="M70 62 v64" className="stroke-amber-400" strokeWidth="4" strokeDasharray="5 4" />
          <text x="70" y="142" textAnchor="middle" fontSize="11" className="fill-muted font-semibold">.zip</text>
          {/* right-click menu */}
          <g className="animate-[assistFade_.6s_ease]">
            <rect x="112" y="52" width="118" height="92" rx="12" className="fill-surface stroke-border" strokeWidth="1" />
            <rect x="122" y="62" width="98" height="20" rx="6" className="fill-surface-subtle" />
            <rect x="118" y="88" width="106" height="24" rx="7" className="fill-accent-soft" />
            <text x="128" y="104" fontSize="12" className="fill-accent-strong font-bold">Extract All...</text>
            <rect x="115" y="85" width="112" height="30" rx="9" fill="none" className={`stroke-accent ${pulse}`} strokeWidth="2" strokeDasharray="5 4" />
            <rect x="122" y="120" width="78" height="16" rx="5" className="fill-surface-subtle" />
          </g>
          {/* arrow to folder */}
          <path d="M238 98 h26 m0 0 l-8 -8 m8 8 l-8 8" className={`stroke-accent ${pulse}`} strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M272 78 h14 l6 8 h16 a6 6 0 0 1 6 6 v34 a6 6 0 0 1 -6 6 h-36 a6 6 0 0 1 -6 -6 Z" className="fill-amber-300" transform="translate(-14 6) scale(0.92)" />
          <text x="276" y="152" textAnchor="middle" fontSize="10" className="fill-muted font-semibold">folder</text>
        </>
      )}
      {step === 2 && (
        <>
          <rect x="86" y="12" width="216" height="20" rx="10" className={`fill-surface stroke-accent ${pulse}`} strokeWidth="2" />
          <text x="100" y="26" fontSize="12.5" className="fill-foreground font-mono">chrome://extensions</text>
          <rect x="40" y="64" width="240" height="30" rx="8" className="fill-surface-subtle/80" />
          <rect x="40" y="108" width="170" height="30" rx="8" className="fill-surface-subtle/80" />
        </>
      )}
      {step === 3 && (
        <>
          <text x="152" y="26" fontSize="13" className="fill-foreground font-semibold">Developer mode</text>
          <rect x="258" y="11" width="42" height="22" rx="11" className="fill-accent" />
          <circle cx="289" cy="22" r="8" className="fill-white" />
          <rect x="251" y="4" width="56" height="36" rx="13" fill="none" className={`stroke-accent ${pulse}`} strokeWidth="2.5" strokeDasharray="6 4" />
          <rect x="40" y="64" width="240" height="30" rx="8" className="fill-surface-subtle/80" />
          <rect x="40" y="108" width="240" height="30" rx="8" className="fill-surface-subtle/80" />
        </>
      )}
      {step === 4 && (
        <>
          <rect x="40" y="56" width="146" height="40" rx="20" className="fill-accent" />
          <text x="113" y="81" textAnchor="middle" fontSize="15" className="fill-white font-bold">Load unpacked</text>
          <rect x="33" y="49" width="160" height="54" rx="25" fill="none" className={`stroke-accent ${pulse}`} strokeWidth="2.5" strokeDasharray="6 4" />
          <rect x="202" y="56" width="78" height="40" rx="20" className="fill-surface-subtle" />
          <rect x="40" y="122" width="240" height="30" rx="8" className="fill-surface-subtle/80" />
          <text x="54" y="142" fontSize="12.5" className="fill-muted font-mono">📁 techwitpro-extension</text>
        </>
      )}
      {step === 5 && (
        <>
          <circle cx="160" cy="104" r="38" className="fill-emerald-500" />
          <path d="M140 104 l14 14 l27 -29" className="stroke-white" strokeWidth="8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="160" cy="104" r="48" fill="none" className={`stroke-emerald-300 ${pulse}`} strokeWidth="2.5" strokeDasharray="6 5" />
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
  const [done, setDone] = useState<boolean[]>(Array(TOTAL).fill(false));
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
      setDone(Array(TOTAL).fill(true));
      setActive(TOTAL - 1);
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
    setActive(Math.min(i + 1, TOTAL - 1));
  };
  const doneCount = done.filter(Boolean).length;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText("chrome://extensions");
      setCopied(true);
      setCopyError(false);
    } catch {
      setCopyError(true);
    }
  };

  const primaryBtn =
    "rounded-full bg-accent px-7 py-3.5 text-[15px] font-bold text-white shadow-md shadow-accent/25 transition hover:bg-accent-strong active:scale-[0.98]";
  const confirmBtn =
    "rounded-full bg-emerald-500 px-7 py-3.5 text-[15px] font-bold text-white shadow-md shadow-emerald-500/25 transition hover:bg-emerald-600 active:scale-[0.98] animate-[assistFade_.4s_ease]";

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="install-ext-title"
      {...({ closedby: "any" } as Record<string, string>)}
      className="nice-scroll m-auto max-h-[94dvh] w-[min(94vw,56rem)] overflow-y-auto rounded-[1.75rem] border border-border/70 bg-surface p-0 text-foreground shadow-xl shadow-foreground/10"
    >
      <div className="bg-gradient-to-b from-accent-soft/50 via-surface to-surface px-6 py-8 sm:px-10 sm:py-10">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-2xl">
              🧩
              <span className={`absolute -right-0.5 -top-0.5 h-3.5 w-3.5 rounded-full border-2 border-surface ${connected ? "bg-emerald-500" : "animate-pulse bg-amber-400"}`} />
            </div>
            <div>
              <h1 id="install-ext-title" className="text-xl font-extrabold tracking-[-0.02em] sm:text-2xl">{t.title}</h1>
              <p className="mt-0.5 text-sm text-muted">{t.subtitle}</p>
            </div>
          </div>
          <div className="flex overflow-hidden rounded-full border border-border/80 text-[13px] font-semibold">
            {(["bn", "en"] as Lang[]).map((l) => (
              <button key={l} type="button" onClick={() => setLang(l)}
                className={`px-3.5 py-1.5 transition ${lang === l ? "bg-foreground text-surface" : "text-muted hover:bg-surface-subtle"}`}>
                {l === "bn" ? "Bangla" : "English"}
              </button>
            ))}
          </div>
        </div>

        {connected ? (
          <div className="animate-[assistFade_.5s_ease] py-12 text-center">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500 text-4xl font-bold text-white shadow-lg shadow-emerald-500/25">✓</div>
            <p className="mt-5 text-2xl font-extrabold text-emerald-600">{t.connectedTitle}</p>
            <p className="mx-auto mt-2 max-w-md text-[15px] leading-relaxed text-muted">{t.connectedBody}</p>
          </div>
        ) : (
          <>
            {/* Progress */}
            <div className="mt-8 flex items-center gap-3.5">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-subtle">
                <div className="h-full rounded-full bg-accent transition-all duration-700 ease-out" style={{ width: `${(doneCount / TOTAL) * 100}%` }} />
              </div>
              <span className="text-[13px] font-bold text-muted">{t.stepOf(Math.min(active + 1, TOTAL), TOTAL)}</span>
            </div>

            <div className="mt-7 grid gap-8 md:grid-cols-[200px_1fr]">
              {/* Timeline */}
              <ol className="space-y-0.5">
                {t.steps.map((step, i) => (
                  <li key={i}>
                    <button type="button" onClick={() => setActive(i)}
                      className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-left transition ${i === active ? "bg-accent-soft" : "hover:bg-surface-subtle/70"}`}>
                      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-extrabold transition ${done[i] ? "bg-emerald-500 text-white" : i === active ? "bg-accent text-white" : "bg-surface-subtle text-muted"}`}>
                        {done[i] ? "✓" : i + 1}
                      </span>
                      <span className={`text-sm leading-snug ${i === active ? "font-extrabold" : "font-semibold text-muted"} ${done[i] && i !== active ? "line-through opacity-70" : ""}`}>
                        {step.short}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>

              {/* Stage */}
              <div key={active} className="animate-[assistFade_.4s_ease]">
                <Illustration step={active} />
                <h2 className="mt-6 text-xl font-extrabold tracking-[-0.01em]">{t.steps[active].title}</h2>
                <p className="mt-1.5 max-w-lg text-[15px] leading-relaxed text-muted">{t.steps[active].body}</p>

                <div className="mt-6">
                  {active === 0 && (
                    <a href="/techwitpro-extension.zip" download
                      onClick={() => { setDownloaded(true); complete(0); }}
                      className={`inline-block ${primaryBtn} ${downloaded ? "!bg-emerald-500 shadow-emerald-500/25" : ""}`}>
                      {downloaded ? t.downloaded : `⬇ ${t.download}`}
                    </a>
                  )}

                  {active === 1 && (
                    <button type="button" onClick={() => complete(1)} className={confirmBtn}>
                      {t.extractDone} →
                    </button>
                  )}

                  {active === 2 && (
                    <div className="space-y-5">
                      <div className="flex flex-wrap items-center gap-3">
                        <code className="rounded-xl bg-surface-subtle px-4 py-3 font-mono text-[15px] font-semibold">chrome://extensions</code>
                        <button type="button" onClick={handleCopy}
                          className={copied ? confirmBtn : primaryBtn}>
                          {copied ? t.copied : t.copy}
                        </button>
                        {copyError && <span className="text-sm font-semibold text-red-500">{t.copyFail}</span>}
                      </div>

                      {copied && (
                        <div className="animate-[assistFade_.45s_ease] space-y-4">
                          <ol className="flex flex-wrap items-stretch gap-2.5">
                            {t.pasteSteps.map((s, i) => (
                              <li key={s.key} className="flex items-center gap-2.5">
                                <div className="rounded-2xl border border-border/80 bg-surface px-4 py-3 text-center shadow-sm animate-[assistFade_.45s_ease]" style={{ animationDelay: `${i * 0.15}s` }}>
                                  <kbd className="rounded-lg bg-surface-subtle px-2.5 py-1 font-mono text-[13px] font-bold">{s.key}</kbd>
                                  <p className="mt-1.5 text-[13px] font-semibold text-muted">{s.label}</p>
                                </div>
                                {i < t.pasteSteps.length - 1 && <span className="text-muted">→</span>}
                              </li>
                            ))}
                          </ol>
                          <button type="button" onClick={() => complete(2)} className={confirmBtn}>
                            {t.openedDone} →
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {(active === 3 || active === 4) && (
                    <button type="button" onClick={() => complete(active)} className={primaryBtn}>
                      {t.markDone} →
                    </button>
                  )}

                  {active === 5 && (
                    <span className="inline-flex items-center gap-3 rounded-full bg-surface-subtle px-5 py-3 text-[15px] font-bold">
                      <span className="flex gap-1.5">
                        {[0, 1, 2].map((d) => (
                          <span key={d} className="h-2 w-2 animate-[assistDot_1.2s_ease-in-out_infinite] rounded-full bg-accent" style={{ animationDelay: `${d * 0.18}s` }} />
                        ))}
                      </span>
                      {t.waiting}…
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="mt-9 flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-5">
              <p className="flex items-center gap-2 text-[13px] font-semibold text-muted">
                <span className="h-2 w-2 animate-pulse rounded-full bg-amber-400" />
                {t.waitingHint}
              </p>
              <details className="group relative w-full sm:w-auto">
                <summary className="cursor-pointer list-none text-[13px] font-bold text-accent hover:underline">{t.trouble}</summary>
                <div className="nice-scroll mt-3 max-h-56 space-y-4 overflow-y-auto pr-2 sm:absolute sm:bottom-8 sm:right-0 sm:w-96 sm:rounded-3xl sm:border sm:border-border/80 sm:bg-surface sm:p-6 sm:shadow-xl sm:shadow-foreground/10">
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

        <form method="dialog" className="mt-6 flex justify-end">
          <button type="submit" className="rounded-full border border-border/80 px-5 py-2 text-[13px] font-bold text-muted transition hover:bg-surface-subtle hover:text-foreground">
            {connected ? t.done : t.close}
          </button>
        </form>
      </div>
    </dialog>
  );
}
