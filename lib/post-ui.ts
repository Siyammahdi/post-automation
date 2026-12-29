import type { PostStatus } from "@/lib/schemas";

export const STATUS_STYLES: Record<PostStatus, string> = {
  draft: "border-[#e7e7e9] bg-[#f3f3f4] text-[#3d3d4e]",
  approved: "border-[#bfd6ff] bg-[#eff5ff] text-[#1746a2]",
  published: "border-[#a7e8ca] bg-[#edfbf3] text-[#0f6841]",
  failed: "border-[#f8c4d1] bg-[#fff1f4] text-[#a51c48]",
};

export const STATUS_DOT_STYLES: Record<PostStatus, string> = {
  draft: "bg-[#6e6d7a]",
  approved: "bg-[#2563eb]",
  published: "bg-[#10b981]",
  failed: "bg-[#e11d48]",
};

export const STATUS_LABELS: Record<PostStatus, string> = {
  draft: "Draft",
  approved: "Approved",
  published: "Published",
  failed: "Failed",
};

export function formatConfidence(value: number): number {
  const numeric = Number(value);
  if (Number.isNaN(numeric)) return 0;
  return Math.max(0, Math.min(100, Math.round(numeric * 100)));
}
