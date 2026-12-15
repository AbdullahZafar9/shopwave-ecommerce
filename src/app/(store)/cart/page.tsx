import { CartView } from "@/components/store/cart-view";

export const metadata = {
  title: "Your bag",
};

export default function CartPage() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
          Your bag
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Review your items before checking out. Stock is confirmed when the order is placed.
        </p>
      </div>
      <CartView />
    </div>
  );
}
