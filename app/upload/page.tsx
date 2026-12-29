"use client";

import Image from "next/image";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from "react";

const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

const ALLOWED_VIDEO_TYPES = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime",
]);

const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_VIDEO_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

interface UploadItem {
  id: string;
  file: File;
  kind: "image" | "video";
  previewUrl: string;
}

export default function UploadPage() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const previewUrlsRef = useRef<Set<string>>(new Set());

  const [items, setItems] = useState<UploadItem[]>([]);
  const [coverId, setCoverId] = useState<string | null>(null);
  const [isDraggingOverZone, setIsDraggingOverZone] = useState(false);
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);
  const [dragOverItemId, setDragOverItemId] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdPostId, setCreatedPostId] = useState<string | null>(null);

  useEffect(() => {
    const urls = previewUrlsRef.current;
    return () => {
      for (const url of urls) {
        URL.revokeObjectURL(url);
      }
      urls.clear();
    };
  }, []);

  const addFiles = useCallback((fileList: FileList | File[]) => {
    setError(null);
    setCreatedPostId(null);

    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    const validItems: UploadItem[] = [];
    const errors: string[] = [];

    for (const file of incoming) {
      const isImage = ALLOWED_IMAGE_TYPES.has(file.type);
      const isVideo = ALLOWED_VIDEO_TYPES.has(file.type);

      if (!isImage && !isVideo) {
        errors.push(`"${file.name}" is not a supported image or video type.`);
        continue;
      }

      if (file.size === 0) {
        errors.push(`"${file.name}" is empty.`);
        continue;
      }

      const maxBytes = isVideo ? MAX_VIDEO_SIZE_BYTES : MAX_IMAGE_SIZE_BYTES;
      if (file.size > maxBytes) {
        errors.push(
          `"${file.name}" exceeds the ${isVideo ? "50 MB video" : "10 MB image"} limit.`
        );
        continue;
      }

      const previewUrl = URL.createObjectURL(file);
      previewUrlsRef.current.add(previewUrl);
      validItems.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        file,
        kind: isVideo ? "video" : "image",
        previewUrl,
      });
    }

    if (errors.length > 0) {
      setError(errors.join(" "));
    }

    if (validItems.length === 0) return;

    setItems((prev) => {
      const next = [...prev, ...validItems];
      setCoverId((currentCoverId) => {
        const stillValidImage = next.some(
          (item) => item.id === currentCoverId && item.kind === "image"
        );
        if (stillValidImage) return currentCoverId;
        return next.find((item) => item.kind === "image")?.id ?? null;
      });
      return next;
    });
  }, []);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      addFiles(event.target.files);
    }
    event.target.value = "";
  };

  const handleZoneDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!isSubmitting && !draggedItemId) {
      setIsDraggingOverZone(true);
    }
  };

  const handleZoneDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDraggingOverZone(false);
  };

  const handleZoneDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDraggingOverZone(false);
    if (isSubmitting || draggedItemId) return;

    if (event.dataTransfer.files?.length) {
      addFiles(event.dataTransfer.files);
    }
  };

  const handleRemoveItem = (id: string) => {
    setItems((prev) => {
      const removed = prev.find((item) => item.id === id);
      if (removed) {
        URL.revokeObjectURL(removed.previewUrl);
        previewUrlsRef.current.delete(removed.previewUrl);
      }

      const next = prev.filter((item) => item.id !== id);
      setCoverId((currentCoverId) => {
        if (currentCoverId !== id) return currentCoverId;
        return next.find((item) => item.kind === "image")?.id ?? null;
      });
      return next;
    });
  };

  const handleClearAll = () => {
    for (const item of items) {
      URL.revokeObjectURL(item.previewUrl);
      previewUrlsRef.current.delete(item.previewUrl);
    }
    setItems([]);
    setCoverId(null);
    setError(null);
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  const reorderItems = (sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;
    setItems((prev) => {
      const sourceIndex = prev.findIndex((item) => item.id === sourceId);
      const targetIndex = prev.findIndex((item) => item.id === targetId);
      if (sourceIndex === -1 || targetIndex === -1) return prev;

      const copy = [...prev];
      const [moved] = copy.splice(sourceIndex, 1);
      copy.splice(targetIndex, 0, moved);
      return copy;
    });
  };

  const moveItem = (index: number, delta: -1 | 1) => {
    const nextIndex = index + delta;
    if (nextIndex < 0 || nextIndex >= items.length) return;
    setItems((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(nextIndex, 0, moved);
      return copy;
    });
  };

  const hasImage = items.some((item) => item.kind === "image");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (items.length === 0 || isSubmitting) return;

    if (!hasImage) {
      setError(
        "Include at least one image (PNG, JPG, WEBP, or GIF) for AI caption generation."
      );
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setCreatedPostId(null);

    try {
      const formData = new FormData();
      const effectiveCoverIndex = Math.max(
        0,
        items.findIndex((item) => item.id === coverId && item.kind === "image")
      );

      for (const item of items) {
        formData.append("files", item.file);
      }
      formData.append("coverIndex", String(effectiveCoverIndex));

      const response = await fetch("/api/posts", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json().catch(() => null)) as
        | { id?: string; error?: string }
        | null;

      if (!response.ok || !payload?.id) {
        throw new Error(payload?.error ?? "Upload failed. Please try again.");
      }

      handleClearAll();
      setCreatedPostId(payload.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Upload failed. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      {/* Studio Heading */}
      <div className="space-y-2 text-center">
        <h1 className="text-3xl font-bold tracking-[-0.03em] text-foreground sm:text-4xl">
          What have you been working on?
        </h1>
        <p className="mx-auto max-w-xl text-sm leading-relaxed text-muted sm:text-[15px]">
          Drop your shots and videos below. Gemini analyzes your cover image to
          generate Dribbble &amp; Pinterest copy while fixed studio blocks slot
          in automatically.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Main Dropzone Canvas */}
        <div
          onDragOver={handleZoneDragOver}
          onDragLeave={handleZoneDragLeave}
          onDrop={handleZoneDrop}
          className={`rounded-[2rem] border-2 border-dashed bg-surface p-6 transition-all duration-200 ${
            isDraggingOverZone
              ? "border-[#ea4c89] bg-accent-soft/60 shadow-[0_0_0_4px_rgb(234_76_137/0.12)]"
              : "border-border-strong hover:border-foreground/40"
          }`}
        >
          <input
            ref={inputRef}
            id="design-files"
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
            onChange={handleFileChange}
            disabled={isSubmitting}
            className="sr-only"
          />

          <label
            htmlFor="design-files"
            className={`flex cursor-pointer flex-col items-center justify-center gap-4 text-center ${
              items.length > 0 ? "py-6" : "py-16 sm:py-20"
            }`}
          >
            <div
              className={`flex h-16 w-16 items-center justify-center rounded-2xl transition-colors ${
                isDraggingOverZone
                  ? "bg-[#ea4c89] text-white"
                  : "bg-accent-soft text-accent-strong"
              }`}
            >
              <svg
                aria-hidden="true"
                className="h-7 w-7"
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

            <div className="space-y-1.5">
              <p className="text-base font-semibold text-foreground">
                Drag and drop images or videos, or{" "}
                <span className="text-accent-strong underline decoration-[#ea4c89]/50 underline-offset-4">
                  Browse
                </span>
              </p>
              <p className="text-xs text-muted">
                No caption inputs needed — pick your cover and let Gemini write
                the first draft.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <span className="rounded-full border border-border bg-surface-subtle px-3 py-1 text-[11px] font-medium text-muted">
                PNG · JPG · WEBP · GIF (max 10 MB)
              </span>
              <span className="rounded-full border border-border bg-surface-subtle px-3 py-1 text-[11px] font-medium text-muted">
                MP4 · WEBM · MOV (max 50 MB)
              </span>
            </div>
          </label>
        </div>

        {/* Ordered 4:3 Asset Gallery */}
        {items.length > 0 && (
          <section className="space-y-4 rounded-3xl border border-border bg-surface p-5 shadow-[0_8px_28px_rgb(13_12_34/0.04)] sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-foreground">
                  Ordered Assets ({items.length})
                </h2>
                <p className="text-xs text-muted">
                  Drag cards to reorder. Slot #1 lands after the intro promo
                  video; remaining assets follow your description.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  disabled={isSubmitting}
                  className="inline-flex h-8 items-center rounded-full border border-border bg-surface px-3.5 text-xs font-semibold text-foreground transition hover:border-border-strong hover:bg-surface-subtle disabled:opacity-50"
                >
                  + Add more
                </button>
                <button
                  type="button"
                  onClick={handleClearAll}
                  disabled={isSubmitting}
                  className="inline-flex h-8 items-center rounded-full border border-border bg-surface px-3.5 text-xs font-medium text-muted transition hover:border-border-strong hover:text-foreground disabled:opacity-50"
                >
                  Clear all
                </button>
              </div>
            </div>

            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((item, index) => {
                const isCover = item.id === coverId && item.kind === "image";
                const isDragTarget = dragOverItemId === item.id;

                return (
                  <li
                    key={item.id}
                    draggable={!isSubmitting}
                    onDragStart={() => setDraggedItemId(item.id)}
                    onDragEnd={() => {
                      setDraggedItemId(null);
                      setDragOverItemId(null);
                    }}
                    onDragOver={(event) => {
                      event.preventDefault();
                      if (draggedItemId && draggedItemId !== item.id) {
                        setDragOverItemId(item.id);
                      }
                    }}
                    onDragLeave={() => {
                      if (dragOverItemId === item.id) {
                        setDragOverItemId(null);
                      }
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      if (draggedItemId) {
                        reorderItems(draggedItemId, item.id);
                      }
                      setDraggedItemId(null);
                      setDragOverItemId(null);
                    }}
                    className={`flex flex-col overflow-hidden rounded-2xl border bg-surface transition ${
                      isDragTarget
                        ? "border-[#ea4c89] ring-2 ring-[#ea4c89]/25"
                        : isCover
                          ? "border-foreground shadow-[0_6px_18px_rgb(13_12_34/0.08)]"
                          : "border-border hover:border-border-strong"
                    } ${draggedItemId === item.id ? "opacity-45" : ""}`}
                  >
                    {/* 4:3 Media Preview */}
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-subtle">
                      {item.kind === "image" ? (
                        <Image
                          src={item.previewUrl}
                          alt={item.file.name}
                          width={640}
                          height={480}
                          unoptimized
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <video
                          src={item.previewUrl}
                          muted
                          className="h-full w-full object-cover"
                        />
                      )}

                      <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                        <span className="cursor-grab rounded-full bg-[#0d0c22]/80 px-2 py-0.5 font-mono text-[10px] font-semibold text-white backdrop-blur-sm active:cursor-grabbing">
                          #{index + 1}
                        </span>
                        <span className="rounded-full bg-[#0d0c22]/70 px-2 py-0.5 text-[10px] font-semibold uppercase text-white backdrop-blur-sm">
                          {item.kind}
                        </span>
                      </div>

                      {isCover && (
                        <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-[#ea4c89] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow-sm">
                          <span aria-hidden="true">&#9733;</span> Cover
                        </span>
                      )}
                    </div>

                    {/* Card Details & Actions */}
                    <div className="flex flex-1 flex-col gap-2.5 p-3">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-foreground">
                          {item.file.name}
                        </p>
                        <p className="font-mono text-[11px] text-muted">
                          {(item.file.size / (1024 * 1024)).toFixed(2)} MB
                        </p>
                      </div>

                      <div className="mt-auto flex items-center justify-between gap-1.5 pt-1">
                        {item.kind === "image" && !isCover ? (
                          <button
                            type="button"
                            onClick={() => setCoverId(item.id)}
                            disabled={isSubmitting}
                            className="rounded-full border border-border bg-surface-subtle px-2.5 py-1 text-[11px] font-semibold text-foreground transition hover:border-foreground/40 disabled:opacity-50"
                          >
                            Set cover
                          </button>
                        ) : (
                          <span className="text-[11px] font-medium text-muted">
                            {isCover ? "AI analysis cover" : "Video slot"}
                          </span>
                        )}

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveItem(index, -1)}
                            disabled={isSubmitting || index === 0}
                            aria-label="Move earlier"
                            className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-surface text-xs text-muted transition hover:text-foreground disabled:opacity-30"
                          >
                            &larr;
                          </button>
                          <button
                            type="button"
                            onClick={() => moveItem(index, 1)}
                            disabled={isSubmitting || index === items.length - 1}
                            aria-label="Move later"
                            className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-surface text-xs text-muted transition hover:text-foreground disabled:opacity-30"
                          >
                            &rarr;
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item.id)}
                            disabled={isSubmitting}
                            aria-label={`Remove ${item.file.name}`}
                            className="flex h-7 w-7 items-center justify-center rounded-full border border-[#f8c4d1] bg-[#fff1f4] text-xs font-bold text-[#a51c48] transition hover:opacity-85 disabled:opacity-40"
                          >
                            &times;
                          </button>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {/* Feedback Banners */}
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-[#f8c4d1] bg-[#fff1f4] px-4 py-3.5 text-sm text-[#a51c48]"
          >
            <span aria-hidden="true" className="font-bold">
              !
            </span>
            <span>{error}</span>
          </div>
        )}

        {createdPostId && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#a7e8ca] bg-[#edfbf3] px-5 py-4 text-sm text-[#0f6841]"
          >
            <div>
              <p className="font-semibold">Shot draft created successfully.</p>
              <p className="font-mono text-xs opacity-80">
                ID: {createdPostId}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href={`/posts/${createdPostId}`}
                className="inline-flex h-9 items-center rounded-full border border-current/25 bg-surface px-4 text-xs font-semibold text-foreground transition hover:opacity-90"
              >
                Open Draft
              </Link>
              <Link
                href="/queue"
                className="inline-flex h-9 items-center rounded-full bg-foreground px-4 text-xs font-semibold text-surface transition hover:opacity-90"
              >
                View Gallery
              </Link>
            </div>
          </div>
        )}

        {/* Action Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs text-muted">
            {items.length === 0
              ? "Add at least one image to generate a draft."
              : !hasImage
                ? "Add at least one image (videos alone cannot be analyzed)."
                : `Ready: ${items.length} asset${items.length === 1 ? "" : "s"} selected.`}
          </p>

          <button
            type="submit"
            disabled={items.length === 0 || isSubmitting}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-foreground px-7 text-sm font-semibold text-surface transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isSubmitting ? (
              <>
                <span
                  aria-hidden="true"
                  className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                />
                Uploading &amp; Generating…
              </>
            ) : (
              `Generate Draft${items.length > 0 ? ` (${items.length})` : ""}`
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
