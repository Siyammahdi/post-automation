"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from "react";

// Zip download install, zero choices: the zip lands in Downloads,
// Windows Extract All creates Downloads\techwitpro-extension with
// manifest.json at its root, and she loads exactly that folder.
// A website cannot open File Explorer or chrome://extensions, so
// each step mirrors the exact screen she will see. The illustration
// plays a looped mini-demo synced to the numbered micro-actions:
// same number lights up on both sides, cursor travels to the click.
//
// One timing system for every animation (mirrored in globals.css):
// scene crossfade 260ms, cursor travel 520ms, click ripple starts
// on arrival, micro-interactions 150-300ms, step slide 400ms,
// all on cubic-bezier(0.22, 1, 0.36, 1). No overshoot, no loops
// that compete with the scene clock.

type Lang = "bn" | "en";
type StepKind = "download" | "extract" | "extensions" | "devmode" | "load" | "connected";

interface Step {
  title: string;
  short: string;
  purpose: string;
  status: string;
  lines: string[];
}

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const DEMO_SCENE_MS = 2200;
const DEMO_LAST_MS = 3200;

const RAIL = ["Download", "Extract", "Extensions", "Developer", "Folder", "Done"];

// The exact UI word to look for, per micro-action.
const CHIPS: Record<StepKind, string[]> = {
  download: ["Zip"],
  extract: ["download icon", "folder icon", "right-click", "Extract All", "Extract"],
  extensions: ["Copy", "Ctrl + T", "Ctrl + V", "Enter"],
  devmode: ["Developer mode"],
  load: ["Load unpacked", "Downloads", "techwitpro-extension", "Select Folder"],
  connected: [],
};

const TEXT = {
  bn: {
    title: "Extension install koro",
    back: "Back",
    downloadButton: "Zip download koro",
    downloaded: "Download hoyeche",
    extractDone: "Extract korechi, porer step",
    pageOpened: "Page khuleche, porer step",
    copy: "Copy koro",
    copied: "Copied",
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
    successPill: "Auto-fill ready",
    dashboardLabel: "Dashboard",
    extensionLabel: "Extension",
    updateTitle: "Extension connected ache",
    updateBody: "Update korte chaile zip ta download koro.",
    updateButton: "Update zip download koro",
    updateLines: [
      "Downloads e zip ta extract koro.",
      "File replace chaile Replace / Replace all click koro.",
      "chrome://extensions copy koro.",
      "Ctrl+T, Ctrl+V, Enter chap dao.",
      "Techwitpro card er reload icon e click koro.",
    ],
    done: "Done",
    closeNow: "Bondho koro",
    autoCloseIn: (sec: number) => `${sec} second e nijei bondho hobe`,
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
        title: "Connected",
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
    title: "Install the extension",
    back: "Back",
    downloadButton: "Download the zip",
    downloaded: "Downloaded",
    extractDone: "Extracted, next step",
    pageOpened: "Page is open, next step",
    copy: "Copy",
    copied: "Copied",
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
    successPill: "Auto-fill ready",
    dashboardLabel: "Dashboard",
    extensionLabel: "Extension",
    updateTitle: "Extension is connected",
    updateBody: "Download the zip to update it.",
    updateButton: "Download update zip",
    updateLines: [
      "Extract the zip in Downloads.",
      "If asked to replace files, click Replace / Replace all.",
      "Copy chrome://extensions.",
      "Press Ctrl+T, Ctrl+V, Enter.",
      "Click the reload icon on the Techwitpro card.",
    ],
    done: "Done",
    closeNow: "Close",
    autoCloseIn: (sec: number) => `Closes automatically in ${sec} seconds`,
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
        title: "Connected",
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

/* ---------- small icons (one stroke system, 1.8) ---------- */

function Icon({ d, className = "h-4 w-4" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

function CheckMark({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`assist-check ${className}`} fill="none" aria-hidden="true">
      <path d="M4.5 12.5 l5 5 L19.5 6.5" pathLength={1} stroke="currentColor" strokeWidth="2.6"
        strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* ---------- illustration primitives ----------
   Minimal, accurate mock screens. Every scene declares its click
   target as a rect; the ring, badge, cursor tip and ripple are all
   derived from that one rect, so they can never drift apart. */

interface Target { x: number; y: number; w: number; h: number }

function WindowControls() {
  return (
    <g className="stroke-muted" strokeWidth="1.4" strokeLinecap="round">
      <path d="M292 29 h10" />
      <rect x="312" y="24" width="9" height="9" fill="none" />
      <path d="M332 24 l9 9 M341 24 l-9 9" />
    </g>
  );
}

/* Chrome: tab strip + address bar + toolbar, real proportions. */
function ChromeFrame({ tab, address, children }: { tab: string; address: string; children?: ReactNode }) {
  return (
    <>
      <rect x="12" y="12" width="336" height="216" rx="12" className="fill-surface stroke-border" />
      <path d="M12 24 a12 12 0 0 1 12 -12 h312 a12 12 0 0 1 12 12 v22 H12 Z" className="fill-surface-subtle" />
      <path d="M24 46 v-14 a6 6 0 0 1 6 -6 h104 a6 6 0 0 1 6 6 v14 Z" className="fill-surface" />
      <text x="36" y="39" fontSize="11" className="fill-foreground font-medium">{tab}</text>
      <path d="M126 33 l6 6 M132 33 l-6 6" className="stroke-muted" strokeWidth="1.3" strokeLinecap="round" />
      <rect x="24" y="56" width="248" height="28" rx="14" className="fill-surface-subtle" />
      <text x="40" y="74" fontSize="11.5" className="fill-foreground font-mono">{address}</text>
      {/* toolbar: puzzle + download, where Chrome puts them */}
      <g className="stroke-muted" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M290 62 a3.5 3.5 0 1 1 5 0 h3 v5 a3.5 3.5 0 1 0 0 5 h-3 v5 h-5 v-5 a3.5 3.5 0 1 1 0 -5 h-3 v-5 Z" transform="translate(-4 -2)" />
        <path d="M314 62 v10 m0 0 l-4.5 -4.5 M314 72 l4.5 -4.5 M307 78 h14" />
      </g>
      {children}
    </>
  );
}

/* Windows Explorer / dialog: title bar with window controls. */
function ExplorerFrame({ title, breadcrumb, children }: { title: string; breadcrumb?: string; children?: ReactNode }) {
  return (
    <>
      <rect x="12" y="12" width="336" height="216" rx="12" className="fill-surface stroke-border" />
      <path d="M12 24 a12 12 0 0 1 12 -12 h312 a12 12 0 0 1 12 12 v24 H12 Z" className="fill-surface-subtle" />
      <text x="28" y="34" fontSize="11.5" className="fill-foreground font-medium">{title}</text>
      <WindowControls />
      {breadcrumb && (
        <>
          <rect x="24" y="56" width="312" height="28" rx="8" className="fill-surface stroke-border" />
          <text x="38" y="74" fontSize="11.5" className="fill-muted font-mono">{breadcrumb}</text>
        </>
      )}
      {children}
    </>
  );
}

function FolderGlyph({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M1 5 a2 2 0 0 1 2 -2 h6 l2.5 3.5 H25 a2 2 0 0 1 2 2 V20 a2 2 0 0 1 -2 2 H3 a2 2 0 0 1 -2 -2 Z" fill="#f2c94c" />
      <path d="M1 10 h26 l-2 10 a2 2 0 0 1 -2 1.6 H4.4 a2 2 0 0 1 -2 -1.8 Z" fill="#f7d774" />
    </g>
  );
}

function ZipGlyph({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M4 1 h13 l7 7 v17 a2 2 0 0 1 -2 2 H4 a2 2 0 0 1 -2 -2 V3 a2 2 0 0 1 2 -2 Z" className="fill-surface stroke-border-strong" />
      <path d="M17 1 v7 h7" className="fill-surface-subtle stroke-border-strong" />
      <text x="13" y="21" textAnchor="middle" fontSize="7.5" className="fill-muted font-bold">ZIP</text>
    </g>
  );
}

/* Dashboard shot cards behind the Chrome toolbar: image area,
   title, like the queue page. Real content, no skeleton bars. */
function ShotCards({ y }: { y: number }) {
  return (
    <g>
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(${24 + i * 110} ${y})`}>
          <rect width="92" height="69" rx="10" className="fill-surface-subtle stroke-border" />
          <circle cx="46" cy="30" r="11" className="fill-border" />
          <path d="M14 62 l22 -20 l16 13 l12 -9 l14 16 Z" className="fill-border-strong/60" />
          <text x="2" y="88" fontSize="10.5" className="fill-foreground font-medium">Design shot</text>
          <text x="2" y="102" fontSize="9.5" className="fill-muted">Techwitpro</text>
        </g>
      ))}
    </g>
  );
}

interface Scene { node: ReactNode; target: Target | null }

function sceneFor(kind: StepKind, line: number): Scene {
  if (kind === "download") {
    return {
      target: { x: 96, y: 150, w: 168, h: 48 },
      node: (
        <ChromeFrame tab="Techwitpro" address="Techwitpro dashboard">
          <rect x="154" y="96" width="52" height="52" rx="16" className="fill-accent-soft" />
          <path d="M180 110 v22 m0 0 l-8.5 -8.5 m8.5 8.5 l8.5 -8.5 M167 139 h26" className="stroke-accent-strong" strokeWidth="2.6"
            fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="96" y="150" width="168" height="48" rx="8" className="fill-surface stroke-border" />
          <ZipGlyph x={112} y={161} s={0.95} />
          <text x="148" y="171" fontSize="11.5" className="fill-foreground font-mono font-medium">techwitpro-</text>
          <text x="148" y="187" fontSize="11.5" className="fill-foreground font-mono font-medium">extension.zip</text>
        </ChromeFrame>
      ),
    };
  }

  if (kind === "extract") {
    if (line === 0) {
      return {
        target: { x: 300, y: 56, w: 28, h: 28 },
        node: (
          <ChromeFrame tab="Techwitpro" address="Techwitpro dashboard">
            <ShotCards y={104} />
          </ChromeFrame>
        ),
      };
    }
    if (line === 1) {
      return {
        target: { x: 284, y: 140, w: 40, h: 40 },
        node: (
          <ChromeFrame tab="Techwitpro" address="Techwitpro dashboard">
            <rect x="160" y="92" width="176" height="92" rx="12" className="fill-surface stroke-border" />
            <ZipGlyph x={176} y={106} s={1.05} />
            <text x="212" y="119" fontSize="10.5" className="fill-foreground font-mono font-medium">techwitpro-</text>
            <text x="212" y="134" fontSize="10.5" className="fill-foreground font-mono font-medium">extension.zip</text>
            <text x="176" y="165" fontSize="10.5" className="fill-muted">Download complete</text>
            <FolderGlyph x={290} y={146} s={1.05} />
          </ChromeFrame>
        ),
      };
    }
    if (line === 2) {
      return {
        target: { x: 132, y: 100, w: 204, h: 48 },
        node: (
          <ExplorerFrame title="Downloads" breadcrumb="This PC  >  Downloads">
            <rect x="24" y="96" width="92" height="120" rx="8" className="fill-surface-subtle/60" />
            <text x="38" y="122" fontSize="11" className="fill-muted">Desktop</text>
            <rect x="32" y="134" width="76" height="26" rx="6" className="fill-surface" />
            <text x="42" y="151" fontSize="11" className="fill-foreground font-medium">Downloads</text>
            <text x="38" y="184" fontSize="11" className="fill-muted">Documents</text>
            <rect x="132" y="100" width="204" height="48" rx="8" className="fill-accent-soft" />
            <ZipGlyph x={148} y={111} s={0.95} />
            <text x="184" y="121" fontSize="9.5" className="fill-foreground font-mono font-medium">techwitpro-extension.zip</text>
            <text x="186" y="138" fontSize="10.5" className="fill-muted">Compressed folder</text>
            <rect x="132" y="160" width="168" height="36" rx="8" className="fill-surface-subtle/70" />
            <FolderGlyph x={146} y={167} s={0.85} />
            <text x="182" y="183" fontSize="11" className="fill-muted">other-folder</text>
          </ExplorerFrame>
        ),
      };
    }
    if (line === 3) {
      return {
        target: { x: 148, y: 138, w: 172, h: 32 },
        node: (
          <ExplorerFrame title="Downloads" breadcrumb="This PC  >  Downloads">
            <rect x="132" y="100" width="204" height="40" rx="8" className="fill-surface-subtle/70" />
            <ZipGlyph x={146} y={108} s={0.85} />
            <text x="178" y="125" fontSize="9.5" className="fill-muted font-mono">techwitpro-extension.zip</text>
            <rect x="140" y="104" width="188" height="112" rx="8" className="fill-surface stroke-border" />
            <text x="160" y="128" fontSize="12" className="fill-muted">Open</text>
            <rect x="148" y="138" width="172" height="32" rx="6" className="fill-accent-soft" />
            <text x="160" y="159" fontSize="12.5" className="fill-accent-strong font-semibold">Extract All…</text>
            <text x="160" y="192" fontSize="12" className="fill-muted">Properties</text>
            <path d="M140 136 h188 M140 176 h188" className="stroke-border" strokeWidth="1" />
          </ExplorerFrame>
        ),
      };
    }
    return {
      target: { x: 232, y: 180, w: 92, h: 34 },
      node: (
        <ExplorerFrame title="Extract Compressed (Zipped) Folders">
          <text x="36" y="84" fontSize="12" className="fill-muted">Files will be extracted to this folder:</text>
          <rect x="36" y="96" width="288" height="34" rx="6" className="fill-surface stroke-border" />
          <text x="48" y="118" fontSize="12" className="fill-foreground font-mono">Downloads\techwitpro-extension</text>
          <rect x="36" y="146" width="16" height="16" rx="4" className="fill-accent" />
          <path d="M39.5 154 l3.5 3.5 l6 -7" className="stroke-white" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <text x="62" y="159" fontSize="11.5" className="fill-muted">Show extracted files when complete</text>
          <rect x="140" y="180" width="84" height="34" rx="6" className="fill-surface stroke-border" />
          <text x="182" y="202" textAnchor="middle" fontSize="12.5" className="fill-muted">Cancel</text>
          <rect x="232" y="180" width="92" height="34" rx="6" className="fill-surface stroke-border-strong" />
          <text x="278" y="202" textAnchor="middle" fontSize="12.5" className="fill-foreground font-semibold">Extract</text>
        </ExplorerFrame>
      ),
    };
  }

  if (kind === "extensions") {
    if (line === 0) {
      return {
        target: { x: 244, y: 118, w: 80, h: 44 },
        node: (
          <ChromeFrame tab="Techwitpro" address="Techwitpro dashboard">
            <rect x="36" y="118" width="196" height="44" rx="8" className="fill-surface-subtle" />
            <text x="52" y="146" fontSize="13" className="fill-foreground font-mono font-medium">chrome://extensions</text>
            <rect x="244" y="118" width="80" height="44" rx="8" className="fill-accent" />
            <text x="284" y="146" textAnchor="middle" fontSize="13.5" className="fill-white font-semibold">Copy</text>
          </ChromeFrame>
        ),
      };
    }
    const keys = ["Ctrl + T", "Ctrl + V", "Enter"];
    const labels = ["New tab opens", "Address pastes in", "Extensions page opens"];
    const idx = line - 1;
    return {
      target: { x: 124, y: 112, w: 112, h: 52 },
      node: (
        <ChromeFrame tab={line === 1 ? "New Tab" : "Extensions"} address={line === 1 ? "Search Google or type a URL" : "chrome://extensions"}>
          <g key={line} className="assist-keycap-press">
            <rect x="124" y="112" width="112" height="52" rx="10" className="fill-surface stroke-border-strong" />
            <rect x="124" y="158" width="112" height="6" rx="3" className="fill-surface-subtle" />
            <text x="180" y="144" textAnchor="middle" fontSize="16" className="fill-foreground font-semibold">{keys[idx]}</text>
          </g>
          <text x="180" y="192" textAnchor="middle" fontSize="12" className="fill-muted">{labels[idx]}</text>
        </ChromeFrame>
      ),
    };
  }

  if (kind === "devmode") {
    return {
      target: { x: 286, y: 102, w: 52, h: 40 },
      node: (
        <ChromeFrame tab="Extensions" address="chrome://extensions">
          <text x="36" y="128" fontSize="16" className="fill-foreground font-semibold">Extensions</text>
          <text x="176" y="128" fontSize="12.5" className="fill-foreground">Developer mode</text>
          <g>
            <rect x="290" y="110" width="44" height="24" rx="12" className="assist-toggle-track" />
            <circle cx="302" cy="122" r="9" className="assist-toggle-knob fill-white" />
          </g>
          <rect x="36" y="152" width="288" height="52" rx="8" className="fill-surface stroke-border" />
          <text x="52" y="176" fontSize="11.5" className="fill-foreground font-medium">Techwitpro Design Publisher Helper</text>
          <text x="52" y="193" fontSize="10.5" className="fill-muted">Auto-fills upload forms. Never publishes.</text>
        </ChromeFrame>
      ),
    };
  }

  if (kind === "load") {
    if (line === 0) {
      return {
        target: { x: 36, y: 140, w: 136, h: 38 },
        node: (
          <ChromeFrame tab="Extensions" address="chrome://extensions">
            <text x="36" y="122" fontSize="16" className="fill-foreground font-semibold">Extensions</text>
            <text x="204" y="122" fontSize="12" className="fill-muted">Developer mode</text>
            <rect x="290" y="108" width="44" height="24" rx="12" className="fill-accent" />
            <circle cx="322" cy="120" r="9" className="fill-white" />
            <rect x="36" y="140" width="136" height="38" rx="8" className="fill-surface stroke-border-strong" />
            <text x="104" y="164" textAnchor="middle" fontSize="13" className="fill-accent-strong font-semibold">Load unpacked</text>
            <rect x="184" y="140" width="140" height="38" rx="8" className="fill-surface stroke-border" />
            <text x="254" y="164" textAnchor="middle" fontSize="12.5" className="fill-muted">Pack extension</text>
            <rect x="36" y="190" width="288" height="28" rx="8" className="fill-surface stroke-border" />
            <text x="52" y="208" fontSize="11" className="fill-muted">Techwitpro Design Publisher Helper</text>
          </ChromeFrame>
        ),
      };
    }
    const sidebar = (
      <>
        <rect x="24" y="96" width="92" height="120" rx="8" className="fill-surface-subtle/60" />
        <text x="38" y="122" fontSize="11" className="fill-muted">Desktop</text>
        <rect x="32" y="134" width="76" height="26" rx="6" className={line === 1 ? "fill-accent-soft" : "fill-surface"} />
        <text x="42" y="151" fontSize="11" className={line === 1 ? "fill-accent-strong font-semibold" : "fill-foreground"}>Downloads</text>
        <text x="38" y="184" fontSize="11" className="fill-muted">Documents</text>
      </>
    );
    const folderRow = (
      <>
        <rect x="132" y="100" width="204" height="48" rx="8" className={line === 2 ? "fill-accent-soft" : "fill-surface-subtle/70"} />
        <FolderGlyph x={148} y={112} s={0.95} />
        <text x="184" y="129" fontSize="11" className={line === 2 ? "fill-accent-strong font-semibold" : "fill-foreground font-medium"}>
          techwitpro-extension
        </text>
        <rect x="132" y="158" width="168" height="34" rx="8" className="fill-surface-subtle/60" />
        <FolderGlyph x={146} y={165} s={0.8} />
        <text x="180" y="180" fontSize="11" className="fill-muted">other-folder</text>
      </>
    );
    const selectBtn = (
      <>
        <rect x="212" y="192" width="112" height="32" rx="6" className={line === 3 ? "fill-accent" : "fill-surface stroke-border"} />
        <text x="268" y="213" textAnchor="middle" fontSize="12.5"
          className={line === 3 ? "fill-white font-semibold" : "fill-muted"}>Select Folder</text>
      </>
    );
    const targets: Target[] = [
      { x: 32, y: 134, w: 76, h: 26 },
      { x: 132, y: 100, w: 204, h: 48 },
      { x: 212, y: 192, w: 112, h: 32 },
    ];
    return {
      target: targets[line - 1],
      node: (
        <ExplorerFrame title="Select the extension directory" breadcrumb="This PC  >  Downloads">
          {sidebar}
          {folderRow}
          {selectBtn}
        </ExplorerFrame>
      ),
    };
  }

  // connected: waiting state, no click target
  return {
    target: null,
    node: (
      <ChromeFrame tab="Techwitpro" address="Techwitpro dashboard">
        <circle cx="180" cy="148" r="30" className="fill-surface-subtle" />
        <circle cx="180" cy="148" r="30" fill="none" className="assist-wait-arc stroke-accent"
          strokeWidth="3" strokeLinecap="round" strokeDasharray="42 147" />
        <text x="180" y="206" textAnchor="middle" fontSize="12" className="fill-muted">Waiting for the extension</text>
      </ChromeFrame>
    ),
  };
}

/* Crossfading illustration: previous scene fades out while the next
   fades in (260ms), cursor travels 520ms to the new target center,
   ripple fires on arrival. Ring/badge/cursor share the target rect. */
function Illustration({ kind, line }: { kind: StepKind; line: number }) {
  const [layers, setLayers] = useState<{ kind: StepKind; line: number; id: number }[]>([
    { kind, line, id: 0 },
  ]);
  const idRef = useRef(0);

  useEffect(() => {
    setLayers((prev) => {
      const last = prev[prev.length - 1];
      if (last.kind === kind && last.line === line) return prev;
      idRef.current += 1;
      return [last, { kind, line, id: idRef.current }];
    });
    const id = window.setTimeout(() => {
      setLayers((prev) => (prev.length > 1 ? [prev[prev.length - 1]] : prev));
    }, 300);
    return () => window.clearTimeout(id);
  }, [kind, line]);

  const current = sceneFor(kind, line);
  const t = current.target;
  const cx = t ? t.x + t.w / 2 : 0;
  const cy = t ? t.y + t.h / 2 : 0;

  return (
    <svg viewBox="0 0 360 240" className="w-full" role="img" aria-hidden="true">
      {layers.map((layer, i) => (
        <g key={layer.id} className={layers.length > 1 && i === 0 ? "assist-scene-out" : "assist-scene-in"}>
          {sceneFor(layer.kind, layer.line).node}
        </g>
      ))}
      {t && (
        <>
          <rect x={t.x - 4} y={t.y - 4} width={t.w + 8} height={t.h + 8} rx="10"
            className="fill-accent/5 stroke-accent" strokeWidth="2" />
          <circle cx={t.x - 4} cy={t.y - 4} r="10" className="fill-accent stroke-white" strokeWidth="2" />
          <text x={t.x - 4} y={t.y} textAnchor="middle" fontSize="10.5" className="fill-white font-bold">
            {line + 1}
          </text>
          <circle key={`${kind}-${line}`} cx={cx} cy={cy} r="6" fill="none"
            className="assist-ripple stroke-accent" strokeWidth="2" />
          <g className="assist-cursor" style={{ transform: `translate(${cx}px, ${cy}px)` }}>
            <path d="M0 0 L0 16 L4.2 11.8 L7 18 L9.8 16.6 L7 10.4 L12.4 10.4 Z"
              className="fill-foreground stroke-white" strokeWidth="1.5" strokeLinejoin="round" />
          </g>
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
  const [direction, setDirection] = useState<1 | -1>(1);
  const [activeLine, setActiveLine] = useState(0);
  const [downloaded, setDownloaded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [justInstalled, setJustInstalled] = useState(false);
  const [closeInMs, setCloseInMs] = useState<number | null>(null);
  const [demoPaused, setDemoPaused] = useState(false);
  const wasConnectedRef = useRef(connected);
  const pauseTimerRef = useRef<number | undefined>(undefined);
  const downloadTimerRef = useRef<number | undefined>(undefined);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const prevViewRef = useRef<string>("");
  const t = TEXT[lang];
  const steps = t.steps;
  const total = steps.length;
  const kind = kinds[Math.min(active, total - 1)];
  const step = steps[active];
  const isUpdate = connected && !justInstalled;
  const demoLines = isUpdate ? t.updateLines : step.lines;
  const demoLine = Math.min(activeLine, demoLines.length - 1);
  const demoRuns = !isUpdate && !justInstalled && demoLines.length > 1;

  const reducedMotion = useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );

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
      wasConnectedRef.current = connected;
    }
    wasConnectedRef.current = connected;
  }, [connected, dialogRef, total]);

  // Success stays while she is on the extensions tab. The 5s
  // countdown runs only while this tab is visible AND focused:
  // returning starts it, leaving cancels it, returning again
  // starts a fresh 5s. Close/X/Esc always close immediately.
  // The reopened update view never gets this timer.
  useEffect(() => {
    if (!justInstalled) return;
    let interval: number | undefined;
    const stop = () => {
      window.clearInterval(interval);
      interval = undefined;
      setCloseInMs(null);
    };
    const start = () => {
      if (document.visibilityState !== "visible" || !document.hasFocus()) {
        stop();
        return;
      }
      if (interval !== undefined) return;
      const end = Date.now() + 5000;
      setCloseInMs(5000);
      interval = window.setInterval(() => {
        const left = end - Date.now();
        if (left <= 0) {
          window.clearInterval(interval);
          interval = undefined;
          setCloseInMs(0);
          dialogRef.current?.close();
        } else {
          setCloseInMs(left);
        }
      }, 100);
    };
    const onVisibility = () =>
      document.visibilityState === "visible" ? start() : stop();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", start);
    window.addEventListener("blur", stop);
    start();
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", start);
      window.removeEventListener("blur", stop);
      window.clearInterval(interval);
    };
  }, [justInstalled, dialogRef]);

  // Looped mini-demo on one clock. Multi-line steps advance the
  // highlighted micro-action with a calm hold on the last scene;
  // Developer mode replays its toggle flip. Pauses while closed,
  // after a manual line tap, and under prefers-reduced-motion.
  // Language is not a dependency, so toggling it never restarts it.
  useEffect(() => {
    if (!demoRuns || demoPaused || reducedMotion) return;
    const delay = demoLine >= demoLines.length - 1 ? DEMO_LAST_MS : DEMO_SCENE_MS;
    const id = window.setTimeout(() => {
      if (!dialogRef.current?.open) return;
      setActiveLine((prev) => (prev + 1) % demoLines.length);
    }, delay);
    return () => window.clearTimeout(id);
  }, [active, demoLine, demoLines.length, demoPaused, demoRuns, dialogRef, reducedMotion]);

  // Step slide via WAAPI on the persistent stage node: no remount,
  // so the illustration cursor keeps its position and travels.
  const viewKey = justInstalled ? "installed" : isUpdate ? "update" : `step-${active}`;
  useEffect(() => {
    if (prevViewRef.current === viewKey) return;
    const first = prevViewRef.current === "";
    prevViewRef.current = viewKey;
    if (first || reducedMotion || !stageRef.current) return;
    stageRef.current.animate(
      [
        { opacity: 0, transform: `translateX(${direction * 16}px)` },
        { opacity: 1, transform: "translateX(0)" },
      ],
      { duration: 400, easing: EASE },
    );
  }, [viewKey, direction, reducedMotion]);

  useEffect(
    () => () => {
      window.clearTimeout(pauseTimerRef.current);
      window.clearTimeout(downloadTimerRef.current);
    },
    [],
  );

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
    window.clearTimeout(pauseTimerRef.current);
    window.clearTimeout(downloadTimerRef.current);
    setJustInstalled(false);
    setCloseInMs(null);
    setDone(Array(6).fill(false));
    setActive(0);
    setActiveLine(0);
    setDirection(1);
    setDownloaded(false);
    setCopied(false);
    setCopyError(false);
    setHelpOpen(false);
    setDemoPaused(false);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText("chrome://extensions");
      setCopied(true);
      setCopyError(false);
      if (!isUpdate) {
        setActiveLine(1);
        pauseDemo(6000);
      } else {
        setActiveLine(3);
      }
    } catch {
      setCopyError(true);
    }
  };

  // Dashboard buttons: pill, text-sm semibold. Pink = publish
  // action (hover #d93d79), black = main action, soft green =
  // success state, exactly as the rest of the dashboard.
  const btnBase =
    "inline-flex min-h-11 max-w-full items-center justify-center gap-2 whitespace-normal rounded-full px-6 py-2 text-center text-sm font-semibold leading-5 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
  const primaryBtn = `${btnBase} bg-accent text-white hover:bg-[#d93d79]`;
  const successBtn = `${btnBase} border border-[#a7e8ca] bg-[#edfbf3] text-[#0f6841]`;
  const blackBtn = `${btnBase} bg-foreground text-surface hover:opacity-90`;
  const arrow = <Icon d="M4 12 h15 m0 0 l-6 -6 m6 6 l-6 6" />;
  const railFill = connected ? 100 : (active / (total - 1)) * 100;
  const statusText = justInstalled
    ? t.connectedTitle
    : isUpdate
      ? t.updateTitle
      : `${t.stepOf(active + 1, total)} · ${step.status}`;

  const microActions = (lines: string[], chips?: string[], interactive = true) => (
    <ol className="space-y-2">
      {lines.map((line, i) => {
        const isActive = interactive && i === demoLine;
        const rowClass = `flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
          isActive ? "border-accent/60 bg-accent-soft" : "border-border bg-surface hover:border-border-strong"
        }`;
        const inner = (
          <>
            <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors duration-200 ${
              isActive ? "bg-accent text-white" : "bg-surface-subtle text-muted"
            }`}>
              {i + 1}
            </span>
            <span className={`min-w-0 flex-1 break-words text-sm leading-5 ${isActive ? "font-semibold" : "text-muted"}`}>{line}</span>
            {chips?.[i] && (
              <kbd className={`hidden shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium transition-colors duration-200 sm:block ${
                isActive ? "border-accent/30 bg-surface text-accent-strong" : "border-border bg-surface-subtle text-muted"
              }`}>
                {chips[i]}
              </kbd>
            )}
          </>
        );
        return (
          <li key={line}>
            {interactive ? (
              <button type="button" onClick={() => pickLine(i)} aria-current={isActive ? "step" : undefined} className={rowClass}>
                {inner}
              </button>
            ) : (
              <div className={rowClass}>{inner}</div>
            )}
          </li>
        );
      })}
    </ol>
  );

  const copyBox = (
    <div>
      <div className="flex flex-col items-stretch gap-2 sm:flex-row">
        <code title="chrome://extensions" className="flex h-11 min-w-0 flex-1 items-center overflow-hidden text-ellipsis whitespace-nowrap rounded-full border border-border bg-surface-subtle/50 px-5 font-mono text-sm font-medium">
          chrome://extensions
        </code>
        <button
          type="button"
          onClick={handleCopy}
          className={`shrink-0 sm:min-w-32 ${copied ? successBtn : primaryBtn}`}
        >
          {copied ? (
            <><CheckMark /> {t.copied}</>
          ) : (
            <><Icon d="M9 9 h11 v11 H9 Z M5 15 H4 a1 1 0 0 1 -1 -1 V4 a1 1 0 0 1 1 -1 h10 a1 1 0 0 1 1 1 v1" /> {t.copy}</>
          )}
        </button>
      </div>
      {copyError && <p className="mt-2 text-sm font-medium text-[#a51c48]">{t.copyFail}</p>}
    </div>
  );

  const pathChip = (
    <p title={"Downloads \\ techwitpro-extension"} className="inline-flex max-w-full items-center gap-2 rounded-full border border-border bg-surface-subtle px-4 py-1.5 font-mono text-xs font-medium">
      <Icon d="M3 7 a2 2 0 0 1 2 -2 h4 l2 2.5 h8 a2 2 0 0 1 2 2 V17 a2 2 0 0 1 -2 2 H5 a2 2 0 0 1 -2 -2 Z" className="h-4 w-4 shrink-0 text-muted" />
      <span className="min-w-0 truncate">{"Downloads \\ techwitpro-extension"}</span>
    </p>
  );

  const primaryAction = () => {
    if (justInstalled) {
      return (
        <form method="dialog">
          <button type="submit" className={blackBtn}>
            {t.closeNow}
          </button>
        </form>
      );
    }
    if (isUpdate) {
      return (
        <a
          href="/techwitpro-extension.zip"
          download
          onClick={(e) => {
            if (downloaded) { e.preventDefault(); return; }
            setDownloaded(true);
            setActiveLine(0);
          }}
          className={`${downloaded ? successBtn : primaryBtn}`}
        >
          {downloaded ? <><CheckMark /> {t.downloaded}</> : <><Icon d="M12 4 v11 m0 0 l-4.5 -4.5 M12 15 l4.5 -4.5 M4 20 h16" /> {t.updateButton}</>}
        </a>
      );
    }
    switch (kind) {
      case "download":
        return (
          <a
            href="/techwitpro-extension.zip"
            download
            onClick={(e) => {
              if (downloaded) { e.preventDefault(); return; }
              setDownloaded(true);
              window.clearTimeout(downloadTimerRef.current);
              downloadTimerRef.current = window.setTimeout(() => complete(active), 900);
            }}
            className={`${downloaded ? successBtn : primaryBtn}`}
          >
            {downloaded ? <><CheckMark /> {t.downloaded}</> : <><Icon d="M12 4 v11 m0 0 l-4.5 -4.5 M12 15 l4.5 -4.5 M4 20 h16" /> {t.downloadButton}</>}
          </a>
        );
      case "extract":
        return <button type="button" onClick={() => complete(active)} className={primaryBtn}>{t.extractDone} {arrow}</button>;
      case "extensions":
        return <button type="button" onClick={() => complete(active)} className={primaryBtn}>{t.pageOpened} {arrow}</button>;
      case "devmode":
      case "load":
        return <button type="button" onClick={() => complete(active)} className={primaryBtn}>{t.markDone} {arrow}</button>;
      case "connected":
        return (
          <span className="inline-flex min-h-11 max-w-full items-center gap-3 rounded-full bg-surface-subtle px-5 py-2 text-sm font-semibold leading-5">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-border-strong border-t-accent" aria-hidden="true" />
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
      className="install-dialog nice-scroll m-auto max-h-[94dvh] w-[min(96vw,64rem)] overflow-y-auto rounded-3xl border border-border bg-surface p-0 text-foreground shadow-[0_24px_64px_rgb(13_12_34/0.16)]"
    >
      <div className="flex max-h-[94dvh] flex-col px-5 py-6 sm:px-8 sm:py-7">
        {/* Header: title, live status, language, close */}
        <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
          <div className="flex min-w-0 flex-1 items-center gap-3.5">
            <Image src="/avatar.svg" alt="" width={40} height={40}
              className="h-10 w-10 shrink-0 rounded-full ring-1 ring-border" />
            <div className="min-w-0">
              <h1 id="install-ext-title" className="truncate text-lg font-bold leading-6 tracking-[-0.02em]">{t.title}</h1>
              <p className="mt-0.5 flex items-center gap-2 text-[13px] leading-5 text-muted" aria-live="polite">
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full transition-colors duration-300 ${connected ? "bg-[#10b981]" : "bg-amber-500"}`} />
                <span className="min-w-0 truncate" title={statusText}>{statusText}</span>
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <div className="flex items-center gap-1 rounded-full border border-border bg-surface-subtle p-1 text-[13px] font-medium">
              {(["bn", "en"] as Lang[]).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLang(l)}
                  aria-pressed={lang === l}
                  className={`rounded-full px-3.5 py-1.5 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                    lang === l
                      ? "bg-surface text-foreground shadow-[0_1px_2px_rgb(13_12_34/0.08)]"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  {l === "bn" ? "Bangla" : "English"}
                </button>
              ))}
            </div>
            <form method="dialog">
              <button
                type="submit"
                aria-label={t.close}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-muted transition-colors duration-200 hover:border-border-strong hover:bg-surface-subtle hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <Icon d="M6 6 l12 12 M18 6 L6 18" />
              </button>
            </form>
          </div>
        </header>

        {/* Progress rail */}
        <nav aria-label={t.stepOf(active + 1, total)} className="relative mt-6 px-1">
          <div className="absolute left-[8.33%] right-[8.33%] top-3 h-0.5 -translate-y-1/2 rounded-full bg-border" />
          <div
            className="absolute left-[8.33%] top-3 h-0.5 -translate-y-1/2 rounded-full bg-accent transition-[width] duration-[400ms]"
            style={{ width: `calc(${(railFill / 100) * 83.34}%)`, transitionTimingFunction: EASE }}
          />
          <ol className="relative grid grid-cols-6">
            {RAIL.map((label, i) => {
              const isDone = connected || done[i];
              const isCurrent = !connected && i === active;
              return (
                <li key={label} className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => !connected && goTo(i)}
                    disabled={connected}
                    aria-current={isCurrent ? "step" : undefined}
                    className="group flex flex-col items-center gap-1.5 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-default"
                  >
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full border text-[11px] font-semibold transition-colors duration-300 ${
                        isDone
                          ? "border-accent bg-accent text-white"
                          : isCurrent
                            ? "border-accent bg-accent-soft text-accent-strong"
                            : "border-border bg-surface text-muted group-hover:border-border-strong"
                      }`}
                    >
                      {isDone ? <CheckMark className="h-3.5 w-3.5" /> : i + 1}
                    </span>
                    <span className={`hidden text-[11px] font-semibold sm:block ${isCurrent ? "text-foreground" : "text-muted"}`}>
                      {label}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        {/* Stage: fixed height on desktop, nothing jumps between steps */}
        <div ref={stageRef} className="mt-6 lg:h-[512px]">
          {justInstalled ? (
            <div className="flex h-full flex-col items-center justify-center px-2 py-10 text-center">
              <div className="assist-success-pop flex h-16 w-16 items-center justify-center rounded-full border border-[#a7e8ca] bg-[#edfbf3] text-[#0f6841]">
                <CheckMark className="h-8 w-8" />
              </div>
              <p className="assist-rise mt-5 text-[22px] font-bold leading-7 tracking-[-0.02em]" style={{ animationDelay: "120ms" }}>
                {t.connectedTitle}
              </p>
              <p className="assist-rise mx-auto mt-2 max-w-md text-sm leading-6 text-muted" style={{ animationDelay: "180ms" }}>
                {t.connectedBody}
              </p>

              {/* Dashboard and extension, joined by a line that draws
                  itself; one dot travels it once, then stillness. */}
              <div className="assist-rise mt-8 w-full max-w-xl rounded-3xl border border-border bg-background px-5 py-5 sm:px-7" style={{ animationDelay: "240ms" }}>
                <div className="flex items-center gap-3 sm:gap-4">
                  <div className="assist-card-left flex min-w-0 flex-col items-center gap-2">
                    <Image src="/avatar.svg" alt="" width={44} height={44}
                      className="h-11 w-11 shrink-0 rounded-full ring-1 ring-border" />
                    <span className="max-w-full truncate text-xs font-semibold">{t.dashboardLabel}</span>
                  </div>
                  <div className="relative mx-1 h-0.5 min-w-8 flex-1 rounded-full bg-border" aria-hidden="true">
                    <div className="assist-connect-line absolute inset-0 origin-left rounded-full bg-[#10b981]" />
                    <span className="assist-connect-dot absolute top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-[#10b981]" />
                  </div>
                  <div className="assist-card-right flex min-w-0 flex-col items-center gap-2">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#a7e8ca] bg-[#edfbf3] text-[#0f6841]">
                      <Icon d="M9 4 a3 3 0 1 1 6 0 h3 v5 a3 3 0 1 0 0 6 h-3 v5 H9 v-5 a3 3 0 1 1 0 -6 H6 V9 h3 Z" className="h-5 w-5" />
                    </span>
                    <span className="max-w-full truncate text-xs font-semibold">{t.extensionLabel}</span>
                  </div>
                </div>
                <p className="assist-rise mt-4" style={{ animationDelay: "720ms" }}>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#a7e8ca] bg-[#edfbf3] px-3.5 py-1.5 text-xs font-semibold text-[#0f6841]">
                    <CheckMark className="h-3.5 w-3.5" /> {t.successPill}
                  </span>
                </p>
              </div>

              {/* Countdown space is always reserved, so returning to
                  the tab never shifts the layout. */}
              <div className="mt-7 flex h-[52px] flex-col items-center justify-start gap-2.5" aria-live="polite">
                {closeInMs !== null && (
                  <>
                    <div className="h-1.5 w-56 max-w-full overflow-hidden rounded-full bg-border">
                      <div
                        className="h-full rounded-full bg-[#10b981] transition-[width] duration-100 ease-linear"
                        style={{ width: `${(closeInMs / 5000) * 100}%` }}
                      />
                    </div>
                    <p className="text-[13px] leading-5 text-muted">
                      {t.autoCloseIn(Math.max(1, Math.ceil(closeInMs / 1000)))}
                    </p>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="grid h-full items-stretch gap-6 lg:grid-cols-[1.02fr_0.98fr] lg:gap-8">
              {/* Left: illustration panel, same size every step */}
              <section className="flex min-w-0 flex-col rounded-3xl border border-border bg-background p-4 sm:p-5">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate rounded-full border border-border bg-surface px-3 py-1 text-[11px] font-medium text-muted">
                    {isUpdate ? t.connectedTitle : step.short}
                  </span>
                  {!isUpdate && demoLines.length > 1 && (
                    <span className="shrink-0 rounded-full border border-border bg-surface px-2.5 py-1 font-mono text-[11px] font-medium text-muted">
                      {demoLine + 1} / {demoLines.length}
                    </span>
                  )}
                </div>
                <div className="grid flex-1 place-items-center">
                  {isUpdate ? (
                    <div className="flex flex-col items-center text-center">
                      <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#a7e8ca] bg-[#edfbf3] text-[#0f6841]">
                        <CheckMark className="h-8 w-8" />
                      </div>
                      <p className="mt-4 text-base font-bold tracking-[-0.02em]">{t.connectedTitle}</p>
                      <p className="mt-1 max-w-xs text-sm leading-6 text-muted">{t.connectedBody}</p>
                    </div>
                  ) : (
                    <Illustration kind={kind} line={demoLine} />
                  )}
                </div>
              </section>

              {/* Right: instruction column */}
              <section className="flex min-w-0 flex-col">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  {isUpdate ? "Update" : t.stepOf(active + 1, total)}
                </p>
                <h2 className="mt-1.5 text-[22px] font-bold leading-7 tracking-[-0.02em]">
                  {isUpdate ? t.updateTitle : step.title}
                </h2>
                <p className="mt-1 text-sm leading-6 text-muted">{isUpdate ? t.updateBody : step.purpose}</p>

                <div className="mt-4">
                  {microActions(
                    demoLines,
                    isUpdate ? undefined : CHIPS[kind],
                    !isUpdate && kind !== "connected",
                  )}
                </div>

                {/* Contextual area: reserved height, nothing jumps */}
                <div className="mt-4 flex min-h-[52px] flex-col items-start gap-3">
                  {isUpdate && (
                    <>
                      {pathChip}
                      {downloaded && <div className="w-full">{copyBox}</div>}
                    </>
                  )}
                  {!isUpdate && (kind === "load" || kind === "extract") && pathChip}
                  {!isUpdate && kind === "load" && (
                    <p className="inline-flex max-w-full items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium leading-5 text-amber-800">
                      <Icon d="M12 4 L21 20 H3 Z M12 10 v4 m0 3 v.5" className="h-4 w-4 shrink-0" />
                      {t.folderWarning}
                    </p>
                  )}
                  {!isUpdate && kind === "extensions" && (
                    <div className="w-full">
                      {copyBox}
                      {copied && (
                        <ol className="mt-3 flex flex-wrap items-center gap-2">
                          {t.pasteSteps.map((s, i) => (
                            <li key={s.key} className="flex min-w-[6.5rem] flex-1 items-center gap-2">
                              <div
                                className={`w-full rounded-2xl border px-3.5 py-2.5 text-center transition-[transform,border-color,background-color] duration-200 ${
                                  demoLine === i + 1
                                    ? "translate-y-px border-accent/50 bg-accent-soft"
                                    : "border-border bg-surface"
                                }`}
                              >
                                <kbd className="inline-block max-w-full truncate rounded-full border border-border bg-surface-subtle px-2.5 py-0.5 align-middle font-mono text-xs font-medium">
                                  {s.key}
                                </kbd>
                                <p className="mt-1.5 text-xs text-muted">{s.label}</p>
                              </div>
                              {i < t.pasteSteps.length - 1 && (
                                <Icon d="M5 12 h13 m0 0 l-5 -5 m5 5 l-5 5" className="hidden h-3.5 w-3.5 shrink-0 text-muted sm:block" />
                              )}
                            </li>
                          ))}
                        </ol>
                      )}
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}
        </div>

        {/* Footer: back + help left, primary action right, always */}
        <footer className="relative mt-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-border pt-5">
          <div className="flex items-center gap-1">
            {!connected && (
              <button
                type="button"
                onClick={() => goTo(active - 1)}
                disabled={active === 0}
                className="inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-medium text-muted transition-colors duration-200 hover:bg-surface-subtle hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Icon d="M20 12 H5 m0 0 l6 -6 m-6 6 l6 6" />
                {t.back}
              </button>
            )}
            <button
              type="button"
              onClick={() => setHelpOpen((v) => !v)}
              aria-expanded={helpOpen}
              className="inline-flex h-10 items-center rounded-full px-4 text-sm font-medium text-accent-strong transition-colors duration-200 hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {t.trouble}
            </button>
          </div>
          <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2">
            {isUpdate && (
              <form method="dialog">
                <button
                  type="submit"
                  className="inline-flex min-h-11 items-center rounded-full border border-border bg-surface px-5 py-2 text-sm font-semibold text-foreground transition-colors duration-200 hover:border-border-strong hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  {t.done}
                </button>
              </form>
            )}
            {primaryAction()}
          </div>

          {helpOpen && (
            <div className="assist-pop nice-scroll absolute bottom-[calc(100%+0.75rem)] left-0 z-20 max-h-64 w-[min(26rem,calc(100vw-2.5rem))] max-w-full space-y-4 overflow-y-auto rounded-3xl border border-border bg-surface p-5 shadow-[0_16px_40px_rgb(13_12_34/0.12)]">
              {t.faqs.map((faq) => (
                <div key={faq.q}>
                  <p className="text-sm font-semibold">{faq.q}</p>
                  <p className="mt-1 text-sm leading-6 text-muted">{faq.a}</p>
                </div>
              ))}
            </div>
          )}
        </footer>
      </div>
    </dialog>
  );
}
