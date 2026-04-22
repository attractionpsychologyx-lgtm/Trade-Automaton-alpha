import { useQuery } from "@tanstack/react-query";

export interface Branding {
  businessName: string;
  logoUrl: string | null;
  faviconUrl: string | null;
}

const DEFAULT_BRANDING: Branding = {
  businessName: "ALPHARAPID",
  logoUrl: null,
  faviconUrl: null,
};

async function fetchBranding(): Promise<Branding> {
  const res = await fetch("/api/public/branding", { credentials: "omit" });
  if (!res.ok) return DEFAULT_BRANDING;
  return (await res.json()) as Branding;
}

export function useBranding(): Branding {
  const { data } = useQuery({
    queryKey: ["public", "branding"],
    queryFn: fetchBranding,
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
    retry: 1,
  });
  return data ?? DEFAULT_BRANDING;
}
