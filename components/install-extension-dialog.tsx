"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import {
  fetchExtensionFiles,
  pickInstallFolder,
  supportsDirectFolderInstall,
  writeExtensionFolder,
} from "@/lib/extension-folder";

type Lang = "bn" | "en";
type Mode = "folder" | "zip";
type FolderState = "idle" | "writing" | "done" | "cancelled" | "denied" | "error";

const TEXT = {
  bn: {
    title: "Extension install kori, cholo!",
    subtitle: "Ami ekta ekta kore dekhiye dicchi. Matro 1 minute lagbe.",
    folderReady: "Extension folder ready koro",
    folderWriting: "Folder baniye file bosacchi…",
    folderDone: (loc: string) => `Folder ready ✓ ${loc}`,
    selectThisFolder: "ei folder tai select koro",
    notThisFolder: "eta na",
    folderTreeTitle: "Load unpacked e thik ei folder ta select korba:",
    folderCancelled: "Folder select kora hoy ni. Abar button e click kore Downloads folder ta select koro.",
    folderDenied: "Permission deya hoy ni. Abar try kore Chrome er prompt e Allow click koro, naile folder banano jabe na.",
    folderError: "Folder banate problem hoyeche. Abar try koro, na hole niche zip diye korar option ache.",
    useZip: "Zip download kore korte chai",
    useFolder: "Zip na, direct folder baniye dao",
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
    stepsFolder: [
      { title: "Age extension folder ta ready kori", body: "Nicher button e click korle ekta folder select korar window khulbe. Downloads folder ta select koro, tarpor Chrome permission chaile Allow click koro. Ami Downloads er vitore techwitpro-extension name folder baniye file gula bosiye dibo. Onno ekta khali folder select korle file gula shei folder ei bosbe. Hoye gele thik kon folder ta select korte hobe, chobi diye dekhiye dibo. Zip download ba extract, kichui lagbe na.", short: "Folder ready koro" },
      { title: "Chrome er extensions page kholo", body: "Age address ta copy koro. Tarpor notun tab khule address bar e paste kore Enter dao. Page ta khulle nicher button e click koro.", short: "Extensions page kholo" },
      { title: "Developer mode on koro", body: "Page er upore dan dike Developer mode switch ta on koro. Chobite jekhane dekhano, thik shekhane.", short: "Developer mode on" },
      { title: "Load unpacked diye folder select koro", body: "Load unpacked button e click kore niche chobite dekhano shobuj folder tai select koro. Baire folder ta select korle manifest pabe na. Folder er vitore dhuke file select koro na, folder ta select korei Select Folder dao.", short: "Folder select koro" },
      { title: "Bas, hoye gelo!", body: "Ei page nijei bujhe jabe extension connect hoyeche. Kichu korte hobe na, shudhu ekhane thako.", short: "Connected!" },
    ],
    stepsZip: [
      { title: "Age zip file ta download koro", body: "Nicher button e click korlei ekta zip file download hobe. Bas, ei step e etukui.", short: "Zip download" },
      { title: "Ekhon zip ta extract koro", body: "Download howa zip file tar upor right-click kore “Extract All...” e click koro, tarpor Extract dao. techwitpro-extension name ekta folder ber hobe. Folder ta dekhle nicher button e click koro.", short: "Zip extract koro" },
      { title: "Chrome er extensions page kholo", body: "Age address ta copy koro. Tarpor notun tab khule address bar e paste kore Enter dao. Page ta khulle nicher button e click koro.", short: "Extensions page kholo" },
      { title: "Developer mode on koro", body: "Page er upore dan dike Developer mode switch ta on koro. Chobite jekhane dekhano, thik shekhane.", short: "Developer mode on" },
      { title: "Load unpacked diye folder select koro", body: "Load unpacked button e click kore extract kora techwitpro-extension folder ta select koro. Zip file ta na, folder tai.", short: "Folder select koro" },
      { title: "Bas, hoye gelo!", body: "Ei page nijei bujhe jabe extension connect hoyeche. Kichu korte hobe na, shudhu ekhane thako.", short: "Connected!" },
    ],
    faqsFolder: [
      { q: "Allow permission keno chaiche?", a: "Folder baniye file bosanor jonno Chrome tomar permission chay. Allow click korlei ami shudhu techwitpro-extension folder ta baniye file bosabo, onno kono folder e kichu korbo na." },
      { q: "Vul folder select kore felechi?", a: "Problem nai. Abar prothom step er button e click kore ebar Downloads folder ta select koro. Load unpacked er somoy niche chobite dekhano shobuj folder tai select korba, bairer ta na." },
      { q: "“Manifest file is missing” error dekhacche?", a: "Tumi hoyto bairer folder ta select korecho, manifest ache tar vitore folder e. Load unpacked e abar giye chobite dekhano shobuj folder tai select koro. Tao na hole prothom step ta abar kore folder ta notun kore baniye nao." },
      { q: "Developer mode switch khuje pacchi na?", a: "chrome://extensions page er ekdom upore dan dike switch ta ache. Na dekhle Chrome window ta boro (maximize) kore dekho." },
      { q: "Install korechi, kintu connected dekhacche na?", a: "chrome://extensions page e Techwitpro extension ta on (blue switch) ache kina dekho. Tarpor ei page ta ekbar refresh dao." },
      { q: "Extension update kivabe korbo?", a: "Abar prothom step er button e click kore ager folder tai select koro, file gula nijei notun hoye jabe. Tarpor chrome://extensions page e extension er reload icon e click koro." },
    ],
    faqsZip: [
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
    folderReady: "Prepare the extension folder",
    folderWriting: "Creating the folder and placing files…",
    folderDone: (loc: string) => `Folder ready ✓ ${loc}`,
    selectThisFolder: "select this folder",
    notThisFolder: "not this one",
    folderTreeTitle: "At Load unpacked, select exactly this folder:",
    folderCancelled: "No folder was selected. Click the button again and select the Downloads folder.",
    folderDenied: "Permission was not given. Try again and click Allow on Chrome's prompt, otherwise the folder cannot be created.",
    folderError: "Something went wrong creating the folder. Try again, or use the zip option below.",
    useZip: "I'd rather download the zip",
    useFolder: "No zip, create the folder directly",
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
    stepsFolder: [
      { title: "First, let's prepare the extension folder", body: "Click the button below and a folder picker will open. Select the Downloads folder, then click Allow if Chrome asks for permission. I'll create a folder named techwitpro-extension inside Downloads and place the files there. If you pick another empty folder, the files go directly into it. Either way I'll show you a picture of exactly which folder to select. No zip download, no extracting.", short: "Prepare the folder" },
      { title: "Open Chrome's extensions page", body: "First copy the address. Then open a new tab, paste it in the address bar, and press Enter. When the page opens, click the button below.", short: "Open extensions page" },
      { title: "Turn on Developer mode", body: "Turn on the Developer mode switch at the top right, exactly where the picture shows.", short: "Developer mode on" },
      { title: "Click Load unpacked, select the folder", body: "Click Load unpacked and select the green folder shown in the picture below. Selecting the outer folder will not find the manifest. Select the folder itself, not a file inside it.", short: "Select the folder" },
      { title: "That's it!", body: "This page detects the extension by itself. Just stay here, nothing else to do.", short: "Connected!" },
    ],
    stepsZip: [
      { title: "First, download the zip file", body: "Click the button below and a zip file will download. That's all for this step.", short: "Download zip" },
      { title: "Now extract the zip", body: "Right-click the downloaded zip file, click “Extract All...”, then Extract. A folder named techwitpro-extension will appear. When you see it, click the button below.", short: "Extract the zip" },
      { title: "Open Chrome's extensions page", body: "First copy the address. Then open a new tab, paste it in the address bar, and press Enter. When the page opens, click the button below.", short: "Open extensions page" },
      { title: "Turn on Developer mode", body: "Turn on the Developer mode switch at the top right, exactly where the picture shows.", short: "Developer mode on" },
      { title: "Click Load unpacked, select the folder", body: "Click Load unpacked and select the extracted techwitpro-extension folder. The folder, not the zip file.", short: "Select the folder" },
      { title: "That's it!", body: "This page detects the extension by itself. Just stay here, nothing else to do.", short: "Connected!" },
    ],
    faqsFolder: [
      { q: "Why is it asking for Allow permission?", a: "Chrome asks your permission before a site can create a folder and place files. Clicking Allow only lets me create the techwitpro-extension folder and put its files there, nothing else." },
      { q: "I selected the wrong folder?", a: "No problem. Click the first step's button again and select Downloads this time. At Load unpacked, select the green folder in the picture, not the outer one." },
      { q: "“Manifest file is missing” error?", a: "You probably selected the outer folder; the manifest is in the folder inside it. Go back to Load unpacked and select the green folder in the picture. If it still fails, redo the first step to recreate the folder." },
      { q: "Can't find the Developer mode switch?", a: "It is at the very top right of chrome://extensions. Maximize the Chrome window if you don't see it." },
      { q: "Installed, but it doesn't say connected?", a: "Check the Techwitpro extension is switched on at chrome://extensions, then refresh this page once." },
      { q: "How do I update the extension?", a: "Click the first step's button again and select the same folder as before; the files update themselves. Then click the reload icon at chrome://extensions." },
    ],
    faqsZip: [
      { q: "Can't find Extract All?", a: "Right-click the zip file. On Windows 11 you may need “Show more options” first, then “Extract All...”." },
      { q: "Folder selection not working?", a: "Select the extracted techwitpro-extension folder itself, not the zip file and not a file inside the folder." },
      { q: "“Manifest file is missing” error?", a: "Check if there is another techwitpro-extension folder inside the one you selected — if so, select the inner folder. Otherwise delete the old zip, download the latest zip from the dashboard, and extract again." },
      { q: "Can't find the Developer mode switch?", a: "It is at the very top right of chrome://extensions. Maximize the Chrome window if you don't see it." },
      { q: "Installed, but it doesn't say connected?", a: "Check the Techwitpro extension is switched on at chrome://extensions, then refresh this page once." },
      { q: "How do I update the extension?", a: "Download and extract the new zip, replace the old folder, then click the reload icon at chrome://extensions." },
    ],
  },
} as const;

type StepKind = "folder" | "download" | "extract" | "extensions" | "devmode" | "load" | "connected";
const KINDS: Record<Mode, StepKind[]> = {
  folder: ["folder", "extensions", "devmode", "load", "connected"],
  zip: ["download", "extract", "extensions", "devmode", "load", "connected"],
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
      {kind === "folder" && (
        <>
          {/* folder picker: Downloads highlighted */}
          <rect x="30" y="52" width="150" height="106" rx="12" className="fill-surface stroke-border" strokeWidth="1" />
          <rect x="40" y="62" width="130" height="24" rx="7" className="fill-surface-subtle" />
          <text x="52" y="78" fontSize="12" className="fill-muted font-semibold">📁 Desktop</text>
          <rect x="40" y="92" width="130" height="28" rx="7" className="fill-accent-soft" />
          <text x="52" y="110" fontSize="12.5" className="fill-accent-strong font-bold">📁 Downloads</text>
          <rect x="37" y="89" width="136" height="34" rx="9" fill="none" className={`stroke-accent ${pulse}`} strokeWidth="2" strokeDasharray="5 4" />
          <rect x="40" y="128" width="130" height="24" rx="7" className="fill-surface-subtle" />
          <text x="52" y="144" fontSize="12" className="fill-muted font-semibold">📁 Documents</text>
          {/* arrow to permission card */}
          <path d="M188 105 h20 m0 0 l-7 -7 m7 7 l-7 7" className={`stroke-accent ${pulse}`} strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          {/* permission prompt with Allow highlighted */}
          <g className="animate-[assistFade_.6s_ease]">
            <rect x="216" y="58" width="88" height="94" rx="12" className="fill-surface stroke-border" strokeWidth="1" />
            <rect x="228" y="70" width="64" height="10" rx="5" className="fill-surface-subtle" />
            <rect x="228" y="86" width="48" height="10" rx="5" className="fill-surface-subtle" />
            <rect x="226" y="108" width="68" height="26" rx="13" className="fill-accent" />
            <text x="260" y="125" textAnchor="middle" fontSize="13" className="fill-white font-bold">Allow</text>
            <rect x="223" y="105" width="74" height="32" rx="15" fill="none" className={`stroke-accent ${pulse}`} strokeWidth="2" strokeDasharray="5 4" />
          </g>
        </>
      )}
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
          <rect x="44" y="62" width="52" height="64" rx="8" className="fill-amber-200" />
          <path d="M70 62 v64" className="stroke-amber-400" strokeWidth="4" strokeDasharray="5 4" />
          <text x="70" y="142" textAnchor="middle" fontSize="11" className="fill-muted font-semibold">.zip</text>
          <g className="animate-[assistFade_.6s_ease]">
            <rect x="112" y="52" width="118" height="92" rx="12" className="fill-surface stroke-border" strokeWidth="1" />
            <rect x="122" y="62" width="98" height="20" rx="6" className="fill-surface-subtle" />
            <rect x="118" y="88" width="106" height="24" rx="7" className="fill-accent-soft" />
            <text x="128" y="104" fontSize="12" className="fill-accent-strong font-bold">Extract All...</text>
            <rect x="115" y="85" width="112" height="30" rx="9" fill="none" className={`stroke-accent ${pulse}`} strokeWidth="2" strokeDasharray="5 4" />
            <rect x="122" y="120" width="78" height="16" rx="5" className="fill-surface-subtle" />
          </g>
          <path d="M238 98 h26 m0 0 l-8 -8 m8 8 l-8 8" className={`stroke-accent ${pulse}`} strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M272 78 h14 l6 8 h16 a6 6 0 0 1 6 6 v34 a6 6 0 0 1 -6 6 h-36 a6 6 0 0 1 -6 -6 Z" className="fill-amber-300" transform="translate(-14 6) scale(0.92)" />
          <text x="276" y="152" textAnchor="middle" fontSize="10" className="fill-muted font-semibold">folder</text>
        </>
      )}
      {kind === "extensions" && (
        <>
          <rect x="86" y="12" width="216" height="20" rx="10" className={`fill-surface stroke-accent ${pulse}`} strokeWidth="2" />
          <text x="100" y="26" fontSize="12.5" className="fill-foreground font-mono">chrome://extensions</text>
          <rect x="40" y="64" width="240" height="30" rx="8" className="fill-surface-subtle/80" />
          <rect x="40" y="108" width="170" height="30" rx="8" className="fill-surface-subtle/80" />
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
          <rect x="40" y="56" width="146" height="40" rx="20" className="fill-accent" />
          <text x="113" y="81" textAnchor="middle" fontSize="15" className="fill-white font-bold">Load unpacked</text>
          <rect x="33" y="49" width="160" height="54" rx="25" fill="none" className={`stroke-accent ${pulse}`} strokeWidth="2.5" strokeDasharray="6 4" />
          <rect x="202" y="56" width="78" height="40" rx="20" className="fill-surface-subtle" />
          <rect x="40" y="122" width="240" height="30" rx="8" className="fill-surface-subtle/80" />
          <text x="54" y="142" fontSize="12.5" className="fill-muted font-mono">📁 techwitpro-extension</text>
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

function FolderTree({
  parts,
  title,
  selectLabel,
  notLabel,
}: {
  parts: string[];
  title: string;
  selectLabel: string;
  notLabel: string;
}) {
  if (parts.length === 0) return null;
  return (
    <div className="mt-4 max-w-lg animate-[assistFade_.45s_ease] rounded-3xl border border-border/80 bg-surface/80 p-4 shadow-sm">
      <p className="text-[13px] font-extrabold text-muted">{title}</p>
      <div className="mt-2.5 space-y-1.5">
        {parts.map((part, i) => {
          const isTarget = i === parts.length - 1;
          return (
            <div
              key={`${part}-${i}`}
              style={{ marginLeft: `${i * 26}px` }}
              className={`flex flex-wrap items-center gap-2 rounded-2xl px-3.5 py-2.5 font-mono text-sm font-bold ${
                isTarget
                  ? "bg-emerald-500/12 text-emerald-700 ring-2 ring-emerald-500/50"
                  : "bg-surface-subtle/80 text-muted"
              }`}
            >
              <span>{i > 0 ? "└ 📁" : "📁"} {part}</span>
              {isTarget ? (
                <span className="rounded-full bg-emerald-500 px-2.5 py-0.5 font-sans text-[11px] font-extrabold text-white">
                  ✓ {selectLabel}
                </span>
              ) : (
                <span className="rounded-full bg-red-500/10 px-2.5 py-0.5 font-sans text-[11px] font-extrabold text-red-500">
                  ✕ {notLabel}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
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
  const [modeChoice, setModeChoice] = useState<Mode | null>(null);
  const folderSupported = useSyncExternalStore(
    () => () => {},
    () => supportsDirectFolderInstall(),
    () => false,
  );
  const mode: Mode = modeChoice ?? (folderSupported ? "folder" : "zip");
  const [done, setDone] = useState<boolean[]>(Array(6).fill(false));
  const [active, setActive] = useState(0);
  const [downloaded, setDownloaded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [folderState, setFolderState] = useState<FolderState>("idle");
  const [folderLocation, setFolderLocation] = useState("");
  const [folderPathParts, setFolderPathParts] = useState<string[]>([]);
  const wasConnectedRef = useRef(connected);
  const t = TEXT[lang];
  const steps = mode === "folder" ? t.stepsFolder : t.stepsZip;
  const faqs = mode === "folder" ? t.faqsFolder : t.faqsZip;
  const kinds = KINDS[mode];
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
    if (connected && !wasConnectedRef.current) {
      setDone(Array(6).fill(true));
      setActive(total - 1);
      const dialog = dialogRef.current;
      if (dialog?.open) {
        const id = window.setTimeout(() => dialog.close(), 3500);
        return () => window.clearTimeout(id);
      }
    }
    wasConnectedRef.current = connected;
  }, [connected, dialogRef, total]);

  const complete = (i: number) => {
    setDone((prev) => prev.map((v, j) => (j === i ? true : v)));
    setActive(Math.min(i + 1, total - 1));
  };
  const doneCount = done.slice(0, total).filter(Boolean).length;

  const switchMode = (next: Mode) => {
    setModeChoice(next);
    setDone(Array(6).fill(false));
    setActive(0);
    setDownloaded(false);
    setCopied(false);
    setCopyError(false);
    setFolderState("idle");
    setFolderLocation("");
    setFolderPathParts([]);
  };

  const handleFolder = async () => {
    setFolderState("writing");
    try {
      const picked = await pickInstallFolder();
      const files = await fetchExtensionFiles();
      const { location, pathParts } = await writeExtensionFolder(picked, files);
      setFolderLocation(location);
      setFolderPathParts(pathParts);
      setFolderState("done");
      window.setTimeout(() => complete(0), 1400);
    } catch (err) {
      const name = err instanceof DOMException ? err.name : "";
      if (name === "AbortError") setFolderState("cancelled");
      else if (name === "NotAllowedError") setFolderState("denied");
      else setFolderState("error");
    }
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
                <div className="h-full rounded-full bg-accent transition-all duration-700 ease-out" style={{ width: `${(doneCount / total) * 100}%` }} />
              </div>
              <span className="text-[13px] font-bold text-muted">{t.stepOf(Math.min(active + 1, total), total)}</span>
            </div>

            <div className="mt-7 grid gap-8 md:grid-cols-[200px_1fr]">
              {/* Timeline */}
              <ol className="space-y-0.5">
                {steps.map((step, i) => (
                  <li key={`${mode}-${i}`}>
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
              <div key={`${mode}-${active}`} className="animate-[assistFade_.4s_ease]">
                <Illustration kind={kind} />
                <h2 className="mt-6 text-xl font-extrabold tracking-[-0.01em]">{steps[active].title}</h2>
                <p className="mt-1.5 max-w-lg text-[15px] leading-relaxed text-muted">{steps[active].body}</p>
                {kind === "load" && mode === "folder" && (
                  <FolderTree
                    parts={folderPathParts}
                    title={t.folderTreeTitle}
                    selectLabel={t.selectThisFolder}
                    notLabel={t.notThisFolder}
                  />
                )}

                <div className="mt-6">
                  {kind === "folder" && (
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center gap-4">
                        <button type="button" onClick={handleFolder}
                          disabled={folderState === "writing" || folderState === "done"}
                          className={folderState === "done" ? confirmBtn : primaryBtn}>
                          {folderState === "writing"
                            ? t.folderWriting
                            : folderState === "done"
                              ? t.folderDone(folderLocation)
                              : `📁 ${t.folderReady}`}
                        </button>
                        <button type="button" onClick={() => switchMode("zip")} className={quietLink}>
                          {t.useZip}
                        </button>
                      </div>
                      {folderState === "done" && (
                        <FolderTree
                          parts={folderPathParts}
                          title={t.folderTreeTitle}
                          selectLabel={t.selectThisFolder}
                          notLabel={t.notThisFolder}
                        />
                      )}
                      {(folderState === "cancelled" || folderState === "denied" || folderState === "error") && (
                        <p className="max-w-lg animate-[assistFade_.4s_ease] rounded-2xl bg-amber-400/10 px-4 py-3 text-sm font-semibold leading-relaxed text-amber-700">
                          {folderState === "cancelled" ? t.folderCancelled : folderState === "denied" ? t.folderDenied : t.folderError}
                        </p>
                      )}
                    </div>
                  )}

                  {kind === "download" && (
                    <div className="flex flex-wrap items-center gap-4">
                      <a href="/techwitpro-extension.zip" download
                        onClick={() => { setDownloaded(true); complete(active); }}
                        className={`inline-block ${primaryBtn} ${downloaded ? "!bg-emerald-500 shadow-emerald-500/25" : ""}`}>
                        {downloaded ? t.downloaded : `⬇ ${t.download}`}
                      </a>
                      {folderSupported && (
                        <button type="button" onClick={() => switchMode("folder")} className={quietLink}>
                          {t.useFolder}
                        </button>
                      )}
                    </div>
                  )}

                  {kind === "extract" && (
                    <button type="button" onClick={() => complete(active)} className={confirmBtn}>
                      {t.extractDone} →
                    </button>
                  )}

                  {kind === "extensions" && (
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
                          <button type="button" onClick={() => complete(active)} className={confirmBtn}>
                            {t.openedDone} →
                          </button>
                        </div>
                      )}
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

            {/* Footer */}
            <div className="mt-9 flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-5">
              <p className="flex items-center gap-2 text-[13px] font-semibold text-muted">
                <span className="h-2 w-2 animate-pulse rounded-full bg-amber-400" />
                {t.waitingHint}
              </p>
              <details className="group relative w-full sm:w-auto">
                <summary className="cursor-pointer list-none text-[13px] font-bold text-accent hover:underline">{t.trouble}</summary>
                <div className="nice-scroll mt-3 max-h-56 space-y-4 overflow-y-auto pr-2 sm:absolute sm:bottom-8 sm:right-0 sm:w-96 sm:rounded-3xl sm:border sm:border-border/80 sm:bg-surface sm:p-6 sm:shadow-xl sm:shadow-foreground/10">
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
