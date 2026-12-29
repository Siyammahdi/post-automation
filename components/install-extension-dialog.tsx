"use client";

import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";

// Zip download install, zero choices: the zip lands in Downloads,
// Windows Extract All creates Downloads\techwitpro-extension with
// manifest.json at its root, and she loads exactly that folder.
// A website cannot open File Explorer or chrome://extensions, so
// each step mirrors the exact screen she will see. The illustration
// plays a looped mini-demo synced to the numbered micro-actions:
// same number lights up on both sides, cursor travels to the click.

type Lang = "bn" | "en";
type StepKind = "download" | "extract" | "extensions" | "devmode" | "load" | "connected";

interface Step {
  title: string;
  short: string;
  purpose: string;
  status: string;
  lines: string[];
}

const RAIL = ["Download", "Extract", "Extensions", "Developer", "Folder", "Done"];

// The exact UI word to look for, per micro-action.
const CHIPS: Record<StepKind, string[]> = {
  download: ["Zip"],
  extract: ["download icon", "folder icon", "right-click", "Extract All", "Extract"],
  extensions: ["Copy", "Ctrl + T", "Ctrl + V", "Enter"],
  devmode: ["Developer mode"],
  load: ["Load unpacked", "Downloads", "techwitpro-extension", "Select Folder"],
  connected: ["green"],
};

const TEXT = {
  bn: {
    title: "Extension install kori, cholo!",
    subtitle: "Ekta ekta kore dekhiye dicchi. Matro 1 minute.",
    liveDemo: "Live demo",
    hint: "Ekhon sudhu ei click ta",
    back: "Back",
    downloadButton: "Zip download koro",
    downloaded: "Download hoyeche",
    extractDone: "Extract korechi, porer step",
    pageOpened: "Page khuleche, porer step",
    copy: "Copy koro",
    copied: "Copied, ekhon Ctrl+T chap dao",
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
    connectedBody: "Setup shesh. Upload form auto-fill hobe. Publish tumi nije click korba.",
    updateTitle: "Extension connected ache",
    updateBody: "Update korte chaile zip ta download koro.",
    updateButton: "Update zip download koro",
    updateLines: [
      "Downloads e zip ta extract koro.",
      "File replace chaile Replace / Replace all click koro.",
      "chrome://extensions copy koro.",
      "Ctrl+T, Ctrl+V, Enter chap dao.",
      "Techwitpro card er reload ⟳ icon e click koro.",
    ],
    done: "Done",
    close: "Pore korbo",
    trouble: "Problem hocche?",
    stepOf: (a: number, b: number) => `Step ${a} / ${b} · ~1 minute`,
    steps: [
      {
        title: "Zip download koro",
        short: "Zip download",
        purpose: "Extension er file ta computer e nambe.",
        status: "Prothome zip ta namai",
        lines: ["Nicher button e click koro."],
      },
      {
        title: "Zip extract koro",
        short: "Zip extract",
        purpose: "Zip khulle techwitpro-extension folder paba.",
        status: "Ekhon zip ta khuli",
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
        purpose: "Chrome er extensions page e jete hobe.",
        status: "Address ta copy-paste kori",
        lines: [
          "Nicher Copy button e click koro.",
          "Ctrl+T chap dao, notun tab khulbe.",
          "Ctrl+V chap dao, address boshe jabe.",
          "Enter chap dao.",
        ],
      },
      {
        title: "Developer mode on koro",
        short: "Developer mode",
        purpose: "On korlei folder load korar button ashbe.",
        status: "Ekta switch on korte hobe",
        lines: ["Page er upore dan dike Developer mode switch on koro."],
      },
      {
        title: "Folder select koro",
        short: "Folder select",
        purpose: "Extract kora folder tai Chrome ke dao.",
        status: "Shesh kaj, folder ta select kori",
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
        purpose: "Install hole ekhanei green dekhabe.",
        status: "Connected howar opekkha",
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
        a: "Extensions page e Techwitpro extension on ache kina dekho. Tarpor ei page refresh dao.",
      },
    ],
  },
  en: {
    title: "Let's install the extension!",
    subtitle: "One step at a time. About a minute.",
    liveDemo: "Live demo",
    hint: "Just this one click now",
    back: "Back",
    downloadButton: "Download the zip",
    downloaded: "Downloaded",
    extractDone: "Extracted, next step",
    pageOpened: "Page is open, next step",
    copy: "Copy",
    copied: "Copied, now press Ctrl+T",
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
    connectedBody: "Setup complete. Upload forms will auto-fill. You click Publish yourself.",
    updateTitle: "Extension is connected",
    updateBody: "Download the zip to update it.",
    updateButton: "Download update zip",
    updateLines: [
      "Extract the zip in Downloads.",
      "If asked to replace files, click Replace / Replace all.",
      "Copy chrome://extensions.",
      "Press Ctrl+T, Ctrl+V, Enter.",
      "Click the reload ⟳ icon on the Techwitpro card.",
    ],
    done: "Done",
    close: "Later",
    trouble: "Having trouble?",
    stepOf: (a: number, b: number) => `Step ${a} / ${b} · ~1 minute`,
    steps: [
      {
        title: "Download the zip",
        short: "Download zip",
        purpose: "The extension file downloads to your computer.",
        status: "First, let's get the zip",
        lines: ["Click the button below."],
      },
      {
        title: "Extract the zip",
        short: "Extract zip",
        purpose: "Extracting gives you the techwitpro-extension folder.",
        status: "Now let's open the zip",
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
        purpose: "We need Chrome's extensions page.",
        status: "Copy-paste the address",
        lines: [
          "Click the Copy button below.",
          "Press Ctrl+T, a new tab opens.",
          "Press Ctrl+V, the address appears.",
          "Press Enter.",
        ],
      },
      {
        title: "Turn on Developer mode",
        short: "Developer mode",
        purpose: "Turning it on reveals the folder load button.",
        status: "One switch to turn on",
        lines: ["Turn on the Developer mode switch at the top right."],
      },
      {
        title: "Select the folder",
        short: "Select folder",
        purpose: "Give Chrome the extracted folder.",
        status: "Last task, select the folder",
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
        purpose: "Once installed, this turns green by itself.",
        status: "Waiting to connect",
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
        a: "Check the Techwitpro extension is on at the extensions page. Then refresh this page.",
      },
    ],
  },
};

/* ---------- illustration primitives ---------- */

function Ring({ x, y, w, h, r = 12 }: { x: number; y: number; w: number; h: number; r?: number }) {
  return (
    <rect x={x} y={y} width={w} height={h} rx={r} fill="none"
      className="assist-target stroke-accent" strokeWidth="2.5" strokeDasharray="6 4" />
  );
}

function Cursor({ x, y }: { x: number; y: number }) {
  return (
    <g className="assist-cursor" style={{ transform: `translate(${x}px, ${y}px)` }}>
      <circle r="13" className="fill-accent/15" />
      <path d="M0 0 L0 17 L4.5 12.5 L7.5 19 L10.5 17.5 L7.5 11 L13 11 Z"
        className="fill-foreground stroke-white" strokeWidth="1.6" strokeLinejoin="round" />
    </g>
  );
}

function Badge({ x, y, n }: { x: number; y: number; n: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r="11" className="fill-accent stroke-white" strokeWidth="2.5" />
      <text x={x} y={y + 4} textAnchor="middle" fontSize="11" className="fill-white font-extrabold">{n}</text>
    </g>
  );
}

function Screen({ label }: { label: string }) {
  return (
    <>
      <rect x="8" y="8" width="344" height="224" rx="18" className="fill-surface stroke-border" strokeWidth="1" />
      <path d="M8 26 a18 18 0 0 1 18 -18 h308 a18 18 0 0 1 18 18 v12 H8 Z" className="fill-surface-subtle/80" />
      <circle cx="28" cy="23" r="5" className="fill-red-300" />
      <circle cx="46" cy="23" r="5" className="fill-amber-300" />
      <circle cx="64" cy="23" r="5" className="fill-emerald-400" />
      <rect x="84" y="13" width="190" height="20" rx="10" className="fill-surface" />
      <text x="96" y="27" fontSize="11" className="fill-muted font-semibold font-mono">{label}</text>
    </>
  );
}

function FolderGlyph({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M0 4 a3 3 0 0 1 3 -3 h7 l3 4 h11 a3 3 0 0 1 3 3 v12 a3 3 0 0 1 -3 3 H3 a3 3 0 0 1 -3 -3 Z" className="fill-amber-300" />
      <path d="M0 9 h27 l-2.5 11 a3 3 0 0 1 -3 2.4 H4 a3 3 0 0 1 -3 -2.6 Z" className="fill-amber-200" />
    </g>
  );
}

function ZipGlyph({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <rect width="27" height="24" rx="5" className="fill-amber-200" />
      <rect x="11" width="5" height="24" className="fill-amber-400/70" />
      <text x="13.5" y="16" textAnchor="middle" fontSize="7" className="fill-foreground font-extrabold">ZIP</text>
    </g>
  );
}

/* One scene per micro-action; the scene number always matches the
   highlighted line on the right. */
function Illustration({ kind, line }: { kind: StepKind; line: number }) {
  const sceneKey = `${kind}-${line}`;
  let cursor: [number, number] = [180, 130];
  let body: React.ReactNode = null;

  if (kind === "download") {
    cursor = [180, 118];
    body = (
      <>
        <Screen label="techwitpro dashboard" />
        <circle cx="180" cy="104" r="34" className="fill-accent-soft" />
        <g className="assist-arrow-bounce">
          <path d="M180 84 v38 m0 0 l-13 -13 m13 13 l13 -13" className="stroke-accent" strokeWidth="6.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <rect x="98" y="158" width="164" height="34" rx="10" className="fill-amber-200" />
        <text x="180" y="180" textAnchor="middle" fontSize="13" className="fill-foreground font-bold font-mono">techwitpro-extension.zip</text>
        <Ring x={92} y={152} w={176} h={46} r={14} />
        <Badge x={92} y={152} n={1} />
      </>
    );
  } else if (kind === "extract") {
    if (line === 0) {
      cursor = [312, 30];
      body = (
        <>
          <Screen label="Chrome" />
          <rect x="84" y="13" width="190" height="20" rx="10" className="fill-surface" />
          <path d="M312 16 v11 m0 0 l-5 -5 m5 5 l5 -5 M303 31 h18" className="stroke-accent" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <Ring x={298} y={9} w={28} h={28} r={9} />
          <Badge x={298} y={9} n={1} />
          <rect x="52" y="86" width="256" height="18" rx="9" className="fill-surface-subtle" />
          <rect x="52" y="118" width="200" height="18" rx="9" className="fill-surface-subtle" />
          <rect x="52" y="150" width="228" height="18" rx="9" className="fill-surface-subtle/70" />
        </>
      );
    } else if (line === 1) {
      cursor = [292, 104];
      body = (
        <>
          <Screen label="Chrome downloads" />
          <rect x="52" y="62" width="256" height="76" rx="14" className="fill-surface stroke-border" strokeWidth="1" />
          <ZipGlyph x={70} y={86} scale={1.5} />
          <text x="122" y="98" fontSize="13.5" className="fill-foreground font-bold font-mono">techwitpro-extension.zip</text>
          <text x="122" y="119" fontSize="11.5" className="fill-muted font-semibold">Download complete</text>
          <FolderGlyph x={278} y={88} scale={1.15} />
          <Ring x={270} y={80} w={46} h={42} r={12} />
          <Badge x={270} y={80} n={2} />
          <rect x="52" y="162" width="180" height="16" rx="8" className="fill-surface-subtle" />
        </>
      );
    } else if (line === 2) {
      cursor = [128, 104];
      body = (
        <>
          <Screen label="Downloads" />
          <rect x="40" y="58" width="200" height="52" rx="12" className="fill-accent-soft" />
          <ZipGlyph x={58} y={72} scale={1.35} />
          <text x="108" y="90" fontSize="13" className="fill-foreground font-bold font-mono">techwitpro-</text>
          <text x="108" y="107" fontSize="13" className="fill-foreground font-bold font-mono">extension.zip</text>
          <Ring x={34} y={52} w={212} h={64} r={14} />
          <Badge x={34} y={52} n={3} />
          <rect x="150" y="118" width="150" height="86" rx="12" className="fill-surface stroke-border" strokeWidth="1" />
          <rect x="162" y="130" width="126" height="16" rx="6" className="fill-surface-subtle" />
          <rect x="162" y="154" width="126" height="16" rx="6" className="fill-surface-subtle" />
          <rect x="162" y="178" width="90" height="16" rx="6" className="fill-surface-subtle" />
          <text x="52" y="196" fontSize="12" className="fill-muted font-bold">Right-click, double-click na</text>
        </>
      );
    } else if (line === 3) {
      cursor = [196, 132];
      body = (
        <>
          <Screen label="Downloads" />
          <rect x="40" y="58" width="200" height="44" rx="12" className="fill-surface-subtle/70" />
          <ZipGlyph x={56} y={68} scale={1.1} />
          <text x="100" y="87" fontSize="12" className="fill-muted font-bold font-mono">techwitpro-extension.zip</text>
          <rect x="120" y="104" width="180" height="108" rx="14" className="fill-surface stroke-border" strokeWidth="1" />
          <rect x="132" y="116" width="156" height="20" rx="7" className="fill-surface-subtle" />
          <text x="144" y="130" fontSize="12" className="fill-muted font-semibold">Open</text>
          <rect x="132" y="142" width="156" height="26" rx="8" className="fill-accent-soft" />
          <text x="144" y="160" fontSize="13.5" className="fill-accent-strong font-extrabold">Extract All…</text>
          <Ring x={127} y={138} w={166} h={34} r={10} />
          <Badge x={127} y={138} n={4} />
          <rect x="132" y="176" width="156" height="20" rx="7" className="fill-surface-subtle" />
          <text x="144" y="190" fontSize="12" className="fill-muted font-semibold">Properties</text>
        </>
      );
    } else {
      cursor = [262, 184];
      body = (
        <>
          <Screen label="Extract Compressed Folders" />
          <text x="48" y="76" fontSize="12.5" className="fill-muted font-semibold">Files will be extracted to this folder:</text>
          <rect x="48" y="88" width="264" height="34" rx="10" className="fill-surface-subtle" />
          <text x="62" y="110" fontSize="12.5" className="fill-foreground font-bold font-mono">Downloads\techwitpro-extension</text>
          <rect x="48" y="138" width="18" height="18" rx="5" className="fill-accent" />
          <path d="M52 147 l4 4 l7 -8" className="stroke-white" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <text x="76" y="152" fontSize="12" className="fill-muted font-semibold">Show extracted files when complete</text>
          <rect x="224" y="172" width="88" height="34" rx="17" className="fill-accent" />
          <text x="268" y="194" textAnchor="middle" fontSize="14" className="fill-white font-extrabold">Extract</text>
          <Ring x={218} y={167} w={100} h={44} r={20} />
          <Badge x={218} y={167} n={5} />
        </>
      );
    }
  } else if (kind === "extensions") {
    if (line === 0) {
      cursor = [262, 126];
      body = (
        <>
          <Screen label="techwitpro dashboard" />
          <rect x="44" y="92" width="196" height="52" rx="14" className="fill-surface-subtle" />
          <text x="62" y="124" fontSize="15" className="fill-foreground font-bold font-mono">chrome://extensions</text>
          <rect x="252" y="92" width="72" height="52" rx="14" className="fill-accent" />
          <text x="288" y="124" textAnchor="middle" fontSize="15" className="fill-white font-extrabold">Copy</text>
          <Ring x={246} y={86} w={84} h={64} r={16} />
          <Badge x={246} y={86} n={1} />
          <rect x="44" y="168" width="220" height="16" rx="8" className="fill-surface-subtle" />
        </>
      );
    } else {
      const keys = ["Ctrl + T", "Ctrl + V", "Enter"];
      const labels = ["New tab", "Paste", "Extensions page"];
      const idx = line - 1;
      cursor = [180, 158];
      body = (
        <>
          <Screen label={line === 1 ? "New tab" : "chrome://extensions"} />
          {line >= 2 && (
            <text x="96" y="27" fontSize="11" className="fill-foreground font-bold font-mono">chrome://extensions</text>
          )}
          <g style={{ transform: "translateY(4px)", transition: "transform .25s ease" }}>
            <rect x="118" y="78" width="124" height="56" rx="16" className="fill-accent-soft stroke-accent/40" strokeWidth="1.5" />
            <rect x="118" y="128" width="124" height="8" rx="4" className="fill-accent/30" />
            <text x="180" y="113" textAnchor="middle" fontSize="19" className="fill-accent-strong font-extrabold">{keys[idx]}</text>
          </g>
          <Ring x={110} y={70} w={140} h={72} r={18} />
          <Badge x={110} y={70} n={line + 1} />
          <text x="180" y="176" textAnchor="middle" fontSize="13.5" className="fill-muted font-bold">{labels[idx]}</text>
          <g opacity="0.45">
            {keys.map((k, i) => (
              <g key={k}>
                <rect x={96 + i * 62} y="192" width="52" height="22" rx="8" className={i === idx ? "fill-accent" : "fill-surface-subtle"} />
                <text x={122 + i * 62} y="207" textAnchor="middle" fontSize="10" className={i === idx ? "fill-white font-extrabold" : "fill-muted font-bold"}>{k}</text>
              </g>
            ))}
          </g>
        </>
      );
    }
  } else if (kind === "devmode") {
    cursor = [292, 76];
    body = (
      <>
        <Screen label="chrome://extensions" />
        <text x="44" y="84" fontSize="17" className="fill-foreground font-extrabold">Extensions</text>
        <text x="196" y="84" fontSize="13.5" className="fill-foreground font-bold">Developer mode</text>
        <rect x="296" y="64" width="48" height="26" rx="13" className="assist-toggle-track" />
        <circle cx="309" cy="77" r="10" className="assist-toggle-knob fill-white" />
        <Ring x={190} y={52} w={162} h={50} r={16} />
        <Badge x={190} y={52} n={1} />
        <rect x="44" y="118" width="272" height="38" rx="12" className="fill-surface-subtle/80" />
        <rect x="44" y="168" width="272" height="38" rx="12" className="fill-surface-subtle/60" />
      </>
    );
  } else if (kind === "load") {
    if (line === 0) {
      cursor = [104, 92];
      body = (
        <>
          <Screen label="chrome://extensions" />
          <text x="44" y="72" fontSize="16" className="fill-foreground font-extrabold">Extensions</text>
          <rect x="44" y="88" width="132" height="38" rx="12" className="fill-accent-soft" />
          <text x="110" y="112" textAnchor="middle" fontSize="14" className="fill-accent-strong font-extrabold">Load unpacked</text>
          <Ring x={38} y={82} w={144} h={50} r={14} />
          <Badge x={38} y={82} n={1} />
          <rect x="190" y="88" width="126" height="38" rx="12" className="fill-surface-subtle" />
          <text x="253" y="112" textAnchor="middle" fontSize="13" className="fill-muted font-bold">Pack extension</text>
          <rect x="44" y="148" width="272" height="42" rx="12" className="fill-surface-subtle/70" />
        </>
      );
    } else {
      cursor = line === 1 ? [92, 118] : line === 2 ? [224, 92] : [268, 192];
      body = (
        <>
          <Screen label="Select the extension directory" />
          <rect x="28" y="52" width="104" height="164" rx="12" className="fill-surface-subtle/60" />
          <rect x="38" y="66" width="84" height="26" rx="8" className="fill-surface" />
          <text x="48" y="84" fontSize="12" className="fill-muted font-semibold">Desktop</text>
          <rect x="38" y="100" width="84" height="30" rx="9" className={line === 1 ? "fill-accent-soft" : "fill-surface"} />
          <text x="48" y="120" fontSize="12.5" className={line === 1 ? "fill-accent-strong font-extrabold" : "fill-muted font-semibold"}>Downloads</text>
          {line === 1 && <><Ring x={33} y={95} w={94} h={40} r={11} /><Badge x={33} y={95} n={2} /></>}
          <rect x="38" y="140" width="84" height="26" rx="8" className="fill-surface" />
          <text x="48" y="158" fontSize="12" className="fill-muted font-semibold">Documents</text>
          <rect x="146" y="66" width="182" height="44" rx="12" className={line === 2 ? "fill-accent-soft" : "fill-surface-subtle/70"} />
          <FolderGlyph x={160} y={78} scale={0.95} />
          <text x="196" y="94" fontSize="13" className={line === 2 ? "fill-accent-strong font-extrabold" : "fill-foreground font-bold"}>techwitpro-extension</text>
          {line === 2 && <><Ring x={140} y={60} w={194} h={56} r={14} /><Badge x={140} y={60} n={3} /></>}
          <rect x="146" y="124" width="150" height="32" rx="10" className="fill-surface-subtle/60" />
          <FolderGlyph x={158} y={131} scale={0.75} />
          <text x="188" y="145" fontSize="12" className="fill-muted font-semibold">other-folder</text>
          <rect x="216" y="182" width="112" height="32" rx="16" className={line === 3 ? "fill-accent" : "fill-surface-subtle"} />
          <text x="272" y="203" textAnchor="middle" fontSize="13" className={line === 3 ? "fill-white font-extrabold" : "fill-muted font-bold"}>Select Folder</text>
          {line === 3 && <><Ring x={210} y={177} w={124} h={42} r={19} /><Badge x={210} y={177} n={4} /></>}
        </>
      );
    }
  } else {
    cursor = [286, 190];
    body = (
      <>
        <Screen label="techwitpro dashboard" />
        <circle cx="180" cy="122" r="44" className="fill-emerald-500" />
        <path d="M156 122 l17 17 l33 -36" className="stroke-white" strokeWidth="9" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="180" cy="122" r="56" fill="none" className="assist-target stroke-emerald-300" strokeWidth="2.5" strokeDasharray="6 5" />
        <text x="180" y="206" textAnchor="middle" fontSize="13.5" className="fill-emerald-600 font-extrabold">Connected</text>
      </>
    );
  }

  return (
    <svg viewBox="0 0 360 240" className="w-full" role="img" aria-hidden="true">
      <g key={sceneKey} className="assist-scene">{body}</g>
      <Cursor x={cursor[0]} y={cursor[1]} />
    </svg>
  );
}

function CheckMark({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`assist-check ${className}`} fill="none" aria-hidden="true">
      <path d="M4.5 12.5 l5 5 L19.5 6.5" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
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
  const [direction, setDirection] = useState<1 | -1>(1);
  const [activeLine, setActiveLine] = useState(0);
  const [downloaded, setDownloaded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [justInstalled, setJustInstalled] = useState(false);
  const wasConnectedRef = useRef(connected);
  const [demoPaused, setDemoPaused] = useState(false);
  const pauseTimerRef = useRef<number | undefined>(undefined);
  const t = TEXT[lang];
  const steps = t.steps;
  const total = steps.length;
  const kind = kinds[Math.min(active, total - 1)];
  const step = steps[active];
  const isUpdate = connected && !justInstalled;
  const demoLines = isUpdate ? t.updateLines : step.lines;
  const demoLine = Math.min(activeLine, demoLines.length - 1);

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

  // Looped mini-demo: advance the highlighted micro-action, calm pause
  // at the end of the sequence. Pauses while closed or after a manual
  // line tap, and never runs under prefers-reduced-motion.
  useEffect(() => {
    if (demoLines.length < 2 || demoPaused) return;
    if (isUpdate && !downloaded) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const delay = demoLine >= demoLines.length - 1 ? 2600 : 1700;
    const id = window.setTimeout(() => {
      if (!dialogRef.current?.open) return;
      setActiveLine((prev) => (prev + 1) % demoLines.length);
    }, delay);
    return () => window.clearTimeout(id);
  }, [active, activeLine, demoLine, demoLines.length, dialogRef, isUpdate, downloaded, demoPaused]);

  const goTo = (i: number) => {
    const next = Math.max(0, Math.min(i, total - 1));
    setDirection(next >= active ? 1 : -1);
    setActive(next);
    setActiveLine(0);
    setHelpOpen(false);
  };
  const complete = (i: number) => {
    setDone((prev) => prev.map((v, j) => (j === i ? true : v)));
    goTo(i + 1);
  };
  const pauseDemo = (ms: number) => {
    setDemoPaused(true);
    window.clearTimeout(pauseTimerRef.current);
    pauseTimerRef.current = window.setTimeout(() => setDemoPaused(false), ms);
  };
  const pickLine = (i: number) => {
    setActiveLine(i);
    pauseDemo(5000);
  };

  const resetOnClose = () => {
    setJustInstalled(false);
    setDone(Array(6).fill(false));
    setActive(0);
    setActiveLine(0);
    setDirection(1);
    setDownloaded(false);
    setCopied(false);
    setCopyError(false);
    setHelpOpen(false);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText("chrome://extensions");
      setCopied(true);
      setCopyError(false);
      if (!isUpdate) pickLine(1); else setActiveLine(3);
      pauseDemo(6000);
    } catch {
      setCopyError(true);
    }
  };

  const primaryBtn =
    "group relative inline-flex items-center gap-2 overflow-hidden rounded-full bg-accent px-7 py-3.5 text-[15px] font-bold text-white shadow-lg shadow-accent/25 transition duration-200 hover:-translate-y-0.5 hover:bg-accent-strong hover:shadow-xl hover:shadow-accent/30 active:translate-y-0 active:scale-[0.98]";
  const confirmBtn =
    "group relative inline-flex items-center gap-2 overflow-hidden rounded-full bg-emerald-500 px-7 py-3.5 text-[15px] font-bold text-white shadow-lg shadow-emerald-500/25 transition duration-200 hover:-translate-y-0.5 hover:bg-emerald-600 hover:shadow-xl hover:shadow-emerald-500/30 active:translate-y-0 active:scale-[0.98]";
  const arrow = (
    <span aria-hidden="true" className="transition-transform duration-200 group-hover:translate-x-1">→</span>
  );
  const railFill = connected ? 100 : (active / (total - 1)) * 100;
  const statusText = justInstalled
    ? t.connectedTitle
    : isUpdate
      ? t.updateTitle
      : `${t.stepOf(active + 1, total)} · ${step.status}`;

  const microActions = (lines: string[], chips?: string[]) => (
    <ol className="space-y-2">
      {lines.map((line, i) => {
        const isActive = i === demoLine;
        return (
          <li key={line}>
            <button
              type="button"
              onClick={() => pickLine(i)}
              aria-current={isActive ? "step" : undefined}
              className={`flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-all duration-300 ${
                isActive
                  ? "translate-x-1 border-accent/35 bg-accent-soft shadow-sm shadow-accent/10"
                  : "border-transparent bg-surface-subtle/50 opacity-70 hover:opacity-100"
              }`}
            >
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-extrabold transition-all duration-300 ${
                isActive ? "scale-110 bg-accent text-white shadow-md shadow-accent/30" : "bg-surface text-muted"
              }`}>
                {i + 1}
              </span>
              <span className={`flex-1 text-[15px] leading-snug ${isActive ? "font-bold" : "font-semibold"}`}>{line}</span>
              {chips?.[i] && (
                <kbd className={`hidden shrink-0 rounded-lg px-2.5 py-1 font-mono text-[12px] font-bold transition-colors duration-300 sm:block ${
                  isActive ? "bg-surface text-accent-strong shadow-sm" : "bg-surface/70 text-muted"
                }`}>
                  {chips[i]}
                </kbd>
              )}
            </button>
          </li>
        );
      })}
    </ol>
  );

  const copyBox = (
    <div className="flex flex-wrap items-center gap-3">
      <code className="rounded-2xl border border-border/80 bg-surface-subtle px-5 py-3.5 font-mono text-base font-bold">
        chrome://extensions
      </code>
      <button type="button" onClick={handleCopy} className={copied ? confirmBtn : primaryBtn}>
        {copied ? <><CheckMark /> {t.copied}</> : <>📋 {t.copy}</>}
      </button>
      {copyError && <span className="text-sm font-semibold text-red-500">{t.copyFail}</span>}
    </div>
  );

  const primaryAction = () => {
    if (justInstalled) {
      return (
        <form method="dialog">
          <button type="submit" className={confirmBtn}>{t.done}</button>
        </form>
      );
    }
    if (isUpdate) {
      return (
        <a href="/techwitpro-extension.zip" download
          onClick={() => { setDownloaded(true); setActiveLine(0); }}
          className={`${downloaded ? confirmBtn : primaryBtn} ${downloaded ? "assist-shimmer" : ""}`}>
          {downloaded ? <><CheckMark /> {t.downloaded}</> : <>⬇ {t.updateButton}</>}
        </a>
      );
    }
    switch (kind) {
      case "download":
        return (
          <a href="/techwitpro-extension.zip" download
            onClick={() => { setDownloaded(true); window.setTimeout(() => complete(active), 1000); }}
            className={`${downloaded ? confirmBtn : primaryBtn} ${downloaded ? "assist-shimmer" : ""}`}>
            {downloaded ? <><CheckMark /> {t.downloaded}</> : <>⬇ {t.downloadButton}</>}
          </a>
        );
      case "extract":
        return <button type="button" onClick={() => complete(active)} className={confirmBtn}>{t.extractDone} {arrow}</button>;
      case "extensions":
        return <button type="button" onClick={() => complete(active)} className={confirmBtn}>{t.pageOpened} {arrow}</button>;
      case "devmode":
      case "load":
        return <button type="button" onClick={() => complete(active)} className={primaryBtn}>{t.markDone} {arrow}</button>;
      case "connected":
        return (
          <span className="inline-flex items-center gap-3 rounded-full bg-surface-subtle px-5 py-3.5 text-[15px] font-bold">
            <span className="flex gap-1.5">
              {[0, 1, 2].map((d) => (
                <span key={d} className="h-2 w-2 animate-[assistDot_1.2s_ease-in-out_infinite] rounded-full bg-accent" style={{ animationDelay: `${d * 0.18}s` }} />
              ))}
            </span>
            {t.waiting}…
          </span>
        );
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="install-ext-title"
      onClose={resetOnClose}
      {...({ closedby: "any" } as Record<string, string>)}
      className="install-dialog nice-scroll m-auto max-h-[94dvh] w-[min(96vw,64rem)] overflow-y-auto rounded-[1.75rem] border border-border/70 bg-surface p-0 text-foreground shadow-2xl shadow-foreground/15"
    >
      <div className="flex max-h-[94dvh] flex-col bg-gradient-to-b from-accent-soft/50 via-surface to-surface px-5 py-6 sm:px-8">
        {/* Header zone: identity, live status, language, close */}
        <header className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-accent to-accent-strong text-[22px] shadow-lg shadow-accent/25">
              🧩
              <span className={`absolute -right-0.5 -top-0.5 h-3.5 w-3.5 rounded-full border-2 border-surface transition-colors duration-500 ${connected ? "bg-emerald-500" : "animate-pulse bg-amber-400"}`} />
            </div>
            <div>
              <h1 id="install-ext-title" className="text-xl font-extrabold tracking-[-0.02em] sm:text-2xl">{t.title}</h1>
              <p className="mt-0.5 flex items-center gap-2 text-[13px] font-semibold text-muted" aria-live="polite">
                <span className={`h-2 w-2 shrink-0 rounded-full ${connected ? "bg-emerald-500" : "animate-pulse bg-accent"}`} />
                <span key={statusText} className="animate-[assistFade_.35s_ease]">{statusText}</span>
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            <div className="flex overflow-hidden rounded-full border border-border/80 text-[13px] font-semibold">
              {(["bn", "en"] as Lang[]).map((l) => (
                <button key={l} type="button" onClick={() => setLang(l)}
                  className={`px-3.5 py-1.5 transition ${lang === l ? "bg-foreground text-surface" : "text-muted hover:bg-surface-subtle"}`}>
                  {l === "bn" ? "Bangla" : "English"}
                </button>
              ))}
            </div>
            <form method="dialog">
              <button type="submit" aria-label={t.close}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-border/80 text-muted transition hover:bg-surface-subtle hover:text-foreground">
                ✕
              </button>
            </form>
          </div>
        </header>

        {/* Progress zone: step rail with filling connector */}
        <nav aria-label={t.stepOf(active + 1, total)} className="relative mt-7 px-1">
          <div className="absolute left-[8.33%] right-[8.33%] top-4 h-1 -translate-y-1/2 rounded-full bg-surface-subtle" />
          <div className="absolute left-[8.33%] top-4 h-1 -translate-y-1/2 rounded-full bg-gradient-to-r from-accent to-emerald-400 transition-all duration-700 ease-out"
            style={{ width: `calc(${(railFill / 100) * 83.34}% )` }} />
          <ol className="relative grid grid-cols-6">
            {RAIL.map((label, i) => {
              const isDone = connected || done[i];
              const isCurrent = !connected && i === active;
              return (
                <li key={label} className="flex justify-center">
                  <button type="button" onClick={() => !connected && goTo(i)} disabled={connected}
                    aria-current={isCurrent ? "step" : undefined}
                    className="group flex flex-col items-center gap-1.5">
                    <span className={`flex h-8 w-8 items-center justify-center rounded-full text-[13px] font-extrabold transition-all duration-500 ${
                      isDone
                        ? "bg-emerald-500 text-white shadow-md shadow-emerald-500/25"
                        : isCurrent
                          ? "assist-node-current scale-110 bg-accent text-white shadow-md shadow-accent/30"
                          : "bg-surface-subtle text-muted group-hover:bg-accent-soft"
                    }`}>
                      {isDone ? <CheckMark className="h-4 w-4" /> : i + 1}
                    </span>
                    <span className={`hidden text-[11px] font-bold tracking-wide sm:block ${
                      isCurrent ? "text-accent-strong" : isDone ? "text-emerald-600" : "text-muted"
                    }`}>
                      {label}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        {/* Stage zone */}
        {justInstalled ? (
          <div className="relative flex flex-1 flex-col items-center justify-center py-14 text-center animate-[assistFade_.5s_ease]">
            <div className="relative">
              <span className="assist-radiate absolute inset-0 rounded-full border-2 border-emerald-300" />
              <span className="assist-radiate absolute inset-0 rounded-full border-2 border-emerald-200" style={{ animationDelay: "0.6s" }} />
              {[
                { cx: "-72px", cy: "-58px", cr: "160deg", bg: "bg-accent" },
                { cx: "66px", cy: "-64px", cr: "-140deg", bg: "bg-amber-400" },
                { cx: "-84px", cy: "18px", cr: "220deg", bg: "bg-emerald-400" },
                { cx: "82px", cy: "24px", cr: "-200deg", bg: "bg-sky-400" },
                { cx: "-38px", cy: "-86px", cr: "120deg", bg: "bg-violet-400" },
                { cx: "42px", cy: "-88px", cr: "-110deg", bg: "bg-accent" },
              ].map((c, i) => (
                <span key={i} className={`assist-confetti absolute left-1/2 top-1/2 h-2.5 w-1.5 rounded-full ${c.bg}`}
                  style={{ "--cx": c.cx, "--cy": c.cy, "--cr": c.cr, animationDelay: `${i * 0.05}s` } as CSSProperties} />
              ))}
              <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xl shadow-emerald-500/30">
                <CheckMark className="h-10 w-10" />
              </div>
            </div>
            <p className="mt-6 text-2xl font-extrabold text-emerald-600">{t.connectedTitle}</p>
            <p className="mx-auto mt-2 max-w-md text-[15px] leading-relaxed text-muted">{t.connectedBody}</p>
          </div>
        ) : (
          <div
            key={isUpdate ? "update" : active}
            className={`mt-6 grid flex-1 items-stretch gap-6 lg:grid-cols-[1.02fr_0.98fr] lg:gap-8 ${
              direction === 1 ? "animate-[assistSlideForward_.45s_cubic-bezier(.22,1,.36,1)]" : "animate-[assistSlideBack_.45s_cubic-bezier(.22,1,.36,1)]"
            }`}
          >
            {/* Left: live illustration panel, same size every step */}
            <section className="flex flex-col rounded-[1.6rem] border border-border/70 bg-gradient-to-b from-surface-subtle/60 to-surface p-4 shadow-inner shadow-foreground/[0.03] sm:p-5">
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-[12px] font-extrabold uppercase tracking-[0.08em] text-muted">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-accent" />
                  {t.liveDemo}
                </span>
                <span className="rounded-full bg-surface px-3 py-1 text-[12px] font-extrabold text-accent-strong shadow-sm">
                  {demoLine + 1} / {demoLines.length}
                </span>
              </div>
              <div className="grid flex-1 place-items-center">
                <Illustration kind={isUpdate ? "connected" : kind} line={isUpdate ? 0 : demoLine} />
              </div>
              <p key={demoLines[demoLine]} className="mt-3 animate-[assistFade_.35s_ease] text-center text-[13px] font-semibold text-muted">
                {demoLines[demoLine]}
              </p>
            </section>

            {/* Right: instruction column */}
            <section className="flex flex-col">
              <p className="text-[12px] font-extrabold uppercase tracking-[0.1em] text-accent">
                {isUpdate ? t.updateTitle : `${t.stepOf(active + 1, total)}`}
              </p>
              <h2 className="mt-1.5 text-[26px] font-extrabold leading-tight tracking-[-0.02em]">
                {isUpdate ? t.updateTitle : step.title}
              </h2>
              <p className="mt-1.5 text-[15px] leading-relaxed text-muted">
                {isUpdate ? t.updateBody : step.purpose}
              </p>

              <div className="mt-5">
                {microActions(demoLines, isUpdate ? undefined : CHIPS[kind])}
              </div>

              {!isUpdate && (
                <p className="mt-4 inline-flex w-fit items-center gap-2 rounded-full bg-accent-soft px-4 py-2 text-[13px] font-bold text-accent-strong">
                  ✨ {t.hint}: <span className="font-mono">{CHIPS[kind][demoLine] ?? ""}</span>
                </p>
              )}

              {/* Contextual area: fixed minimum height, nothing jumps */}
              <div className="mt-4 flex min-h-[76px] flex-col justify-start gap-3">
                {isUpdate && (
                  <>
                    <p className="w-fit rounded-full bg-surface-subtle px-4 py-2 font-mono text-sm font-bold">
                      {"Downloads \\ techwitpro-extension"}
                    </p>
                    {downloaded && copyBox}
                  </>
                )}
                {!isUpdate && (kind === "load" || kind === "extract") && (
                  <p className="w-fit rounded-full bg-surface-subtle px-4 py-2 font-mono text-sm font-bold">
                    {"Downloads \\ techwitpro-extension"}
                  </p>
                )}
                {!isUpdate && kind === "load" && (
                  <p className="w-fit rounded-2xl bg-amber-400/10 px-4 py-2.5 text-sm font-bold text-amber-700">
                    ⚠️ {t.folderWarning}
                  </p>
                )}
                {!isUpdate && kind === "extensions" && (
                  <>
                    {copyBox}
                    {copied && (
                      <ol className="flex flex-wrap items-stretch gap-2.5">
                        {t.pasteSteps.map((s, i) => (
                          <li key={s.key} className="flex items-center gap-2.5">
                            <div
                              className={`rounded-2xl border px-4 py-3 text-center shadow-sm transition-all duration-300 animate-[assistFade_.45s_ease] ${
                                demoLine === i + 1 ? "translate-y-0.5 border-accent/40 bg-accent-soft" : "border-border/80 bg-surface"
                              }`}
                              style={{ animationDelay: `${i * 0.15}s` }}
                            >
                              <kbd className="rounded-lg bg-surface-subtle px-2.5 py-1 font-mono text-[13px] font-bold shadow-[0_2px_0_var(--border-strong)]">
                                {s.key}
                              </kbd>
                              <p className="mt-1.5 text-[13px] font-semibold text-muted">{s.label}</p>
                            </div>
                            {i < t.pasteSteps.length - 1 && <span className="text-muted">→</span>}
                          </li>
                        ))}
                      </ol>
                    )}
                  </>
                )}
              </div>
            </section>
          </div>
        )}

        {/* Footer zone: back + help left, primary action right, always */}
        <footer className="relative mt-6 flex items-center justify-between gap-4 border-t border-border/70 pt-5">
          <div className="flex items-center gap-2">
            {!connected && (
              <button type="button" onClick={() => goTo(active - 1)} disabled={active === 0}
                className="rounded-full px-4 py-2.5 text-sm font-bold text-muted transition hover:bg-surface-subtle hover:text-foreground disabled:cursor-not-allowed disabled:opacity-35">
                ← {t.back}
              </button>
            )}
            <button type="button" onClick={() => setHelpOpen((v) => !v)} aria-expanded={helpOpen}
              className="rounded-full px-4 py-2.5 text-sm font-bold text-accent transition hover:bg-accent-soft">
              {t.trouble}
            </button>
          </div>
          <div className="flex items-center gap-3">
            {isUpdate && (
              <form method="dialog">
                <button type="submit" className="rounded-full border border-border/80 px-5 py-3 text-sm font-bold text-muted transition hover:bg-surface-subtle hover:text-foreground">
                  {t.done}
                </button>
              </form>
            )}
            {primaryAction()}
          </div>

          {helpOpen && (
            <div className="nice-scroll absolute bottom-[calc(100%+0.75rem)] left-0 z-20 max-h-64 w-[min(90vw,26rem)] space-y-4 overflow-y-auto rounded-3xl border border-border/80 bg-surface p-6 shadow-2xl shadow-foreground/15 animate-[assistFade_.3s_ease]">
              {t.faqs.map((faq) => (
                <div key={faq.q}>
                  <p className="text-sm font-bold">{faq.q}</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{faq.a}</p>
                </div>
              ))}
            </div>
          )}
        </footer>
      </div>
    </dialog>
  );
}
