import Link from "next/link";
import { CreditCard, Globe, Mail, MapPin, MessageCircle, Phone, Waves } from "lucide-react";

import { APP_NAME } from "@/lib/constants";

export function StoreFooter() {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white">
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:px-8">
        <div>
          <Link href="/" className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-violet-600 text-white">
              <Waves className="h-5 w-5" />
            </span>
            <span className="text-lg font-semibold tracking-tight text-slate-950">
              {APP_NAME}
            </span>
          </Link>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-500">
            Everyday essentials and considered upgrades — electronics, fashion, home,
            beauty and fitness, delivered across Pakistan.
          </p>
          <div className="mt-5 flex items-center gap-3 text-slate-400">
            <Globe className="h-4 w-4" />
            <MessageCircle className="h-4 w-4" />
            <Mail className="h-4 w-4" />
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-900">
            Shop
          </p>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-500">
            <li><Link href="/products" className="hover:text-violet-700">All products</Link></li>
            <li><Link href="/products?featured=1" className="hover:text-violet-700">Featured picks</Link></li>
            <li><Link href="/products?sort=newest" className="hover:text-violet-700">New arrivals</Link></li>
            <li><Link href="/wishlist" className="hover:text-violet-700">Wishlist</Link></li>
          </ul>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-900">
            Help
          </p>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-500">
            <li><Link href="/orders" className="hover:text-violet-700">Track an order</Link></li>
            <li><Link href="/login" className="hover:text-violet-700">Sign in</Link></li>
            <li><Link href="/register" className="hover:text-violet-700">Create account</Link></li>
            <li><Link href="/cart" className="hover:text-violet-700">Your bag</Link></li>
          </ul>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-900">
            Contact
          </p>
          <ul className="mt-4 space-y-3 text-sm text-slate-500">
            <li className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              Suite 12, Dolmen Mall, Clifton, Karachi
            </li>
            <li className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-slate-400" /> +92 21 111 746 792
            </li>
            <li className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-slate-400" /> hello@shopwave.pk
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-100">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-4 px-4 py-5 text-[11px] text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} {APP_NAME}. Devloria Full Stack internship project.</p>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-600">
              <CreditCard className="h-3.5 w-3.5" /> Stripe sandbox
            </span>
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-600">
              JazzCash
            </span>
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-600">
              COD
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
