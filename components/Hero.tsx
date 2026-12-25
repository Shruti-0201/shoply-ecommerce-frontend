import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";

export default function Hero() {
  return (
    <section className="bg-gray-50">
      <div className="mx-auto max-w-7xl px-6 py-12 md:py-20">
        <div className="relative overflow-hidden rounded-3xl bg-gray-950 px-8 py-16 text-white md:px-16 md:py-24">

          {/* Decorative circles */}
          <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-violet-600/30 blur-3xl" />
          <div className="absolute -bottom-32 right-40 h-72 w-72 rounded-full bg-blue-500/20 blur-3xl" />

          <div className="relative max-w-2xl">

            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-4 py-2 text-sm text-gray-200 backdrop-blur">
              <Sparkles size={16} />
              Smarter shopping starts here
            </div>

            <h2 className="text-4xl font-black leading-tight tracking-tight md:text-6xl">
              Find things you&apos;ll
              <span className="text-violet-400"> actually love.</span>
            </h2>

            <p className="mt-6 max-w-xl text-base leading-7 text-gray-300 md:text-lg">
              Discover trending products, amazing deals and personalized
              recommendations — all in one place.
            </p>

            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                href="/products"
                className="flex items-center gap-2 rounded-full bg-white px-6 py-3 font-semibold text-gray-950 transition hover:scale-105"
              >
                Shop Now
                <ArrowRight size={18} />
              </Link>

              <Link
                href="/products?view=deals"
                className="flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-6 py-3 font-semibold backdrop-blur transition hover:bg-white/20"
              >
                Explore Deals
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}