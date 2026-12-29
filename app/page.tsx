import Link from "next/link";

export default function Home() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-10 py-6 sm:py-14">
      {/* Minimal Focused Header */}
      <section className="space-y-4">
        <h1 className="text-4xl font-extrabold tracking-[-0.035em] text-foreground sm:text-5xl">
          Techwitpro Design Publisher
        </h1>
        <p className="max-w-xl text-base leading-relaxed text-muted">
          Upload design shots, generate Dribbble &amp; Pinterest copy, and
          prepare approved drafts for publishing.
        </p>
      </section>

      {/* Two Primary Workspaces */}
      <section aria-label="Workspaces" className="grid gap-5 sm:grid-cols-2">
        <Link href="/upload" className="group block">
          <article className="flex h-full flex-col rounded-3xl border border-border bg-surface p-7 transition duration-200 group-hover:-translate-y-0.5 group-hover:border-border-strong group-hover:shadow-[0_12px_28px_rgb(13_12_34/0.06)]">
            <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-soft text-accent-strong">
              <svg
                aria-hidden="true"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.8}
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 16.5V9.75m0 0l3 3m-3-3l-3 3M6.75 19.5a4.5 4.5 0 01-1.41-8.775 5.25 5.25 0 0110.233-2.33 3 3 0 013.758 3.848A3.752 3.752 0 0118 19.5H6.75z"
                />
              </svg>
            </div>

            <h2 className="text-lg font-bold tracking-[-0.02em] text-foreground">
              Upload Shot
            </h2>
            <p className="mt-1.5 flex-1 text-sm leading-relaxed text-muted">
              Drop images or videos and pick a cover to generate a draft.
            </p>

            <span className="mt-6 inline-flex w-fit items-center gap-1.5 rounded-full bg-foreground px-5 py-2 text-xs font-semibold text-surface transition group-hover:opacity-90">
              Open Uploader
              <span aria-hidden="true">&rarr;</span>
            </span>
          </article>
        </Link>

        <Link href="/queue" className="group block">
          <article className="flex h-full flex-col rounded-3xl border border-border bg-surface p-7 transition duration-200 group-hover:-translate-y-0.5 group-hover:border-border-strong group-hover:shadow-[0_12px_28px_rgb(13_12_34/0.06)]">
            <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-2xl bg-surface-subtle text-foreground">
              <svg
                aria-hidden="true"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.8}
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z"
                />
              </svg>
            </div>

            <h2 className="text-lg font-bold tracking-[-0.02em] text-foreground">
              Shots Queue
            </h2>
            <p className="mt-1.5 flex-1 text-sm leading-relaxed text-muted">
              Review generated shots, edit blocks, and open Dribbble upload.
            </p>

            <span className="mt-6 inline-flex w-fit items-center gap-1.5 rounded-full border border-border bg-surface px-5 py-2 text-xs font-semibold text-foreground transition group-hover:border-border-strong group-hover:bg-surface-subtle">
              Open Queue
              <span aria-hidden="true">&rarr;</span>
            </span>
          </article>
        </Link>
      </section>
    </div>
  );
}
