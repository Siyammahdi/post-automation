"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  formatConfidence,
  STATUS_DOT_STYLES,
  STATUS_LABELS,
  STATUS_STYLES,
} from "@/lib/post-ui";
import type { PostRecord, PostStatus } from "@/lib/schemas";

type StatusFilter = "all" | PostStatus;
type ViewMode = "grid" | "list";

const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All Shots" },
  { value: "draft", label: "Drafts" },
  { value: "approved", label: "Approved" },
  { value: "published", label: "Published" },
  { value: "failed", label: "Rejected" },
];

export default function QueuePage() {
  const [posts, setPosts] = useState<PostRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");

  const fetchPosts = useCallback(async () => {
    const response = await fetch("/api/posts", { cache: "no-store" });
    const payload = (await response.json().catch(() => null)) as
      | { posts?: PostRecord[]; error?: string }
      | null;

    if (!response.ok) {
      throw new Error(payload?.error ?? "Failed to load draft queue.");
    }

    return payload?.posts ?? [];
  }, []);

  const loadPosts = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const nextPosts = await fetchPosts();
      setPosts(nextPosts);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load draft queue."
      );
    } finally {
      setIsLoading(false);
    }
  }, [fetchPosts]);

  useEffect(() => {
    let active = true;

    fetchPosts()
      .then((nextPosts) => {
        if (!active) return;
        setPosts(nextPosts);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Failed to load draft queue."
        );
      })
      .finally(() => {
        if (!active) return;
        setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [fetchPosts]);

  const counts = useMemo(() => {
    const map: Record<StatusFilter, number> = {
      all: posts.length,
      draft: 0,
      approved: 0,
      published: 0,
      failed: 0,
    };
    for (const post of posts) {
      map[post.status] = (map[post.status] ?? 0) + 1;
    }
    return map;
  }, [posts]);

  const filteredPosts = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return posts.filter((post) => {
      if (statusFilter !== "all" && post.status !== statusFilter) return false;
      if (!needle) return true;
      const inTitle = post.dribbble_title?.toLowerCase().includes(needle);
      const inTags = post.dribbble_tags?.some((tag) =>
        tag.toLowerCase().includes(needle)
      );
      return Boolean(inTitle || inTags);
    });
  }, [posts, query, statusFilter]);

  return (
    <div className="space-y-7">
      {/* Gallery Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-3xl font-bold tracking-[-0.03em] text-foreground">
            Shots Queue
          </h1>
          <p className="text-sm text-muted">
            {isLoading
              ? "Loading your generated shots…"
              : `${posts.length} shot${posts.length === 1 ? "" : "s"} in your studio queue. Select any card to review, edit blocks, and approve.`}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadPosts()}
            disabled={isLoading}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-border bg-surface px-4 text-sm font-medium text-foreground transition hover:border-border-strong hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-50"
          >
            <svg
              aria-hidden="true"
              className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`}
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99"
              />
            </svg>
            Refresh
          </button>

          <Link
            href="/upload"
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-foreground px-5 text-sm font-semibold text-surface transition hover:opacity-90"
          >
            + Upload Shot
          </Link>
        </div>
      </div>

      {/* Filter Pills + Search + View Switch */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="group"
          aria-label="Filter shots by status"
          className="pill-scroller flex items-center gap-2 pb-1 lg:pb-0"
        >
          {FILTERS.map((filter) => {
            const active = statusFilter === filter.value;
            return (
              <button
                key={filter.value}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(filter.value)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
                  active
                    ? "border-foreground bg-foreground text-surface"
                    : "border-border bg-surface text-muted hover:border-border-strong hover:text-foreground"
                }`}
              >
                <span>{filter.label}</span>
                <span
                  className={`font-mono text-xs ${
                    active ? "text-surface/75" : "text-muted/80"
                  }`}
                >
                  {counts[filter.value]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 lg:w-64 lg:flex-none">
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
              />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search title or tag…"
              aria-label="Search shots by title or tag"
              className="h-10 w-full rounded-full border border-border bg-surface pr-4 pl-10 text-sm text-foreground placeholder:text-muted outline-none transition focus:border-[#ea4c89] focus:ring-2 focus:ring-[#ea4c89]/20"
            />
          </div>

          <div
            role="group"
            aria-label="View layout"
            className="inline-flex shrink-0 rounded-full border border-border bg-surface p-0.5"
          >
            <button
              type="button"
              aria-pressed={viewMode === "grid"}
              aria-label="Grid view"
              onClick={() => setViewMode("grid")}
              className={`flex h-8 w-8 items-center justify-center rounded-full transition ${
                viewMode === "grid"
                  ? "bg-foreground text-surface"
                  : "text-muted hover:text-foreground"
              }`}
            >
              <svg
                aria-hidden="true"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.8}
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z"
                />
              </svg>
            </button>
            <button
              type="button"
              aria-pressed={viewMode === "list"}
              aria-label="List view"
              onClick={() => setViewMode("list")}
              className={`flex h-8 w-8 items-center justify-center rounded-full transition ${
                viewMode === "list"
                  ? "bg-foreground text-surface"
                  : "text-muted hover:text-foreground"
              }`}
            >
              <svg
                aria-hidden="true"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.8}
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5"
                />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#f8c4d1] bg-[#fff1f4] px-5 py-4 text-sm text-[#a51c48]"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadPosts()}
            className="rounded-full border border-current/25 bg-surface px-4 py-1.5 text-xs font-semibold transition hover:opacity-90"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading Skeletons */}
      {isLoading ? (
        <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((index) => (
            <div key={index} className="animate-pulse space-y-3">
              <div className="aspect-[4/3] rounded-2xl bg-surface-subtle" />
              <div className="flex items-center justify-between gap-3">
                <div className="h-4 w-3/5 rounded-full bg-surface-subtle" />
                <div className="h-5 w-16 rounded-full bg-surface-subtle" />
              </div>
              <div className="h-3 w-1/3 rounded-full bg-surface-subtle" />
            </div>
          ))}
        </div>
      ) : filteredPosts.length === 0 && !error ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-border-strong bg-surface px-6 py-20 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent-strong">
            <svg
              aria-hidden="true"
              className="h-6 w-6"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.75}
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z"
              />
            </svg>
          </div>
          <p className="text-base font-bold text-foreground">
            {posts.length === 0 ? "No shots yet" : "No matching shots"}
          </p>
          <p className="max-w-sm text-sm text-muted">
            {posts.length === 0
              ? "Upload your first design image or video to generate captions and build your Dribbble shot."
              : "Try clearing your search or switching status filters."}
          </p>
          {posts.length === 0 ? (
            <Link
              href="/upload"
              className="mt-2 inline-flex h-10 items-center justify-center rounded-full bg-foreground px-6 text-sm font-semibold text-surface transition hover:opacity-90"
            >
              Upload First Shot
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => {
                setStatusFilter("all");
                setQuery("");
              }}
              className="mt-2 inline-flex h-10 items-center justify-center rounded-full border border-border bg-surface px-5 text-sm font-semibold text-foreground transition hover:bg-surface-subtle"
            >
              Clear filters
            </button>
          )}
        </div>
      ) : viewMode === "grid" ? (
        /* Dribbble-style 4:3 Shot Gallery Grid */
        <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {filteredPosts.map((post) => {
            const confidencePercent = formatConfidence(post.confidence);
            const statusStyle =
              STATUS_STYLES[post.status] ?? STATUS_STYLES.draft;
            const statusDot =
              STATUS_DOT_STYLES[post.status] ?? STATUS_DOT_STYLES.draft;
            const statusLabel =
              STATUS_LABELS[post.status] ?? post.status;
            const assetCount = post.assets?.length ?? 1;
            const href = `/posts/${post.id}`;

            return (
              <article
                key={post.id}
                className="shot-card group flex flex-col gap-3 rounded-2xl"
              >
                {/* 4:3 Shot Frame */}
                <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-border bg-surface-subtle transition duration-300 group-hover:border-border-strong group-hover:shadow-[0_14px_30px_rgb(13_12_34/0.1)]">
                  <Image
                    src={post.image_url}
                    alt={post.pinterest_alt_text || post.dribbble_title}
                    width={800}
                    height={600}
                    unoptimized
                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />

                  {/* Multi-asset indicator pill */}
                  {assetCount > 1 && (
                    <span className="pointer-events-none absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-[#0d0c22]/75 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
                      <svg
                        aria-hidden="true"
                        className="h-3 w-3"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M6.429 9.75L2.25 12l4.179 2.25m0-4.5l5.571 3 5.571-3m-11.142 0L2.25 7.5 12 2.25l9.75 5.25-4.179 2.25m0 0L21.75 12l-4.179 2.25m0 0l4.179 2.25L12 21.75 2.25 16.5l4.179-2.25m11.142 0l-5.571 3-5.571-3"
                        />
                      </svg>
                      {assetCount}
                    </span>
                  )}

                  {/* Dribbble-style hover overlay bar */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-[#0d0c22]/85 via-[#0d0c22]/35 to-transparent p-4 pt-12 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                    <span className="truncate text-sm font-semibold text-white">
                      {post.dribbble_title}
                    </span>
                    <span className="shrink-0 rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#0d0c22]">
                      Open
                    </span>
                  </div>
                </div>

                {/* Card Footer Meta */}
                <div className="flex items-start justify-between gap-2.5 px-0.5">
                  <Image
                    src="/avatar.svg"
                    alt=""
                    width={24}
                    height={24}
                    className="mt-0.5 h-6 w-6 shrink-0 rounded-full ring-1 ring-border"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <h2 className="truncate text-[14px] font-semibold leading-snug text-foreground">
                      <Link href={href} className="card-link">
                        {post.dribbble_title}
                      </Link>
                    </h2>

                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-border">
                        <div
                          className="h-full rounded-full bg-foreground"
                          style={{ width: `${confidencePercent}%` }}
                        />
                      </div>
                      <span className="font-mono text-[11px] font-medium text-muted">
                        {confidencePercent}% confidence
                      </span>
                    </div>
                  </div>

                  <span
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusStyle}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`h-1.5 w-1.5 rounded-full ${statusDot}`}
                    />
                    {statusLabel}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Clean Scannable List View */
        <div className="overflow-hidden rounded-3xl border border-border bg-surface shadow-[0_6px_24px_rgb(13_12_34/0.04)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-surface-subtle/70 text-[11px] font-semibold uppercase tracking-wider text-muted">
                  <th className="px-5 py-3.5">Shot</th>
                  <th className="px-5 py-3.5">Dribbble Title</th>
                  <th className="px-5 py-3.5">Assets</th>
                  <th className="px-5 py-3.5">Confidence</th>
                  <th className="px-5 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredPosts.map((post) => {
                  const confidencePercent = formatConfidence(post.confidence);
                  const statusStyle =
                    STATUS_STYLES[post.status] ?? STATUS_STYLES.draft;
                  const statusDot =
                    STATUS_DOT_STYLES[post.status] ?? STATUS_DOT_STYLES.draft;
                  const statusLabel =
                    STATUS_LABELS[post.status] ?? post.status;
                  const href = `/posts/${post.id}`;

                  return (
                    <tr
                      key={post.id}
                      className="group transition-colors hover:bg-surface-subtle/60"
                    >
                      <td className="px-5 py-3.5">
                        <Link
                          href={href}
                          className="relative block aspect-[4/3] w-24 overflow-hidden rounded-xl border border-border bg-surface-subtle"
                        >
                          <Image
                            src={post.image_url}
                            alt={post.pinterest_alt_text || post.dribbble_title}
                            width={192}
                            height={144}
                            unoptimized
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        </Link>
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-foreground">
                        <Link
                          href={href}
                          className="hover:text-accent-strong focus:underline focus:outline-none"
                        >
                          {post.dribbble_title}
                        </Link>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-muted">
                        {post.assets?.length ?? 1}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-border">
                            <div
                              className="h-full rounded-full bg-foreground"
                              style={{ width: `${confidencePercent}%` }}
                            />
                          </div>
                          <span className="font-mono text-xs text-muted">
                            {confidencePercent}%
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusStyle}`}
                        >
                          <span
                            aria-hidden="true"
                            className={`h-1.5 w-1.5 rounded-full ${statusDot}`}
                          />
                          {statusLabel}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
