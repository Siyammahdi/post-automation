import { Suspense } from "react";
import {
  PostDetailClient,
  PostDetailSkeleton,
} from "@/components/post-detail-client";

export default function PostDetailPage() {
  return (
    <Suspense fallback={<PostDetailSkeleton />}>
      <PostDetailClient />
    </Suspense>
  );
}
