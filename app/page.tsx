import Link from "next/link";

export default function Home() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-start gap-8 py-8">
      <div className="space-y-3">
        <span className="inline-flex items-center rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 font-mono text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
          Phase 1 · Draft Workflow
        </span>
        <h1 className="text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl dark:text-zinc-50">
          Techwitpro Design Publisher
        </h1>
        <p className="text-base leading-relaxed text-zinc-600 dark:text-zinc-400">
          Upload a single design image to automatically generate Dribbble and
          Pinterest draft copy with Gemini vision, then review generated entries
          in the draft queue.
        </p>
      </div>

      <div className="grid w-full gap-4 sm:grid-cols-2">
        <Link
          href="/upload"
          className="group rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm transition hover:border-zinc-300 hover:shadow dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
        >
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900">
            <svg
              aria-hidden="true"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.75}
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 16.5V9.75m0 0l3 3m-3-3l-3 3M6.75 19.5a4.5 4.5 0 01-1.41-8.775 5.25 5.25 0 0110.233-2.33 3 3 0 013.758 3.848A3.752 3.752 0 0118 19.5H6.75z"
              />
            </svg>
          </div>
          <h2 className="text-base font-semibold text-zinc-900 group-hover:underline dark:text-zinc-50">
            Upload Design
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Drag and drop a design shot. No caption inputs required.
          </p>
        </Link>

        <Link
          href="/queue"
          className="group rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm transition hover:border-zinc-300 hover:shadow dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
        >
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-100 text-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100">
            <svg
              aria-hidden="true"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.75}
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5"
              />
            </svg>
          </div>
          <h2 className="text-base font-semibold text-zinc-900 group-hover:underline dark:text-zinc-50">
            Draft Queue
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            View thumbnails, Dribbble titles, confidence scores, and status.
          </p>
        </Link>
      </div>
    </div>
  );
}
