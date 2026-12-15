import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ShieldCheck, Sparkles, Waves } from "lucide-react";

import { getCurrentUser, getSession } from "@/lib/auth";
import { RegisterForm } from "./register-form";

export const metadata = {
  title: "Create account",
};

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const safeNext =
    next && next.startsWith("/") && !next.startsWith("//") ? next : null;

  const session = await getSession();
  if (session) {
    const user = await getCurrentUser();
    if (user) redirect(safeNext ?? (user.role === "ADMIN" ? "/admin" : "/"));
    redirect("/api/auth/logout");
  }

  return (
    <main className="grid min-h-screen bg-slate-50 lg:grid-cols-[1fr_1.05fr]">
      <section className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-md">
          <Link
            href="/"
            className="mb-8 inline-flex items-center gap-2 text-xs font-medium text-slate-500 hover:text-violet-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to the store
          </Link>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/50 sm:p-8">
            <div className="mb-6">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-600 text-white">
                <Waves className="h-5 w-5" />
              </span>
              <h1 className="mt-4 text-2xl font-semibold tracking-tight text-slate-950">
                Create your account
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Faster checkout, saved addresses, wishlists and verified reviews.
              </p>
            </div>

            <RegisterForm next={safeNext} />
          </div>
        </div>
      </section>

      <section className="relative hidden overflow-hidden bg-slate-950 lg:flex lg:items-center lg:justify-center">
        <div
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            backgroundImage:
              "radial-gradient(circle at 70% 25%, rgba(139,92,246,0.4), transparent 45%), radial-gradient(circle at 20% 80%, rgba(14,165,233,0.2), transparent 40%)",
          }}
        />
        <div className="relative z-10 max-w-md px-12">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-medium text-slate-300">
            <Sparkles className="h-3.5 w-3.5 text-violet-300" /> Members get more
          </span>
          <h2 className="mt-6 text-4xl font-semibold leading-tight tracking-tight text-white">
            A calmer way to shop everyday essentials.
          </h2>
          <ul className="mt-8 space-y-4 text-sm text-slate-300">
            {[
              "One-tap reordering from your order history",
              "Save addresses and pay with card or JazzCash",
              "Wishlist that survives across devices",
              "Verified-buyer reviews you can trust",
            ].map((item) => (
              <li key={item} className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
}
