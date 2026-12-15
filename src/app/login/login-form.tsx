"use client";

import { useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, Loader2, LogIn, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const DEMO_ACCOUNTS = [
  {
    label: "Admin",
    email: "admin@shopwave.pk",
    password: "Admin@123",
    note: "Catalogue, orders & reviews",
  },
  {
    label: "Customer",
    email: "customer@shopwave.pk",
    password: "Customer@123",
    note: "Orders, wishlist & reviews",
  },
];

export function LoginForm({ next }: { next: string | null }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const payload = (await response.json()) as {
        error?: string;
        data?: { name: string; role: string };
      };

      if (!response.ok) {
        setError(payload.error ?? "Unable to sign in. Please try again.");
        return;
      }

      toast.success(`Welcome back, ${payload.data?.name?.split(" ")[0] ?? "there"}!`);
      const destination =
        next ?? (payload.data?.role === "ADMIN" ? "/admin" : "/");
      window.location.assign(destination);
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(account: (typeof DEMO_ACCOUNTS)[number]) {
    setEmail(account.email);
    setPassword(account.password);
    setError(null);
  }

  return (
    <div className="space-y-5">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">Email address</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <span className="text-[10px] text-slate-400">Demo: any seeded password</span>
          </div>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="pr-10"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {error ? (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        ) : null}

        <Button type="submit" size="lg" className="w-full bg-violet-600 hover:bg-violet-700" disabled={loading}>
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Signing in…
            </>
          ) : (
            <>
              <LogIn className="h-4 w-4" /> Sign in
            </>
          )}
        </Button>
      </form>

      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-slate-200" />
        </div>
        <div className="relative flex justify-center">
          <span className="bg-white px-3 text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Demo accounts
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {DEMO_ACCOUNTS.map((account) => (
          <button
            key={account.label}
            type="button"
            onClick={() => fillDemo(account)}
            className="group rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-left transition-colors hover:border-violet-300 hover:bg-violet-50"
          >
            <ShieldCheck className="h-4 w-4 text-slate-400 transition-colors group-hover:text-violet-600" />
            <span className="mt-2 block text-xs font-semibold text-slate-800">
              {account.label}
            </span>
            <span className="mt-0.5 block text-[10px] leading-relaxed text-slate-500">
              {account.note}
            </span>
            <span className="mt-1 block text-[9px] font-medium uppercase tracking-wide text-violet-600">
              tap to autofill
            </span>
          </button>
        ))}
      </div>

      <p className="text-center text-xs text-slate-500">
        New here?{" "}
        <Link
          href={next ? `/register?next=${encodeURIComponent(next)}` : "/register"}
          className="font-semibold text-violet-700 hover:underline"
        >
          Create an account
        </Link>
      </p>
    </div>
  );
}
