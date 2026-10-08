import Link from "next/link";
import { Sparkles, Check } from "lucide-react";

interface AuthLayoutProps {
  children: React.ReactNode;
  title: string;
  subtitle: string;
  footerText: string;
  footerLinkText: string;
  footerLinkHref: string;
}

export function AuthLayout({
  children,
  title,
  subtitle,
  footerText,
  footerLinkText,
  footerLinkHref,
}: AuthLayoutProps) {
  return (
    <div className="flex flex-1 min-h-[calc(100vh-4rem)]">
      {/* Left: Form */}
      <div className="flex-1 flex items-center justify-center px-4 py-12 lg:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8">
            <h1 className="text-3xl font-bold tracking-tight mb-2">{title}</h1>
            <p className="text-muted-foreground">{subtitle}</p>
          </div>

          {children}

          <p className="mt-8 text-center text-sm text-muted-foreground">
            {footerText}{" "}
            <Link
              href={footerLinkHref}
              className="font-medium text-foreground underline-offset-4 hover:underline"
            >
              {footerLinkText}
            </Link>
          </p>
        </div>
      </div>

      {/* Right: Marketing Panel (hidden on mobile) */}
      <div className="hidden lg:flex flex-1 relative overflow-hidden border-l border-border">
        {/* Gradient background */}
        <div className="absolute inset-0 -z-10">
          <div className="absolute top-[-20%] left-[-20%] w-[500px] h-[500px] rounded-full bg-gradient-to-br from-[var(--gradient-1)] to-[var(--gradient-2)] opacity-25 blur-[120px]" />
          <div className="absolute bottom-[-20%] right-[-20%] w-[600px] h-[600px] rounded-full bg-gradient-to-br from-[var(--gradient-2)] to-[var(--gradient-3)] opacity-20 blur-[140px]" />
        </div>

        <div className="relative flex flex-col justify-center p-12 lg:p-16 w-full">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card/60 glass px-4 py-1.5 text-xs font-medium mb-8 w-fit">
            <Sparkles className="h-3.5 w-3.5 text-[var(--gradient-2)]" />
            <span>Premium directory platform</span>
          </div>

          <h2 className="text-4xl font-bold tracking-tight mb-6 text-balance">
            Where great work
            <br />
            <span className="gradient-text">finds great people.</span>
          </h2>

          <p className="text-muted-foreground mb-10 max-w-md text-pretty">
            Join hundreds of professionals who showcase their work, connect
            with customers and grow their business on Artist Platform.
          </p>

          <ul className="space-y-3">
            {[
              "Rich profiles with portfolio, awards and documents",
              "Protected contact details via credits",
              "Advanced search across services and expertise",
              "Verified profiles and manual payment security",
            ].map((item) => (
              <li key={item} className="flex items-start gap-3">
                <div className="mt-0.5 w-5 h-5 rounded-full bg-gradient-to-br from-[var(--gradient-1)] to-[var(--gradient-2)] flex items-center justify-center shrink-0">
                  <Check className="h-3 w-3 text-white" strokeWidth={3} />
                </div>
                <span className="text-sm text-foreground/90">{item}</span>
              </li>
            ))}
          </ul>

          <div className="mt-12 pt-8 border-t border-border/50">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">
              Built with care
            </p>
            <p className="text-sm text-foreground/80">
              Premium directory experience, from discovery to connection.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}