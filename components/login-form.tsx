"use client";

import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { sanitizeNextPath } from "@/lib/auth";

interface LoginFormProps {
  configured: boolean;
}

export function LoginForm({ configured }: LoginFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeNextPath(searchParams.get("next"));

  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!configured || submitting) return;

    setError(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        setError(data.error || "Incorrect password.");
        setSubmitting(false);
        return;
      }

      router.replace(nextPath);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-6rem)] max-w-sm flex-col justify-center py-8">
      <div className="rounded-3xl border border-border bg-surface p-7 shadow-[0_12px_32px_rgb(13_12_34/0.06)] sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <Image
            src="/avatar.svg"
            alt=""
            width={44}
            height={44}
            priority
            className="h-11 w-11 rounded-full ring-1 ring-border"
          />
          <h1 className="mt-4 text-xl font-bold tracking-[-0.025em] text-foreground">
            Techwitpro Design Publisher
          </h1>
          <p className="mt-1 text-sm text-muted">
            Enter the workspace password to continue.
          </p>
        </div>

        {!configured ? (
          <div className="rounded-2xl border border-[#f8c4d1] bg-[#fff1f4] px-4 py-3 text-xs leading-relaxed text-[#a51c48]">
            <strong className="font-semibold">SITE_PASSWORD</strong> is not set
            yet. Add it to <code className="font-mono">.env.local</code> (and
            your hosting env vars), then restart the server.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="workspace-password"
                className="block text-xs font-semibold text-foreground"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="workspace-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  autoFocus
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  disabled={submitting}
                  placeholder="Enter password"
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 pr-16 text-sm text-foreground outline-none transition focus:border-[#ea4c89] focus:bg-surface focus:ring-2 focus:ring-[#ea4c89]/20 disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full px-2 py-1 text-xs font-medium text-muted transition hover:text-foreground"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-[#f8c4d1] bg-[#fff1f4] px-3 py-2 text-xs font-medium text-[#a51c48]"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || password.length === 0}
              className="flex h-11 w-full items-center justify-center rounded-full bg-foreground text-sm font-semibold text-surface transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ea4c89] disabled:opacity-50"
            >
              {submitting ? "Unlocking…" : "Unlock"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
