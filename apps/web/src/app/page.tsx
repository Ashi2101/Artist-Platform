import Link from "next/link";
import {
  ArrowRight,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
  Check,
  Star,
} from "lucide-react";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      {/* ============ HERO ============ */}
      <section className="relative overflow-hidden">
        {/* Gradient mesh background */}
        <div className="absolute inset-0 -z-10">
          <div className="absolute top-[-20%] left-[-10%] w-[500px] h-[500px] rounded-full bg-gradient-to-br from-[var(--gradient-1)] to-[var(--gradient-2)] opacity-20 blur-[120px]" />
          <div className="absolute bottom-[-30%] right-[-10%] w-[600px] h-[600px] rounded-full bg-gradient-to-br from-[var(--gradient-2)] to-[var(--gradient-3)] opacity-15 blur-[140px]" />
        </div>

        <div className="max-w-5xl mx-auto px-4 pt-20 pb-24 text-center">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card/50 glass px-4 py-1.5 text-xs font-medium mb-6 animate-fade-in">
            <Sparkles className="h-3.5 w-3.5 text-[var(--gradient-2)]" />
            <span>Now live with premium features</span>
          </div>

          {/* Headline */}
          <h1 className="text-5xl sm:text-6xl md:text-7xl font-bold tracking-tight mb-6 animate-fade-in text-balance">
            Discover the right
            <br />
            <span className="gradient-text">people, instantly.</span>
          </h1>

          {/* Subtitle */}
          <p className="text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto mb-10 text-pretty animate-fade-in">
            Artist Platform is a curated directory of artists, experts and service
            providers. Browse rich profiles, unlock verified contacts and
            connect with confidence.
          </p>

          {/* CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-14 animate-fade-in">
            <Link
              href="/register"
              className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-lg bg-primary text-primary-foreground font-medium text-sm shadow-sm hover:bg-primary/90 transition-all active:scale-[0.98] w-full sm:w-auto"
            >
              Get started free
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/profiles"
              className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-lg border border-border bg-background font-medium text-sm hover:bg-accent transition-all active:scale-[0.98] w-full sm:w-auto"
            >
              <Search className="h-4 w-4" />
              Browse profiles
            </Link>
          </div>

          {/* Trust bar */}
          <div className="flex flex-col items-center gap-3 animate-fade-in">
            <div className="flex items-center gap-1">
              {[0, 1, 2, 3, 4].map((i) => (
                <Star
                  key={i}
                  className="h-4 w-4 fill-[var(--gradient-2)] text-[var(--gradient-2)]"
                />
              ))}
              <span className="text-sm text-muted-foreground ml-2">
                Trusted by professionals
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ============ FEATURES ============ */}
      <section className="border-t border-border">
        <div className="max-w-5xl mx-auto px-4 py-20">
          <div className="text-center mb-14">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-3">
              Everything you need
            </h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              Purpose-built tools for profile owners and customers alike.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                icon: Search,
                title: "Advanced search",
                desc: "Filter by service, expertise, location and more to find the perfect match.",
              },
              {
                icon: ShieldCheck,
                title: "Protected contacts",
                desc: "Contact details are locked behind credits — only serious inquiries get through.",
              },
              {
                icon: Sparkles,
                title: "Rich profiles",
                desc: "Portfolio, awards, achievements, projects and documents in one place.",
              },
              {
                icon: Users,
                title: "Verified professionals",
                desc: "Every profile is managed by real owners with full control over visibility.",
              },
              {
                icon: Wallet,
                title: "Flexible credits",
                desc: "Pay only for the contacts you unlock. Simple subscriptions, no lock-in.",
              },
              {
                icon: Check,
                title: "Manual verification",
                desc: "Every paid transaction is verified by our team for maximum trust.",
              },
            ].map((f) => (
              <div
                key={f.title}
                className="rounded-xl border border-border bg-card p-6 hover:border-foreground/20 hover:shadow-md transition-all duration-200"
              >
                <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[var(--gradient-1)] to-[var(--gradient-2)] flex items-center justify-center mb-4">
                  <f.icon className="h-5 w-5 text-white" />
                </div>
                <h3 className="font-semibold mb-1.5">{f.title}</h3>
                <p className="text-sm text-muted-foreground">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============ HOW IT WORKS ============ */}
      <section className="border-t border-border bg-muted/30">
        <div className="max-w-5xl mx-auto px-4 py-20">
          <div className="text-center mb-14">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-3">
              How it works
            </h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              Get in touch with the right person in three simple steps.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                step: "01",
                title: "Browse the directory",
                desc: "Explore profiles with rich details — services, expertise, portfolio and more.",
              },
              {
                step: "02",
                title: "Unlock contact",
                desc: "Spend 1 credit to unlock the verified phone, WhatsApp or email of a profile owner.",
              },
              {
                step: "03",
                title: "Connect directly",
                desc: "Reach out directly and start working together. No middlemen, no delays.",
              },
            ].map((s, i) => (
              <div key={s.step} className="relative">
                <div className="rounded-xl border border-border bg-card p-6 h-full">
                  <div className="text-5xl font-bold gradient-text mb-4">
                    {s.step}
                  </div>
                  <h3 className="font-semibold mb-2">{s.title}</h3>
                  <p className="text-sm text-muted-foreground">{s.desc}</p>
                </div>
                {i < 2 && (
                  <ArrowRight className="hidden md:block absolute top-1/2 -right-3 -translate-y-1/2 h-6 w-6 text-border z-10" />
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============ STATS ============ */}
      <section className="border-t border-border">
        <div className="max-w-5xl mx-auto px-4 py-16">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {[
              { label: "Profiles", value: "500+" },
              { label: "Cities", value: "20+" },
              { label: "Categories", value: "10+" },
              { label: "Connections", value: "1k+" },
            ].map((s) => (
              <div key={s.label} className="text-center">
                <div className="text-3xl sm:text-4xl font-bold gradient-text mb-1">
                  {s.value}
                </div>
                <div className="text-sm text-muted-foreground">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============ CTA ============ */}
      <section className="border-t border-border">
        <div className="max-w-5xl mx-auto px-4 py-20">
          <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-10 sm:p-14 text-center">
            <div className="absolute inset-0 -z-10">
              <div className="absolute top-[-50%] left-1/2 -translate-x-1/2 w-[600px] h-[600px] rounded-full bg-gradient-to-br from-[var(--gradient-1)] to-[var(--gradient-3)] opacity-20 blur-[120px]" />
            </div>

            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-4 text-balance">
              Ready to be found?
            </h2>
            <p className="text-muted-foreground max-w-lg mx-auto mb-8">
              Create your profile in minutes, showcase your work and let the
              right people find you.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                href="/register"
                className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-lg bg-primary text-primary-foreground font-medium text-sm shadow-sm hover:bg-primary/90 transition-all active:scale-[0.98] w-full sm:w-auto"
              >
                Create profile
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/profiles"
                className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-lg border border-border bg-background font-medium text-sm hover:bg-accent transition-all active:scale-[0.98] w-full sm:w-auto"
              >
                See examples
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}