"use client";

import Image from "next/image";
import { useState } from "react";
import {
  createBlockId,
  EDITABLE_BLOCK_TYPES,
  FIXED_BLOCK_TYPES,
  FIXED_BLOCKS,
  getPromoVideoInfo,
  isFixedBlockType,
  type BlockType,
  type PostAsset,
  type PostBlock,
} from "@/lib/fixed-blocks";

const BLOCK_TYPE_LABELS: Record<BlockType, string> = {
  heading: "Heading",
  text: "Text",
  image: "Image",
  video: "Video",
  divider: "Divider",
  "fixed-promo-video": "Promo Video (Template)",
  "fixed-greeting": "Greeting (Template)",
  "fixed-work-inquiries": "Work Inquiries (Template)",
  "fixed-open-for-projects": "Open for Projects (Template)",
  "fixed-profile-links": "Profile Links (Template)",
};

interface DribbbleBlockEditorProps {
  blocks: PostBlock[];
  assets: PostAsset[];
  promoVideoUrl?: string;
  disabled?: boolean;
  onChange: (nextBlocks: PostBlock[]) => void;
}

export function DribbbleBlockEditor({
  blocks,
  assets,
  promoVideoUrl,
  disabled = false,
  onChange,
}: DribbbleBlockEditorProps) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [addType, setAddType] = useState<BlockType>("text");

  const assetMap = new Map(assets.map((asset) => [asset.id, asset]));

  const reorder = (sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;
    const sourceIndex = blocks.findIndex((b) => b.id === sourceId);
    const targetIndex = blocks.findIndex((b) => b.id === targetId);
    if (sourceIndex === -1 || targetIndex === -1) return;

    const next = [...blocks];
    const [moved] = next.splice(sourceIndex, 1);
    next.splice(targetIndex, 0, moved);
    onChange(next);
  };

  const moveBlock = (index: number, delta: -1 | 1) => {
    const targetIndex = index + delta;
    if (targetIndex < 0 || targetIndex >= blocks.length) return;
    const next = [...blocks];
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved);
    onChange(next);
  };

  const updateBlock = (id: string, patch: Partial<PostBlock>) => {
    onChange(
      blocks.map((block) => (block.id === id ? { ...block, ...patch } : block))
    );
  };

  const removeBlock = (id: string) => {
    onChange(blocks.filter((block) => block.id !== id));
  };

  const handleAddBlock = () => {
    let newBlock: PostBlock;

    if (addType === "image") {
      const firstImage = assets.find((a) => a.kind === "image") || assets[0];
      newBlock = {
        id: createBlockId("img"),
        type: "image",
        enabled: true,
        asset_id: firstImage?.id,
        label: firstImage?.name || "Image",
      };
    } else if (addType === "video") {
      const firstVideo = assets.find((a) => a.kind === "video") || assets[0];
      newBlock = {
        id: createBlockId("vid"),
        type: "video",
        enabled: true,
        asset_id: firstVideo?.id,
        label: firstVideo?.name || "Video",
      };
    } else if (addType === "heading") {
      newBlock = {
        id: createBlockId("hdg"),
        type: "heading",
        enabled: true,
        content: "",
      };
    } else if (addType === "text") {
      newBlock = {
        id: createBlockId("txt"),
        type: "text",
        enabled: true,
        content: "",
      };
    } else {
      newBlock = {
        id: createBlockId(addType),
        type: addType,
        enabled: true,
      };
    }

    onChange([...blocks, newBlock]);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
            Post Blocks ({blocks.filter((b) => b.enabled).length} active /{" "}
            {blocks.length} total)
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Drag to reorder. Toggle fixed template blocks on or off without
            editing their locked content.
          </p>
        </div>
      </div>

      {blocks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50/70 px-4 py-8 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-950/40 dark:text-zinc-400">
          No blocks yet. Add a block below to build this Dribbble post.
        </div>
      ) : (
        <ul className="space-y-2.5">
          {blocks.map((block, index) => {
            const fixedDef = isFixedBlockType(block.type)
              ? FIXED_BLOCKS[block.type]
              : null;
            const isFixed = fixedDef !== null;
            const asset = block.asset_id ? assetMap.get(block.asset_id) : null;
            const isDragTarget = dragOverId === block.id;

            return (
              <li
                key={block.id}
                draggable={!disabled}
                onDragStart={() => setDraggedId(block.id)}
                onDragEnd={() => {
                  setDraggedId(null);
                  setDragOverId(null);
                }}
                onDragOver={(event) => {
                  event.preventDefault();
                  if (draggedId && draggedId !== block.id) {
                    setDragOverId(block.id);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverId === block.id) {
                    setDragOverId(null);
                  }
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  if (draggedId) {
                    reorder(draggedId, block.id);
                  }
                  setDraggedId(null);
                  setDragOverId(null);
                }}
                className={`rounded-xl border p-3.5 transition ${
                  isDragTarget
                    ? "border-zinc-900 bg-zinc-100 dark:border-zinc-200 dark:bg-zinc-800"
                    : block.enabled
                      ? "border-zinc-200 bg-zinc-50/60 dark:border-zinc-800 dark:bg-zinc-950/60"
                      : "border-dashed border-zinc-300 bg-zinc-50/30 opacity-60 dark:border-zinc-700 dark:bg-zinc-950/30"
                } ${draggedId === block.id ? "opacity-40" : ""}`}
              >
                {/* Block Header */}
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      title="Drag to reorder"
                      aria-hidden="true"
                      className="cursor-grab text-zinc-400 active:cursor-grabbing dark:text-zinc-500"
                    >
                      &#8942;&#8942;
                    </span>
                    <span className="rounded bg-zinc-200/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                      #{index + 1}
                    </span>
                    <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      {block.label || BLOCK_TYPE_LABELS[block.type]}
                    </span>
                    {isFixed ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-zinc-300 bg-white px-2 py-0.5 text-[10px] font-medium text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
                        Locked · Template
                      </span>
                    ) : block.type === "text" || block.type === "heading" ? (
                      <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-300">
                        Editable
                      </span>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {isFixed && (
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                        <input
                          type="checkbox"
                          checked={block.enabled}
                          disabled={disabled}
                          onChange={(event) =>
                            updateBlock(block.id, {
                              enabled: event.target.checked,
                            })
                          }
                          className="h-3.5 w-3.5 accent-zinc-900 dark:accent-zinc-100"
                        />
                        {block.enabled ? "On" : "Off"}
                      </label>
                    )}

                    <button
                      type="button"
                      onClick={() => moveBlock(index, -1)}
                      disabled={disabled || index === 0}
                      aria-label="Move block up"
                      className="rounded-lg border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-600 hover:bg-zinc-50 disabled:opacity-30 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                    >
                      &uarr;
                    </button>
                    <button
                      type="button"
                      onClick={() => moveBlock(index, 1)}
                      disabled={disabled || index === blocks.length - 1}
                      aria-label="Move block down"
                      className="rounded-lg border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-600 hover:bg-zinc-50 disabled:opacity-30 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                    >
                      &darr;
                    </button>
                    <button
                      type="button"
                      onClick={() => removeBlock(block.id)}
                      disabled={disabled}
                      aria-label={`Remove ${BLOCK_TYPE_LABELS[block.type]}`}
                      className="rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-100 disabled:opacity-40 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                    >
                      Remove
                    </button>
                  </div>
                </div>

                {/* Block Body */}
                {fixedDef ? (
                  <div className="space-y-1.5 rounded-lg border border-zinc-200/80 bg-white/80 p-3 text-xs text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-zinc-300">
                    {fixedDef.heading && (
                      <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {fixedDef.heading}
                      </p>
                    )}
                    {fixedDef.body && (
                      <p className="leading-relaxed">{fixedDef.body}</p>
                    )}
                    {fixedDef.links && fixedDef.links.length > 0 && (
                      <ul className="space-y-1 pt-0.5">
                        {fixedDef.links.map((link) => (
                          <li key={link.url} className="flex flex-wrap gap-1.5">
                            <span className="font-medium text-zinc-900 dark:text-zinc-100">
                              {link.label}:
                            </span>
                            <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                              {link.url}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                    {block.type === "fixed-promo-video" &&
                      (() => {
                        const promo = getPromoVideoInfo(block, {
                          index,
                          totalBlocks: blocks.length,
                        });
                        const resolvedUrl = promo.url || promoVideoUrl || "";
                        return (
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono text-[11px] text-zinc-700 dark:text-zinc-300">
                              {promo.name}
                            </span>
                            <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                              {resolvedUrl
                                ? `Source: ${resolvedUrl}`
                                : "Set videoUrl in lib/fixed-blocks.ts"}
                            </span>
                          </div>
                        );
                      })()}
                  </div>
                ) : block.type === "heading" ? (
                  <input
                    type="text"
                    value={block.content ?? ""}
                    disabled={disabled}
                    placeholder="Enter heading text…"
                    onChange={(event) =>
                      updateBlock(block.id, { content: event.target.value })
                    }
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-semibold text-zinc-900 outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-200 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                  />
                ) : block.type === "text" ? (
                  <div className="space-y-1">
                    <textarea
                      rows={7}
                      value={block.content ?? ""}
                      disabled={disabled}
                      placeholder="Write project description paragraphs using **Bold Capitalized Keyword Phrases**…"
                      onChange={(event) =>
                        updateBlock(block.id, { content: event.target.value })
                      }
                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm leading-relaxed text-zinc-900 outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-200 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                    />
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Tip: wrap key phrases in{" "}
                      <code className="rounded bg-zinc-200/70 px-1 py-0.5 font-mono dark:bg-zinc-800">
                        **Bold Capitalized Keyword Phrases**
                      </code>
                      .
                    </p>
                  </div>
                ) : block.type === "divider" ? (
                  <div className="py-2">
                    <hr className="border-zinc-300 dark:border-zinc-700" />
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-3 rounded-lg border border-zinc-200/80 bg-white p-2.5 dark:border-zinc-800 dark:bg-zinc-900">
                    <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950">
                      {asset?.url ? (
                        asset.kind === "video" ? (
                          <video
                            src={asset.url}
                            muted
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Image
                            src={asset.url}
                            alt={asset.name}
                            width={192}
                            height={128}
                            unoptimized
                            className="h-full w-full object-cover"
                          />
                        )
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[10px] text-zinc-400">
                          No asset
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">
                          {asset?.name || "Unassigned media slot"}
                        </span>
                        {asset?.is_cover && (
                          <span className="rounded-full border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-300">
                            Cover
                          </span>
                        )}
                      </div>

                      {assets.length > 0 && (
                        <select
                          value={block.asset_id || ""}
                          disabled={disabled}
                          onChange={(event) => {
                            const selected = assetMap.get(event.target.value);
                            updateBlock(block.id, {
                              asset_id: event.target.value,
                              type: selected?.kind || block.type,
                              label: selected?.is_cover
                                ? "Cover Image"
                                : selected?.name || block.label,
                            });
                          }}
                          className="rounded-lg border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-800 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
                        >
                          {assets.map((option) => (
                            <option key={option.id} value={option.id}>
                              {(option.kind ?? "image").toUpperCase()} ·{" "}
                              {option.name || "Untitled asset"}
                              {option.is_cover ? " (Cover)" : ""}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* Add Block Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50/80 p-2.5 dark:border-zinc-800 dark:bg-zinc-950/60">
        <select
          value={addType}
          disabled={disabled}
          onChange={(event) => setAddType(event.target.value as BlockType)}
          aria-label="Select block type to add"
          className="flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
        >
          <optgroup label="Editable & Media Blocks">
            {EDITABLE_BLOCK_TYPES.map((type) => (
              <option key={type} value={type}>
                {BLOCK_TYPE_LABELS[type]}
              </option>
            ))}
          </optgroup>
          <optgroup label="Fixed Template Blocks">
            {FIXED_BLOCK_TYPES.map((type) => (
              <option key={type} value={type}>
                {BLOCK_TYPE_LABELS[type]}
              </option>
            ))}
          </optgroup>
        </select>

        <button
          type="button"
          onClick={handleAddBlock}
          disabled={disabled}
          className="rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          + Add block
        </button>
      </div>
    </div>
  );
}
