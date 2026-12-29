"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import {
  arrangeBlocksInGaps,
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

/** Safe React rendering of **bold** segments (no dangerouslySetInnerHTML). */
function renderInlineBold(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

/** Renders text paragraphs with optional standalone `---` divider lines. */
function renderRichBody(body: string, className = "space-y-3"): ReactNode {
  const segments = body
    .split(/\r?\n[ \t]*-{3,}[ \t]*\r?\n/)
    .map((seg) => seg.trim())
    .filter(Boolean);

  return (
    <div className={className}>
      {segments.map((segment, sIdx) => (
        <div key={sIdx} className="space-y-3">
          {sIdx > 0 && (
            <hr className="my-1 w-48 border-0 border-t border-foreground/75" />
          )}
          {segment
            .split(/\n{2,}/)
            .map((p) => p.trim())
            .filter(Boolean)
            .map((para, pIdx) => (
              <p key={pIdx} className="leading-[1.7]">
                {renderInlineBold(para)}
              </p>
            ))}
        </div>
      ))}
    </div>
  );
}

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
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [addType, setAddType] = useState<BlockType>("text");

  const assetMap = new Map(assets.map((asset) => [asset.id, asset]));
  const activeBlocks = blocks.filter((b) => b.enabled);
  const mediaBlockCount = blocks.filter(
    (b) => b.type === "image" || b.type === "video"
  ).length;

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
    <div className="space-y-4">
      {/* Header & Mode Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-foreground">
            Shot Blocks{" "}
            <span className="font-mono text-xs font-medium text-muted">
              ({activeBlocks.length} active / {blocks.length} total)
            </span>
          </h3>
          <p className="text-xs text-muted">
            {mode === "edit"
              ? "Drag cards to reorder. Toggle locked template blocks on or off."
              : "Live vertical shot preview matching your active block order."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mediaBlockCount >= 2 && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onChange(arrangeBlocksInGaps(blocks))}
              title="Distribute images between Greeting, Work Inquiries, and Open for Projects"
              className="rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold text-foreground transition hover:border-[#ea4c89] hover:text-accent-strong disabled:opacity-50"
            >
              Place images in gaps
            </button>
          )}
          <div
            role="group"
            aria-label="Block editor mode"
            className="inline-flex rounded-full border border-border bg-surface-subtle p-0.5"
          >
            <button
              type="button"
              aria-pressed={mode === "edit"}
              onClick={() => setMode("edit")}
              className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                mode === "edit"
                  ? "bg-surface text-foreground shadow-[0_1px_2px_rgb(13_12_34/0.08)]"
                  : "text-muted hover:text-foreground"
              }`}
            >
              Edit Blocks
            </button>
            <button
              type="button"
              aria-pressed={mode === "preview"}
              onClick={() => setMode("preview")}
              className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                mode === "preview"
                  ? "bg-surface text-foreground shadow-[0_1px_2px_rgb(13_12_34/0.08)]"
                  : "text-muted hover:text-foreground"
              }`}
            >
              Shot Preview
            </button>
          </div>
        </div>
      </div>

      {mode === "preview" ? (
        /* Dribbble-style stacked vertical Shot Preview */
        <div className="space-y-6 rounded-3xl border border-border bg-background p-5 sm:p-7">
          {activeBlocks.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted">
              No active blocks to preview.
            </p>
          ) : (
            activeBlocks.map((block, index) => {
              const fixedDef = isFixedBlockType(block.type)
                ? FIXED_BLOCKS[block.type]
                : null;
              const asset = block.asset_id ? assetMap.get(block.asset_id) : null;

              if (block.type === "fixed-promo-video") {
                const promo = getPromoVideoInfo(block, {
                  index,
                  totalBlocks: activeBlocks.length,
                });
                const resolvedUrl = promo.url || promoVideoUrl || "";
                return (
                  <div
                    key={block.id}
                    className="overflow-hidden rounded-2xl border border-border bg-[#0d0c22]"
                  >
                    {resolvedUrl ? (
                      <video
                        src={resolvedUrl}
                        controls
                        muted
                        playsInline
                        className="max-h-[340px] w-full object-contain"
                      />
                    ) : (
                      <div className="flex h-32 items-center justify-center text-xs text-white/70">
                        Promo video ({promo.name})
                      </div>
                    )}
                  </div>
                );
              }

              if (block.type === "image" || block.type === "video") {
                return (
                  <div
                    key={block.id}
                    className="overflow-hidden rounded-2xl border border-border bg-surface"
                  >
                    {asset?.url ? (
                      asset.kind === "video" ? (
                        <video
                          src={asset.url}
                          controls
                          muted
                          playsInline
                          className="max-h-[380px] w-full object-contain"
                        />
                      ) : (
                        <Image
                          src={asset.url}
                          alt={asset.name}
                          width={1200}
                          height={900}
                          unoptimized
                          className="max-h-[420px] w-full object-contain"
                        />
                      )
                    ) : (
                      <div className="flex h-32 items-center justify-center text-xs text-muted">
                        Unassigned media slot
                      </div>
                    )}
                  </div>
                );
              }

              if (block.type === "fixed-greeting") {
                return (
                  <h4
                    key={block.id}
                    className="mx-auto max-w-xl pt-1 text-left text-2xl font-extrabold tracking-[-0.02em] text-foreground"
                  >
                    {fixedDef?.heading}
                  </h4>
                );
              }

              if (block.type === "fixed-open-for-projects") {
                return (
                  <h4
                    key={block.id}
                    className="pt-2 text-center text-2xl font-extrabold tracking-[-0.02em] text-foreground"
                  >
                    {fixedDef?.heading}
                  </h4>
                );
              }

              if (block.type === "fixed-work-inquiries") {
                return (
                  <div
                    key={block.id}
                    className="mx-auto max-w-xl space-y-3 rounded-2xl border border-border bg-surface p-6 text-left"
                  >
                    <h4 className="text-xl font-extrabold tracking-[-0.02em] text-foreground">
                      {fixedDef?.heading}
                    </h4>
                    <div className="text-[15px] text-foreground/85">
                      {renderRichBody(fixedDef?.body || "", "space-y-3")}
                    </div>
                  </div>
                );
              }

              if (block.type === "fixed-profile-links") {
                const links = fixedDef?.links ?? [];
                return (
                  <div key={block.id} className="space-y-3 pb-2 text-center">
                    <h4 className="text-base font-extrabold text-foreground">
                      {fixedDef?.heading}
                    </h4>
                    <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1.5 text-sm font-bold text-foreground">
                      {links.map((link, lIdx) => (
                        <span key={link.url} className="inline-flex items-center gap-2">
                          {lIdx > 0 && (
                            <span
                              aria-hidden="true"
                              className="font-semibold text-foreground/60"
                            >
                              ||
                            </span>
                          )}
                          <a
                            href={link.url}
                            target="_blank"
                            rel="noreferrer"
                            className="underline decoration-[#ea4c89] decoration-2 underline-offset-4 transition hover:text-accent-strong"
                          >
                            {link.label}
                          </a>
                        </span>
                      ))}
                    </div>
                  </div>
                );
              }

              if (block.type === "heading") {
                return (
                  <h4
                    key={block.id}
                    className="text-lg font-bold tracking-[-0.015em] text-foreground"
                  >
                    {block.content || "Untitled heading"}
                  </h4>
                );
              }

              if (block.type === "divider") {
                return <hr key={block.id} className="border-border" />;
              }

              const paragraphs = (block.content || "")
                .split(/\n{2,}/)
                .map((p) => p.trim())
                .filter(Boolean);

              return (
                <div
                  key={block.id}
                  className="mx-auto max-w-xl space-y-3 text-[15px] leading-[1.7] text-muted"
                >
                  {paragraphs.length > 0 ? (
                    paragraphs.map((para, pIdx) => (
                      <p key={pIdx}>{renderInlineBold(para)}</p>
                    ))
                  ) : (
                    <p className="italic">Empty description block</p>
                  )}
                </div>
              );
            })
          )}
        </div>
      ) : blocks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border-strong bg-surface-subtle/50 px-4 py-10 text-center text-sm text-muted">
          No blocks yet. Add a block below to build this Dribbble shot.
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
                className={`rounded-2xl border p-3.5 transition ${
                  isDragTarget
                    ? "border-[#ea4c89] bg-accent-soft/50 ring-2 ring-[#ea4c89]/20"
                    : block.enabled
                      ? "border-border bg-surface-subtle/45"
                      : "border-dashed border-border-strong bg-surface-subtle/20 opacity-60"
                } ${draggedId === block.id ? "opacity-40" : ""}`}
              >
                {/* Block Header */}
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      title="Drag to reorder"
                      aria-hidden="true"
                      className="cursor-grab text-muted/70 active:cursor-grabbing"
                    >
                      &#8942;&#8942;
                    </span>
                    <span className="rounded-full bg-surface px-2 py-0.5 font-mono text-[10px] font-semibold text-foreground ring-1 ring-border">
                      #{index + 1}
                    </span>
                    <span className="text-xs font-bold text-foreground">
                      {block.label || BLOCK_TYPE_LABELS[block.type]}
                    </span>
                    {isFixed ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2 py-0.5 text-[10px] font-medium text-muted">
                        Locked
                      </span>
                    ) : block.type === "text" || block.type === "heading" ? (
                      <span className="inline-flex items-center rounded-full border border-[#ea4c89]/25 bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent-strong">
                        Editable
                      </span>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {isFixed && (
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-foreground">
                        <input
                          type="checkbox"
                          checked={block.enabled}
                          disabled={disabled}
                          onChange={(event) =>
                            updateBlock(block.id, {
                              enabled: event.target.checked,
                            })
                          }
                          className="h-3.5 w-3.5 accent-[#ea4c89]"
                        />
                        {block.enabled ? "On" : "Off"}
                      </label>
                    )}

                    <button
                      type="button"
                      onClick={() => moveBlock(index, -1)}
                      disabled={disabled || index === 0}
                      aria-label="Move block up"
                      className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-surface text-xs text-muted transition hover:text-foreground disabled:opacity-30"
                    >
                      &uarr;
                    </button>
                    <button
                      type="button"
                      onClick={() => moveBlock(index, 1)}
                      disabled={disabled || index === blocks.length - 1}
                      aria-label="Move block down"
                      className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-surface text-xs text-muted transition hover:text-foreground disabled:opacity-30"
                    >
                      &darr;
                    </button>
                    <button
                      type="button"
                      onClick={() => removeBlock(block.id)}
                      disabled={disabled}
                      aria-label={`Remove ${BLOCK_TYPE_LABELS[block.type]}`}
                      className="rounded-full border border-[#f8c4d1] bg-[#fff1f4] px-2.5 py-0.5 text-[11px] font-semibold text-[#a51c48] transition hover:opacity-85 disabled:opacity-40"
                    >
                      Remove
                    </button>
                  </div>
                </div>

                {/* Block Body */}
                {fixedDef ? (
                  <div className="space-y-1.5 rounded-xl border border-border bg-surface p-3 text-xs text-muted">
                    {fixedDef.heading && (
                      <p className="text-sm font-bold text-foreground">
                        {fixedDef.heading}
                      </p>
                    )}
                    {fixedDef.body && (
                      <div className="text-foreground/80">
                        {renderRichBody(fixedDef.body, "space-y-2")}
                      </div>
                    )}
                    {fixedDef.links && fixedDef.links.length > 0 && (
                      <ul className="space-y-1 pt-0.5">
                        {fixedDef.links.map((link) => (
                          <li key={link.url} className="flex flex-wrap gap-1.5">
                            <span className="font-semibold text-foreground">
                              {link.label}:
                            </span>
                            <span className="font-mono text-[11px] text-muted">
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
                            <span className="font-mono text-[11px] font-medium text-foreground">
                              {promo.name}
                            </span>
                            <span className="text-[11px] text-muted">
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
                    className="w-full rounded-xl border border-border bg-surface px-3.5 py-2 text-sm font-semibold text-foreground outline-none transition focus:border-[#ea4c89] focus:ring-2 focus:ring-[#ea4c89]/20 disabled:opacity-60"
                  />
                ) : block.type === "text" ? (
                  <div className="space-y-1.5">
                    <textarea
                      rows={7}
                      value={block.content ?? ""}
                      disabled={disabled}
                      placeholder="Write project description paragraphs using **Bold Capitalized Keyword Phrases**…"
                      onChange={(event) =>
                        updateBlock(block.id, { content: event.target.value })
                      }
                      className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm leading-relaxed text-foreground outline-none transition focus:border-[#ea4c89] focus:ring-2 focus:ring-[#ea4c89]/20 disabled:opacity-60"
                    />
                    <p className="text-[11px] text-muted">
                      Tip: wrap key phrases in{" "}
                      <code className="rounded bg-surface-subtle px-1.5 py-0.5 font-mono text-foreground">
                        **Bold Capitalized Keyword Phrases**
                      </code>{" "}
                      — switch to Shot Preview to verify formatting.
                    </p>
                  </div>
                ) : block.type === "divider" ? (
                  <div className="py-2">
                    <hr className="border-border-strong" />
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface p-2.5">
                    <div className="relative aspect-[4/3] w-24 shrink-0 overflow-hidden rounded-lg border border-border bg-surface-subtle">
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
                            height={144}
                            unoptimized
                            className="h-full w-full object-cover"
                          />
                        )
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[10px] text-muted">
                          No asset
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-xs font-semibold text-foreground">
                          {asset?.name || "Unassigned media slot"}
                        </span>
                        {asset?.is_cover && (
                          <span className="rounded-full bg-[#ea4c89] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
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
                          className="rounded-full border border-border bg-surface-subtle px-3 py-1 text-xs font-medium text-foreground outline-none transition focus:border-[#ea4c89]"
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
      {mode === "edit" && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-surface-subtle/60 p-2.5">
          <select
            value={addType}
            disabled={disabled}
            onChange={(event) => setAddType(event.target.value as BlockType)}
            aria-label="Select block type to add"
            className="flex-1 rounded-full border border-border bg-surface px-4 py-2 text-xs font-semibold text-foreground outline-none transition focus:border-[#ea4c89]"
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
            className="rounded-full bg-foreground px-4 py-2 text-xs font-semibold text-surface transition hover:opacity-90 disabled:opacity-50"
          >
            + Add block
          </button>
        </div>
      )}
    </div>
  );
}
