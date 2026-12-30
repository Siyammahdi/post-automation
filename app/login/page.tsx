import { connection } from "next/server";
import { Suspense } from "react";
import { LoginForm } from "@/components/login-form";
import { getConfiguredPassword } from "@/lib/auth";

async function LoginFormGate() {
  await connection();
  const configured = Boolean(getConfiguredPassword());
  return <LoginForm configured={configured} />;
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex min-h-[calc(100dvh-6rem)] max-w-sm items-center justify-center">
          <p className="text-sm text-muted">Loading…</p>
        </div>
      }
    >
      <LoginFormGate />
    </Suspense>
  );
}
