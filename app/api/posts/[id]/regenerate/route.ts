import { NextResponse } from "next/server";
import {
  createBlockId,
  mergeDribbbleTags,
  normalizePostAssetsAndBlocks,
  type PostAsset,
  type PostBlock,
} from "@/lib/fixed-blocks";
import { analyzeDesignImage, inferImageMimeType } from "@/lib/gemini";
import { postIdSchema, type PostRecord } from "@/lib/schemas";
import {
  attachSignedUrl,
  DESIGNS_BUCKET,
  getSupabaseAdmin,
} from "@/lib/supabase";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  if (!postIdSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid post ID." }, { status: 400 });
  }

  let supabase: ReturnType<typeof getSupabaseAdmin>;
  try {
    supabase = getSupabaseAdmin();
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Supabase configuration error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }

  const { data: existing, error: fetchError } = await supabase
    .from("posts")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (fetchError) {
    return NextResponse.json(
      { error: `Failed to fetch post: ${fetchError.message}` },
      { status: 500 }
    );
  }

  if (!existing) {
    return NextResponse.json({ error: "Post not found." }, { status: 404 });
  }

  const existingPost = existing as PostRecord;
  const { assets, blocks } = normalizePostAssetsAndBlocks(existingPost);

  // Pick the cover image (or first image asset, or legacy image_path).
  const coverImageAsset: PostAsset | undefined =
    assets.find((asset) => asset.is_cover && asset.kind === "image") ||
    assets.find((asset) => asset.kind === "image");
  const targetPath = coverImageAsset?.path || existingPost.image_path;

  const { data: fileBlob, error: downloadError } = await supabase.storage
    .from(DESIGNS_BUCKET)
    .download(targetPath);

  if (downloadError || !fileBlob) {
    return NextResponse.json(
      {
        error: `Failed to download stored design image: ${downloadError?.message ?? "Unknown error."}`,
      },
      { status: 500 }
    );
  }

  const imageBuffer = Buffer.from(await fileBlob.arrayBuffer());
  const mimeType = inferImageMimeType(
    targetPath,
    coverImageAsset?.mime_type || fileBlob.type
  );

  let analysisResult;
  try {
    analysisResult = await analyzeDesignImage(imageBuffer, mimeType);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to regenerate caption.";
    return NextResponse.json({ error: message }, { status: 502 });
  }

  const mergedTags = mergeDribbbleTags(analysisResult.dribbble.tags);

  // Replace only the first editable `text` block; preserve fixed blocks and custom order.
  let updatedDescriptionBlock = false;
  const nextBlocks: PostBlock[] = blocks.map((block) => {
    if (!updatedDescriptionBlock && block.type === "text") {
      updatedDescriptionBlock = true;
      return {
        ...block,
        content: analysisResult.dribbble.description,
      };
    }
    return block;
  });

  if (!updatedDescriptionBlock) {
    nextBlocks.push({
      id: createBlockId("desc"),
      type: "text",
      enabled: true,
      label: "Project Description",
      content: analysisResult.dribbble.description,
    });
  }

  const { data: updated, error: updateError } = await supabase
    .from("posts")
    .update({
      analysis: analysisResult.analysis,
      dribbble_title: analysisResult.dribbble.title,
      dribbble_description: analysisResult.dribbble.description,
      dribbble_tags: mergedTags,
      blocks: nextBlocks,
      assets,
      pinterest_title: analysisResult.pinterest.title,
      pinterest_description: analysisResult.pinterest.description,
      pinterest_board: analysisResult.pinterest.board,
      pinterest_alt_text: analysisResult.pinterest.alt_text,
      confidence: analysisResult.analysis.confidence,
      needs_human_check: analysisResult.needs_human_check,
      status: "draft",
      error_message: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("*")
    .single();

  if (updateError || !updated) {
    return NextResponse.json(
      {
        error: `Failed to save regenerated caption: ${updateError?.message ?? "Unknown error."}`,
      },
      { status: 500 }
    );
  }

  const postWithSignedUrl = await attachSignedUrl(
    supabase,
    updated as PostRecord
  );

  return NextResponse.json({ post: postWithSignedUrl });
}
