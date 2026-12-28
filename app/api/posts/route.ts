import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import {
  buildDefaultBlocks,
  mergeDribbbleTags,
  type PostAsset,
} from "@/lib/fixed-blocks";
import { analyzeDesignImage } from "@/lib/gemini";
import type { PostRecord } from "@/lib/schemas";
import {
  attachSignedUrls,
  DESIGNS_BUCKET,
  getSupabaseAdmin,
} from "@/lib/supabase";

const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_VIDEO_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

const ALLOWED_MEDIA_TYPES: Record<
  string,
  { ext: string; kind: "image" | "video" }
> = {
  "image/png": { ext: "png", kind: "image" },
  "image/jpeg": { ext: "jpg", kind: "image" },
  "image/webp": { ext: "webp", kind: "image" },
  "image/gif": { ext: "gif", kind: "image" },
  "video/mp4": { ext: "mp4", kind: "video" },
  "video/webm": { ext: "webm", kind: "video" },
  "video/quicktime": { ext: "mov", kind: "video" },
};

export async function GET() {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("posts")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json(
        { error: `Failed to fetch posts: ${error.message}` },
        { status: 500 }
      );
    }

    const postsWithSignedUrls = await attachSignedUrls(
      supabase,
      (data ?? []) as PostRecord[]
    );

    return NextResponse.json({ posts: postsWithSignedUrls });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch posts.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid multipart form data." },
      { status: 400 }
    );
  }

  // Support multi-file `files` field as well as legacy single `file` field.
  const multiFiles = formData
    .getAll("files")
    .filter((entry): entry is File => entry instanceof File);
  const singleFile = formData.get("file");
  const rawFiles =
    multiFiles.length > 0
      ? multiFiles
      : singleFile instanceof File
        ? [singleFile]
        : [];

  if (rawFiles.length === 0) {
    return NextResponse.json(
      { error: "Please attach at least one design image." },
      { status: 400 }
    );
  }

  const parsedFiles: {
    file: File;
    ext: string;
    kind: "image" | "video";
  }[] = [];

  for (const file of rawFiles) {
    const meta = ALLOWED_MEDIA_TYPES[file.type];
    if (!meta) {
      return NextResponse.json(
        {
          error: `Unsupported file type "${file.type || file.name}". Upload PNG, JPG, WEBP, GIF, MP4, WEBM, or MOV files.`,
        },
        { status: 400 }
      );
    }
    if (file.size === 0) {
      return NextResponse.json(
        { error: `File "${file.name}" is empty.` },
        { status: 400 }
      );
    }
    const maxBytes =
      meta.kind === "video" ? MAX_VIDEO_SIZE_BYTES : MAX_IMAGE_SIZE_BYTES;
    if (file.size > maxBytes) {
      return NextResponse.json(
        {
          error: `File "${file.name}" exceeds the ${
            meta.kind === "video" ? "50 MB video" : "10 MB image"
          } limit.`,
        },
        { status: 400 }
      );
    }
    parsedFiles.push({ file, ext: meta.ext, kind: meta.kind });
  }

  // Require at least one image so Gemini vision can analyze the design.
  const firstImageIndex = parsedFiles.findIndex((item) => item.kind === "image");
  if (firstImageIndex === -1) {
    return NextResponse.json(
      {
        error:
          "Please include at least one image (PNG, JPG, WEBP, or GIF) for AI caption generation.",
      },
      { status: 400 }
    );
  }

  const requestedCoverRaw = formData.get("coverIndex");
  const requestedCoverIndex =
    typeof requestedCoverRaw === "string"
      ? Number.parseInt(requestedCoverRaw, 10)
      : Number.NaN;

  const coverIndex =
    Number.isInteger(requestedCoverIndex) &&
    requestedCoverIndex >= 0 &&
    requestedCoverIndex < parsedFiles.length &&
    parsedFiles[requestedCoverIndex].kind === "image"
      ? requestedCoverIndex
      : firstImageIndex;

  let supabase: ReturnType<typeof getSupabaseAdmin>;
  try {
    supabase = getSupabaseAdmin();
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Supabase configuration error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }

  const uploadedPaths: string[] = [];
  const assets: PostAsset[] = [];
  let coverBuffer: Buffer | null = null;
  let coverMimeType = "image/png";

  try {
    for (let i = 0; i < parsedFiles.length; i++) {
      const { file, ext, kind } = parsedFiles[i];
      const buffer = Buffer.from(await file.arrayBuffer());
      const path = `${Date.now()}-${i}-${randomUUID()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from(DESIGNS_BUCKET)
        .upload(path, buffer, {
          contentType: file.type,
          upsert: false,
        });

      if (uploadError) {
        throw new Error(
          `Failed to upload "${file.name}": ${uploadError.message}`
        );
      }

      uploadedPaths.push(path);

      const { data: publicUrlData } = supabase.storage
        .from(DESIGNS_BUCKET)
        .getPublicUrl(path);

      const isCover = i === coverIndex;
      if (isCover) {
        coverBuffer = buffer;
        coverMimeType = file.type;
      }

      assets.push({
        id: `asset-${randomUUID()}`,
        kind,
        path,
        url: publicUrlData.publicUrl,
        mime_type: file.type,
        name: file.name || `${kind}-${i + 1}.${ext}`,
        is_cover: isCover,
      });
    }
  } catch (error) {
    if (uploadedPaths.length > 0) {
      await supabase.storage
        .from(DESIGNS_BUCKET)
        .remove(uploadedPaths)
        .catch(() => {});
    }
    const message =
      error instanceof Error ? error.message : "Failed to upload assets.";
    return NextResponse.json({ error: message }, { status: 500 });
  }

  let analysisResult;
  try {
    if (!coverBuffer) {
      throw new Error("Could not locate cover image for analysis.");
    }
    analysisResult = await analyzeDesignImage(coverBuffer, coverMimeType);
  } catch (error) {
    await supabase.storage
      .from(DESIGNS_BUCKET)
      .remove(uploadedPaths)
      .catch(() => {});
    const message =
      error instanceof Error ? error.message : "Failed to analyze design image.";
    return NextResponse.json({ error: message }, { status: 502 });
  }

  const coverAsset = assets[coverIndex];
  const mergedTags = mergeDribbbleTags(analysisResult.dribbble.tags);
  const blocks = buildDefaultBlocks(
    assets,
    analysisResult.dribbble.description
  );

  const { data: inserted, error: insertError } = await supabase
    .from("posts")
    .insert({
      image_url: coverAsset.url,
      image_path: coverAsset.path,
      assets,
      blocks,
      analysis: analysisResult.analysis,
      dribbble_title: analysisResult.dribbble.title,
      dribbble_description: analysisResult.dribbble.description,
      dribbble_tags: mergedTags,
      pinterest_title: analysisResult.pinterest.title,
      pinterest_description: analysisResult.pinterest.description,
      pinterest_board: analysisResult.pinterest.board,
      pinterest_alt_text: analysisResult.pinterest.alt_text,
      confidence: analysisResult.analysis.confidence,
      needs_human_check: analysisResult.needs_human_check,
      status: "draft",
    })
    .select("id")
    .single();

  if (insertError || !inserted) {
    await supabase.storage
      .from(DESIGNS_BUCKET)
      .remove(uploadedPaths)
      .catch(() => {});
    return NextResponse.json(
      {
        error: `Failed to save post: ${insertError?.message ?? "Unknown error."}`,
      },
      { status: 500 }
    );
  }

  return NextResponse.json({ id: inserted.id }, { status: 201 });
}
