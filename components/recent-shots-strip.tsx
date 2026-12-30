"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { formatConfidence, STATUS_DOT_STYLES, STATUS_LABELS } from "@/lib/post-ui";
import type { PostRecord } from "@/lib/schemas";

function formatRelativeShort(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d`;
  return new Date(ts).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function RecentShotsStrip() {
  const [posts, setPosts] = useState<PostRecord[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/posts")
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load recent shots");
        return res.json() as Promise<{ posts?: PostRecord[] }>;
      })
      .then((data) => {
        if (!active) return;
        setPosts((data.posts ?? []).slice(0, 3));
      })
      .catch(() => {
        if (!active) return;
        setFailed(true);
        setPosts([]);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-bold tracking-[-0.015em] text-foreground">
          Recent shots
        </h2>
        <Link
          href="/queue"
          className="text-xs font-semibold text-muted transition hover:text-foreground"
        >
          See all &rarr;
        </Link>
      </div>

      {posts === null ? (
        <div className="space-y-2.5" aria-hidden="true">
          {[0, 1, 2].map((key) => (
            <div
              key={key}
              className="flex items-center gap-3.5 rounded-2xl border border-border bg-surface p-3"
            >
              <div className="h-12 w-14 shrink-0 animate-pulse rounded-xl bg-surface-subtle" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-3/5 animate-pulse rounded-full bg-surface-subtle" />
                <div className="h-2.5 w-2/5 animate-pulse rounded-full bg-surface-subtle" />
              </div>
            </div>
          ))}
        </div>
      ) : failed || posts.length === 0 ? (
        <Link
          href="/upload"
          className="group flex items-center gap-3.5 rounded-2xl border border-dashed border-border-strong bg-surface/80 p-4 transition hover:border-[#ea4c89] hover:bg-surface"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-strong">
            <svg
              aria-hidden="true"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 4.5v15m7.5-7.5h-15"
              />
            </svg>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-foreground">
              No shots drafted yet
            </span>
            <span className="block text-xs text-muted">
              Upload your first mockup to generate a ready-to-fill draft.
            </span>
          </span>
          <span
            aria-hidden="true"
            className="text-muted transition group-hover:translate-x-0.5 group-hover:text-foreground"
          >
            &rsaquo;
          </span>
        </Link>
      ) : (
        <ul className="space-y-2.5">
          {posts.map((post) => {
            const mediaCount = Array.isArray(post.assets) && post.assets.length > 0
              ? post.assets.length
              : 1;
            const statusLabel = STATUS_LABELS[post.status] ?? post.status;
            const dotClass = STATUS_DOT_STYLES[post.status] ?? "bg-muted";
            return (
              <li key={post.id}>
                <Link
                  href={`/posts/${post.id}`}
                  className="group flex items-center gap-3.5 rounded-2xl border border-border bg-surface p-2.5 pr-4 transition duration-200 hover:-translate-y-0.5 hover:border-border-strong hover:shadow-[0_10px_24px_rgb(13_12_34/0.06)]"
                >
                  <div className="relative h-12 w-14 shrink-0 overflow-hidden rounded-xl border border-border bg-surface-subtle">
                    {post.image_url ? (
                      <Image
                        src={post.image_url}
                        alt=""
                        fill
                        sizes="56px"
                        unoptimized
                        className="object-cover transition duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[10px] font-medium text-muted">
                        Shot
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold tracking-[-0.01em] text-foreground">
                      {post.dribbble_title || "Untitled draft"}
                    </p>
                    <p className="mt-0.5 flex items-center gap-2 text-xs text-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${dotClass}`}
                          aria-hidden="true"
                        />
                        {statusLabel}
                      </span>
                      <span aria-hidden="true">&middot;</span>
                      <span className="font-mono text-[11px]">
                        {formatConfidence(post.confidence)}
                      </span>
                      <span aria-hidden="true">&middot;</span>
                      <span>
                        {mediaCount} {mediaCount === 1 ? "asset" : "assets"}
                      </span>
                    </p>
                  </div>

                  <span className="shrink-0 font-mono text-[11px] text-muted">
                    {formatRelativeShort(post.created_at)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
