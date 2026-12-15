import { redirect } from "next/navigation";
import Link from "next/link";
import {
  ArrowUpRight,
  CreditCard,
  Heart,
  PackageCheck,
  Star,
  Waves,
} from "lucide-react";

import { getCurrentUser, getSession } from "@/lib/auth";
import { LoginForm } from "./login-form";

export const metadata = {
  title: "Sign in",
};

const HIGHLIGHTS = [
  { icon: CreditCard, label: "Sandbox payments", value: "Card, JazzCash or cash on delivery" },
  { icon: PackageCheck, label: "Order tracking", value: "Live status from pack to doorstep" },
  { icon: Heart, label: "Wishlists", value: "Save now, buy when the time is right" },
  { icon: Star, label: "Verified reviews", value: "Only delivered buyers can review" },
];

export default async function LoginPage({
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
    <main className="grid min-h-screen bg-slate-950 lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden border-r border-white/5 lg:flex lg:flex-col lg:justify-between">
        <div
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, rgba(139,92,246,0.35), transparent 45%), radial-gradient(circle at 80% 75%, rgba(14,165,233,0.18), transparent 42%)",
          }}
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,0.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.6) 1px, transparent 1px)",
            backgroundSize: "42px 42px",
          }}
        />

        <div className="relative z-10 p-12">
          <Link href="/" className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-violet-600 text-white shadow-lg shadow-violet-600/30">
              <Waves className="h-6 w-6" />
            </span>
            <div>
              <p className="text-xl font-semibold tracking-tight text-white">ShopWave</p>
              <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-violet-300">
                Everyday, elevated
              </p>
            </div>
          </Link>

          <div className="mt-20 max-w-lg">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-slate-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Devloria internship · Project 7
            </p>
            <h1 className="mt-6 text-4xl font-semibold leading-[1.12] tracking-tight text-white">
              Considered essentials,
              <span className="text-violet-400"> one secure checkout.</span>
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-400">
              Browse the catalogue, save what you love and pay the way you prefer.
              Every order is tracked from the moment it is packed.
            </p>
          </div>

          <div className="mt-12 grid max-w-lg grid-cols-2 gap-3">
            {HIGHLIGHTS.map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-sm"
              >
                <item.icon className="h-4 w-4 text-violet-400" />
                <p className="mt-3 text-xs font-semibold text-white">{item.label}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{item.value}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-white/5 px-12 py-6 text-[11px] text-slate-500">
          <span>© {new Date().getFullYear()} ShopWave. Devloria internship project.</span>
          <Link href="/" className="inline-flex items-center gap-1 text-slate-400 hover:text-white">
            Visit store <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
      </section>

      <section className="flex items-center justify-center bg-slate-50 px-5 py-12 sm:px-10">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-slate-900 text-violet-400">
              <Waves className="h-5 w-5" />
            </span>
            <div>
              <p className="text-lg font-semibold tracking-tight text-slate-950">ShopWave</p>
              <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-slate-500">
                Everyday, elevated
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/50 sm:p-8">
            <div className="mb-6">
              <h2 className="text-2xl font-semibold tracking-tight text-slate-950">
                Welcome back
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Sign in to track orders, save favourites and check out faster.
              </p>
            </div>

            <LoginForm next={safeNext} />
          </div>

          <p className="mt-6 text-center text-xs text-slate-500">
            ShopWave v1.0 · Session secured with httpOnly JWT cookies
          </p>
        </div>
      </section>
    </main>
  );
}
