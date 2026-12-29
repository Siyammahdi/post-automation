import { NextResponse } from "next/server";
import { getPrimaryDescriptionFromBlocks } from "@/lib/fixed-blocks";
import {
  postIdSchema,
  postPatchSchema,
  type PostRecord,
} from "@/lib/schemas";
import { attachSignedUrl, DESIGNS_BUCKET, getSupabaseAdmin } from "@/lib/supabase";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  if (!postIdSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid post ID." }, { status: 400 });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("posts")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: `Failed to fetch post: ${error.message}` },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }

    const postWithSignedUrl = await attachSignedUrl(
      supabase,
      data as PostRecord
    );

    return NextResponse.json({ post: postWithSignedUrl });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch post.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  if (!postIdSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid post ID." }, { status: 400 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = postPatchSchema.safeParse(rawBody);
  if (!parsed.success) {
    const message = parsed.error.issues
      .map((issue) => issue.message)
      .join(" ");
    return NextResponse.json(
      { error: message || "Invalid update payload." },
      { status: 400 }
    );
  }

  try {
    const supabase = getSupabaseAdmin();
    const updatePayload: Record<string, unknown> = {
      ...parsed.data,
      updated_at: new Date().toISOString(),
    };

    // Keep dribbble_description aligned with the first enabled editable text block.
    if (parsed.data.blocks && parsed.data.dribbble_description === undefined) {
      const syncedDesc = getPrimaryDescriptionFromBlocks(
        parsed.data.blocks,
        ""
      );
      if (syncedDesc) {
        updatePayload.dribbble_description = syncedDesc;
      }
    }

    const { data, error } = await supabase
      .from("posts")
      .update(updatePayload)
      .eq("id", id)
      .select("*")
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: `Failed to update post: ${error.message}` },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }

    const postWithSignedUrl = await attachSignedUrl(
      supabase,
      data as PostRecord
    );

    return NextResponse.json({ post: postWithSignedUrl });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to update post.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  if (!postIdSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid post ID." }, { status: 400 });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data: existing, error: fetchError } = await supabase
      .from("posts")
      .select("id, image_path, assets")
      .eq("id", id)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json(
        { error: `Failed to load post for deletion: ${fetchError.message}` },
        { status: 500 }
      );
    }

    if (!existing) {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }

    const storagePaths = new Set<string>();
    if (typeof existing.image_path === "string" && existing.image_path.trim()) {
      storagePaths.add(existing.image_path.trim());
    }
    if (Array.isArray(existing.assets)) {
      for (const asset of existing.assets) {
        if (
          asset &&
          typeof asset === "object" &&
          typeof (asset as { path?: unknown }).path === "string"
        ) {
          const p = ((asset as { path: string }).path || "").trim();
          if (p) storagePaths.add(p);
        }
      }
    }

    const { error: deleteError } = await supabase
      .from("posts")
      .delete()
      .eq("id", id);

    if (deleteError) {
      return NextResponse.json(
        { error: `Failed to delete draft: ${deleteError.message}` },
        { status: 500 }
      );
    }

    // Best-effort cleanup of uploaded assets in the private designs bucket.
    if (storagePaths.size > 0) {
      await supabase.storage
        .from(DESIGNS_BUCKET)
        .remove(Array.from(storagePaths))
        .catch(() => {
          // Row is already deleted; ignore storage cleanup failures.
        });
    }

    return NextResponse.json({ deleted: true, id });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to delete draft.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
