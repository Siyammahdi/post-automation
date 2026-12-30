import Link from "next/link";
import { RecentShotsStrip } from "@/components/recent-shots-strip";

const STEPS = [
  {
    num: "01",
    title: "Generate copy",
    detail: "Dribbble story, bold keywords, tags, and Pinterest SEO.",
  },
  {
    num: "02",
    title: "Arrange blocks",
    detail: "Images sit between Greeting, Work Inquiries, and Profiles.",
  },
  {
    num: "03",
    title: "Fill & publish",
    detail: "Extension fills the form. You review and click Publish.",
  },
] as const;

export default function Home() {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-12 py-6 sm:gap-16 sm:py-14">
      {/* Hero: restraint, dual-voice typography, one focal action card */}
      <section className="flex flex-col gap-8">
        <div className="flex ">
          <h1 className="studio-rise text-[2.75rem] w-2/3 leading-[1.04] font-bold tracking-[-0.04em] text-foreground sm:text-[3.75rem]">
            Drop your shot.
            <span className="mt-1 block font-medium text-muted/75">
              I&apos;ll handle the{" "}
              <span className="font-serif text-[1.12em] font-normal italic tracking-[-0.01em] text-accent-strong">
                rest.
              </span>
            </span>
          </h1>

          {/* Single signature midnight-ink launch card */}
          <Link
            href="/upload"
            className="studio-rise studio-rise-d1 group flex items-center justify-between gap-6 rounded-[1.75rem] bg-foreground px-7 py-7 text-surface transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_18px_40px_rgb(13_12_34/0.16)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ea4c89] sm:px-9 sm:py-8"
          >
            <div className="max-w-lg space-y-1.5">
              <p className="text-xl font-semibold tracking-[-0.02em] text-surface sm:text-2xl">
                Upload new shot
              </p>
              <p className="text-sm leading-relaxed text-white/65 sm:text-[15px]">
                Drop images or videos to generate structured Dribbble blocks and
                Pinterest copy.
              </p>
            </div>

            <span
              aria-hidden="true"
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-surface text-foreground transition duration-200 group-hover:scale-105 group-hover:bg-accent group-hover:text-white sm:h-16 sm:w-16"
            >
              <svg
                className="h-5 w-5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 sm:h-6 sm:w-6"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4.5 19.5l15-15m0 0H8.25m11.25 0v11.25"
                />
              </svg>
            </span>
          </Link>
        </div>
        {/* Quiet secondary links */}
        <nav
          aria-label="Quick links"
          className="studio-rise studio-rise-d2 flex flex-wrap items-center gap-6 text-sm font-medium text-muted"
        >
          <Link
            href="/queue"
            className="text-foreground underline decoration-border-strong underline-offset-4 transition hover:decoration-accent"
          >
            Shots queue
          </Link>
          <a
            href="https://dribbble.com/uploads/new"
            target="_blank"
            rel="noreferrer"
            className="transition hover:text-foreground"
          >
            Dribbble upload &#8599;
          </a>
          <a
            href="https://www.pinterest.com/pin-creation-tool/"
            target="_blank"
            rel="noreferrer"
            className="transition hover:text-foreground"
          >
            Pinterest create &#8599;
          </a>
        </nav>
      </section>

      {/* Bottom: real drafts + concise 3-step workflow */}
      <section className="studio-rise studio-rise-d3 grid gap-10 border-t border-border pt-10 md:grid-cols-12 md:gap-12">
        <div className="md:col-span-7">
          <RecentShotsStrip />
        </div>

        <div className="space-y-3 md:col-span-5">
          <h2 className="text-[15px] font-bold tracking-[-0.015em] text-foreground">
            How it runs
          </h2>

          <ol className="divide-y divide-border">
            {STEPS.map((step) => (
              <li
                key={step.num}
                className="flex items-start gap-4 py-3.5 first:pt-1"
              >
                <span className="mt-0.5 font-mono text-xs font-medium text-accent-strong">
                  {step.num}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold tracking-[-0.01em] text-foreground">
                    {step.title}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted">
                    {step.detail}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}
