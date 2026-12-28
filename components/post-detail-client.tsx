"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DribbbleBlockEditor } from "@/components/dribbble-block-editor";
import {
  FIXED_BLOCKS,
  getPrimaryDescriptionFromBlocks,
  getPromoVideoInfo,
  isFixedBlockType,
  MAX_DRIBBBLE_TAGS,
  normalizePostAssetsAndBlocks,
  type PostAsset,
  type PostBlock,
} from "@/lib/fixed-blocks";
import { formatConfidence, STATUS_STYLES } from "@/lib/post-ui";
import type { PostRecord } from "@/lib/schemas";

interface EditableFields {
  dribbble_title: string;
  dribbble_tags_text: string;
  blocks: PostBlock[];
  pinterest_title: string;
  pinterest_description: string;
  pinterest_board: string;
  pinterest_alt_text: string;
}

type ActiveTab = "dribbble" | "pinterest";
type BusyAction = "save" | "approve" | "reject" | "regenerate" | null;

function parseTags(raw: string): string[] {
  return raw
    .split(",")
    .map((tag) => tag.trim().toLowerCase())
    .filter((tag) => tag.length > 0);
}

function toEditableFields(post: PostRecord): EditableFields {
  const { blocks } = normalizePostAssetsAndBlocks(post);
  return {
    dribbble_title: post.dribbble_title ?? "",
    dribbble_tags_text: (post.dribbble_tags ?? []).join(", "),
    blocks,
    pinterest_title: post.pinterest_title ?? "",
    pinterest_description: post.pinterest_description ?? "",
    pinterest_board: post.pinterest_board ?? "",
    pinterest_alt_text: post.pinterest_alt_text ?? "",
  };
}

function buildPatchPayload(fields: EditableFields, fallbackDesc: string) {
  return {
    dribbble_title: fields.dribbble_title.trim(),
    dribbble_description: getPrimaryDescriptionFromBlocks(
      fields.blocks,
      fallbackDesc
    ),
    dribbble_tags: parseTags(fields.dribbble_tags_text),
    blocks: fields.blocks,
    pinterest_title: fields.pinterest_title.trim(),
    pinterest_description: fields.pinterest_description.trim(),
    pinterest_board: fields.pinterest_board.trim(),
    pinterest_alt_text: fields.pinterest_alt_text.trim(),
  };
}

function normalizeWarnings(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (typeof item === "string") return item;
      if (item && typeof item === "object") {
        return JSON.stringify(item);
      }
      return String(item);
    })
    .filter((item) => item.trim().length > 0);
}

function toAbsoluteUrl(rawUrl: string, origin: string): string {
  if (!rawUrl) return "";
  try {
    return new URL(rawUrl, origin).href;
  } catch {
    return rawUrl;
  }
}

function resolveBlocksForExtension(
  blocks: PostBlock[],
  assets: PostAsset[],
  origin: string,
  promoVideoUrl?: string
) {
  const assetMap = new Map(assets.map((asset) => [asset.id, asset]));
  return blocks
    .filter((block) => block.enabled)
    .map((block, index, enabledBlocks) => {
      if (isFixedBlockType(block.type)) {
        const def = FIXED_BLOCKS[block.type];
        if (block.type === "fixed-promo-video") {
          const promo = getPromoVideoInfo(block, {
            index,
            totalBlocks: enabledBlocks.length,
            origin,
          });
          const mediaUrl = promo.url
            ? toAbsoluteUrl(promo.url, origin)
            : toAbsoluteUrl(promoVideoUrl || "", origin);
          return {
            id: block.id,
            type: block.type,
            label: block.label || def.label,
            mediaUrl,
            mediaName: promo.name,
            mimeType: promo.mimeType,
          };
        }
        return {
          id: block.id,
          type: block.type,
          label: block.label || def.label,
          heading: def.heading || "",
          body: def.body || "",
          links: def.links || [],
        };
      }

      if (block.type === "image" || block.type === "video") {
        const asset = block.asset_id ? assetMap.get(block.asset_id) : undefined;
        return {
          id: block.id,
          type: block.type,
          label: block.label || asset?.name || block.type,
          mediaUrl: toAbsoluteUrl(asset?.url || "", origin),
          mediaName: asset?.name || `${block.type}.bin`,
          mimeType:
            asset?.mime_type ||
            (block.type === "video" ? "video/mp4" : "image/png"),
        };
      }

      return {
        id: block.id,
        type: block.type,
        label: block.label || block.type,
        content: block.content || "",
      };
    });
}

export function PostDetailSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-center justify-between gap-4">
        <div className="h-5 w-32 rounded bg-zinc-200 dark:bg-zinc-800" />
        <div className="flex gap-2">
          <div className="h-9 w-36 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-9 w-28 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-9 w-24 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <div className="aspect-[4/3] rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-28 rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
        </div>
        <div className="h-[520px] rounded-2xl bg-zinc-200 dark:bg-zinc-800 lg:col-span-7" />
      </div>
    </div>
  );
}

export function PostDetailClient() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const postId = typeof params?.id === "string" ? params.id : "";

  const [post, setPost] = useState<PostRecord | null>(null);
  const [fields, setFields] = useState<EditableFields | null>(null);
  const [savedFields, setSavedFields] = useState<EditableFields | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>("dribbble");

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [busyAction, setBusyAction] = useState<BusyAction>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [copiedPinterest, setCopiedPinterest] = useState(false);
  const [showRejectConfirm, setShowRejectConfirm] = useState(false);
  const [extensionConnected, setExtensionConnected] = useState(false);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [sendingTarget, setSendingTarget] = useState<
    "dribbble" | "pinterest" | null
  >(null);

  const bypassUnsavedRef = useRef(false);

  useEffect(() => {
    const checkConnection = () => {
      if (document.documentElement.dataset.techwitproExtension === "connected") {
        setExtensionConnected(true);
      }
    };

    const handleReady = () => setExtensionConnected(true);

    const handleExtensionMessage = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== window.location.origin) {
        return;
      }
      const data = event.data as
        | { source?: string; type?: string }
        | null
        | undefined;
      if (
        data?.source === "techwitpro-extension" &&
        data.type === "TECHWITPRO_EXT_PONG"
      ) {
        setExtensionConnected(true);
      }
    };

    checkConnection();
    window.addEventListener("techwitpro-extension-ready", handleReady);
    window.addEventListener("message", handleExtensionMessage);
    window.postMessage(
      { source: "techwitpro-dashboard", type: "TECHWITPRO_EXT_PING" },
      window.location.origin
    );

    return () => {
      window.removeEventListener("techwitpro-extension-ready", handleReady);
      window.removeEventListener("message", handleExtensionMessage);
    };
  }, []);

  const applyPost = useCallback((nextPost: PostRecord) => {
    const normalized = normalizePostAssetsAndBlocks(nextPost);
    const hydrated: PostRecord = {
      ...nextPost,
      assets: normalized.assets,
      blocks: normalized.blocks,
    };
    const editable = toEditableFields(hydrated);
    bypassUnsavedRef.current = false;
    setPost(hydrated);
    setFields(editable);
    setSavedFields(editable);
  }, []);

  const fetchPost = useCallback(async () => {
    if (!postId) {
      throw new Error("Invalid post ID.");
    }

    const response = await fetch(`/api/posts/${postId}`, {
      cache: "no-store",
    });
    const payload = (await response.json().catch(() => null)) as
      | { post?: PostRecord; error?: string }
      | null;

    if (!response.ok || !payload?.post) {
      throw new Error(payload?.error ?? "Failed to load draft post.");
    }

    return payload.post;
  }, [postId]);

  const reloadPost = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    setFeedback(null);

    try {
      const nextPost = await fetchPost();
      applyPost(nextPost);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Failed to load draft post."
      );
    } finally {
      setIsLoading(false);
    }
  }, [applyPost, fetchPost]);

  useEffect(() => {
    let active = true;

    fetchPost()
      .then((nextPost) => {
        if (!active) return;
        applyPost(nextPost);
        setLoadError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setLoadError(
          err instanceof Error ? err.message : "Failed to load draft post."
        );
      })
      .finally(() => {
        if (!active) return;
        setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [applyPost, fetchPost]);

  const isDirty = useMemo(() => {
    if (!fields || !savedFields) return false;
    return (
      fields.dribbble_title !== savedFields.dribbble_title ||
      fields.dribbble_tags_text !== savedFields.dribbble_tags_text ||
      JSON.stringify(fields.blocks) !== JSON.stringify(savedFields.blocks) ||
      fields.pinterest_title !== savedFields.pinterest_title ||
      fields.pinterest_description !== savedFields.pinterest_description ||
      fields.pinterest_board !== savedFields.pinterest_board ||
      fields.pinterest_alt_text !== savedFields.pinterest_alt_text
    );
  }, [fields, savedFields]);

  useEffect(() => {
    if (!isDirty) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (bypassUnsavedRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    };

    const handleDocumentClick = (event: MouseEvent) => {
      if (bypassUnsavedRef.current) return;
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }

      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a");
      if (!anchor) return;

      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#") || anchor.target === "_blank") return;

      const currentUrl = new URL(window.location.href);
      const nextUrl = new URL(href, currentUrl);
      if (
        nextUrl.origin === currentUrl.origin &&
        nextUrl.pathname === currentUrl.pathname &&
        nextUrl.search === currentUrl.search
      ) {
        return;
      }

      const confirmed = window.confirm(
        "You have unsaved changes. Leave this page and discard them?"
      );
      if (!confirmed) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    document.addEventListener("click", handleDocumentClick, true);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      document.removeEventListener("click", handleDocumentClick, true);
    };
  }, [isDirty]);

  const updateField = <K extends keyof EditableFields>(
    key: K,
    value: EditableFields[K]
  ) => {
    setFields((prev) => (prev ? { ...prev, [key]: value } : prev));
    setFeedback(null);
  };

  const handleSave = async () => {
    if (!fields || !post || busyAction) return;

    setBusyAction("save");
    setFeedback(null);

    try {
      const response = await fetch(`/api/posts/${post.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          buildPatchPayload(fields, post.dribbble_description)
        ),
      });

      const payload = (await response.json().catch(() => null)) as
        | { post?: PostRecord; error?: string }
        | null;

      if (!response.ok || !payload?.post) {
        throw new Error(payload?.error ?? "Failed to save changes.");
      }

      applyPost(payload.post);
      setFeedback({ type: "success", message: "Changes saved." });
    } catch (err) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Failed to save changes.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleApprove = async () => {
    if (!fields || !post || busyAction) return;

    setBusyAction("approve");
    setFeedback(null);

    try {
      const saveResponse = await fetch(`/api/posts/${post.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...buildPatchPayload(fields, post.dribbble_description),
          status: "approved",
        }),
      });

      const payload = (await saveResponse.json().catch(() => null)) as
        | { post?: PostRecord; error?: string }
        | null;

      if (!saveResponse.ok || !payload?.post) {
        throw new Error(payload?.error ?? "Failed to approve draft.");
      }

      applyPost(payload.post);
      bypassUnsavedRef.current = true;
      router.push("/queue");
    } catch (err) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Failed to approve draft.",
      });
      setBusyAction(null);
    }
  };

  const handleRejectConfirm = async () => {
    if (!post || busyAction) return;

    setShowRejectConfirm(false);
    setBusyAction("reject");
    setFeedback(null);

    try {
      const response = await fetch(`/api/posts/${post.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "failed" }),
      });

      const payload = (await response.json().catch(() => null)) as
        | { post?: PostRecord; error?: string }
        | null;

      if (!response.ok || !payload?.post) {
        throw new Error(payload?.error ?? "Failed to reject draft.");
      }

      applyPost(payload.post);
      bypassUnsavedRef.current = true;
      router.push("/queue");
    } catch (err) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Failed to reject draft.",
      });
      setBusyAction(null);
    }
  };

  const handleRegenerate = async () => {
    if (!post || busyAction) return;

    if (
      isDirty &&
      !window.confirm(
        "Regenerating will replace your unsaved edits with a new AI caption (fixed blocks stay intact). Continue?"
      )
    ) {
      return;
    }

    setBusyAction("regenerate");
    setFeedback(null);

    try {
      const response = await fetch(`/api/posts/${post.id}/regenerate`, {
        method: "POST",
      });

      const payload = (await response.json().catch(() => null)) as
        | { post?: PostRecord; error?: string }
        | null;

      if (!response.ok || !payload?.post) {
        throw new Error(payload?.error ?? "Failed to regenerate caption.");
      }

      applyPost(payload.post);
      setFeedback({
        type: "success",
        message:
          "Caption regenerated and saved as draft. Fixed blocks and order were preserved.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err instanceof Error ? err.message : "Failed to regenerate caption.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyPinterest = async () => {
    if (!fields) return;

    const captionText = [
      `Title: ${fields.pinterest_title.trim()}`,
      "",
      fields.pinterest_description.trim(),
      "",
      `Alt text: ${fields.pinterest_alt_text.trim()}`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(captionText);
      setCopiedPinterest(true);
      setFeedback(null);
      window.setTimeout(() => setCopiedPinterest(false), 2000);
    } catch {
      setFeedback({
        type: "error",
        message: "Could not copy to clipboard. Please copy manually.",
      });
    }
  };

  const handleOpenUpload = async (target: "dribbble" | "pinterest") => {
    if (!post || !fields) return;

    if (!extensionConnected) {
      setShowInstallModal(true);
      return;
    }

    setSendingTarget(target);
    setFeedback(null);

    const platformLabel = target === "dribbble" ? "Dribbble" : "Pinterest";
    const resolvedBlocks = resolveBlocksForExtension(
      fields.blocks,
      post.assets ?? [],
      window.location.origin,
      post.promo_video_url
    );
    const primaryDescription = getPrimaryDescriptionFromBlocks(
      fields.blocks,
      post.dribbble_description
    );

    try {
      await new Promise<void>((resolve, reject) => {
        let settled = false;

        const timer = window.setTimeout(() => {
          if (settled) return;
          settled = true;
          window.removeEventListener("message", onResponse);
          reject(
            new Error(
              "Extension did not respond. Refresh this page and ensure the extension is enabled."
            )
          );
        }, 3500);

        const onResponse = (event: MessageEvent) => {
          if (
            event.source !== window ||
            event.origin !== window.location.origin
          ) {
            return;
          }
          const data = event.data as
            | {
                source?: string;
                type?: string;
                error?: string;
              }
            | null
            | undefined;

          if (!data || data.source !== "techwitpro-extension") return;

          if (data.type === "TECHWITPRO_DRAFT_STORED") {
            if (settled) return;
            settled = true;
            window.clearTimeout(timer);
            window.removeEventListener("message", onResponse);
            resolve();
          } else if (data.type === "TECHWITPRO_DRAFT_ERROR") {
            if (settled) return;
            settled = true;
            window.clearTimeout(timer);
            window.removeEventListener("message", onResponse);
            reject(
              new Error(data.error || "Failed to send draft to extension.")
            );
          }
        };

        window.addEventListener("message", onResponse);

        window.postMessage(
          {
            source: "techwitpro-dashboard",
            type: "TECHWITPRO_SEND_DRAFT",
            target,
            draft: {
              postId: post.id,
              title: fields.dribbble_title.trim(),
              description: primaryDescription,
              tags: parseTags(fields.dribbble_tags_text),
              imageUrl: post.image_url,
              blocks: resolvedBlocks,
              pinterestTitle: fields.pinterest_title.trim(),
              pinterestDescription: fields.pinterest_description.trim(),
              pinterestBoard: fields.pinterest_board.trim(),
              pinterestAltText: fields.pinterest_alt_text.trim(),
            },
          },
          window.location.origin
        );
      });

      setFeedback({
        type: "success",
        message:
          target === "dribbble"
            ? "Draft blocks sent to extension and Dribbble upload opened. Review each block and click Publish manually."
            : "Draft sent to extension and Pinterest create opened. Choose your board and click Publish manually.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : `Could not send draft to extension for ${platformLabel}.`,
      });
    } finally {
      setSendingTarget(null);
    }
  };

  if (isLoading) {
    return <PostDetailSkeleton />;
  }

  if (loadError || !post || !fields) {
    return (
      <div className="space-y-4">
        <Link
          href="/queue"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
        >
          <span aria-hidden="true">&larr;</span>
          Back to Queue
        </Link>

        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
        >
          <span>{loadError ?? "Post not found."}</span>
          <button
            type="button"
            onClick={() => void reloadPost()}
            className="rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-700 transition hover:bg-red-100 dark:border-red-800 dark:bg-red-950 dark:text-red-200 dark:hover:bg-red-900/60"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const confidencePercent = formatConfidence(post.confidence);
  const statusStyle = STATUS_STYLES[post.status] ?? STATUS_STYLES.draft;
  const warnings = normalizeWarnings(post.needs_human_check);
  const parsedTags = parseTags(fields.dribbble_tags_text);

  const dribbbleTitleLength = fields.dribbble_title.length;
  const dribbbleTitleOver = dribbbleTitleLength > 60;
  const dribbbleTagsOver = parsedTags.length > MAX_DRIBBBLE_TAGS;
  const hasDribbbleWarning = dribbbleTitleOver || dribbbleTagsOver;

  const pinterestTitleLength = fields.pinterest_title.length;
  const pinterestTitleOver = pinterestTitleLength > 100;
  const pinterestDescLength = fields.pinterest_description.length;
  const pinterestDescOver = pinterestDescLength > 800;
  const hasPinterestWarning = pinterestTitleOver || pinterestDescOver;

  const isBusy = busyAction !== null;

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/queue"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            <span aria-hidden="true">&larr;</span>
            Back to Queue
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Review Draft
            </h1>
            {isDirty && (
              <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                Unsaved changes
              </span>
            )}
            {extensionConnected ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-emerald-500"
                />
                Extension connected
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setShowInstallModal(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-300 bg-white px-2.5 py-0.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Install extension
              </button>
            )}
          </div>
          <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
            ID: {post.id} · {post.assets?.length ?? 1} asset
            {(post.assets?.length ?? 1) === 1 ? "" : "s"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {post.status === "approved" && (
            <>
              <button
                type="button"
                onClick={() => void handleOpenUpload("dribbble")}
                disabled={isBusy || sendingTarget !== null}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-pink-200 bg-pink-50 px-3.5 text-sm font-medium text-pink-700 transition hover:bg-pink-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-pink-900/60 dark:bg-pink-950/40 dark:text-pink-300 dark:hover:bg-pink-950/70"
              >
                {sendingTarget === "dribbble"
                  ? "Opening…"
                  : "Open Dribbble Upload"}
              </button>
              <button
                type="button"
                onClick={() => void handleOpenUpload("pinterest")}
                disabled={isBusy || sendingTarget !== null}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 text-sm font-medium text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/70"
              >
                {sendingTarget === "pinterest"
                  ? "Opening…"
                  : "Open Pinterest Create"}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => void handleRegenerate()}
            disabled={isBusy}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            {busyAction === "regenerate" ? (
              <>
                <span
                  aria-hidden="true"
                  className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
                />
                Regenerating…
              </>
            ) : (
              "Regenerate caption"
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={isBusy || !isDirty}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 text-sm font-medium text-zinc-900 transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
          >
            {busyAction === "save" ? "Saving…" : "Save changes"}
          </button>

          <button
            type="button"
            onClick={() => setShowRejectConfirm(true)}
            disabled={isBusy}
            className="inline-flex h-9 items-center justify-center rounded-xl border border-red-200 bg-red-50 px-3.5 text-sm font-medium text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-950/70"
          >
            {busyAction === "reject" ? "Rejecting…" : "Reject"}
          </button>

          <button
            type="button"
            onClick={() => void handleApprove()}
            disabled={isBusy}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-zinc-900 px-4 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            {busyAction === "approve" ? "Approving…" : "Approve"}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
              : "border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          }`}
        >
          {feedback.message}
        </div>
      )}

      {/* Main Split Layout */}
      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* Left Column: Cover Image, Meta, Warnings, Analysis */}
        <div className="space-y-4 lg:col-span-5">
          <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="relative bg-zinc-100 dark:bg-zinc-950">
              <Image
                src={post.image_url}
                alt={post.pinterest_alt_text || post.dribbble_title}
                width={1200}
                height={900}
                unoptimized
                className="max-h-[420px] w-full object-contain"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 px-4 py-3.5 dark:border-zinc-800">
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${statusStyle}`}
              >
                {post.status}
              </span>

              <div className="flex items-center gap-2.5">
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Confidence
                </span>
                <div className="h-1.5 w-20 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                  <div
                    className="h-full rounded-full bg-zinc-900 dark:bg-zinc-100"
                    style={{ width: `${confidencePercent}%` }}
                  />
                </div>
                <span className="font-mono text-xs text-zinc-700 dark:text-zinc-300">
                  {confidencePercent}%
                </span>
              </div>
            </div>

            {post.assets && post.assets.length > 1 && (
              <div className="border-t border-zinc-200 px-4 py-3 dark:border-zinc-800">
                <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                  Uploaded Assets ({post.assets.length})
                </p>
                <div className="flex flex-wrap gap-2">
                  {post.assets.map((asset, index) => (
                    <div
                      key={asset.id}
                      className="relative h-12 w-16 overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950"
                      title={asset.name}
                    >
                      {asset.kind === "video" ? (
                        <video
                          src={asset.url}
                          muted
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Image
                          src={asset.url}
                          alt={asset.name}
                          width={128}
                          height={96}
                          unoptimized
                          className="h-full w-full object-cover"
                        />
                      )}
                      <span className="absolute bottom-0.5 left-0.5 rounded bg-black/70 px-1 font-mono text-[9px] text-white">
                        {asset.is_cover ? "C" : index + 1}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {warnings.length > 0 && (
            <div
              role="note"
              className="rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/60 dark:bg-amber-950/30"
            >
              <h2 className="text-xs font-semibold uppercase tracking-wide text-amber-900 dark:text-amber-300">
                Needs Human Check ({warnings.length})
              </h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-4 text-sm text-amber-800 dark:text-amber-200">
                {warnings.map((warning, index) => (
                  <li key={`${index}-${warning.slice(0, 24)}`}>{warning}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Collapsible Analysis Summary */}
          <details className="group rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              <span>Analysis Summary</span>
              <span
                aria-hidden="true"
                className="text-xs text-zinc-500 transition-transform group-open:rotate-180 dark:text-zinc-400"
              >
                &#9662;
              </span>
            </summary>

            <div className="space-y-4 border-t border-zinc-200 px-4 py-4 text-sm dark:border-zinc-800">
              <p className="leading-relaxed text-zinc-700 dark:text-zinc-300">
                {post.analysis?.summary || "No analysis summary available."}
              </p>

              <dl className="grid gap-3 text-xs sm:grid-cols-2">
                <div>
                  <dt className="font-medium text-zinc-500 dark:text-zinc-400">
                    Design Type
                  </dt>
                  <dd className="mt-0.5 text-zinc-900 dark:text-zinc-100">
                    {post.analysis?.design_type || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-zinc-500 dark:text-zinc-400">
                    Primary Subject
                  </dt>
                  <dd className="mt-0.5 text-zinc-900 dark:text-zinc-100">
                    {post.analysis?.primary_subject || "—"}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="font-medium text-zinc-500 dark:text-zinc-400">
                    Visual Style
                  </dt>
                  <dd className="mt-0.5 text-zinc-900 dark:text-zinc-100">
                    {post.analysis?.visual_style || "—"}
                  </dd>
                </div>
              </dl>

              {post.analysis?.color_palette?.length > 0 && (
                <div>
                  <h3 className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Color Palette
                  </h3>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {post.analysis.color_palette.map((color) => (
                      <span
                        key={color}
                        className="inline-flex items-center rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono text-[11px] text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                      >
                        {color}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {post.analysis?.visible_ui_elements?.length > 0 && (
                <div>
                  <h3 className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Visible UI Elements
                  </h3>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {post.analysis.visible_ui_elements.map((element) => (
                      <span
                        key={element}
                        className="inline-flex items-center rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                      >
                        {element}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </details>
        </div>

        {/* Right Column: Dribbble Block Builder & Pinterest Tabs */}
        <div className="rounded-2xl border border-zinc-200 bg-white shadow-sm lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900">
          <div
            role="tablist"
            aria-label="Caption platforms"
            className="flex border-b border-zinc-200 px-2 pt-2 dark:border-zinc-800"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "dribbble"}
              onClick={() => setActiveTab("dribbble")}
              className={`relative flex items-center gap-2 rounded-t-xl px-4 py-2.5 text-sm font-medium transition ${
                activeTab === "dribbble"
                  ? "bg-white text-zinc-900 after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-zinc-900 dark:bg-zinc-900 dark:text-zinc-50 dark:after:bg-zinc-100"
                  : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
              }`}
            >
              Dribbble
              {hasDribbbleWarning && (
                <span
                  aria-label="Has warnings"
                  className="h-2 w-2 rounded-full bg-amber-500"
                />
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "pinterest"}
              onClick={() => setActiveTab("pinterest")}
              className={`relative flex items-center gap-2 rounded-t-xl px-4 py-2.5 text-sm font-medium transition ${
                activeTab === "pinterest"
                  ? "bg-white text-zinc-900 after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-zinc-900 dark:bg-zinc-900 dark:text-zinc-50 dark:after:bg-zinc-100"
                  : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
              }`}
            >
              Pinterest
              {hasPinterestWarning && (
                <span
                  aria-label="Has warnings"
                  className="h-2 w-2 rounded-full bg-amber-500"
                />
              )}
            </button>
          </div>

          {activeTab === "dribbble" ? (
            <div role="tabpanel" className="space-y-5 p-5">
              {/* Dribbble Title */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="dribbble-title"
                    className="text-sm font-medium text-zinc-900 dark:text-zinc-100"
                  >
                    Title
                  </label>
                  <span
                    className={`font-mono text-xs ${
                      dribbbleTitleOver
                        ? "font-semibold text-amber-600 dark:text-amber-400"
                        : "text-zinc-500 dark:text-zinc-400"
                    }`}
                  >
                    {dribbbleTitleLength} / 60
                  </span>
                </div>
                <input
                  id="dribbble-title"
                  type="text"
                  value={fields.dribbble_title}
                  onChange={(event) =>
                    updateField("dribbble_title", event.target.value)
                  }
                  disabled={isBusy}
                  className={`w-full rounded-xl border bg-white px-3.5 py-2 text-sm text-zinc-900 outline-none transition focus:ring-2 disabled:opacity-60 dark:bg-zinc-950 dark:text-zinc-100 ${
                    dribbbleTitleOver
                      ? "border-amber-400 focus:border-amber-500 focus:ring-amber-200 dark:border-amber-700 dark:focus:ring-amber-900/50"
                      : "border-zinc-300 focus:border-zinc-900 focus:ring-zinc-200 dark:border-zinc-700 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                  }`}
                />
                {dribbbleTitleOver && (
                  <p className="text-xs text-amber-700 dark:text-amber-400">
                    Warning: Dribbble title exceeds 60 characters (
                    {dribbbleTitleLength - 60} over).
                  </p>
                )}
              </div>

              {/* Dribbble Tags (up to 19) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="dribbble-tags"
                    className="text-sm font-medium text-zinc-900 dark:text-zinc-100"
                  >
                    Tags (comma-separated, fixed service + project tags)
                  </label>
                  <span
                    className={`font-mono text-xs ${
                      dribbbleTagsOver
                        ? "font-semibold text-amber-600 dark:text-amber-400"
                        : "text-zinc-500 dark:text-zinc-400"
                    }`}
                  >
                    {parsedTags.length} / {MAX_DRIBBBLE_TAGS}
                  </span>
                </div>
                <input
                  id="dribbble-tags"
                  type="text"
                  value={fields.dribbble_tags_text}
                  onChange={(event) =>
                    updateField("dribbble_tags_text", event.target.value)
                  }
                  disabled={isBusy}
                  placeholder="mobile ui, wellness app, ui design, ux design"
                  className={`w-full rounded-xl border bg-white px-3.5 py-2 text-sm text-zinc-900 outline-none transition focus:ring-2 disabled:opacity-60 dark:bg-zinc-950 dark:text-zinc-100 ${
                    dribbbleTagsOver
                      ? "border-amber-400 focus:border-amber-500 focus:ring-amber-200 dark:border-amber-700 dark:focus:ring-amber-900/50"
                      : "border-zinc-300 focus:border-zinc-900 focus:ring-zinc-200 dark:border-zinc-700 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                  }`}
                />
                {dribbbleTagsOver && (
                  <p className="text-xs text-amber-700 dark:text-amber-400">
                    Warning: More than {MAX_DRIBBBLE_TAGS} tags (
                    {parsedTags.length} total). Trim{" "}
                    {parsedTags.length - MAX_DRIBBBLE_TAGS}.
                  </p>
                )}
                {parsedTags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {parsedTags.map((tag, index) => (
                      <span
                        key={`${tag}-${index}`}
                        className="inline-flex items-center rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 text-xs text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <hr className="border-zinc-200 dark:border-zinc-800" />

              {/* Flexible Block List */}
              <DribbbleBlockEditor
                blocks={fields.blocks}
                assets={post.assets ?? []}
                promoVideoUrl={post.promo_video_url}
                disabled={isBusy}
                onChange={(nextBlocks) => updateField("blocks", nextBlocks)}
              />
            </div>
          ) : (
            <div role="tabpanel" className="space-y-5 p-5">
              {/* Copy Button */}
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Manual Pinterest copy ready to paste.
                </p>
                <button
                  type="button"
                  onClick={() => void handleCopyPinterest()}
                  className="inline-flex h-8 items-center justify-center rounded-lg border border-zinc-300 bg-white px-3 text-xs font-medium text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  {copiedPinterest ? "Copied!" : "Copy Pinterest caption"}
                </button>
              </div>

              {/* Pinterest Title */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="pinterest-title"
                    className="text-sm font-medium text-zinc-900 dark:text-zinc-100"
                  >
                    Title
                  </label>
                  <span
                    className={`font-mono text-xs ${
                      pinterestTitleOver
                        ? "font-semibold text-amber-600 dark:text-amber-400"
                        : "text-zinc-500 dark:text-zinc-400"
                    }`}
                  >
                    {pinterestTitleLength} / 100
                  </span>
                </div>
                <input
                  id="pinterest-title"
                  type="text"
                  value={fields.pinterest_title}
                  onChange={(event) =>
                    updateField("pinterest_title", event.target.value)
                  }
                  disabled={isBusy}
                  className={`w-full rounded-xl border bg-white px-3.5 py-2 text-sm text-zinc-900 outline-none transition focus:ring-2 disabled:opacity-60 dark:bg-zinc-950 dark:text-zinc-100 ${
                    pinterestTitleOver
                      ? "border-amber-400 focus:border-amber-500 focus:ring-amber-200 dark:border-amber-700 dark:focus:ring-amber-900/50"
                      : "border-zinc-300 focus:border-zinc-900 focus:ring-zinc-200 dark:border-zinc-700 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                  }`}
                />
                {pinterestTitleOver && (
                  <p className="text-xs text-amber-700 dark:text-amber-400">
                    Warning: Pinterest title exceeds 100 characters (
                    {pinterestTitleLength - 100} over).
                  </p>
                )}
              </div>

              {/* Pinterest Description */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="pinterest-description"
                    className="text-sm font-medium text-zinc-900 dark:text-zinc-100"
                  >
                    Description
                  </label>
                  <span
                    className={`font-mono text-xs ${
                      pinterestDescOver
                        ? "font-semibold text-amber-600 dark:text-amber-400"
                        : "text-zinc-500 dark:text-zinc-400"
                    }`}
                  >
                    {pinterestDescLength} / 800
                  </span>
                </div>
                <textarea
                  id="pinterest-description"
                  rows={7}
                  value={fields.pinterest_description}
                  onChange={(event) =>
                    updateField("pinterest_description", event.target.value)
                  }
                  disabled={isBusy}
                  className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm leading-relaxed text-zinc-900 outline-none transition focus:ring-2 disabled:opacity-60 dark:bg-zinc-950 dark:text-zinc-100 ${
                    pinterestDescOver
                      ? "border-amber-400 focus:border-amber-500 focus:ring-amber-200 dark:border-amber-700 dark:focus:ring-amber-900/50"
                      : "border-zinc-300 focus:border-zinc-900 focus:ring-zinc-200 dark:border-zinc-700 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                  }`}
                />
                {pinterestDescOver && (
                  <p className="text-xs text-amber-700 dark:text-amber-400">
                    Warning: Pinterest description exceeds 800 characters (
                    {pinterestDescLength - 800} over).
                  </p>
                )}
              </div>

              {/* Pinterest Board */}
              <div className="space-y-1.5">
                <label
                  htmlFor="pinterest-board"
                  className="text-sm font-medium text-zinc-900 dark:text-zinc-100"
                >
                  Board
                </label>
                <input
                  id="pinterest-board"
                  type="text"
                  value={fields.pinterest_board}
                  onChange={(event) =>
                    updateField("pinterest_board", event.target.value)
                  }
                  disabled={isBusy}
                  className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 outline-none transition focus:border-zinc-900 focus:ring-2 focus:ring-zinc-200 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                />
              </div>

              {/* Pinterest Alt Text */}
              <div className="space-y-1.5">
                <label
                  htmlFor="pinterest-alt-text"
                  className="text-sm font-medium text-zinc-900 dark:text-zinc-100"
                >
                  Alt Text
                </label>
                <textarea
                  id="pinterest-alt-text"
                  rows={3}
                  value={fields.pinterest_alt_text}
                  onChange={(event) =>
                    updateField("pinterest_alt_text", event.target.value)
                  }
                  disabled={isBusy}
                  className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm leading-relaxed text-zinc-900 outline-none transition focus:border-zinc-900 focus:ring-2 focus:ring-zinc-200 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Install Extension Modal */}
      {showInstallModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-ext-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
            <div className="space-y-1.5">
              <h2
                id="install-ext-title"
                className="text-base font-semibold text-zinc-900 dark:text-zinc-50"
              >
                Install Techwitpro Chrome Extension
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                Load the helper extension from the repo to auto-fill upload
                forms without auto-publishing.
              </p>
            </div>

            <ol className="list-decimal space-y-1.5 pl-5 text-sm text-zinc-700 dark:text-zinc-300">
              <li>
                Run{" "}
                <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-xs dark:bg-zinc-800">
                  .\node_modules\.bin\tsc.cmd -p extension/tsconfig.json
                </code>
              </li>
              <li>
                Open{" "}
                <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-xs dark:bg-zinc-800">
                  chrome://extensions
                </code>{" "}
                and enable <strong>Developer mode</strong>.
              </li>
              <li>
                Click <strong>Load unpacked</strong> and select the{" "}
                <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-xs dark:bg-zinc-800">
                  extension/
                </code>{" "}
                folder.
              </li>
              <li>Refresh this page to see &ldquo;Extension connected&rdquo;.</li>
            </ol>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowInstallModal(false)}
                className="rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Confirmation Dialog */}
      {showRejectConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reject-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
            <div className="space-y-1.5">
              <h2
                id="reject-dialog-title"
                className="text-base font-semibold text-zinc-900 dark:text-zinc-50"
              >
                Reject this draft?
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                This will set the post status to{" "}
                <span className="font-medium text-red-600 dark:text-red-400">
                  failed
                </span>{" "}
                and return you to the queue.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowRejectConfirm(false)}
                className="rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleRejectConfirm()}
                className="rounded-xl bg-red-600 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-red-700 dark:bg-red-600 dark:hover:bg-red-500"
              >
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
