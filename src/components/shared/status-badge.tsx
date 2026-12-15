import { Badge } from "@/components/ui/badge";
import {
  ORDER_STATUS_META,
  PAYMENT_STATUS_META,
  REVIEW_STATUS_META,
  ROLE_META,
} from "@/lib/format";

const MAPS = {
  order: ORDER_STATUS_META,
  payment: PAYMENT_STATUS_META,
  review: REVIEW_STATUS_META,
  role: ROLE_META,
} as const;

type Kind = keyof typeof MAPS;

export function StatusBadge({
  kind,
  value,
  className,
}: {
  kind: Kind;
  value: string;
  className?: string;
}) {
  const meta = MAPS[kind][value] ?? { label: value, className: "" };

  return (
    <Badge className={`border ${meta.className} ${className ?? ""}`}>{meta.label}</Badge>
  );
}
