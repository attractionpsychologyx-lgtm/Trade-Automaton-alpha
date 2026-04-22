import { cn } from "@/lib/utils";
import { useBranding } from "@/hooks/useBranding";

interface LogoMarkProps {
  className?: string;
  size?: "sm" | "md" | "lg" | "xl";
  /** When true, uploaded logo is rendered without the colored background tile. */
  bare?: boolean;
}

const sizeMap = {
  sm: "w-7 h-7",
  md: "w-8 h-8",
  lg: "w-10 h-10",
  xl: "w-14 h-14",
};

function DefaultMarkSvg() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="w-[68%] h-[68%] text-primary-foreground"
      aria-hidden="true"
    >
      {/* Stepped algo signal — digital ascending pattern with bullish arrow tip */}
      <path d="M3 19 H7 V15 H11 V11 H15 V7 H19.5" />
      <path d="M16.5 4 L19.5 7 L16.5 10" />
      <circle cx="3" cy="19" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function LogoMark({ className, size = "md", bare = false }: LogoMarkProps) {
  const { logoUrl, businessName } = useBranding();

  // Custom uploaded logo — render the image with auto-fit (object-contain)
  // so any aspect ratio (square, wide, tall) sits cleanly inside the box.
  if (logoUrl) {
    if (bare) {
      return (
        <img
          src={logoUrl}
          alt={`${businessName} logo`}
          className={cn(sizeMap[size], "object-contain", className)}
        />
      );
    }
    return (
      <div
        className={cn(
          "relative flex items-center justify-center rounded-lg overflow-hidden bg-background/0",
          sizeMap[size],
          className
        )}
      >
        <img
          src={logoUrl}
          alt={`${businessName} logo`}
          className="w-full h-full object-contain"
        />
      </div>
    );
  }

  // Default branded mark — gradient tile with stepped-signal SVG
  return (
    <div
      className={cn(
        "relative flex items-center justify-center rounded-lg bg-gradient-to-br from-primary to-primary/70 shadow-lg shadow-primary/30",
        sizeMap[size],
        className
      )}
    >
      <DefaultMarkSvg />
    </div>
  );
}

interface LogoProps {
  className?: string;
  size?: "sm" | "md" | "lg" | "xl";
  showWordmark?: boolean;
}

export function Logo({ className, size = "md", showWordmark = true }: LogoProps) {
  const { businessName } = useBranding();
  return (
    <div className={cn("flex items-center gap-2.5 group", className)}>
      <LogoMark size={size} />
      {showWordmark && (
        <span className="text-base font-bold tracking-tight font-mono text-foreground">
          {businessName}
        </span>
      )}
    </div>
  );
}
