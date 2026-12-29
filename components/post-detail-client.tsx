"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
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
import {
  formatConfidence,
  STATUS_DOT_STYLES,
  STATUS_LABELS,
  STATUS_STYLES,
} from "@/lib/post-ui";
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

function isHexColor(value: string): boolean {
  return /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(value.trim());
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
        <div className="h-7 w-48 rounded-full bg-surface-subtle" />
        <div className="flex gap-2">
          <div className="h-10 w-36 rounded-full bg-surface-subtle" />
          <div className="h-10 w-28 rounded-full bg-surface-subtle" />
          <div className="h-10 w-24 rounded-full bg-surface-subtle" />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <div className="aspect-[4/3] rounded-3xl bg-surface-subtle" />
          <div className="h-32 rounded-3xl bg-surface-subtle" />
        </div>
        <div className="h-[580px] rounded-3xl bg-surface-subtle lg:col-span-7" />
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
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [busyAction, setBusyAction] = useState<BusyAction>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [copiedPinterest, setCopiedPinterest] = useState(false);
  const [extensionConnected, setExtensionConnected] = useState(false);
  const [sendingTarget, setSendingTarget] = useState<
    "dribbble" | "pinterest" | null
  >(null);

  const bypassUnsavedRef = useRef(false);
  const installDialogRef = useRef<HTMLDialogElement | null>(null);
  const rejectDialogRef = useRef<HTMLDialogElement | null>(null);
  const dribbbleTabRef = useRef<HTMLButtonElement | null>(null);
  const pinterestTabRef = useRef<HTMLButtonElement | null>(null);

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
    setBusyAction(null);
    setSendingTarget(null);
    setPost(hydrated);
    setFields(editable);
    setSavedFields(editable);
    setSelectedAssetId(
      normalized.assets.find((a) => a.is_cover)?.id ??
        normalized.assets[0]?.id ??
        null
    );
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
        setBusyAction(null);
        setSendingTarget(null);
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
      setBusyAction(null);
      setSendingTarget(null);
      bypassUnsavedRef.current = true;
      router.push("/queue");
    } catch (err) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Failed to approve draft.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRejectConfirm = async () => {
    if (!post || busyAction) return;

    rejectDialogRef.current?.close();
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
      setBusyAction(null);
      setSendingTarget(null);
      bypassUnsavedRef.current = true;
      router.push("/queue");
    } catch (err) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Failed to reject draft.",
      });
    } finally {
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

  const openInstallDialog = () => {
    installDialogRef.current?.showModal();
  };

  const openRejectDialog = () => {
    rejectDialogRef.current?.showModal();
  };

  const handleOpenUpload = async (target: "dribbble" | "pinterest") => {
    if (!post || !fields) return;

    if (!extensionConnected) {
      openInstallDialog();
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

  const handleTabKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    if (activeTab === "dribbble") {
      setActiveTab("pinterest");
      pinterestTabRef.current?.focus();
    } else {
      setActiveTab("dribbble");
      dribbbleTabRef.current?.focus();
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
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-4 py-1.5 text-sm font-medium text-foreground transition hover:bg-surface-subtle"
        >
          <span aria-hidden="true">&larr;</span>
          Back to Queue
        </Link>

        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#f8c4d1] bg-[#fff1f4] px-5 py-4 text-sm text-[#a51c48]"
        >
          <span>{loadError ?? "Post not found."}</span>
          <button
            type="button"
            onClick={() => void reloadPost()}
            className="rounded-full border border-current/25 bg-surface px-4 py-1.5 text-xs font-semibold text-foreground transition hover:opacity-90"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const confidencePercent = formatConfidence(post.confidence);
  const statusStyle = STATUS_STYLES[post.status] ?? STATUS_STYLES.draft;
  const statusDot = STATUS_DOT_STYLES[post.status] ?? STATUS_DOT_STYLES.draft;
  const statusLabel = STATUS_LABELS[post.status] ?? post.status;
  const warnings = normalizeWarnings(post.needs_human_check);
  const parsedTags = parseTags(fields.dribbble_tags_text);

  const selectedAsset =
    post.assets?.find((a) => a.id === selectedAssetId) ??
    post.assets?.[0] ??
    null;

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
      {/* Studio Action Bar */}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/queue"
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 py-1 text-xs font-semibold text-muted transition hover:border-border-strong hover:text-foreground"
            >
              <span aria-hidden="true">&larr;</span>
              Queue
            </Link>

            {extensionConnected ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#a7e8ca] bg-[#edfbf3] px-3 py-1 text-xs font-semibold text-[#0f6841]">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-[#10b981]"
                />
                Extension connected
              </span>
            ) : (
              <button
                type="button"
                onClick={openInstallDialog}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold text-foreground transition hover:border-border-strong hover:bg-surface-subtle"
              >
                Install extension
              </button>
            )}

            {isDirty && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-amber-500"
                />
                Unsaved changes
              </span>
            )}
          </div>

          <h1 className="text-2xl font-bold tracking-[-0.025em] text-foreground sm:text-[28px]">
            {fields.dribbble_title.trim() || "Untitled Shot"}
          </h1>
          <p className="font-mono text-xs text-muted">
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
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#ea4c89] px-4 text-sm font-semibold text-white transition hover:bg-[#d93d79] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {sendingTarget === "dribbble"
                  ? "Opening…"
                  : "Open Dribbble Upload"}
              </button>
              <button
                type="button"
                onClick={() => void handleOpenUpload("pinterest")}
                disabled={isBusy || sendingTarget !== null}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-[#f8c4d1] bg-[#fff1f4] px-4 text-sm font-semibold text-[#a51c48] transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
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
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-border bg-surface px-4 text-sm font-medium text-foreground transition hover:border-border-strong hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-50"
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
              "Regenerate"
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={isBusy || !isDirty}
            className="inline-flex h-10 items-center justify-center rounded-full border border-border-strong bg-surface px-4 text-sm font-semibold text-foreground transition hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-45"
          >
            {busyAction === "save" ? "Saving…" : "Save changes"}
          </button>

          <button
            type="button"
            onClick={openRejectDialog}
            disabled={isBusy}
            className="inline-flex h-10 items-center justify-center rounded-full border border-[#f8c4d1] bg-[#fff1f4] px-4 text-sm font-semibold text-[#a51c48] transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busyAction === "reject" ? "Rejecting…" : "Reject"}
          </button>

          <button
            type="button"
            onClick={() => void handleApprove()}
            disabled={isBusy}
            className="inline-flex h-10 items-center justify-center rounded-full bg-foreground px-5 text-sm font-semibold text-surface transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busyAction === "approve" ? "Approving…" : "Approve"}
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={`flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm ${
            feedback.type === "success"
              ? "border-[#a7e8ca] bg-[#edfbf3] text-[#0f6841]"
              : "border-[#f8c4d1] bg-[#fff1f4] text-[#a51c48]"
          }`}
        >
          <span aria-hidden="true" className="font-bold">
            {feedback.type === "success" ? "✓" : "!"}
          </span>
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Main Split Studio Layout */}
      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* Left Showcase Column (Sticky on desktop) */}
        <div className="space-y-4 lg:sticky lg:top-24 lg:col-span-5">
          <div className="overflow-hidden rounded-3xl border border-border bg-surface shadow-[0_10px_30px_rgb(13_12_34/0.05)]">
            <div className="relative flex min-h-[280px] items-center justify-center bg-surface-subtle p-2">
              {selectedAsset?.kind === "video" && selectedAsset.url ? (
                <video
                  src={selectedAsset.url}
                  controls
                  muted
                  playsInline
                  className="max-h-[420px] w-full rounded-2xl object-contain"
                />
              ) : (
                <Image
                  src={selectedAsset?.url || post.image_url}
                  alt={
                    selectedAsset?.name ||
                    post.pinterest_alt_text ||
                    post.dribbble_title
                  }
                  width={1200}
                  height={900}
                  unoptimized
                  className="max-h-[420px] w-full rounded-2xl object-contain"
                />
              )}
            </div>

            {/* Status & Confidence Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-4">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${statusStyle}`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${statusDot}`}
                />
                {statusLabel}
              </span>

              <div className="flex items-center gap-2.5">
                <span className="text-xs font-medium text-muted">
                  Confidence
                </span>
                <div className="h-1.5 w-24 overflow-hidden rounded-full bg-border">
                  <div
                    className="h-full rounded-full bg-foreground"
                    style={{ width: `${confidencePercent}%` }}
                  />
                </div>
                <span className="font-mono text-xs font-semibold text-foreground">
                  {confidencePercent}%
                </span>
              </div>
            </div>

            {/* Interactive Asset Switcher Strip */}
            {post.assets && post.assets.length > 1 && (
              <div className="border-t border-border px-5 py-4">
                <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Uploaded Assets ({post.assets.length})
                </p>
                <div className="flex flex-wrap gap-2">
                  {post.assets.map((asset, index) => {
                    const active = asset.id === selectedAsset?.id;
                    return (
                      <button
                        key={asset.id}
                        type="button"
                        onClick={() => setSelectedAssetId(asset.id)}
                        title={asset.name}
                        aria-pressed={active}
                        className={`relative aspect-[4/3] w-16 overflow-hidden rounded-xl border transition ${
                          active
                            ? "border-[#ea4c89] ring-2 ring-[#ea4c89]/25"
                            : "border-border hover:border-border-strong"
                        }`}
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
                        <span className="absolute bottom-1 left-1 rounded-full bg-[#0d0c22]/80 px-1.5 font-mono text-[9px] font-semibold text-white">
                          {asset.is_cover ? "C" : index + 1}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Needs Human Check Warnings */}
          {warnings.length > 0 && (
            <div
              role="note"
              className="rounded-3xl border border-amber-200 bg-amber-50 p-5"
            >
              <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-900">
                <span aria-hidden="true">⚠</span>
                Needs Human Check ({warnings.length})
              </h2>
              <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-sm text-amber-900/90">
                {warnings.map((warning, index) => (
                  <li key={`${index}-${warning.slice(0, 24)}`}>{warning}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Collapsible Analysis Summary */}
          <details className="group rounded-3xl border border-border bg-surface shadow-[0_6px_24px_rgb(13_12_34/0.03)]">
            <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 text-sm font-bold text-foreground">
              <span>AI Analysis Summary</span>
              <span
                aria-hidden="true"
                className="text-xs text-muted transition-transform duration-200 group-open:rotate-180"
              >
                &#9662;
              </span>
            </summary>

            <div className="space-y-4 border-t border-border px-5 py-4 text-sm">
              <p className="leading-relaxed text-muted">
                {post.analysis?.summary || "No analysis summary available."}
              </p>

              <dl className="grid gap-3 text-xs sm:grid-cols-2">
                <div>
                  <dt className="font-semibold text-muted">Design Type</dt>
                  <dd className="mt-0.5 font-medium text-foreground">
                    {post.analysis?.design_type || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-muted">Primary Subject</dt>
                  <dd className="mt-0.5 font-medium text-foreground">
                    {post.analysis?.primary_subject || "—"}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="font-semibold text-muted">Visual Style</dt>
                  <dd className="mt-0.5 font-medium text-foreground">
                    {post.analysis?.visual_style || "—"}
                  </dd>
                </div>
              </dl>

              {post.analysis?.color_palette?.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-muted">
                    Color Palette
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {post.analysis.color_palette.map((color) => (
                      <span
                        key={color}
                        className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-subtle px-2.5 py-1 font-mono text-[11px] text-foreground"
                      >
                        {isHexColor(color) && (
                          <span
                            aria-hidden="true"
                            className="h-2.5 w-2.5 rounded-full border border-black/15"
                            style={{ backgroundColor: color.trim() }}
                          />
                        )}
                        {color}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {post.analysis?.visible_ui_elements?.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-muted">
                    Visible UI Elements
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {post.analysis.visible_ui_elements.map((element) => (
                      <span
                        key={element}
                        className="inline-flex items-center rounded-full border border-border bg-surface-subtle px-2.5 py-0.5 text-[11px] font-medium text-foreground"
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

        {/* Right Composer Column */}
        <div className="overflow-hidden rounded-3xl border border-border bg-surface shadow-[0_10px_30px_rgb(13_12_34/0.05)] lg:col-span-7">
          {/* Accessible Underline Tablist */}
          <div
            role="tablist"
            aria-label="Caption platforms"
            onKeyDown={handleTabKeyDown}
            className="flex border-b border-border px-4 pt-2"
          >
            <button
              ref={dribbbleTabRef}
              id="tab-dribbble"
              type="button"
              role="tab"
              tabIndex={activeTab === "dribbble" ? 0 : -1}
              aria-selected={activeTab === "dribbble"}
              onClick={() => setActiveTab("dribbble")}
              className={`relative flex items-center gap-2 px-4 py-3 text-sm font-semibold transition ${
                activeTab === "dribbble"
                  ? "text-foreground"
                  : "text-muted hover:text-foreground"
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
              ref={pinterestTabRef}
              id="tab-pinterest"
              type="button"
              role="tab"
              tabIndex={activeTab === "pinterest" ? 0 : -1}
              aria-selected={activeTab === "pinterest"}
              onClick={() => setActiveTab("pinterest")}
              className={`relative flex items-center gap-2 px-4 py-3 text-sm font-semibold transition ${
                activeTab === "pinterest"
                  ? "text-foreground"
                  : "text-muted hover:text-foreground"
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

          <div
            role="tabpanel"
            aria-labelledby="tab-dribbble"
            hidden={activeTab !== "dribbble"}
          >
            <div className="space-y-6 p-6">
              {/* Dribbble Title */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="dribbble-title"
                    className="text-sm font-bold text-foreground"
                  >
                    Shot Title
                  </label>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                      dribbbleTitleOver
                        ? "bg-amber-100 text-amber-800"
                        : "bg-surface-subtle text-muted"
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
                  className={`w-full rounded-2xl border bg-surface-subtle/50 px-4 py-2.5 text-sm font-medium text-foreground outline-none transition focus:bg-surface focus:ring-2 disabled:opacity-60 ${
                    dribbbleTitleOver
                      ? "border-amber-400 focus:border-amber-500 focus:ring-amber-200"
                      : "border-border focus:border-[#ea4c89] focus:ring-[#ea4c89]/20"
                  }`}
                />
                {dribbbleTitleOver && (
                  <p className="text-xs font-medium text-amber-700">
                    Warning: Dribbble title exceeds 60 characters (
                    {dribbbleTitleLength - 60} over).
                  </p>
                )}
              </div>

              {/* Dribbble Tags */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="dribbble-tags"
                    className="text-sm font-bold text-foreground"
                  >
                    Tags
                    <span className="ml-2 text-xs font-normal text-muted">
                      comma-separated
                    </span>
                  </label>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                      dribbbleTagsOver
                        ? "bg-amber-100 text-amber-800"
                        : "bg-surface-subtle text-muted"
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
                  className={`w-full rounded-2xl border bg-surface-subtle/50 px-4 py-2.5 text-sm text-foreground outline-none transition focus:bg-surface focus:ring-2 disabled:opacity-60 ${
                    dribbbleTagsOver
                      ? "border-amber-400 focus:border-amber-500 focus:ring-amber-200"
                      : "border-border focus:border-[#ea4c89] focus:ring-[#ea4c89]/20"
                  }`}
                />
                {dribbbleTagsOver && (
                  <p className="text-xs font-medium text-amber-700">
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
                        className="inline-flex items-center rounded-full border border-border bg-surface-subtle px-3 py-1 text-xs font-medium text-foreground"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <hr className="border-border" />

              {/* Flexible Block List + Live Shot Preview */}
              <DribbbleBlockEditor
                blocks={fields.blocks}
                assets={post.assets ?? []}
                promoVideoUrl={post.promo_video_url}
                disabled={isBusy}
                onChange={(nextBlocks) => updateField("blocks", nextBlocks)}
              />
            </div>
          </div>

          <div
            role="tabpanel"
            aria-labelledby="tab-pinterest"
            hidden={activeTab !== "pinterest"}
          >
            <div className="space-y-5 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface-subtle/55 px-4 py-3">
                <p className="text-xs font-medium text-muted">
                  Ready to paste into Pinterest Pin Builder.
                </p>
                <button
                  type="button"
                  onClick={() => void handleCopyPinterest()}
                  className="inline-flex h-8 items-center justify-center rounded-full bg-foreground px-4 text-xs font-semibold text-surface transition hover:opacity-90"
                >
                  {copiedPinterest ? "Copied!" : "Copy Pinterest caption"}
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="pinterest-title"
                    className="text-sm font-bold text-foreground"
                  >
                    Pin Title
                  </label>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                      pinterestTitleOver
                        ? "bg-amber-100 text-amber-800"
                        : "bg-surface-subtle text-muted"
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
                  className={`w-full rounded-2xl border bg-surface-subtle/50 px-4 py-2.5 text-sm font-medium text-foreground outline-none transition focus:bg-surface focus:ring-2 disabled:opacity-60 ${
                    pinterestTitleOver
                      ? "border-amber-400 focus:border-amber-500 focus:ring-amber-200"
                      : "border-border focus:border-[#ea4c89] focus:ring-[#ea4c89]/20"
                  }`}
                />
                {pinterestTitleOver && (
                  <p className="text-xs font-medium text-amber-700">
                    Warning: Pinterest title exceeds 100 characters (
                    {pinterestTitleLength - 100} over).
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="pinterest-description"
                    className="text-sm font-bold text-foreground"
                  >
                    Description
                  </label>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                      pinterestDescOver
                        ? "bg-amber-100 text-amber-800"
                        : "bg-surface-subtle text-muted"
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
                  className={`w-full rounded-2xl border bg-surface-subtle/50 px-4 py-3 text-sm leading-relaxed text-foreground outline-none transition focus:bg-surface focus:ring-2 disabled:opacity-60 ${
                    pinterestDescOver
                      ? "border-amber-400 focus:border-amber-500 focus:ring-amber-200"
                      : "border-border focus:border-[#ea4c89] focus:ring-[#ea4c89]/20"
                  }`}
                />
                {pinterestDescOver && (
                  <p className="text-xs font-medium text-amber-700">
                    Warning: Pinterest description exceeds 800 characters (
                    {pinterestDescLength - 800} over).
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="pinterest-board"
                  className="text-sm font-bold text-foreground"
                >
                  Suggested Board
                </label>
                <input
                  id="pinterest-board"
                  type="text"
                  value={fields.pinterest_board}
                  onChange={(event) =>
                    updateField("pinterest_board", event.target.value)
                  }
                  disabled={isBusy}
                  className="w-full rounded-2xl border border-border bg-surface-subtle/50 px-4 py-2.5 text-sm text-foreground outline-none transition focus:border-[#ea4c89] focus:bg-surface focus:ring-2 focus:ring-[#ea4c89]/20 disabled:opacity-60"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="pinterest-alt-text"
                  className="text-sm font-bold text-foreground"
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
                  className="w-full rounded-2xl border border-border bg-surface-subtle/50 px-4 py-3 text-sm leading-relaxed text-foreground outline-none transition focus:border-[#ea4c89] focus:bg-surface focus:ring-2 focus:ring-[#ea4c89]/20 disabled:opacity-60"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Native Modal Dialog: Install Extension */}
      <dialog
        ref={installDialogRef}
        aria-labelledby="install-ext-title"
        {...({ closedby: "any" } as Record<string, string>)}
        className="m-auto w-full max-w-md rounded-3xl border border-border bg-surface p-0 text-foreground shadow-2xl"
      >
        <div className="space-y-4 p-6">
          <div className="space-y-1.5">
            <h1
              id="install-ext-title"
              className="text-lg font-bold tracking-[-0.02em] text-foreground"
            >
              Install Techwitpro Chrome Extension
            </h1>
            <p className="text-sm text-muted">
              Load the helper extension from the repo to auto-fill upload forms
              without auto-publishing.
            </p>
          </div>

          <ol className="list-decimal space-y-2 pl-5 text-sm text-foreground/90">
            <li>
              Run{" "}
              <code className="rounded bg-surface-subtle px-1.5 py-0.5 font-mono text-xs">
                .\node_modules\.bin\tsc.cmd -p extension/tsconfig.json
              </code>
            </li>
            <li>
              Open{" "}
              <code className="rounded bg-surface-subtle px-1.5 py-0.5 font-mono text-xs">
                chrome://extensions
              </code>{" "}
              and enable <strong>Developer mode</strong>.
            </li>
            <li>
              Click <strong>Load unpacked</strong> and select the{" "}
              <code className="rounded bg-surface-subtle px-1.5 py-0.5 font-mono text-xs">
                extension/
              </code>{" "}
              folder.
            </li>
            <li>Refresh this page to see &ldquo;Extension connected&rdquo;.</li>
          </ol>

          <form method="dialog" className="flex justify-end pt-1">
            <button
              type="submit"
              className="rounded-full bg-foreground px-5 py-2 text-sm font-semibold text-surface transition hover:opacity-90"
            >
              Got it
            </button>
          </form>
        </div>
      </dialog>

      {/* Native Modal Dialog: Reject Confirmation */}
      <dialog
        ref={rejectDialogRef}
        aria-labelledby="reject-dialog-title"
        className="m-auto w-full max-w-sm rounded-3xl border border-border bg-surface p-0 text-foreground shadow-2xl"
      >
        <div className="space-y-4 p-6">
          <div className="space-y-1.5">
            <h1
              id="reject-dialog-title"
              className="text-lg font-bold tracking-[-0.02em] text-foreground"
            >
              Reject this draft?
            </h1>
            <p className="text-sm text-muted">
              This will set the shot status to{" "}
              <span className="font-semibold text-[#a51c48]">
                failed
              </span>{" "}
              and return you to the queue.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <form method="dialog">
              <button
                type="submit"
                autoFocus
                className="rounded-full border border-border bg-surface px-4 py-2 text-sm font-semibold text-foreground transition hover:bg-surface-subtle"
              >
                Cancel
              </button>
            </form>
            <button
              type="button"
              onClick={() => void handleRejectConfirm()}
              className="rounded-full bg-[#e11d48] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#be123c]"
            >
              Confirm Reject
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
