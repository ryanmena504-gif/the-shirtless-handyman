import { Link } from "react-router-dom";
import { Navbar } from "../components/Navbar";
import { SeoHead } from "../components/SeoHead";
import { ArrowRight, Calendar, MessageCircle, Flame } from "lucide-react";
import { SIGNATURE_FINISHES, HEATED_FLOORS_OFFER_SHORT } from "../lib/contact";
import { buildBookUrl, saveLeadContext } from "../lib/leadContext";

const PAGE_URL = "https://www.theshirtlesshandyman.com/finishes";
const PHONE_SMS =
  "sms:5042644919?body=Hey%20Ryan%2C%20I%20saw%20your%20finishes%20page%20and%20have%20a%20question.";

const FINISHES = SIGNATURE_FINISHES;

const FINISHES_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  name: "Microcement and plaster finishes by The Shirtless Handyman",
  itemListElement: FINISHES.map((f, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: f.name,
    description: `${f.category}: ${f.description}`,
    image: `https://www.theshirtlesshandyman.com${f.image}`,
  })),
};

export default function FinishesPage() {
  return (
    <>
      <SeoHead
        title="Microcement & Plaster Finishes | The Shirtless Handyman"
        description="Finish tones I mix and hand-trowel on site: French Quarter Alabaster, Smoked Industrial Concrete, Garden District Terracotta, and Warm Linen Wetroom Finish. Seamless, waterproof microcement and plaster in New Orleans."
        canonical={PAGE_URL}
        ogImage="https://www.theshirtlesshandyman.com/finishes/french-quarter-alabaster.jpg"
      >
        <script type="application/ld+json">
          {JSON.stringify(FINISHES_SCHEMA)}
        </script>
      </SeoHead>
      <div className="min-h-screen bg-background" data-testid="finishes-page">
        <Navbar />

        {/* Hero */}
        <section className="pt-28 md:pt-36 pb-10 md:pb-14 px-6 md:px-12">
          <div className="max-w-7xl mx-auto text-center">
            <p
              className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-4"
              data-testid="finishes-eyebrow"
            >
              Finishes
            </p>
            <h1
              className="text-4xl md:text-6xl font-semibold tracking-tight mb-5"
              style={{ fontFamily: "'Fraunces', serif" }}
              data-testid="finishes-heading"
            >
              Finish tones I mix &amp; hand-trowel
            </h1>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              Every finish is mixed and applied on site. Pick a starting point
              — I&rsquo;ll tailor it to your light and space.
            </p>
          </div>
        </section>

        {/* Finish cards */}
        <section className="pb-16 md:pb-24 px-6 md:px-12">
          <div className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 gap-6 md:gap-8">
            {FINISHES.map((finish) => (
              <article
                key={finish.name}
                className="group rounded-3xl overflow-hidden border border-border/40 bg-card"
                data-testid={`finish-card-${finish.name
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, "-")}`}
              >
                <div className="aspect-[4/3] overflow-hidden">
                  <img
                    src={finish.image}
                    alt={`${finish.name} — ${finish.description}`}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="p-6 md:p-7">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground mb-2">
                    {finish.category}
                  </p>
                  <h2
                    className="text-2xl font-semibold tracking-tight mb-2 flex items-center gap-2.5"
                    style={{ fontFamily: "'Fraunces', serif" }}
                  >
                    <span
                      className="inline-block w-4 h-4 rounded-full border border-black/10 shrink-0"
                      style={{ backgroundColor: finish.swatch }}
                      aria-hidden="true"
                    />
                    {finish.name}
                  </h2>
                  <p className="text-muted-foreground mb-5">
                    {finish.description}
                  </p>
                  <div className="flex flex-wrap items-center gap-4">
                    <Link
                      to={buildBookUrl({ finishTone: finish.name, source: "finishes_page" })}
                      onClick={() => saveLeadContext({ finishTone: finish.name, source: "finishes_page" })}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#D97757] hover:text-[#C56545] transition-colors"
                      data-testid={`finish-book-${finish.id}`}
                    >
                      <Calendar className="w-4 h-4" /> Book walkthrough with this finish
                    </Link>
                    <Link
                      to="/upload"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                    >
                      Preview your room <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
          <p className="text-center text-muted-foreground mt-10 max-w-xl mx-auto">
            Don&rsquo;t see your tone? I mix custom colors on site — text me a
            photo of what you&rsquo;re after.
          </p>
        </section>

        {/* Floors & outdoor — moved here from the homepage so the homepage
            stays about showers and bathrooms */}
        <section className="pb-16 md:pb-24 px-6 md:px-12" data-testid="finishes-floors-outdoor">
          <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-8 items-center rounded-3xl border border-border/40 bg-card overflow-hidden">
            <div className="aspect-[4/3] md:aspect-auto md:h-full overflow-hidden">
              <img
                src="/portfolio/terrazzo-chip-floor.webp"
                alt="Close-up of a seamless microterrazzo chip floor"
                loading="lazy"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 md:p-10">
              <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground mb-2">
                Also on the menu
              </p>
              <h2
                className="text-2xl md:text-3xl font-semibold tracking-tight mb-3"
                style={{ fontFamily: "'Fraunces', serif" }}
              >
                Floors, patios &amp; pool decks
              </h2>
              <p className="text-muted-foreground mb-4">
                Continuous floors that flow from room to room, plus outdoor
                resurfacing in microterrazzo and cocciopesto: UV-stable,
                slip-resistant, and built for New Orleans sun and humidity.
                Quoted per project after a free site visit.
              </p>
              <Link
                to="/pool-deck-resurfacing-new-orleans"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#D97757] hover:text-[#C56545] transition-colors"
                data-testid="finishes-pool-deck-link"
              >
                Pool decks &amp; outdoor surfaces <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="px-6 md:px-12 pb-20 md:pb-28">
          <div className="max-w-5xl mx-auto rounded-3xl bg-primary/5 border border-primary/20 p-10 md:p-14 text-center">
            <p className="inline-flex items-center gap-2 text-xs font-semibold text-[#D97757] bg-[#D97757]/10 border border-[#D97757]/25 rounded-full px-4 py-1.5 mb-5">
              <Flame className="w-3.5 h-3.5" aria-hidden="true" />
              {HEATED_FLOORS_OFFER_SHORT}
            </p>
            <h2
              className="text-3xl md:text-4xl font-light tracking-tight mb-4 leading-tight"
              style={{ fontFamily: "'Fraunces', serif" }}
            >
              Like one of these? Let&rsquo;s bring the sample board to your house.
            </h2>
            <p className="text-muted-foreground mb-8 max-w-xl mx-auto">
              Book a free on-site walkthrough and I&rsquo;ll bring physical samples — or forward our <Link to="/contractors" className="underline underline-offset-2 text-foreground font-medium">residential GC &amp; designer trade sheet</Link>.
            </p>
            <div className="flex flex-wrap gap-3 justify-center">
              <Link
                to="/book"
                className="inline-flex items-center gap-2 h-12 px-8 rounded-full bg-[#D97757] hover:bg-[#C56545] text-white font-semibold transition-colors"
                data-testid="finishes-cta-start"
              >
                Book a Free Site Visit <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href={PHONE_SMS}
                className="inline-flex items-center gap-2 h-12 px-8 rounded-full bg-white/10 hover:bg-white/15 font-semibold border border-white/20 transition-colors"
                data-testid="finishes-cta-text"
              >
                <MessageCircle className="w-4 h-4" /> Text Me
              </a>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
