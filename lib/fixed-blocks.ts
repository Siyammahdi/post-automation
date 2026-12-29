export const FIXED_BLOCK_TYPES = [
  "fixed-promo-video",
  "fixed-greeting",
  "fixed-work-inquiries",
  "fixed-open-for-projects",
  "fixed-profile-links",
] as const;

export type FixedBlockType = (typeof FIXED_BLOCK_TYPES)[number];

export const EDITABLE_BLOCK_TYPES = [
  "heading",
  "text",
  "image",
  "video",
  "divider",
] as const;

export type EditableBlockType = (typeof EDITABLE_BLOCK_TYPES)[number];

export type BlockType = EditableBlockType | FixedBlockType;

export interface PostAsset {
  id: string;
  kind: "image" | "video";
  path: string;
  url: string;
  mime_type: string;
  name: string;
  is_cover: boolean;
}

export interface PostBlock {
  id: string;
  type: BlockType;
  enabled: boolean;
  /** Editable heading/text content (unused for fixed/divider/media blocks). */
  content?: string;
  /** References a PostAsset.id for image/video blocks. */
  asset_id?: string;
  /** Optional caption/label shown in preview/extension overlay. */
  label?: string;
}

export interface ProfileLink {
  label: string;
  url: string;
}

export interface FixedBlockDefinition {
  type: FixedBlockType;
  label: string;
  heading?: string;
  body?: string;
  links?: ProfileLink[];
  /** Default/intro promo video path (served from public/videos/). */
  videoUrl?: string;
  videoName?: string;
  /** Outro/footer promo video path (served from public/videos/). */
  footerVideoUrl?: string;
  footerVideoName?: string;
  /** Optional Supabase storage path if hosting promo video in Supabase instead. */
  videoPath?: string;
}

/**
 * Single source of truth for fixed Techwitpro Dribbble template blocks.
 * AI never generates or modifies these blocks. Designers can toggle them
 * on/off and reorder them per post.
 */
export const FIXED_BLOCKS: Record<FixedBlockType, FixedBlockDefinition> = {
  "fixed-promo-video": {
    type: "fixed-promo-video",
    label: "Promo Video",
    videoName: "top-video.mp4",
    videoUrl: "/videos/top-video.mp4",
    footerVideoName: "footer-video.mp4",
    footerVideoUrl: "/videos/footer-video.mp4",
    videoPath: "",
  },
  "fixed-greeting": {
    type: "fixed-greeting",
    label: "Greeting",
    heading: "Hello Dribbblers! 👋",
  },
  "fixed-work-inquiries": {
    type: "fixed-work-inquiries",
    label: "Work Inquiries",
    heading: "Work Inquiries ↓",
    body: "If you have any projects, feel free to **hire us**. We are available for both **long-term** and **short-term UI/UX Design** services and **Product Design** projects.\n---\nLet's start your **dream project** together. Click the **Get in Touch** button.",
  },
  "fixed-open-for-projects": {
    type: "fixed-open-for-projects",
    label: "Open for Projects",
    heading: "We are open for new projects!",
  },
  "fixed-profile-links": {
    type: "fixed-profile-links",
    label: "Other Dribbble Profiles",
    heading: "Let's Check Our Other Dribbble Profiles",
    links: [
      {
        label: "Techwitpro Web",
        url: "https://dribbble.com/techwitpro",
      },
      {
        label: "Techwitpro UI/UX",
        url: "https://dribbble.com/techwitpro-ui",
      },
      {
        label: "Techwitpro Branding",
        url: "https://dribbble.com/techwitpro-branding",
      },
    ],
  },
};

/**
 * Fixed service tags always merged with AI project-specific tags (up to 19 total).
 */
export const FIXED_SERVICE_TAGS: readonly string[] = [
  "ui design",
  "ux design",
  "ui ux",
  "product design",
  "web design",
  "app design",
  "techwitpro",
];

export const MAX_DRIBBBLE_TAGS = 19;

export function isFixedBlockType(type: string): type is FixedBlockType {
  return (FIXED_BLOCK_TYPES as readonly string[]).includes(type);
}

export function createBlockId(prefix = "blk"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Merge fixed service tags with AI-generated project-specific tags,
 * lowercased, deduplicated, capped at 19 tags.
 */
export function mergeDribbbleTags(aiTags: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of [...aiTags, ...FIXED_SERVICE_TAGS]) {
    const tag = raw.trim().toLowerCase();
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    result.push(tag);
    if (result.length >= MAX_DRIBBBLE_TAGS) break;
  }

  return result;
}

/**
 * Default flexible block order for a new draft, inspired by the LittleCare shot:
 * promo video -> cover asset -> greeting -> description ->
 * [gap 1 assets] -> work inquiries -> [gap 2 assets] ->
 * open-for-projects -> profile links -> promo video.
 *
 * - 1 image:  img1 -> Greeting+Desc -> Work Inquiries -> Open+Profiles
 * - 2 images: img1 -> Greeting+Desc -> img2 -> Work Inquiries -> Open+Profiles
 * - 3 images: img1 -> Greeting+Desc -> img2 -> Work Inquiries -> img3 -> Open+Profiles
 * - 4+ imgs:  remaining images are split evenly across the two gaps.
 */
export function buildDefaultBlocks(
  assets: PostAsset[],
  description: string
): PostBlock[] {
  const blocks: PostBlock[] = [
    {
      id: createBlockId("promo-top"),
      type: "fixed-promo-video",
      enabled: true,
      label: "Promo Video (Intro)",
    },
  ];

  const [firstAsset, ...remainingAssets] = assets;

  if (firstAsset) {
    blocks.push({
      id: createBlockId("asset"),
      type: firstAsset.kind,
      enabled: true,
      asset_id: firstAsset.id,
      label: firstAsset.is_cover ? "Cover Image" : firstAsset.name,
    });
  }

  blocks.push({
    id: createBlockId("greeting"),
    type: "fixed-greeting",
    enabled: true,
  });

  blocks.push({
    id: createBlockId("desc"),
    type: "text",
    enabled: true,
    content: description,
    label: "Project Description",
  });

  const splitIndex = Math.ceil(remainingAssets.length / 2);
  const gap1Assets = remainingAssets.slice(0, splitIndex);
  const gap2Assets = remainingAssets.slice(splitIndex);

  gap1Assets.forEach((asset, index) => {
    blocks.push({
      id: createBlockId("asset"),
      type: asset.kind,
      enabled: true,
      asset_id: asset.id,
      label:
        asset.kind === "video" ? `Video ${index + 2}` : `Image ${index + 2}`,
    });
  });

  blocks.push({
    id: createBlockId("inquiries"),
    type: "fixed-work-inquiries",
    enabled: true,
  });

  gap2Assets.forEach((asset, index) => {
    const seq = splitIndex + index + 2;
    blocks.push({
      id: createBlockId("asset"),
      type: asset.kind,
      enabled: true,
      asset_id: asset.id,
      label: asset.kind === "video" ? `Video ${seq}` : `Image ${seq}`,
    });
  });

  blocks.push(
    {
      id: createBlockId("open"),
      type: "fixed-open-for-projects",
      enabled: true,
    },
    {
      id: createBlockId("profiles"),
      type: "fixed-profile-links",
      enabled: true,
    },
    {
      id: createBlockId("promo-bottom"),
      type: "fixed-promo-video",
      enabled: true,
      label: "Promo Video (Outro)",
    }
  );

  return blocks;
}

/**
 * Reorders an existing block list so project media blocks sit evenly
 * in the gaps between Greeting+Description, Work Inquiries, and
 * Open for Projects + Profile Links (matching the LittleCare shot).
 * Preserves all existing block IDs, text edits, and enabled toggles.
 */
export function arrangeBlocksInGaps(blocks: PostBlock[]): PostBlock[] {
  const introPromos: PostBlock[] = [];
  const outroPromos: PostBlock[] = [];
  const mediaBlocks: PostBlock[] = [];
  const greetingGroup: PostBlock[] = [];
  const inquiriesBlocks: PostBlock[] = [];
  const closingBlocks: PostBlock[] = [];
  const extras: PostBlock[] = [];

  blocks.forEach((block, index) => {
    if (block.type === "fixed-promo-video") {
      if (isFooterPromoVideoBlock(block, index, blocks.length)) {
        outroPromos.push(block);
      } else {
        introPromos.push(block);
      }
    } else if (block.type === "image" || block.type === "video") {
      mediaBlocks.push(block);
    } else if (block.type === "fixed-greeting" || block.type === "text") {
      greetingGroup.push(block);
    } else if (block.type === "fixed-work-inquiries") {
      inquiriesBlocks.push(block);
    } else if (
      block.type === "fixed-open-for-projects" ||
      block.type === "fixed-profile-links"
    ) {
      closingBlocks.push(block);
    } else {
      extras.push(block);
    }
  });

  // Sort closing group so Open for Projects precedes Profile Links.
  closingBlocks.sort((a, b) => {
    const rank = (t: BlockType) =>
      t === "fixed-open-for-projects" ? 0 : 1;
    return rank(a.type) - rank(b.type);
  });

  // Sort greeting group so Greeting precedes Description text.
  greetingGroup.sort((a, b) => {
    const rank = (t: BlockType) => (t === "fixed-greeting" ? 0 : 1);
    return rank(a.type) - rank(b.type);
  });

  const [firstMedia, ...remainingMedia] = mediaBlocks;
  const splitIndex = Math.ceil(remainingMedia.length / 2);
  const gap1 = remainingMedia.slice(0, splitIndex);
  const gap2 = remainingMedia.slice(splitIndex);

  return [
    ...introPromos,
    ...(firstMedia ? [firstMedia] : []),
    ...greetingGroup,
    ...extras,
    ...gap1,
    ...inquiriesBlocks,
    ...gap2,
    ...closingBlocks,
    ...outroPromos,
  ];
}

/**
 * Backward-compatibility helper: ensures legacy single-image drafts
 * without `assets`/`blocks` render and edit as a default block list.
 */
export function normalizePostAssetsAndBlocks(post: {
  id: string;
  image_url: string;
  image_path: string;
  dribbble_description: string;
  assets?: PostAsset[] | null;
  blocks?: PostBlock[] | null;
}): { assets: PostAsset[]; blocks: PostBlock[] } {
  const existingAssets = Array.isArray(post.assets) ? post.assets : [];

  const assets: PostAsset[] =
    existingAssets.length > 0
      ? existingAssets.map((raw, index) => {
          const path = raw.path || post.image_path || "";
          const mimeType = raw.mime_type || inferMimeFromPath(path);
          const kind: "image" | "video" =
            raw.kind === "video" || raw.kind === "image"
              ? raw.kind
              : mimeType.startsWith("video/")
                ? "video"
                : "image";
          return {
            id: raw.id || `asset-${post.id}-${index}`,
            kind,
            path,
            url: raw.url || post.image_url || "",
            mime_type: mimeType,
            name: raw.name || path.split("/").pop() || `${kind}-${index + 1}`,
            is_cover: Boolean(raw.is_cover),
          };
        })
      : post.image_path || post.image_url
        ? [
            {
              id: `legacy-cover-${post.id}`,
              kind: "image",
              path: post.image_path,
              url: post.image_url,
              mime_type: inferMimeFromPath(post.image_path),
              name: post.image_path.split("/").pop() || "cover-image.png",
              is_cover: true,
            },
          ]
        : [];

  const existingBlocks = Array.isArray(post.blocks) ? post.blocks : [];
  const blocks: PostBlock[] =
    existingBlocks.length > 0
      ? existingBlocks
      : buildDefaultBlocks(assets, post.dribbble_description || "");

  return { assets, blocks };
}

function inferMimeFromPath(filePath: string): string {
  const ext = filePath.split(".").pop()?.toLowerCase() ?? "";
  switch (ext) {
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "webp":
      return "image/webp";
    case "gif":
      return "image/gif";
    case "mp4":
      return "video/mp4";
    case "webm":
      return "video/webm";
    case "mov":
      return "video/quicktime";
    default:
      return "image/png";
  }
}

export function isFooterPromoVideoBlock(
  block: Pick<PostBlock, "id" | "label">,
  index?: number,
  totalBlocks?: number
): boolean {
  const hint = `${block.label || ""} ${block.id || ""}`.toLowerCase();
  if (/outro|footer|bottom|end/.test(hint)) return true;
  if (/intro|top|start|header/.test(hint)) return false;
  if (
    typeof index === "number" &&
    typeof totalBlocks === "number" &&
    totalBlocks > 1
  ) {
    return index >= totalBlocks / 2;
  }
  return false;
}

export function getPromoVideoInfo(
  block: Pick<PostBlock, "id" | "label">,
  options?: { index?: number; totalBlocks?: number; origin?: string }
): { url: string; name: string; mimeType: string } {
  const def = FIXED_BLOCKS["fixed-promo-video"];
  const useFooter = isFooterPromoVideoBlock(
    block,
    options?.index,
    options?.totalBlocks
  );
  const rawUrl = useFooter
    ? def.footerVideoUrl || def.videoUrl || ""
    : def.videoUrl || "";
  const name = useFooter
    ? def.footerVideoName || "footer-video.mp4"
    : def.videoName || "top-video.mp4";

  let url = rawUrl;
  if (rawUrl && options?.origin) {
    try {
      url = new URL(rawUrl, options.origin).href;
    } catch {
      url = rawUrl;
    }
  }

  return { url, name, mimeType: "video/mp4" };
}

export function getPrimaryDescriptionFromBlocks(
  blocks: PostBlock[],
  fallback: string
): string {
  const firstTextBlock = blocks.find(
    (block) => block.type === "text" && block.enabled && block.content?.trim()
  );
  return firstTextBlock?.content?.trim() || fallback;
}
