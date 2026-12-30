"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useState } from "react";

const NAV_ITEMS = [
  { href: "/", label: "Overview" },
  { href: "/queue", label: "Shots Queue" },
  { href: "/upload", label: "Upload" },
] as const;

function NavPillsStatic() {
  return (
    <nav
      aria-label="Primary"
      className="hidden items-center gap-1 rounded-full border border-border bg-surface-subtle p-1 sm:flex"
    >
      {NAV_ITEMS.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className="rounded-full px-4 py-1.5 text-sm font-medium text-muted transition-all hover:text-foreground"
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

function NavPillsActive() {
  const pathname = usePathname();

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href === "/queue") {
      return pathname.startsWith("/queue") || pathname.startsWith("/posts/");
    }
    return pathname.startsWith(href);
  };

  return (
    <nav
      aria-label="Primary"
      className="hidden items-center gap-1 rounded-full border border-border bg-surface-subtle p-1 sm:flex"
    >
      {NAV_ITEMS.map((item) => {
        const active = isActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition-all ${
              active
                ? "bg-surface text-foreground shadow-[0_1px_2px_rgb(13_12_34/0.08)]"
                : "text-muted hover:text-foreground"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function HeaderInner() {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  if (pathname === "/login") {
    return null;
  }

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-surface/90 backdrop-blur-md">
      <div className="mx-auto flex h-[72px] w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Brand Wordmark */}
        <Link
          href="/"
          className="group flex shrink-0 items-center gap-3 text-foreground transition-opacity hover:opacity-90"
        >
          <Image
            src="/avatar.svg"
            alt=""
            width={36}
            height={36}
            priority
            className="h-9 w-9 rounded-full ring-1 ring-border transition-transform duration-200 group-hover:scale-105"
          />
          <span className="flex flex-col leading-none">
            <span className="text-[15px] font-bold tracking-[-0.02em]">
              Techwitpro
            </span>
            <span className="mt-0.5 text-[11px] font-medium text-muted">
              Design Publisher
            </span>
          </span>
        </Link>

        {/* Primary Nav */}
        <NavPillsActive />

        {/* Right Actions */}
        <div className="flex items-center gap-2">
          <Link
            href="/queue"
            className="inline-flex h-10 items-center justify-center rounded-full border border-border bg-surface px-3.5 text-sm font-medium text-foreground transition hover:border-border-strong hover:bg-surface-subtle sm:hidden"
          >
            Queue
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            title="Lock workspace"
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full border border-border bg-surface px-3.5 text-xs font-semibold text-muted transition hover:border-border-strong hover:bg-surface-subtle hover:text-foreground disabled:opacity-50"
          >
            <svg
              aria-hidden="true"
              className="h-3.5 w-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.9}
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z"
              />
            </svg>
            <span className="hidden sm:inline">
              {signingOut ? "Locking…" : "Lock"}
            </span>
          </button>
          <Link
            href="/upload"
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-foreground px-5 text-sm font-semibold text-surface transition-all hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ea4c89]"
          >
            <svg
              aria-hidden="true"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.2}
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 4.5v15m7.5-7.5h-15"
              />
            </svg>
            <span className="hidden sm:inline">Upload Shot</span>
            <span className="sm:hidden">Upload</span>
          </Link>
        </div>
      </div>
    </header>
  );
}

function HeaderFallback() {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-surface/90 backdrop-blur-md">
      <div className="mx-auto flex h-[72px] w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-3 text-foreground">
          <Image
            src="/avatar.svg"
            alt=""
            width={36}
            height={36}
            priority
            className="h-9 w-9 rounded-full ring-1 ring-border"
          />
          <span className="flex flex-col leading-none">
            <span className="text-[15px] font-bold tracking-[-0.02em]">
              Techwitpro
            </span>
            <span className="mt-0.5 text-[11px] font-medium text-muted">
              Design Publisher
            </span>
          </span>
        </Link>
        <NavPillsStatic />
        <Link
          href="/upload"
          className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-foreground px-5 text-sm font-semibold text-surface"
        >
          Upload
        </Link>
      </div>
    </header>
  );
}

export function SiteHeader() {
  return (
    <Suspense fallback={<HeaderFallback />}>
      <HeaderInner />
    </Suspense>
  );
}
