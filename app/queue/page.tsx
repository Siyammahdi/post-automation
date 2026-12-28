"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { formatConfidence, STATUS_STYLES } from "@/lib/post-ui";
import type { PostRecord } from "@/lib/schemas";

export default function QueuePage() {
  const router = useRouter();
  const [posts, setPosts] = useState<PostRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Draft Queue
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            All generated design posts, newest first. Click a draft to review
            and approve.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadPosts()}
            disabled={isLoading}
            className="rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            Refresh
          </button>
          <Link
            href="/upload"
            className="rounded-xl bg-zinc-900 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            Upload Design
          </Link>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadPosts()}
            className="rounded-lg border border-red-300 bg-white px-3 py-1 text-xs font-medium text-red-700 transition hover:bg-red-100 dark:border-red-800 dark:bg-red-950 dark:text-red-200 dark:hover:bg-red-900/60"
          >
            Retry
          </button>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        {isLoading ? (
          <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {[0, 1, 2].map((index) => (
              <div
                key={index}
                className="flex items-center gap-4 px-5 py-4 animate-pulse"
              >
                <div className="h-16 w-24 shrink-0 rounded-lg bg-zinc-200 dark:bg-zinc-800" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-2/5 rounded bg-zinc-200 dark:bg-zinc-800" />
                  <div className="h-3 w-1/4 rounded bg-zinc-100 dark:bg-zinc-800/70" />
                </div>
                <div className="h-5 w-16 rounded-full bg-zinc-200 dark:bg-zinc-800" />
                <div className="h-6 w-16 rounded-full bg-zinc-200 dark:bg-zinc-800" />
              </div>
            ))}
          </div>
        ) : posts.length === 0 && !error ? (
          <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
            <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              No draft posts yet
            </p>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Upload your first design image to generate captions automatically.
            </p>
            <Link
              href="/upload"
              className="mt-2 rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              Upload Design
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50/80 text-xs font-medium uppercase tracking-wide text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                  <th className="px-5 py-3">Design</th>
                  <th className="px-5 py-3">Dribbble Title</th>
                  <th className="px-5 py-3">Confidence</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {posts.map((post) => {
                  const confidencePercent = formatConfidence(post.confidence);
                  const statusStyle =
                    STATUS_STYLES[post.status] ?? STATUS_STYLES.draft;
                  const href = `/posts/${post.id}`;

                  return (
                    <tr
                      key={post.id}
                      onClick={() => router.push(href)}
                      className="group cursor-pointer transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                    >
                      <td className="px-5 py-3.5">
                        <Link
                          href={href}
                          onClick={(event) => event.stopPropagation()}
                          className="relative block h-16 w-24 overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950"
                        >
                          <Image
                            src={post.image_url}
                            alt={post.pinterest_alt_text || post.dribbble_title}
                            width={192}
                            height={128}
                            unoptimized
                            className="h-full w-full object-cover transition-transform group-hover:scale-105"
                          />
                        </Link>
                      </td>
                      <td className="px-5 py-3.5 font-medium text-zinc-900 dark:text-zinc-100">
                        <Link
                          href={href}
                          onClick={(event) => event.stopPropagation()}
                          className="hover:underline focus:underline focus:outline-none"
                        >
                          {post.dribbble_title}
                        </Link>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                            <div
                              className="h-full rounded-full bg-zinc-900 dark:bg-zinc-100"
                              style={{ width: `${confidencePercent}%` }}
                            />
                          </div>
                          <span className="font-mono text-xs text-zinc-600 dark:text-zinc-400">
                            {confidencePercent}%
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${statusStyle}`}
                        >
                          {post.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
