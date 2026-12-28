import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  FIXED_BLOCKS,
  normalizePostAssetsAndBlocks,
  type PostAsset,
} from "@/lib/fixed-blocks";
import type { PostRecord } from "@/lib/schemas";

export const DESIGNS_BUCKET = "designs";
export const SIGNED_URL_TTL_SECONDS = 60 * 60; // 1 hour

export function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url) {
    throw new Error("Missing environment variable: NEXT_PUBLIC_SUPABASE_URL");
  }
  if (!serviceRoleKey) {
    throw new Error("Missing environment variable: SUPABASE_SERVICE_ROLE_KEY");
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export async function createSignedDesignUrl(
  supabase: SupabaseClient,
  imagePath: string
): Promise<string | null> {
  if (!imagePath) return null;

  const { data, error } = await supabase.storage
    .from(DESIGNS_BUCKET)
    .createSignedUrl(imagePath, SIGNED_URL_TTL_SECONDS);

  if (error || !data?.signedUrl) {
    return null;
  }

  return data.signedUrl;
}

async function createSignedUrlMap(
  supabase: SupabaseClient,
  paths: string[]
): Promise<Map<string, string>> {
  const urlMap = new Map<string, string>();
  const uniquePaths = Array.from(new Set(paths.filter(Boolean)));
  if (uniquePaths.length === 0) return urlMap;

  const { data, error } = await supabase.storage
    .from(DESIGNS_BUCKET)
    .createSignedUrls(uniquePaths, SIGNED_URL_TTL_SECONDS);

  if (error || !data) {
    return urlMap;
  }

  for (const item of data) {
    if (item.path && item.signedUrl) {
      urlMap.set(item.path, item.signedUrl);
    }
  }

  return urlMap;
}

export async function getPromoVideoSignedUrl(
  supabase: SupabaseClient
): Promise<string> {
  const promo = FIXED_BLOCKS["fixed-promo-video"];
  if (promo.videoUrl) return promo.videoUrl;
  if (!promo.videoPath) return "";
  return (await createSignedDesignUrl(supabase, promo.videoPath)) ?? "";
}

export async function attachSignedUrl(
  supabase: SupabaseClient,
  post: PostRecord
): Promise<PostRecord> {
  const { assets, blocks } = normalizePostAssetsAndBlocks(post);
  const promoPath = FIXED_BLOCKS["fixed-promo-video"].videoPath || "";

  const allPaths = [
    post.image_path,
    ...assets.map((asset) => asset.path),
    ...(promoPath && !FIXED_BLOCKS["fixed-promo-video"].videoUrl
      ? [promoPath]
      : []),
  ];

  const urlMap = await createSignedUrlMap(supabase, allPaths);
  const signedAssets: PostAsset[] = assets.map((asset) => ({
    ...asset,
    url: urlMap.get(asset.path) ?? asset.url,
  }));

  const promoVideoUrl =
    FIXED_BLOCKS["fixed-promo-video"].videoUrl ||
    urlMap.get(promoPath) ||
    "";

  return {
    ...post,
    image_url: urlMap.get(post.image_path) ?? post.image_url,
    assets: signedAssets,
    blocks,
    promo_video_url: promoVideoUrl,
  };
}

export async function attachSignedUrls(
  supabase: SupabaseClient,
  posts: PostRecord[]
): Promise<PostRecord[]> {
  if (posts.length === 0) return posts;

  const paths: string[] = [];
  const normalizedList = posts.map((post) => {
    const normalized = normalizePostAssetsAndBlocks(post);
    paths.push(post.image_path);
    for (const asset of normalized.assets) {
      paths.push(asset.path);
    }
    return normalized;
  });

  const urlMap = await createSignedUrlMap(supabase, paths);

  return posts.map((post, index) => {
    const { assets, blocks } = normalizedList[index];
    const signedAssets = assets.map((asset) => ({
      ...asset,
      url: urlMap.get(asset.path) ?? asset.url,
    }));
    return {
      ...post,
      image_url: urlMap.get(post.image_path) ?? post.image_url,
      assets: signedAssets,
      blocks,
    };
  });
}
