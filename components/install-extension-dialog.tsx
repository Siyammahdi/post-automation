"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

// Zip download install, zero choices: the zip lands in Downloads,
// Windows Extract All creates Downloads\techwitpro-extension with
// manifest.json at its root, and she loads exactly that folder.
// A website cannot open File Explorer or chrome://extensions, so
// each step mirrors the exact screen she will see.

type Lang = "bn" | "en";
type StepKind = "download" | "extract" | "extensions" | "devmode" | "load" | "connected";

interface Step {
  title: string;
  short: string;
  lines: string[];
}

const TEXT = {
  bn: {
    title: "Extension install kori, cholo!",
    subtitle: "Ekta ekta kore dekhiye dicchi. Matro 1 minute.",
    downloadButton: "Zip download koro",
    downloaded: "Download hoyeche ✓",
    extractDone: "Extract korechi, porer step",
    pageOpened: "Page khuleche, porer step",
    copyBackup: "Menu khuje na pele address copy koro",
    copy: "Copy koro",
    copied: "Copied ✓",
    copyFail: "Copy hoy ni. Type koro: chrome://extensions",
    pasteSteps: [
      { key: "Ctrl + T", label: "Notun tab" },
      { key: "Ctrl + V", label: "Paste koro" },
      { key: "Enter", label: "Enter dao" },
    ],
    markDone: "Hoyeche, porer step",
    folderWarning: "Zip file na, folder ta select koro.",
    waiting: "Extension er jonno opekkha korchi",
    connectedTitle: "Extension connected!",
    connectedBody: "Setup shesh 🎉 Upload form auto-fill hobe. Publish tumi nije click korba.",
    updateTitle: "Extension connected ache",
    updateBody: "Update korte chaile zip ta download koro.",
    updateButton: "Update zip download koro",
    updateLines: [
      "Downloads e zip ta extract koro.",
      "File replace chaile Replace / Replace all click koro.",
      "Chrome er ⋮ menu → Extensions → Manage extensions kholo.",
      "Techwitpro card er reload ⟳ icon e click koro.",
    ],
    done: "Done",
    close: "Pore korbo",
    trouble: "Problem hocche?",
    stepOf: (a: number, b: number) => `Step ${a} / ${b}`,
    steps: [
      {
        title: "Zip download koro",
        short: "Zip download",
        lines: ["Nicher button e click koro."],
      },
      {
        title: "Zip extract koro",
        short: "Zip extract",
        lines: [
          "Chrome er upore download icon e click koro.",
          "techwitpro-extension.zip er pasher folder icon e click koro.",
          "Zip file e right-click koro. Double-click koro na.",
          "Extract All e click koro.",
          "Extract button e click koro.",
        ],
      },
      {
        title: "Extensions page kholo",
        short: "Extensions page",
        lines: [
          "Chrome er upore dan dike ⋮ menu te click koro.",
          "Extensions e click koro.",
          "Manage extensions e click koro.",
        ],
      },
      {
        title: "Developer mode on koro",
        short: "Developer mode",
        lines: ["Page er upore dan dike Developer mode switch on koro."],
      },
      {
        title: "Folder select koro",
        short: "Folder select",
        lines: [
          "Load unpacked button e click koro.",
          "Downloads folder e jao.",
          "techwitpro-extension folder select koro.",
          "Select Folder click koro.",
        ],
      },
      {
        title: "Bas, hoye gelo!",
        short: "Connected",
        lines: ["Ekhaney thako.", "Install hole nijei green hobe."],
      },
    ] as Step[],
    faqs: [
      {
        q: "Extract All khuje pacchi na?",
        a: "Zip file e right-click koro. Show more options e click koro. Tarpor Extract All paba. WinRAR thakle Extract to techwitpro-extension click koro.",
      },
      {
        q: "Manifest file is missing bolche?",
        a: "Downloads er vitore techwitpro-extension folder tai select korecho kina dekho. Zip file select korle hobe na.",
      },
      {
        q: "Connected dekhacche na?",
        a: "Manage extensions page e Techwitpro extension on ache kina dekho. Tarpor ei page refresh dao.",
      },
    ],
  },
  en: {
    title: "Let's install the extension!",
    subtitle: "One step at a time. About a minute.",
    downloadButton: "Download the zip",
    downloaded: "Downloaded ✓",
    extractDone: "Extracted, next step",
    pageOpened: "Page is open, next step",
    copyBackup: "Can't find the menu? Copy the address",
    copy: "Copy",
    copied: "Copied ✓",
    copyFail: "Could not copy. Type: chrome://extensions",
    pasteSteps: [
      { key: "Ctrl + T", label: "New tab" },
      { key: "Ctrl + V", label: "Paste" },
      { key: "Enter", label: "Press Enter" },
    ],
    markDone: "Done, next step",
    folderWarning: "Select the folder, not the zip file.",
    waiting: "Waiting for the extension",
    connectedTitle: "Extension connected!",
    connectedBody: "Setup complete 🎉 Upload forms will auto-fill. You click Publish yourself.",
    updateTitle: "Extension is connected",
    updateBody: "Download the zip to update it.",
    updateButton: "Download update zip",
    updateLines: [
      "Extract the zip in Downloads.",
      "If asked to replace files, click Replace / Replace all.",
      "Open Chrome's ⋮ menu → Extensions → Manage extensions.",
      "Click the reload ⟳ icon on the Techwitpro card.",
    ],
    done: "Done",
    close: "Later",
    trouble: "Having trouble?",
    stepOf: (a: number, b: number) => `Step ${a} / ${b}`,
    steps: [
      {
        title: "Download the zip",
        short: "Download zip",
        lines: ["Click the button below."],
      },
      {
        title: "Extract the zip",
        short: "Extract zip",
        lines: [
          "Click the download icon at the top of Chrome.",
          "Click the folder icon beside techwitpro-extension.zip.",
          "Right-click the zip file. Do not double-click.",
          "Click Extract All.",
          "Click the Extract button.",
        ],
      },
      {
        title: "Open the extensions page",
        short: "Extensions page",
        lines: [
          "Click the ⋮ menu at Chrome's top right.",
          "Click Extensions.",
          "Click Manage extensions.",
        ],
      },
      {
        title: "Turn on Developer mode",
        short: "Developer mode",
        lines: ["Turn on the Developer mode switch at the top right."],
      },
      {
        title: "Select the folder",
        short: "Select folder",
        lines: [
          "Click the Load unpacked button.",
          "Go to the Downloads folder.",
          "Select the techwitpro-extension folder.",
          "Click Select Folder.",
        ],
      },
      {
        title: "That's it!",
        short: "Connected",
        lines: ["Stay on this page.", "It turns green by itself."],
      },
    ] as Step[],
    faqs: [
      {
        q: "Can't find Extract All?",
        a: "Right-click the zip file. Click Show more options. Then you will see Extract All. With WinRAR, click Extract to techwitpro-extension.",
      },
      {
        q: "It says Manifest file is missing?",
        a: "Check you selected the techwitpro-extension folder inside Downloads. Selecting the zip file will not work.",
      },
      {
        q: "It doesn't say connected?",
        a: "Check the Techwitpro extension is on at Manage extensions. Then refresh this page.",
      },
    ],
  },
};

function Illustration({ kind }: { kind: StepKind }) {
  const pulse = "animate-[assistPulse_1.8s_ease-in-out_infinite]";
  return (
    <svg viewBox="0 0 320 180" className="mx-auto w-full max-w-[420px]" role="img" aria-hidden="true">
      <rect x="6" y="6" width="308" height="168" rx="18" className="fill-surface stroke-border" strokeWidth="1" />
      <path d="M6 24 a18 18 0 0 1 18 -18 h272 a18 18 0 0 1 18 18 v14 H6 Z" className="fill-surface-subtle/70" />
      <circle cx="26" cy="22" r="5" className="fill-red-300" />
      <circle cx="44" cy="22" r="5" className="fill-amber-300" />
      <circle cx="62" cy="22" r="5" className="fill-emerald-400" />

      {kind === "download" && (
        <>
          <circle cx="160" cy="86" r="30" className="fill-accent-soft" />
          <path d="M160 68 v34 m0 0 l-12 -12 m12 12 l12 -12" className={`stroke-accent ${pulse}`} strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="104" y="134" width="112" height="24" rx="6" className="fill-amber-200" />
          <text x="160" y="150" textAnchor="middle" fontSize="11" className="fill-foreground font-semibold">techwitpro-extension.zip</text>
        </>
      )}

      {kind === "extract" && (
        <>
          {/* Sequential real screens: 1 download icon, 2 folder icon in
              Chrome's download popup, 3 right-click menu Extract All,
              4 Extract dialog button. Numbers match the lines. */}
          {[
            { x: 12, n: "1" },
            { x: 88, n: "2" },
            { x: 164, n: "3" },
            { x: 240, n: "4" },
          ].map((panel) => (
            <g key={panel.n}>
              <rect x={panel.x} y="48" width="68" height="116" rx="12" className="fill-surface stroke-border" strokeWidth="1" />
              <circle cx={panel.x + 14} cy="62" r="8" className="fill-accent" />
              <text x={panel.x + 14} y="66" textAnchor="middle" fontSize="10" className="fill-white font-extrabold">{panel.n}</text>
            </g>
          ))}
          {/* 1: Chrome toolbar, download icon highlighted */}
          <rect x="20" y="82" width="52" height="16" rx="8" className="fill-surface-subtle" />
          <path d="M58 86 v8 m0 0 l-4 -4 m4 4 l4 -4 M51 98 h14" className="stroke-accent" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="49" y="80" width="18" height="22" rx="6" fill="none" className={`stroke-accent ${pulse}`} strokeWidth="2" strokeDasharray="4 3" />
          <text x="46" y="122" textAnchor="middle" fontSize="9" className="fill-muted font-semibold">Download</text>
          <text x="46" y="134" textAnchor="middle" fontSize="9" className="fill-muted font-semibold">icon</text>
          {/* 2: download popup row, folder icon highlighted */}
          <rect x="96" y="82" width="52" height="34" rx="8" className="fill-surface-subtle/70" />
          <text x="102" y="96" fontSize="8.5" className="fill-muted font-semibold">techwitpro-</text>
          <text x="102" y="107" fontSize="8.5" className="fill-muted font-semibold">extension.zip</text>
          <path d="M132 112 h4 l2 3 h6 v8 h-12 Z" className="fill-amber-300" transform="translate(-4 -4)" />
          <rect x="126" y="104" width="20" height="18" rx="6" fill="none" className={`stroke-accent ${pulse}`} strokeWidth="2" strokeDasharray="4 3" />
          <text x="122" y="140" textAnchor="middle" fontSize="9" className="fill-muted font-semibold">Folder icon</text>
          {/* 3: Explorer zip + right-click menu, Extract All highlighted */}
          <rect x="172" y="80" width="52" height="18" rx="6" className="fill-amber-200" />
          <text x="198" y="93" textAnchor="middle" fontSize="9" className="fill-foreground font-bold">.zip</text>
          <rect x="172" y="104" width="52" height="38" rx="8" className="fill-surface stroke-border" strokeWidth="1" />
          <rect x="176" y="108" width="44" height="14" rx="5" className="fill-surface-subtle" />
          <rect x="176" y="125" width="44" height="14" rx="5" className="fill-accent-soft" />
          <text x="198" y="135" textAnchor="middle" fontSize="8.5" className="fill-accent-strong font-bold">Extract All</text>
          <rect x="174" y="123" width="48" height="18" rx="7" fill="none" className={`stroke-accent ${pulse}`} strokeWidth="2" strokeDasharray="4 3" />
          <text x="198" y="156" textAnchor="middle" fontSize="9" className="fill-muted font-semibold">Right-click</text>
          {/* 4: Extract dialog, Extract button highlighted */}
          <rect x="248" y="80" width="52" height="44" rx="8" className="fill-surface-subtle/70" />
          <rect x="255" y="88" width="38" height="9" rx="4.5" className="fill-surface" />
          <rect x="255" y="101" width="28" height="9" rx="4.5" className="fill-surface" />
          <rect x="258" y="130" width="34" height="18" rx="9" className="fill-accent" />
          <text x="275" y="143" textAnchor="middle" fontSize="10" className="fill-white font-bold">Extract</text>
          <rect x="255" y="127" width="40" height="24" rx="11" fill="none" className={`stroke-accent ${pulse}`} strokeWidth="2" strokeDasharray="4 3" />
          <text x="274" y="160" textAnchor="middle" fontSize="9" className="fill-muted font-semibold">Extract</text>
          {/* arrows between panels */}
          {[82, 158, 234].map((x) => (
            <path key={x} d={`M${x} 106 h4 m0 0 l-3 -3 m3 3 l-3 3`} className="stroke-accent" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          ))}
        </>
      )}

      {kind === "extensions" && (
        <>
          {/* Chrome toolbar with ⋮ highlighted */}
          <rect x="86" y="12" width="190" height="20" rx="10" className="fill-surface stroke-border" strokeWidth="1" />
          <circle cx="296" cy="16" r="2.2" className="fill-foreground" />
          <circle cx="296" cy="22" r="2.2" className="fill-foreground" />
          <circle cx="296" cy="28" r="2.2" className="fill-foreground" />
          <rect x="284" y="6" width="24" height="32" rx="8" fill="none" className={`stroke-accent ${pulse}`} strokeWidth="2.5" strokeDasharray="5 4" />
          {/* Dropdown: Extensions, then Manage extensions highlighted */}
          <g className="animate-[assistFade_.6s_ease]">
            <rect x="168" y="44" width="136" height="118" rx="12" className="fill-surface stroke-border" strokeWidth="1" />
            <rect x="178" y="54" width="116" height="20" rx="6" className="fill-surface-subtle" />
            <text x="188" y="68" fontSize="11.5" className="fill-muted font-semibold">New tab</text>
            <rect x="178" y="80" width="116" height="24" rx="7" className="fill-accent-soft" />
            <text x="188" y="96" fontSize="12" className="fill-accent-strong font-bold">Extensions</text>
            <text x="284" y="96" fontSize="12" className="fill-accent-strong font-bold">›</text>
            <rect x="178" y="110" width="116" height="24" rx="7" className="fill-accent" />
            <text x="188" y="126" fontSize="11.5" className="fill-white font-bold">Manage extensions</text>
            <rect x="175" y="107" width="122" height="30" rx="9" fill="none" className={`stroke-accent ${pulse}`} strokeWidth="2" strokeDasharray="5 4" />
            <rect x="178" y="140" width="84" height="14" rx="5" className="fill-surface-subtle" />
          </g>
          <rect x="36" y="64" width="104" height="28" rx="8" className="fill-surface-subtle/80" />
          <rect x="36" y="104" width="104" height="28" rx="8" className="fill-surface-subtle/80" />
        </>
      )}

      {kind === "devmode" && (
        <>
          <text x="152" y="26" fontSize="13" className="fill-foreground font-semibold">Developer mode</text>
          <rect x="258" y="11" width="42" height="22" rx="11" className="fill-accent" />
          <circle cx="289" cy="22" r="8" className="fill-white" />
          <rect x="251" y="4" width="56" height="36" rx="13" fill="none" className={`stroke-accent ${pulse}`} strokeWidth="2.5" strokeDasharray="6 4" />
          <rect x="40" y="64" width="240" height="30" rx="8" className="fill-surface-subtle/80" />
          <rect x="40" y="108" width="240" height="30" rx="8" className="fill-surface-subtle/80" />
        </>
      )}

      {kind === "load" && (
        <>
          {/* Folder picker: Downloads left, techwitpro-extension highlighted */}
          <rect x="24" y="48" width="272" height="118" rx="12" className="fill-surface stroke-border" strokeWidth="1" />
          <rect x="24" y="48" width="92" height="118" rx="12" className="fill-surface-subtle/60" />
          <rect x="32" y="60" width="76" height="20" rx="6" className="fill-surface" />
          <text x="40" y="74" fontSize="11" className="fill-muted font-semibold">Desktop</text>
          <rect x="32" y="86" width="76" height="26" rx="7" className="fill-accent-soft" />
          <text x="40" y="103" fontSize="11.5" className="fill-accent-strong font-bold">Downloads</text>
          <rect x="29" y="83" width="82" height="32" rx="9" fill="none" className={`stroke-accent ${pulse}`} strokeWidth="2" strokeDasharray="5 4" />
          <rect x="32" y="118" width="76" height="20" rx="6" className="fill-surface" />
          <text x="40" y="132" fontSize="11" className="fill-muted font-semibold">Documents</text>
          <rect x="128" y="62" width="156" height="34" rx="9" className="fill-accent-soft" />
          <text x="140" y="84" fontSize="12.5" className="fill-accent-strong font-bold">📁 techwitpro-extension</text>
          <rect x="125" y="59" width="162" height="40" rx="11" fill="none" className={`stroke-accent ${pulse}`} strokeWidth="2.5" strokeDasharray="6 4" />
          <rect x="128" y="106" width="120" height="22" rx="7" className="fill-surface-subtle" />
          <text x="140" y="121" fontSize="11.5" className="fill-muted font-semibold">📁 other-folder</text>
          <rect x="196" y="140" width="88" height="18" rx="9" className="fill-accent" />
          <text x="240" y="153" textAnchor="middle" fontSize="10.5" className="fill-white font-bold">Select Folder</text>
        </>
      )}

      {kind === "connected" && (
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
  const kinds: StepKind[] = ["download", "extract", "extensions", "devmode", "load", "connected"];
  const [done, setDone] = useState<boolean[]>(Array(6).fill(false));
  const [active, setActive] = useState(0);
  const [downloaded, setDownloaded] = useState(false);
  const [showCopyBackup, setShowCopyBackup] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [justInstalled, setJustInstalled] = useState(false);
  const wasConnectedRef = useRef(connected);
  const t = TEXT[lang];
  const steps = t.steps;
  const faqs = t.faqs;
  const total = steps.length;
  const kind = kinds[Math.min(active, total - 1)];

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
    if (connected && !wasConnectedRef.current && dialogRef.current?.open) {
      setJustInstalled(true);
      setDone(Array(6).fill(true));
      setActive(total - 1);
      const dialog = dialogRef.current;
      const id = window.setTimeout(() => dialog.close(), 3500);
      wasConnectedRef.current = connected;
      return () => window.clearTimeout(id);
    }
    wasConnectedRef.current = connected;
  }, [connected, dialogRef, total]);

  const complete = (i: number) => {
    setDone((prev) => prev.map((v, j) => (j === i ? true : v)));
    setActive(Math.min(i + 1, total - 1));
  };
  const doneCount = done.slice(0, total).filter(Boolean).length;

  const resetOnClose = () => {
    setJustInstalled(false);
    setDone(Array(6).fill(false));
    setActive(0);
    setDownloaded(false);
    setShowCopyBackup(false);
    setCopied(false);
    setCopyError(false);
  };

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
    "rounded-full bg-accent px-7 py-3.5 text-[15px] font-bold text-white shadow-md shadow-accent/25 transition hover:bg-accent-strong active:scale-[0.98] disabled:cursor-wait disabled:opacity-70";
  const confirmBtn =
    "rounded-full bg-emerald-500 px-7 py-3.5 text-[15px] font-bold text-white shadow-md shadow-emerald-500/25 transition hover:bg-emerald-600 active:scale-[0.98] animate-[assistFade_.4s_ease]";
  const quietLink = "text-[13px] font-bold text-muted underline-offset-4 transition hover:text-accent hover:underline";

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="install-ext-title"
      onClose={resetOnClose}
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

        {connected && justInstalled ? (
          <div className="animate-[assistFade_.5s_ease] py-12 text-center">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500 text-4xl font-bold text-white shadow-lg shadow-emerald-500/25">✓</div>
            <p className="mt-5 text-2xl font-extrabold text-emerald-600">{t.connectedTitle}</p>
            <p className="mx-auto mt-2 max-w-md text-[15px] leading-relaxed text-muted">{t.connectedBody}</p>
          </div>
        ) : connected ? (
          <div className="animate-[assistFade_.5s_ease] py-10 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500 text-3xl font-bold text-white shadow-lg shadow-emerald-500/25">✓</div>
            <p className="mt-4 text-2xl font-extrabold text-emerald-600">{t.updateTitle}</p>
            <p className="mt-1.5 text-[15px] text-muted">{t.updateBody}</p>
            <p className="mx-auto mt-4 w-fit rounded-full bg-surface-subtle px-4 py-2 font-mono text-sm font-bold">{`Downloads \\ techwitpro-extension`}</p>
            <div className="mt-6">
              <a href="/techwitpro-extension.zip" download
                onClick={() => setDownloaded(true)}
                className={`inline-block ${downloaded ? confirmBtn : primaryBtn}`}>
                {downloaded ? t.downloaded : `⬇ ${t.updateButton}`}
              </a>
            </div>
            {downloaded && (
              <ol className="mx-auto mt-6 max-w-md space-y-2 text-left">
                {t.updateLines.map((line, i) => (
                  <li key={line} className="flex items-start gap-2.5 text-[15px] font-semibold">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[12px] font-extrabold text-accent-strong">{i + 1}</span>
                    {line}
                  </li>
                ))}
              </ol>
            )}
          </div>
        ) : (
          <>
            {/* Progress */}
            <div className="mt-8 flex items-center gap-3.5">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-subtle">
                <div className="h-full rounded-full bg-accent transition-all duration-700 ease-out" style={{ width: `${(doneCount / total) * 100}%` }} />
              </div>
              <span className="text-[13px] font-bold text-muted">{t.stepOf(Math.min(active + 1, total), total)}</span>
            </div>

            <div className="mt-7 grid gap-8 md:grid-cols-[200px_1fr]">
              {/* Timeline */}
              <ol className="space-y-0.5">
                {steps.map((step, i) => (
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

              {/* Stage: one step, one action */}
              <div key={active} className="animate-[assistFade_.4s_ease]">
                <Illustration kind={kind} />
                <h2 className="mt-6 text-xl font-extrabold tracking-[-0.01em]">{steps[active].title}</h2>
                <ol className="mt-3 space-y-2">
                  {steps[active].lines.map((line, i) => (
                    <li key={line} className="flex items-start gap-2.5 text-[15px] font-semibold leading-relaxed">
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[12px] font-extrabold text-accent-strong">{i + 1}</span>
                      {line}
                    </li>
                  ))}
                </ol>
                {(kind === "load" || kind === "extract") && (
                  <p className="mt-4 w-fit rounded-full bg-surface-subtle px-4 py-2 font-mono text-sm font-bold">{"Downloads \\ techwitpro-extension"}</p>
                )}
                {kind === "load" && (
                  <p className="mt-3 w-fit rounded-2xl bg-amber-400/10 px-4 py-2.5 text-sm font-bold text-amber-700">⚠️ {t.folderWarning}</p>
                )}

                <div className="mt-6">
                  {kind === "download" && (
                    <a href="/techwitpro-extension.zip" download
                      onClick={() => { setDownloaded(true); window.setTimeout(() => complete(active), 900); }}
                      className={`inline-block ${primaryBtn} ${downloaded ? "!bg-emerald-500 shadow-emerald-500/25" : ""}`}>
                      {downloaded ? t.downloaded : `⬇ ${t.downloadButton}`}
                    </a>
                  )}

                  {kind === "extract" && (
                    <button type="button" onClick={() => complete(active)} className={confirmBtn}>
                      {t.extractDone} →
                    </button>
                  )}

                  {kind === "extensions" && (
                    <div className="space-y-5">
                      <button type="button" onClick={() => complete(active)} className={confirmBtn}>
                        {t.pageOpened} →
                      </button>
                      <div>
                        {!showCopyBackup ? (
                          <button type="button" onClick={() => setShowCopyBackup(true)} className={quietLink}>
                            {t.copyBackup}
                          </button>
                        ) : (
                          <div className="animate-[assistFade_.4s_ease] space-y-4">
                            <div className="flex flex-wrap items-center gap-3">
                              <code className="rounded-xl bg-surface-subtle px-4 py-3 font-mono text-[15px] font-semibold">chrome://extensions</code>
                              <button type="button" onClick={handleCopy} className={copied ? confirmBtn : primaryBtn}>
                                {copied ? t.copied : t.copy}
                              </button>
                              {copyError && <span className="text-sm font-semibold text-red-500">{t.copyFail}</span>}
                            </div>
                            {copied && (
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
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {(kind === "devmode" || kind === "load") && (
                    <button type="button" onClick={() => complete(active)} className={primaryBtn}>
                      {t.markDone} →
                    </button>
                  )}

                  {kind === "connected" && (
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

            {/* Help: 3 short answers only */}
            <div className="mt-9 border-t border-border/70 pt-5">
              <details className="group relative">
                <summary className="cursor-pointer list-none text-[13px] font-bold text-accent hover:underline">{t.trouble}</summary>
                <div className="nice-scroll mt-3 max-h-56 space-y-4 overflow-y-auto pr-2 sm:absolute sm:bottom-8 sm:left-0 sm:w-96 sm:rounded-3xl sm:border sm:border-border/80 sm:bg-surface sm:p-6 sm:shadow-xl sm:shadow-foreground/10">
                  {faqs.map((faq) => (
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
