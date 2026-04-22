import { cn } from "@/lib/utils";

interface LogoMarkProps {
  className?: string;
  size?: "sm" | "md" | "lg";
}

const sizeMap = {
  sm: "w-7 h-7",
  md: "w-8 h-8",
  lg: "w-10 h-10",
};

export function LogoMark({ className, size = "md" }: LogoMarkProps) {
  return (
    <div
      className={cn(
        "relative flex items-center justify-center rounded-lg bg-gradient-to-br from-primary to-primary/70 shadow-lg shadow-primary/30",
        sizeMap[size],
        className
      )}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-[60%] h-[60%] text-primary-foreground"
        aria-hidden="true"
      >
        {/* Stylized "A" with upward arrow tip at apex — bullish breakout */}
        <path d="M3.5 20.5 L12 3 L20.5 20.5" />
        <path d="M8 14 H16" />
        <path d="M9.5 5.5 L12 3 L14.5 5.5" />
      </svg>
    </div>
  );
}

interface LogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  showWordmark?: boolean;
}

export function Logo({ className, size = "md", showWordmark = true }: LogoProps) {
  return (
    <div className={cn("flex items-center gap-2.5 group", className)}>
      <LogoMark size={size} />
      {showWordmark && (
        <span className="text-base font-bold tracking-tight font-mono text-foreground">
          ALPHARAPID
        </span>
      )}
    </div>
  );
}
