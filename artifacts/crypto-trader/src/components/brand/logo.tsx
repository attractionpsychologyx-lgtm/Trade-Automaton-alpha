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
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-[68%] h-[68%] text-primary-foreground"
        aria-hidden="true"
      >
        {/* Stepped algo signal — digital ascending pattern with bullish arrow tip */}
        <path d="M3 19 H7 V15 H11 V11 H15 V7 H19.5" />
        {/* Arrow head at top-right (breakout) */}
        <path d="M16.5 4 L19.5 7 L16.5 10" />
        {/* Origin node (algo entry signal) */}
        <circle cx="3" cy="19" r="1.4" fill="currentColor" stroke="none" />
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
