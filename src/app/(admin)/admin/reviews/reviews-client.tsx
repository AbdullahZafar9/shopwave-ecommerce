"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ExternalLink, Loader2, Search, Star, X } from "lucide-react";
import { toast } from "sonner";

import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { formatDate, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

export type AdminReview = {
  id: string;
  rating: number;
  title: string;
  comment: string;
  status: string;
  createdAt: string;
  customer: { name: string; email: string };
  product: { name: string; slug: string };
  orderNumber: string | null;
};

const FILTERS = [
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "ALL", label: "All" },
] as const;

export function ReviewsClient({ reviews }: { reviews: AdminReview[] }) {
  const router = useRouter();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["value"]>("PENDING");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const counts = useMemo(
    () => ({
      PENDING: reviews.filter((review) => review.status === "PENDING").length,
      APPROVED: reviews.filter((review) => review.status === "APPROVED").length,
      REJECTED: reviews.filter((review) => review.status === "REJECTED").length,
      ALL: reviews.length,
    }),
    [reviews],
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return reviews.filter((review) => {
      if (filter !== "ALL" && review.status !== filter) return false;
      if (!term) return true;
      return `${review.product.name} ${review.customer.name} ${review.title} ${review.comment}`
        .toLowerCase()
        .includes(term);
    });
  }, [reviews, filter, search]);

  async function moderate(review: AdminReview, status: "APPROVED" | "REJECTED") {
    setBusyId(review.id);
    try {
      const response = await fetch(`/api/admin/reviews/${review.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };

      if (!response.ok) {
        toast.error(payload.error ?? "Could not moderate the review.");
        return;
      }

      toast.success(
        status === "APPROVED"
          ? "Review approved and product rating recalculated."
          : "Review rejected.",
      );
      router.refresh();
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setBusyId(null);
    }
  }

  const average =
    counts.APPROVED > 0
      ? reviews
          .filter((review) => review.status === "APPROVED")
          .reduce((sum, review) => sum + review.rating, 0) / counts.APPROVED
      : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950">Reviews</h1>
          <p className="mt-1 text-sm text-slate-500">
            {counts.PENDING} awaiting moderation · {counts.APPROVED} live ·{" "}
            {average ? `${average.toFixed(1)}★ average` : "no live ratings yet"}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-700">
          <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
          {formatNumber(reviews.length)} total submissions
        </span>
      </div>

      <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1">
          {FILTERS.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setFilter(item.value)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-colors",
                filter === item.value
                  ? "bg-slate-950 text-white"
                  : "text-slate-500 hover:bg-slate-100",
              )}
            >
              {item.label}
              <span
                className={cn(
                  "ml-1.5 rounded-full px-1.5 py-0.5 text-[9px]",
                  filter === item.value ? "bg-white/20" : "bg-slate-100 text-slate-500",
                )}
              >
                {counts[item.value]}
              </span>
            </button>
          ))}
        </div>
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search product, customer or text…"
            className="h-9 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-sm outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
          />
        </div>
      </div>

      {filtered.length ? (
        <div className="grid gap-3 lg:grid-cols-2">
          {filtered.map((review) => (
            <article
              key={review.id}
              className="flex flex-col rounded-xl border border-slate-200 bg-white p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((value) => (
                        <Star
                          key={value}
                          className={cn(
                            "h-3.5 w-3.5",
                            value <= review.rating
                              ? "fill-amber-400 text-amber-400"
                              : "text-slate-200",
                          )}
                        />
                      ))}
                    </span>
                    <StatusBadge kind="review" value={review.status} />
                  </div>
                  <h2 className="mt-1.5 text-sm font-semibold text-slate-900">{review.title}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{review.comment}</p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-slate-100 pt-3 text-[10px] text-slate-500">
                <span className="font-medium text-slate-700">{review.customer.name}</span>
                <span>·</span>
                <Link
                  href={`/products/${review.product.slug}#reviews`}
                  target="_blank"
                  className="inline-flex items-center gap-0.5 truncate font-medium text-violet-700 hover:underline"
                >
                  {review.product.name} <ExternalLink className="h-2.5 w-2.5" />
                </Link>
                {review.orderNumber ? (
                  <>
                    <span>·</span>
                    <span>Verified purchase {review.orderNumber}</span>
                  </>
                ) : null}
                <span>·</span>
                <span>{formatDate(review.createdAt)}</span>
              </div>

              <div className="mt-3 flex items-center justify-end gap-2">
                {review.status !== "REJECTED" ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => moderate(review, "REJECTED")}
                    disabled={busyId === review.id}
                    className="h-7 border-rose-200 px-2.5 text-[10px] text-rose-600 hover:bg-rose-50"
                  >
                    {busyId === review.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <X className="h-3 w-3" />
                    )}
                    Reject
                  </Button>
                ) : null}
                {review.status !== "APPROVED" ? (
                  <Button
                    size="sm"
                    onClick={() => moderate(review, "APPROVED")}
                    disabled={busyId === review.id}
                    className="h-7 bg-emerald-600 px-2.5 text-[10px] hover:bg-emerald-700"
                  >
                    {busyId === review.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Check className="h-3 w-3" />
                    )}
                    Approve
                  </Button>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <Star className="mx-auto h-6 w-6 text-slate-300" />
          <p className="mt-2 text-sm font-medium text-slate-700">Nothing to moderate</p>
          <p className="mt-1 text-xs text-slate-500">
            {filter === "PENDING"
              ? "Every review has been handled. New submissions appear here automatically."
              : "No reviews match this filter."}
          </p>
        </div>
      )}
    </div>
  );
}
