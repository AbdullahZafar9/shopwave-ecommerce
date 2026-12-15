"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CreditCard, Loader2, Lock, Smartphone, XCircle } from "lucide-react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { TEST_CARDS } from "@/lib/constants";
import { formatCurrency } from "@/lib/format";

type OrderActionsProps = {
  orderId: string;
  orderNumber: string;
  status: string;
  provider: string;
  total: number;
};

export function OrderActions({ orderId, orderNumber, status, provider, total }: OrderActionsProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [card, setCard] = useState({ number: "", expiry: "", cvc: "" });
  const [mobile, setMobile] = useState("");

  const canPay = status === "PENDING_PAYMENT" && provider !== "COD";
  const canCancel = ["PENDING_PAYMENT", "PAID", "PROCESSING"].includes(status);

  function fillCard(testCard: (typeof TEST_CARDS)[number]) {
    setCard({
      number: testCard.number,
      expiry: testCard.expiry,
      cvc: testCard.cvc,
    });
    setError(null);
  }

  async function handlePay(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await fetch(`/api/orders/${orderId}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          provider === "JAZZCASH"
            ? { jazzcashMobile: mobile }
            : { card },
        ),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };

      if (!response.ok) {
        setError(payload.error ?? "Payment could not be completed.");
        return;
      }

      toast.success(`Payment received for ${orderNumber}.`);
      setOpen(false);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCancel() {
    const message =
      provider === "COD" || status === "PENDING_PAYMENT"
        ? "Cancel this order? Reserved stock will be released."
        : "Cancel this order? Because payment has been taken, the sandbox will issue a refund.";
    if (!window.confirm(message)) return;

    setCancelling(true);
    try {
      const response = await fetch(`/api/orders/${orderId}/cancel`, { method: "POST" });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };

      if (!response.ok) {
        toast.error(payload.error ?? "Could not cancel the order.");
        return;
      }

      toast.success("Order cancelled.");
      router.refresh();
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setCancelling(false);
    }
  }

  if (!canPay && !canCancel) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {canPay ? (
        <>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700"
          >
            <CreditCard className="h-3.5 w-3.5" /> Complete payment
          </button>

          <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Complete your payment</DialogTitle>
                <DialogDescription>
                  {orderNumber} · {formatCurrency(total)} via{" "}
                  {provider === "JAZZCASH" ? "JazzCash sandbox" : "Stripe sandbox"}.
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={handlePay} className="space-y-3">
                {provider === "JAZZCASH" ? (
                  <div>
                    <label htmlFor="pay-mobile" className="text-xs font-semibold text-slate-700">
                      JazzCash mobile number
                    </label>
                    <div className="relative mt-1">
                      <Smartphone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="pay-mobile"
                        value={mobile}
                        onChange={(event) => setMobile(event.target.value)}
                        placeholder="0300 1234567"
                        className="h-10 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-sm outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
                        required
                      />
                    </div>
                  </div>
                ) : (
                  <>
                    <div>
                      <label htmlFor="pay-card" className="text-xs font-semibold text-slate-700">
                        Card number
                      </label>
                      <input
                        id="pay-card"
                        value={card.number}
                        onChange={(event) =>
                          setCard((current) => ({
                            ...current,
                            number: event.target.value
                              .replace(/\D/g, "")
                              .slice(0, 19)
                              .replace(/(\d{4})(?=\d)/g, "$1 "),
                          }))
                        }
                        placeholder="4242 4242 4242 4242"
                        className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
                        required
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label htmlFor="pay-expiry" className="text-xs font-semibold text-slate-700">
                          Expiry
                        </label>
                        <input
                          id="pay-expiry"
                          value={card.expiry}
                          onChange={(event) => {
                            const digits = event.target.value.replace(/\D/g, "").slice(0, 4);
                            setCard((current) => ({
                              ...current,
                              expiry:
                                digits.length > 2
                                  ? `${digits.slice(0, 2)}/${digits.slice(2)}`
                                  : digits,
                            }));
                          }}
                          placeholder="MM/YY"
                          className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="pay-cvc" className="text-xs font-semibold text-slate-700">
                          CVC
                        </label>
                        <input
                          id="pay-cvc"
                          value={card.cvc}
                          onChange={(event) =>
                            setCard((current) => ({
                              ...current,
                              cvc: event.target.value.replace(/\D/g, "").slice(0, 4),
                            }))
                          }
                          placeholder="123"
                          className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
                          required
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {TEST_CARDS.map((testCard) => (
                        <button
                          key={testCard.number}
                          type="button"
                          onClick={() => fillCard(testCard)}
                          className="rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1.5 text-[10px] font-medium text-violet-700 hover:border-violet-400"
                        >
                          {testCard.label}: <span className="font-mono">{testCard.number}</span>
                        </button>
                      ))}
                    </div>
                  </>
                )}

                {error ? (
                  <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                    {error}
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-slate-950 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-60"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Lock className="h-4 w-4" />
                  )}
                  Pay {formatCurrency(total)}
                </button>
              </form>
            </DialogContent>
          </Dialog>
        </>
      ) : null}

      {canCancel ? (
        <button
          type="button"
          onClick={handleCancel}
          disabled={cancelling}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-60"
        >
          {cancelling ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <XCircle className="h-3.5 w-3.5" />
          )}
          Cancel order
        </button>
      ) : null}
    </div>
  );
}
