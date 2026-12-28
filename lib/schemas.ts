import { z } from "zod";
import {
  EDITABLE_BLOCK_TYPES,
  FIXED_BLOCK_TYPES,
  type PostAsset,
  type PostBlock,
} from "@/lib/fixed-blocks";

const lowercaseTagSchema = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .transform((value) => value.toLowerCase());

export const captionResponseSchema = z.object({
  analysis: z.object({
    design_type: z.string().trim().min(1),
    primary_subject: z.string().trim().min(1),
    visual_style: z.string().trim().min(1),
    color_palette: z.array(z.string().trim().min(1)).default([]),
    visible_ui_elements: z.array(z.string().trim().min(1)).default([]),
    summary: z.string().trim().min(1),
    confidence: z.number().min(0).max(1),
  }),
  dribbble: z.object({
    title: z.string().trim().min(1).max(59),
    description: z.string().trim().min(1),
    tags: z.array(lowercaseTagSchema).max(19),
  }),
  pinterest: z.object({
    title: z.string().trim().min(1).max(99),
    description: z.string().trim().min(1).max(799),
    board: z.string().trim().min(1),
    alt_text: z.string().trim().min(1),
  }),
  needs_human_check: z.array(z.string().trim().min(1)).default([]),
});

export type CaptionResponse = z.infer<typeof captionResponseSchema>;

export const postStatusSchema = z.enum([
  "draft",
  "approved",
  "published",
  "failed",
]);

export type PostStatus = z.infer<typeof postStatusSchema>;

export const postIdSchema = z.string().uuid();

export const blockTypeSchema = z.enum([
  ...EDITABLE_BLOCK_TYPES,
  ...FIXED_BLOCK_TYPES,
]);

export const postAssetSchema = z.object({
  id: z.string().trim().min(1),
  kind: z.enum(["image", "video"]),
  path: z.string().trim().min(1),
  url: z.string().trim(),
  mime_type: z.string().trim().min(1),
  name: z.string().trim().min(1),
  is_cover: z.boolean(),
});

export const postBlockSchema = z.object({
  id: z.string().trim().min(1),
  type: blockTypeSchema,
  enabled: z.boolean(),
  content: z.string().optional(),
  asset_id: z.string().optional(),
  label: z.string().optional(),
});

export const postPatchSchema = z
  .object({
    dribbble_title: z
      .string()
      .trim()
      .min(1, "Dribbble title is required.")
      .max(200)
      .optional(),
    dribbble_description: z.string().trim().optional(),
    dribbble_tags: z
      .array(
        z
          .string()
          .trim()
          .transform((value) => value.toLowerCase())
      )
      .transform((tags) => tags.filter((tag) => tag.length > 0))
      .optional(),
    assets: z.array(postAssetSchema).optional(),
    blocks: z.array(postBlockSchema).optional(),
    pinterest_title: z
      .string()
      .trim()
      .min(1, "Pinterest title is required.")
      .max(250)
      .optional(),
    pinterest_description: z.string().trim().optional(),
    pinterest_board: z.string().trim().optional(),
    pinterest_alt_text: z.string().trim().optional(),
    status: postStatusSchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided to update.",
  });

export type PostPatchInput = z.infer<typeof postPatchSchema>;

export interface PostRecord {
  id: string;
  image_url: string;
  image_path: string;
  assets: PostAsset[];
  blocks: PostBlock[];
  analysis: CaptionResponse["analysis"];
  dribbble_title: string;
  dribbble_description: string;
  dribbble_tags: string[];
  pinterest_title: string;
  pinterest_description: string;
  pinterest_board: string;
  pinterest_alt_text: string;
  confidence: number;
  needs_human_check: string[];
  status: PostStatus;
  dribbble_url: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
  /** Attached server-side when signing URLs for fixed-promo-video preview. */
  promo_video_url?: string;
}
