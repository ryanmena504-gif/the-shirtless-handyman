import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Flame, X } from "lucide-react";

const STORAGE_KEY = "shh_promo_radiant_heat_dismissed_v1";
const HIDDEN_PREFIXES = ["/admin", "/contractor", "/shop"];

/**
 * PromoBanner — thin, dismissible top-of-page banner announcing the standing
 * winter offer (free underfloor heating up to 88 sq ft on non-merch pages).
 * Hidden on operator routes and /shop (merch excluded from promo).
 */
export const PromoBanner = () => {
  const { pathname } = useLocation();
  const isHiddenRoute = HIDDEN_PREFIXES.some((p) => pathname.startsWith(p));
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const dismissed = window.localStorage.getItem(STORAGE_KEY);
    if (!dismissed) setVisible(true);
  }, []);

  const dismiss = () => {
    setVisible(false);
    try {
      window.localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      /* private mode — ignore */
    }
  };

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.body.dataset.promoBanner = visible ? "on" : "off";
  }, [visible]);

  if (!visible) return null;
  if (isHiddenRoute) return null;

  return (
    <div
      className="relative z-[60] bg-gradient-to-r from-[#D97757] via-[#C25A3E] to-[#D97757] text-white overflow-hidden"
      data-testid="promo-banner"
      role="region"
      aria-label="Current promotion"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 py-2.5 flex items-center gap-3">
        <Flame className="w-4 h-4 flex-shrink-0 hidden sm:block" aria-hidden="true" />
        <p className="flex-1 text-[12px] sm:text-sm font-medium leading-snug text-center sm:text-left">
          <span className="font-bold uppercase tracking-wider mr-2 hidden sm:inline">
            Winter offer:
          </span>
          <span>
            <strong>Free underfloor heating up to 88 sq ft</strong> with any whole-bathroom renovation or whole-floor coating.
          </span>{" "}
          <a
            href="/book?project=Full%20bathroom%20transformation&notes=Interested%20in%20the%20free%20underfloor%20heating%20offer%20(up%20to%2088%20sq%20ft)."
            className="underline underline-offset-2 font-semibold whitespace-nowrap hover:text-white/90"
            data-testid="promo-banner-cta"
          >
            Book a free walkthrough →
          </a>
        </p>
        <button
          onClick={dismiss}
          className="w-6 h-6 rounded-full hover:bg-white/15 flex items-center justify-center flex-shrink-0 transition-colors"
          aria-label="Dismiss promotion"
          data-testid="promo-banner-close"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
