import { Star } from "lucide-react";

import { cn } from "@/lib/utils";

type StarRatingProps = {
  rating: number;
  count?: number;
  size?: "sm" | "md" | "lg";
  showValue?: boolean;
  className?: string;
};

const SIZES = {
  sm: "h-3 w-3",
  md: "h-4 w-4",
  lg: "h-5 w-5",
} as const;

export function StarRating({
  rating,
  count,
  size = "md",
  showValue = false,
  className,
}: StarRatingProps) {
  const rounded = Math.round(rating * 2) / 2;

  return (
    <div className={cn("flex items-center gap-1.5", className)}>
      <div className="flex items-center gap-0.5" aria-label={`Rated ${rating} out of 5`}>
        {Array.from({ length: 5 }).map((_, index) => {
          const position = index + 1;
          const filled = rounded >= position;
          const half = !filled && rounded >= position - 0.5;

          return (
            <span key={position} className="relative">
              <Star className={cn(SIZES[size], "text-slate-300")} strokeWidth={1.75} />
              {(filled || half) && (
                <span
                  className="absolute inset-0 overflow-hidden"
                  style={{ width: filled ? "100%" : "50%" }}
                >
                  <Star
                    className={cn(SIZES[size], "fill-amber-400 text-amber-400")}
                    strokeWidth={1.75}
                  />
                </span>
              )}
            </span>
          );
        })}
      </div>
      {showValue ? (
        <span className="text-xs font-medium text-slate-600">
          {rating > 0 ? rating.toFixed(1) : "New"}
          {typeof count === "number" ? (
            <span className="ml-1 font-normal text-slate-400">({count})</span>
          ) : null}
        </span>
      ) : null}
    </div>
  );
}
