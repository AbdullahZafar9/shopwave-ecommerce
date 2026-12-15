"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronDown,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ShoppingCart,
  Star,
  Store,
  Users,
  Waves,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Avatar } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  section: "Overview" | "Catalogue" | "Sales" | "People";
  badge?: number;
};

const PAGE_TITLES: Record<string, string> = {
  admin: "Dashboard",
  products: "Products",
  orders: "Orders",
  customers: "Customers",
  reviews: "Reviews",
};

export function AdminShell({
  user,
  pendingOrders,
  pendingReviews,
  children,
}: {
  user: { name: string; email: string };
  pendingOrders: number;
  pendingReviews: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const nav: NavItem[] = [
    { href: "/admin", label: "Dashboard", icon: LayoutDashboard, section: "Overview" },
    { href: "/admin/products", label: "Products", icon: Package, section: "Catalogue" },
    {
      href: "/admin/orders",
      label: "Orders",
      icon: ShoppingCart,
      section: "Sales",
      badge: pendingOrders,
    },
    { href: "/admin/customers", label: "Customers", icon: Users, section: "People" },
    {
      href: "/admin/reviews",
      label: "Reviews",
      icon: Star,
      section: "People",
      badge: pendingReviews,
    },
  ];

  const segments = pathname.split("/").filter(Boolean);
  const pageTitle = PAGE_TITLES[segments[1] ?? "admin"] ?? "Admin";

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    toast.success("Signed out.");
    router.push("/login");
    router.refresh();
  }

  const sidebar = (
    <div className="flex h-full flex-col bg-slate-950">
      <div className="flex h-16 items-center justify-between border-b border-white/5 px-5">
        <Link href="/admin" className="flex items-center gap-2.5" onClick={() => setMobileOpen(false)}>
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-violet-600 text-white">
            <Waves className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold tracking-tight text-white">ShopWave</p>
            <p className="text-[9px] font-medium uppercase tracking-[0.22em] text-violet-300/80">
              Admin console
            </p>
          </div>
        </Link>
        <button
          type="button"
          className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-5">
        {(["Overview", "Catalogue", "Sales", "People"] as const).map((section) => {
          const items = nav.filter((item) => item.section === section);
          return (
            <div key={section}>
              <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                {section}
              </p>
              <ul className="space-y-0.5">
                {items.map((item) => {
                  const active =
                    item.href === "/admin"
                      ? pathname === "/admin"
                      : pathname === item.href || pathname.startsWith(`${item.href}/`);

                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className={cn(
                          "group flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors",
                          active
                            ? "bg-violet-600 text-white shadow-sm"
                            : "text-slate-400 hover:bg-white/[0.06] hover:text-white",
                        )}
                      >
                        <item.icon
                          className={cn(
                            "h-4 w-4",
                            active ? "text-white" : "text-slate-500 group-hover:text-violet-300",
                          )}
                        />
                        <span className="flex-1">{item.label}</span>
                        {item.badge ? (
                          <span
                            className={cn(
                              "rounded-full px-1.5 py-0.5 text-[9px] font-bold",
                              active
                                ? "bg-white/20 text-white"
                                : "bg-violet-500/15 text-violet-300",
                            )}
                          >
                            {item.badge}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="space-y-2 border-t border-white/5 p-3">
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-white"
        >
          <Store className="h-4 w-4 text-slate-500" />
          <span className="flex-1">View storefront</span>
          <ExternalLink className="h-3 w-3" />
        </Link>

        <div className="rounded-xl border border-white/5 bg-white/[0.03] p-3">
          <div className="flex items-center gap-2.5">
            <Avatar name={user.name} className="h-8 w-8" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">{user.name}</p>
              <p className="truncate text-[10px] text-slate-500">{user.email}</p>
            </div>
          </div>
          <div className="mt-2.5 flex items-center justify-between">
            <span className="rounded-full border border-violet-400/30 bg-violet-400/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-violet-300">
              Admin
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 transition-colors hover:text-rose-400"
            >
              <LogOut className="h-3 w-3" /> Sign out
            </button>
          </div>
        </div>
        <p className="mt-2 px-2 text-[9px] uppercase tracking-wider text-slate-600">
          ShopWave v1.0 · Demo workspace
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{sidebar}</aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          />
          <aside className="absolute inset-y-0 left-0 w-72 shadow-2xl">{sidebar}</aside>
        </div>
      ) : null}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-slate-400">
                ShopWave / Admin / {segments[1] ?? "dashboard"}
              </p>
              <h2 className="text-sm font-semibold text-slate-900">{pageTitle}</h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700 sm:inline-flex">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
              Store online
            </span>

            <Link
              href="/"
              className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] font-medium text-slate-600 transition-colors hover:bg-slate-50 sm:inline-flex"
            >
              <Store className="h-3.5 w-3.5" /> Storefront
            </Link>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white py-1 pl-1 pr-2 transition-colors hover:bg-slate-50"
                >
                  <Avatar name={user.name} className="h-7 w-7" />
                  <span className="hidden text-left sm:block">
                    <span className="block max-w-32 truncate text-xs font-semibold text-slate-800">
                      {user.name}
                    </span>
                    <span className="block text-[9px] uppercase tracking-wide text-slate-400">
                      Admin
                    </span>
                  </span>
                  <ChevronDown className="h-3 w-3 text-slate-400" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>Signed in as</DropdownMenuLabel>
                <div className="px-2 pb-2">
                  <p className="truncate text-sm font-medium text-slate-900">{user.name}</p>
                  <p className="truncate text-xs text-slate-500">{user.email}</p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/">
                    <Store className="h-4 w-4" /> View storefront
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={handleLogout}
                  className="text-rose-600 focus:bg-rose-50 focus:text-rose-700"
                >
                  <LogOut className="h-4 w-4" /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
