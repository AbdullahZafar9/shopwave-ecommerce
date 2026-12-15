"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Banknote,
  Check,
  CreditCard,
  Loader2,
  Lock,
  Smartphone,
  Truck,
} from "lucide-react";
import { toast } from "sonner";

import { useCart } from "@/lib/cart";
import {
  FREE_SHIPPING_THRESHOLD,
  PAKISTAN_CITIES,
  SHIPPING_FEE,
  TEST_CARDS,
} from "@/lib/constants";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

type AddressDefaults = {
  fullName: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
};

type Provider = "STRIPE" | "JAZZCASH" | "COD";

const PROVIDERS: Array<{
  value: Provider;
  label: string;
  description: string;
  icon: typeof CreditCard;
}> = [
  {
    value: "STRIPE",
    label: "Card",
    description: "Visa / Mastercard · Stripe sandbox",
    icon: CreditCard,
  },
  {
    value: "JAZZCASH",
    label: "JazzCash",
    description: "Mobile wallet · sandbox",
    icon: Smartphone,
  },
  {
    value: "COD",
    label: "Cash on delivery",
    description: "Pay the courier when it arrives",
    icon: Banknote,
  },
];

function groupCard(value: string) {
  return value
    .replace(/\D/g, "")
    .slice(0, 19)
    .replace(/(\d{4})(?=\d)/g, "$1 ");
}

export function CheckoutForm({
  user,
  defaults,
  savedAddress,
}: {
  user: { name: string; email: string };
  defaults: AddressDefaults;
  savedAddress: boolean;
}) {
  const router = useRouter();
  const { items, subtotal, hydrated, clear } = useCart();

  const [shipping, setShipping] = useState(defaults);
  const [provider, setProvider] = useState<Provider>("STRIPE");
  const [card, setCard] = useState({ number: "", expiry: "", cvc: "", name: defaults.fullName });
  const [jazzcashMobile, setJazzcashMobile] = useState(defaults.phone);
  const [notes, setNotes] = useState("");
  const [saveAddress, setSaveAddress] = useState(!savedAddress);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const shippingFee = useMemo(
    () => (subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE),
    [subtotal],
  );
  const total = subtotal + shippingFee;

  function updateShipping(key: keyof AddressDefaults, value: string) {
    setShipping((current) => ({ ...current, [key]: value }));
  }

  function fillTestCard(testCard: (typeof TEST_CARDS)[number]) {
    setCard((current) => ({
      ...current,
      number: testCard.number,
      expiry: testCard.expiry,
      cvc: testCard.cvc,
    }));
    toast.info(`Filled the ${testCard.label.toLowerCase()} test card.`);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (!items.length) {
      setError("Your bag is empty. Add a product before checking out.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((line) => ({
            productId: line.productId,
            quantity: line.quantity,
          })),
          shipping,
          provider,
          notes: notes || undefined,
          saveAddress,
          card:
            provider === "STRIPE"
              ? { ...card, name: card.name || shipping.fullName }
              : undefined,
          jazzcashMobile: provider === "JAZZCASH" ? jazzcashMobile : undefined,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        data?: { id: string; orderNumber: string };
      };

      if (!response.ok || !payload.data) {
        setError(payload.error ?? "Could not place your order. Please try again.");
        return;
      }

      clear();
      toast.success(`Order ${payload.data.orderNumber} placed.`);
      router.push(`/orders/${payload.data.id}?placed=1`);
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  if (hydrated && !items.length) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <h2 className="text-lg font-semibold text-slate-900">Your bag is empty</h2>
        <p className="mt-1 text-sm text-slate-500">
          Add something to your bag before checking out.
        </p>
        <Link
          href="/products"
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700"
        >
          Browse products <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-8 lg:grid-cols-[1fr_380px]">
      <div className="space-y-6">
        {/* Shipping */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-slate-950 text-[11px] font-bold text-white">
              1
            </span>
            <h2 className="text-sm font-semibold text-slate-900">Delivery details</h2>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="fullName" className="text-xs font-semibold text-slate-700">
                Full name
              </label>
              <input
                id="fullName"
                value={shipping.fullName}
                onChange={(event) => updateShipping("fullName", event.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
                required
                minLength={2}
              />
            </div>

            <div>
              <label htmlFor="phone" className="text-xs font-semibold text-slate-700">
                Phone
              </label>
              <input
                id="phone"
                value={shipping.phone}
                onChange={(event) => updateShipping("phone", event.target.value)}
                placeholder="+92 300 1234567"
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
                required
              />
            </div>

            <div>
              <label htmlFor="email" className="text-xs font-semibold text-slate-700">
                Email
              </label>
              <input
                id="email"
                value={user.email}
                readOnly
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-500 outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="line1" className="text-xs font-semibold text-slate-700">
                Street address
              </label>
              <input
                id="line1"
                value={shipping.line1}
                onChange={(event) => updateShipping("line1", event.target.value)}
                placeholder="House / flat, street, area"
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
                required
                minLength={5}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="line2" className="text-xs font-semibold text-slate-700">
                Apartment, landmark <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <input
                id="line2"
                value={shipping.line2}
                onChange={(event) => updateShipping("line2", event.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
              />
            </div>

            <div>
              <label htmlFor="city" className="text-xs font-semibold text-slate-700">
                City
              </label>
              <input
                id="city"
                list="pakistan-cities"
                value={shipping.city}
                onChange={(event) => updateShipping("city", event.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
                required
              />
              <datalist id="pakistan-cities">
                {PAKISTAN_CITIES.map((city) => (
                  <option key={city} value={city} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="state" className="text-xs font-semibold text-slate-700">
                Province / state
              </label>
              <input
                id="state"
                value={shipping.state}
                onChange={(event) => updateShipping("state", event.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
                required
              />
            </div>

            <div>
              <label htmlFor="postalCode" className="text-xs font-semibold text-slate-700">
                Postal code <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <input
                id="postalCode"
                value={shipping.postalCode}
                onChange={(event) => updateShipping("postalCode", event.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
              />
            </div>

            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={saveAddress}
                  onChange={(event) => setSaveAddress(event.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-violet-600"
                />
                Save this address for next time
              </label>
            </div>
          </div>

          <div className="mt-4 rounded-xl bg-slate-50 p-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-2 font-medium text-slate-700">
                <Truck className="h-4 w-4 text-violet-600" /> Standard delivery
              </span>
              <span className={shippingFee === 0 ? "font-semibold text-emerald-600" : "font-semibold text-slate-900"}>
                {shippingFee === 0 ? "Free" : formatCurrency(shippingFee)}
              </span>
            </div>
            <p className="mt-1 pl-6 text-[11px] text-slate-500">
              Karachi, Lahore & Islamabad: 2–3 working days. Other cities: 3–5 working days.
            </p>
          </div>
        </section>

        {/* Payment */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-slate-950 text-[11px] font-bold text-white">
              2
            </span>
            <h2 className="text-sm font-semibold text-slate-900">Payment</h2>
            <span className="ml-auto inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700">
              <Lock className="h-3 w-3" /> Sandbox gateway
            </span>
          </div>

          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            {PROVIDERS.map((option) => {
              const Icon = option.icon;
              const active = provider === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setProvider(option.value)}
                  className={cn(
                    "rounded-xl border p-3 text-left transition-all",
                    active
                      ? "border-violet-500 bg-violet-50 ring-2 ring-violet-100"
                      : "border-slate-200 bg-white hover:border-violet-200",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <Icon className={cn("h-4 w-4", active ? "text-violet-600" : "text-slate-400")} />
                    {active ? (
                      <span className="grid h-4 w-4 place-items-center rounded-full bg-violet-600 text-white">
                        <Check className="h-2.5 w-2.5" />
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-2 text-xs font-semibold text-slate-900">{option.label}</p>
                  <p className="mt-0.5 text-[10px] leading-relaxed text-slate-500">
                    {option.description}
                  </p>
                </button>
              );
            })}
          </div>

          {provider === "STRIPE" ? (
            <div className="mt-4 space-y-4">
              <div>
                <label htmlFor="card-number" className="text-xs font-semibold text-slate-700">
                  Card number
                </label>
                <input
                  id="card-number"
                  inputMode="numeric"
                  autoComplete="cc-number"
                  value={card.number}
                  onChange={(event) =>
                    setCard((current) => ({ ...current, number: groupCard(event.target.value) }))
                  }
                  placeholder="4242 4242 4242 4242"
                  className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm tracking-wide outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="card-expiry" className="text-xs font-semibold text-slate-700">
                    Expiry
                  </label>
                  <input
                    id="card-expiry"
                    inputMode="numeric"
                    autoComplete="cc-exp"
                    value={card.expiry}
                    onChange={(event) => {
                      const digits = event.target.value.replace(/\D/g, "").slice(0, 4);
                      const formatted =
                        digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
                      setCard((current) => ({ ...current, expiry: formatted }));
                    }}
                    placeholder="MM/YY"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="card-cvc" className="text-xs font-semibold text-slate-700">
                    CVC
                  </label>
                  <input
                    id="card-cvc"
                    inputMode="numeric"
                    autoComplete="cc-csc"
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

              <div>
                <label htmlFor="card-name" className="text-xs font-semibold text-slate-700">
                  Name on card
                </label>
                <input
                  id="card-name"
                  autoComplete="cc-name"
                  value={card.name}
                  onChange={(event) => setCard((current) => ({ ...current, name: event.target.value }))}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
                />
              </div>

              <div className="rounded-xl border border-dashed border-violet-200 bg-violet-50/60 p-3">
                <p className="text-[11px] font-semibold text-violet-800">Test cards</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {TEST_CARDS.map((testCard) => (
                    <button
                      key={testCard.number}
                      type="button"
                      onClick={() => fillTestCard(testCard)}
                      className="rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 text-left text-[10px] font-medium text-slate-600 transition-colors hover:border-violet-400"
                    >
                      <span className="block font-semibold text-slate-800">{testCard.label}</span>
                      <span className="font-mono">{testCard.number}</span>
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-[10px] leading-relaxed text-violet-700">
                  Use any future expiry and any 3-digit CVC. The declined card exercises the
                  failure path.
                </p>
              </div>
            </div>
          ) : null}

          {provider === "JAZZCASH" ? (
            <div className="mt-4">
              <label htmlFor="jazzcash" className="text-xs font-semibold text-slate-700">
                JazzCash mobile number
              </label>
              <input
                id="jazzcash"
                value={jazzcashMobile}
                onChange={(event) => setJazzcashMobile(event.target.value)}
                placeholder="0300 1234567"
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
                required
              />
              <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
                Sandbox mode approves any valid 03XXXXXXXXX number and returns a mock
                transaction ID. No real wallet is charged.
              </p>
            </div>
          ) : null}

          {provider === "COD" ? (
            <div className="mt-4 rounded-xl bg-slate-50 p-4 text-[11px] leading-relaxed text-slate-600">
              Pay in cash when the courier hands over your parcel. Your order is
              confirmed immediately and marked paid once delivered.
            </div>
          ) : null}

          <div className="mt-4">
            <label htmlFor="notes" className="text-xs font-semibold text-slate-700">
              Order notes <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <textarea
              id="notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={2}
              placeholder="Delivery instructions, gate code, preferred time…"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
            />
          </div>
        </section>
      </div>

      {/* Summary */}
      <aside className="lg:sticky lg:top-28 lg:self-start">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Order summary</h2>

          <ul className="mt-4 space-y-3">
            {items.map((line) => (
              <li key={line.productId} className="flex items-start justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="line-clamp-2 font-medium text-slate-800">{line.name}</p>
                  <p className="mt-0.5 text-slate-500">Qty {line.quantity}</p>
                </div>
                <span className="font-medium text-slate-900">
                  {formatCurrency(line.price * line.quantity)}
                </span>
              </li>
            ))}
          </ul>

          <dl className="mt-4 space-y-2.5 border-t border-slate-100 pt-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">Subtotal</dt>
              <dd className="font-medium text-slate-900">{formatCurrency(subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Delivery</dt>
              <dd className={shippingFee === 0 ? "font-medium text-emerald-600" : "font-medium text-slate-900"}>
                {shippingFee === 0 ? "Free" : formatCurrency(shippingFee)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-slate-100 pt-3 text-base">
              <dt className="font-semibold text-slate-900">Total</dt>
              <dd className="font-semibold text-slate-950">{formatCurrency(total)}</dd>
            </div>
          </dl>

          {error ? (
            <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-950 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-violet-700 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Placing order…
              </>
            ) : (
              <>
                <Lock className="h-4 w-4" /> Place order · {formatCurrency(total)}
              </>
            )}
          </button>

          <p className="mt-3 text-center text-[10px] leading-relaxed text-slate-400">
            By placing this order you agree to the demo store&apos;s terms.
            No real payment is taken.
          </p>
        </div>
      </aside>
    </form>
  );
}
