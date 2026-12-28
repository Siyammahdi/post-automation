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
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          Upload Design Assets
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Drop any number of images or videos, drag to reorder them, and choose
          a cover image. Gemini Flash-Lite analyzes the cover image to generate
          the title, description paragraphs, and tags while fixed template blocks
          are added automatically.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div
          onDragOver={handleZoneDragOver}
          onDragLeave={handleZoneDragLeave}
          onDrop={handleZoneDrop}
          className={`rounded-2xl border-2 border-dashed p-6 transition ${
            isDraggingOverZone
              ? "border-zinc-900 bg-zinc-100/80 dark:border-zinc-200 dark:bg-zinc-900"
              : "border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-900/60"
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
            className={`flex cursor-pointer flex-col items-center justify-center gap-3 text-center ${
              items.length > 0 ? "py-4" : "py-12"
            }`}
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
              <svg
                aria-hidden="true"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.75}
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
                />
              </svg>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                Drag and drop images or videos here, or{" "}
                <span className="underline underline-offset-4">browse</span>
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                PNG, JPG, WEBP, GIF (up to 10 MB) · MP4, WEBM, MOV (up to 50 MB)
              </p>
            </div>
          </label>
        </div>

        {items.length > 0 && (
          <div className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                Ordered assets ({items.length})
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  disabled={isSubmitting}
                  className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  Add more
                </button>
                <button
                  type="button"
                  onClick={handleClearAll}
                  disabled={isSubmitting}
                  className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  Clear all
                </button>
              </div>
            </div>

            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Drag rows to reorder. Slot 1 appears right after the intro promo
              video; remaining assets appear after the project description.
            </p>

            <ul className="space-y-2.5">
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
                    className={`flex flex-wrap items-center gap-3 rounded-xl border p-2.5 transition ${
                      isDragTarget
                        ? "border-zinc-900 bg-zinc-100 dark:border-zinc-200 dark:bg-zinc-800"
                        : "border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-950/60"
                    } ${draggedItemId === item.id ? "opacity-50" : ""}`}
                  >
                    <span
                      title="Drag to reorder"
                      aria-hidden="true"
                      className="cursor-grab px-1 text-zinc-400 active:cursor-grabbing dark:text-zinc-500"
                    >
                      &#8942;&#8942;
                    </span>

                    <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-lg border border-zinc-200 bg-zinc-200 dark:border-zinc-700 dark:bg-zinc-900">
                      {item.kind === "image" ? (
                        <Image
                          src={item.previewUrl}
                          alt={item.file.name}
                          width={160}
                          height={112}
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
                      <span className="absolute bottom-1 left-1 rounded bg-black/70 px-1 py-0.5 font-mono text-[10px] text-white">
                        #{index + 1}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                          {item.file.name}
                        </p>
                        <span className="rounded-full border border-zinc-200 bg-white px-2 py-0.5 text-[10px] font-medium uppercase text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                          {item.kind}
                        </span>
                        {isCover && (
                          <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold uppercase text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-300">
                            Cover
                          </span>
                        )}
                      </div>
                      <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
                        {(item.file.size / (1024 * 1024)).toFixed(2)} MB
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {item.kind === "image" && !isCover && (
                        <button
                          type="button"
                          onClick={() => setCoverId(item.id)}
                          disabled={isSubmitting}
                          className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                        >
                          Set cover
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => moveItem(index, -1)}
                        disabled={isSubmitting || index === 0}
                        aria-label="Move up"
                        className="rounded-lg border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-600 hover:bg-zinc-50 disabled:opacity-30 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                      >
                        &uarr;
                      </button>
                      <button
                        type="button"
                        onClick={() => moveItem(index, 1)}
                        disabled={isSubmitting || index === items.length - 1}
                        aria-label="Move down"
                        className="rounded-lg border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-600 hover:bg-zinc-50 disabled:opacity-30 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                      >
                        &darr;
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(item.id)}
                        disabled={isSubmitting}
                        aria-label={`Remove ${item.file.name}`}
                        className="rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            {error}
          </div>
        )}

        {createdPostId && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
          >
            <div>
              <p className="font-medium">Draft created successfully.</p>
              <p className="font-mono text-xs opacity-80">
                Post ID: {createdPostId}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href={`/posts/${createdPostId}`}
                className="rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
              >
                Open Draft
              </Link>
              <Link
                href="/queue"
                className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                View Queue
              </Link>
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-3">
          <button
            type="submit"
            disabled={items.length === 0 || isSubmitting}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-zinc-900 px-5 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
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
              `Upload ${items.length > 0 ? `${items.length} Asset${items.length === 1 ? "" : "s"}` : "Assets"} & Generate Draft`
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
