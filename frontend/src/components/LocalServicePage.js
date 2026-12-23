import { Link, useNavigate } from "react-router-dom";
import { Button } from "./ui/button";
import { Navbar } from "./Navbar";
import { InstantQuoteForm } from "./InstantQuoteForm";
import { TrustStrip } from "./TrustStrip";
import { PricingCalculator } from "./PricingCalculator";
import { GoogleReviews } from "./GoogleReviews";
import { SeoHead } from "./SeoHead";
import { WhyShowersDontLeak } from "./WhyShowersDontLeak";
import {
  ArrowRight, Calendar, Upload, ShieldCheck, Droplets, Layers, Clock,
  Sparkles, CheckCircle, MessageCircle, Phone, Wrench, Paintbrush, Award, Flame,
} from "lucide-react";
import { HEATED_FLOORS_OFFER_SHORT, TRAVEL_POLICY_SHORT, scrollToQuoteForm } from "../lib/contact";
import { buildBookUrl, saveLeadContext } from "../lib/leadContext";

const PHONE = "504-264-4919";
const TEL_LINK = "tel:+15042644919";

// Map icon string identifiers used in config -> lucide icon components
const ICONS = {
  Droplets, Layers, Clock, ShieldCheck, Wrench, Paintbrush, Award,
  Sparkles, CheckCircle, Flame,
};

/**
 * LocalServicePage — generic NOLA local-SEO landing template.
 *
 * Renders an SEO-optimized, lead-gen-attached service page from a config object.
 * Used for /microcement-new-orleans, /microcement-metairie, /tadelakt-new-orleans,
 * /rockscape-walls-new-orleans, /pool-deck-resurfacing-new-orleans.
 */
export default function LocalServicePage({ config }) {
  const navigate = useNavigate();
  const {
    slug,
    serviceName,
    serviceType,
    city,
    title,
    description,
    eyebrow,
    h1,
    heroParagraph,
    heroImage,
    ogImage,
    primaryCta,
    smsBody,
    benefits,
    serviceAreas,
    whereItShines,
    faq,
    defaultProjectType,
    oneLiner,
    showWhyShowersDontLeak,
  } = config;

  const pageUrl = `https://www.theshirtlesshandyman.com/${slug}`;
  const smsLink = `sms:${PHONE.replace(/-/g, "")}?body=${encodeURIComponent(smsBody)}`;
  const finalOgImage = ogImage || heroImage;

  // Page schema: a focused Service + BreadcrumbList + page-specific FAQ
  const pageSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Service",
        "@id": `${pageUrl}#service`,
        name: `${serviceName} in ${city}`,
        description,
        provider: {
          "@type": "HomeAndConstructionBusiness",
          name: "The Shirtless Handyman",
          url: "https://www.theshirtlesshandyman.com",
          "@id": "https://www.theshirtlesshandyman.com/#business",
          telephone: "+1-504-264-4919",
          areaServed: { "@type": "City", name: city },
        },
        areaServed: { "@type": "City", name: city },
        serviceType,
        // No price or priceRange in structured data: every job is quoted per project.
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: "https://www.theshirtlesshandyman.com" },
          { "@type": "ListItem", position: 2, name: `${serviceName} ${city}`, item: pageUrl },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: faq.map(({ q, a }) => ({
          "@type": "Question",
          name: q,
          acceptedAnswer: { "@type": "Answer", text: a },
        })),
      },
    ],
  };

  return (
    <>
      <SeoHead title={title} description={description} canonical={pageUrl} ogImage={finalOgImage} ogType="article">
        <script type="application/ld+json">{JSON.stringify(pageSchema)}</script>
      </SeoHead>

      <div className="min-h-screen bg-background" data-testid={`local-service-${slug}`}>
        <Navbar />

        {/* Hero */}
        <section className="relative bg-[#0E0E0E] text-white overflow-hidden">
          <div
            className="absolute inset-0 opacity-25"
            style={{ backgroundImage: `url(${heroImage})`, backgroundSize: "cover", backgroundPosition: "center" }}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0E0E0E] via-[#0E0E0E]/95 to-transparent" />
          <div className="relative max-w-7xl mx-auto px-6 md:px-12 pt-32 pb-20">
            <p className="text-[11px] uppercase tracking-[0.2em] font-bold text-[#D97757] mb-4">{eyebrow}</p>
            <h1
              className="text-4xl sm:text-5xl lg:text-6xl font-light tracking-tight leading-[1.05] mb-6 max-w-3xl"
              style={{ fontFamily: "'Fraunces', serif" }}
            >
              {h1}
            </h1>
            {oneLiner ? (
              <p
                className="text-base md:text-xl text-white max-w-2xl mb-4 leading-relaxed"
                data-testid="service-one-liner"
              >
                {oneLiner}
              </p>
            ) : null}
            <p className="text-base md:text-lg text-white/65 max-w-2xl mb-8 leading-relaxed">{heroParagraph}</p>

            <p className="inline-flex items-center gap-2 text-sm text-white/85 bg-[#D97757]/15 border border-[#D97757]/40 rounded-full px-4 py-1.5 mb-6">
              <Flame className="w-4 h-4 text-[#D97757]" aria-hidden="true" />
              {HEATED_FLOORS_OFFER_SHORT}
            </p>

            <div className="flex flex-wrap gap-3 mb-6">
              <Button
                onClick={() => scrollToQuoteForm()}
                className="h-13 px-7 rounded-full bg-[#D97757] text-white font-medium hover:bg-[#C56545]"
                data-testid={`${slug}-cta-quote`}
              >
                {primaryCta || "Get my free quote"}
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
              <Button
                asChild
                className="h-13 px-7 rounded-full bg-white text-[#0E0E0E] font-semibold hover:bg-white/90"
              >
                <Link
                  to={buildBookUrl({ projectType: defaultProjectType, source: `landing_${slug}` })}
                  onClick={() => saveLeadContext({ projectType: defaultProjectType, source: `landing_${slug}` })}
                  data-testid={`${slug}-cta-book`}
                >
                  <Calendar className="w-4 h-4 mr-2" />
                  Book a site visit
                </Link>
              </Button>
              <a href={TEL_LINK} data-testid={`${slug}-cta-call`}>
                <Button variant="outline" className="h-13 px-7 rounded-full border-white/30 text-white hover:bg-white/10 font-medium">
                  <Phone className="w-4 h-4 mr-2" />
                  Call {PHONE}
                </Button>
              </a>
              <a href={smsLink}>
                <Button variant="outline" className="h-13 px-7 rounded-full border-white/30 text-white hover:bg-white/10 font-medium">
                  <MessageCircle className="w-4 h-4 mr-2" />
                  Text Me
                </Button>
              </a>
            </div>

            <p className="text-sm text-white/45">
              Want to see it first?{" "}
              <button
                type="button"
                onClick={() => navigate("/upload")}
                className="text-white/75 hover:text-white underline underline-offset-2"
                data-testid={`${slug}-cta-upload`}
              >
                Preview your own room in microcement — free
              </button>
            </p>

            <div className="mt-8 max-w-xl">
              <InstantQuoteForm id="quote" variant="dark" source={`landing_${slug}`} defaultProjectType={defaultProjectType} />
            </div>
          </div>
        </section>

        <TrustStrip variant="dark" />

        {showWhyShowersDontLeak ? <WhyShowersDontLeak /> : null}

        {/* Google Reviews — auto-hides if API key not configured */}
        <GoogleReviews variant="light" />

        {/* Pricing calculator — instant estimate */}
        <PricingCalculator />

        {/* Benefits */}
        <section className="py-20 px-6 md:px-12 bg-[#FAFAF9]">
          <div className="max-w-7xl mx-auto">
            <p className="text-[11px] uppercase tracking-[0.18em] font-bold text-[#D97757] mb-3 text-center">
              Why {city} homeowners choose this
            </p>
            <h2
              className="text-3xl md:text-4xl font-light tracking-tight text-foreground text-center mb-14 max-w-2xl mx-auto leading-snug"
              style={{ fontFamily: "'Fraunces', serif" }}
            >
              Built for the way {city} actually lives.
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {benefits.map((b) => {
                const Icon = ICONS[b.icon] || Sparkles;
                return (
                  <div key={b.title} className="bg-white border border-border/40 rounded-2xl p-7 hover:shadow-sm transition-shadow">
                    <div className="w-11 h-11 rounded-xl bg-[#1A3C34]/8 flex items-center justify-center mb-4">
                      <Icon className="w-5 h-5 text-[#1A3C34]" />
                    </div>
                    <h3 className="text-lg font-semibold text-foreground mb-2">{b.title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">{b.body}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Service areas (optional) */}
        {serviceAreas?.length > 0 && (
          <section className="py-20 px-6 md:px-12 bg-background">
            <div className="max-w-5xl mx-auto text-center">
              <p className="text-[11px] uppercase tracking-[0.18em] font-bold text-[#D97757] mb-3">
                Coverage near {city}
              </p>
              <h2
                className="text-3xl md:text-4xl font-light tracking-tight text-foreground mb-10 leading-snug"
                style={{ fontFamily: "'Fraunces', serif" }}
              >
                Serving {city} and neighboring areas.
              </h2>
              <div className="flex flex-wrap gap-2 justify-center">
                {serviceAreas.map((area) => (
                  <span
                    key={area}
                    className="px-4 py-2 rounded-full text-sm font-medium bg-white border border-border/60 text-foreground"
                  >
                    {area}
                  </span>
                ))}
              </div>
              <p className="text-sm text-muted-foreground mt-8 max-w-xl mx-auto">
                {TRAVEL_POLICY_SHORT} Don&apos;t see your neighborhood? Text me at{" "}
                <a href={TEL_LINK} className="underline underline-offset-2 text-foreground">{PHONE}</a>.
              </p>
            </div>
          </section>
        )}

        {/* Studio */}
        <section className="py-20 px-6 md:px-12 bg-[#1A3C34] text-white">
          <div className="max-w-7xl mx-auto">
            <p className="text-[11px] uppercase tracking-[0.18em] font-bold text-[#D97757] mb-3 text-center">
              The Seamless Studio
            </p>
            <h2
              className="text-3xl md:text-4xl font-light tracking-tight text-center mb-14 max-w-2xl mx-auto leading-snug"
              style={{ fontFamily: "'Fraunces', serif" }}
            >
              See your {serviceName.toLowerCase()} project before you build it.
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                { n: "01", t: "Upload a photo", b: `Of your existing ${defaultProjectType.toLowerCase()} or any related space.` },
                { n: "02", t: "Get 3 designs", b: "AI renders your space in seamless surfaces — instantly." },
                { n: "03", t: "Lock in a quote", b: `Real cost estimates for ${city} and the Greater New Orleans area.` },
              ].map((s) => (
                <div key={s.n} className="bg-white/5 border border-white/10 rounded-2xl p-7 backdrop-blur-sm">
                  <p className="text-[#D97757] text-sm font-bold mb-3">{s.n}</p>
                  <h3 className="text-xl font-semibold mb-2">{s.t}</h3>
                  <p className="text-sm text-white/60 leading-relaxed">{s.b}</p>
                </div>
              ))}
            </div>
            <div className="text-center mt-12">
              <Button
                onClick={() => navigate("/upload")}
                className="h-13 px-8 rounded-full bg-[#D97757] text-white font-medium hover:bg-[#C56545]"
                data-testid={`${slug}-cta-process`}
              >
                <Sparkles className="w-4 h-4 mr-2" /> Try The Seamless Studio
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          </div>
        </section>

        {/* Where it shines */}
        <section className="py-20 px-6 md:px-12 bg-background">
          <div className="max-w-5xl mx-auto">
            <h2
              className="text-3xl md:text-4xl font-light tracking-tight text-foreground mb-10 leading-snug"
              style={{ fontFamily: "'Fraunces', serif" }}
            >
              Where {serviceName.toLowerCase()} shines in {city} homes
            </h2>
            <ul className="space-y-3 text-base text-foreground">
              {whereItShines.map((line) => (
                <li key={line} className="flex items-start gap-3">
                  <CheckCircle className="w-5 h-5 text-[#D97757] flex-shrink-0 mt-0.5" />
                  <span className="text-foreground/85">{line}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* FAQ visible block */}
        {faq?.length > 0 && (
          <section className="py-20 px-6 md:px-12 bg-[#FAFAF9]">
            <div className="max-w-3xl mx-auto">
              <p className="text-[11px] uppercase tracking-[0.18em] font-bold text-[#D97757] mb-3 text-center">
                Frequently Asked
              </p>
              <h2
                className="text-3xl md:text-4xl font-light tracking-tight text-foreground text-center mb-10 leading-snug"
                style={{ fontFamily: "'Fraunces', serif" }}
              >
                Answers for {city} homeowners.
              </h2>
              <div className="space-y-3">
                {faq.map(({ q, a }) => (
                  <details
                    key={q}
                    className="group bg-white border border-border/40 rounded-2xl p-5 hover:shadow-sm transition-shadow"
                  >
                    <summary className="cursor-pointer text-base font-semibold text-foreground flex items-center justify-between gap-3">
                      <span>{q}</span>
                      <span className="text-[#D97757] text-xl leading-none transition-transform group-open:rotate-45">+</span>
                    </summary>
                    <p className="mt-3 text-sm text-muted-foreground leading-relaxed">{a}</p>
                  </details>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Cross-link footer — internal SEO juice & topical-cluster signal */}
        <section className="py-14 px-6 md:px-12 bg-[#FAFAF9] border-t border-[#E5E0D5]" data-testid="cross-links-section">
          <div className="max-w-5xl mx-auto">
            <p className="text-[11px] uppercase tracking-[0.22em] font-bold text-[#D97757] mb-4">
              Also serving
            </p>
            <div className="flex flex-wrap gap-2.5 mb-7">
              {[
                { slug: "lakeview-handyman", label: "Lakeview" },
                { slug: "uptown-handyman", label: "Uptown" },
                { slug: "mid-city-handyman", label: "Mid-City" },
                { slug: "bywater-handyman", label: "Bywater" },
                { slug: "french-quarter-handyman", label: "French Quarter" },
                { slug: "garden-district-handyman", label: "Garden District" },
                { slug: "microcement-mandeville", label: "Mandeville" },
                { slug: "microcement-covington", label: "Covington" },
                { slug: "microcement-slidell", label: "Slidell" },
              ]
                .filter((n) => n.slug !== slug)
                .map((n) => (
                  <a
                    key={n.slug}
                    href={`/${n.slug}`}
                    className="inline-flex items-center px-4 py-2 rounded-full border border-[#1A3C34]/15 text-sm text-[#1A3C34] hover:bg-[#1A3C34] hover:text-white hover:border-[#1A3C34] transition-colors"
                    data-testid={`crosslink-${n.slug}`}
                  >
                    {n.label} handyman
                  </a>
                ))}
            </div>
            <p className="text-[11px] uppercase tracking-[0.22em] font-bold text-[#D97757] mb-4">
              Other crafts I install
            </p>
            <div className="flex flex-wrap gap-2.5">
              {[
                { slug: "microcement-showers-new-orleans", label: "Seamless Showers" },
                { slug: "bathroom-remodel-new-orleans", label: "Bathroom Transformations" },
                { slug: "venetian-plaster-new-orleans", label: "Venetian Plaster" },
                { slug: "microcement-countertops-new-orleans", label: "Countertops" },
                { slug: "microcement-new-orleans", label: "Microcement" },
                { slug: "microcement-installers-new-orleans", label: "Microcement Installers" },
                { slug: "tadelakt-new-orleans", label: "Tadelakt" },
                { slug: "rockscape-walls-new-orleans", label: "Rockscape Walls" },
                { slug: "pool-deck-resurfacing-new-orleans", label: "Pool Deck Resurfacing" },
                { slug: "microcement-metairie", label: "Microcement in Metairie" },
                { slug: "microcement-mandeville", label: "Microcement in Mandeville" },
                { slug: "microcement-covington", label: "Microcement in Covington" },
                { slug: "microcement-slidell", label: "Microcement in Slidell" },
                { slug: "walk-in-shower-remodel-new-orleans", label: "Walk-in Shower Remodel" },
                { slug: "tub-to-shower-conversion-new-orleans", label: "Tub-to-Shower Conversion" },
              ]
                .filter((n) => n.slug !== slug)
                .map((n) => (
                  <a
                    key={n.slug}
                    href={`/${n.slug}`}
                    className="inline-flex items-center px-4 py-2 rounded-full border border-[#1A3C34]/15 text-sm text-[#1A3C34] hover:bg-[#1A3C34] hover:text-white hover:border-[#1A3C34] transition-colors"
                    data-testid={`crosslink-${n.slug}`}
                  >
                    {n.label}
                  </a>
                ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="py-24 px-6 md:px-12 bg-[#0E0E0E] text-white text-center">
          <h2
            className="text-3xl md:text-5xl font-light tracking-tight mb-5 leading-tight max-w-2xl mx-auto"
            style={{ fontFamily: "'Fraunces', serif" }}
          >
            Ready to see your space in {serviceName.toLowerCase()}?
          </h2>
          <p className="text-base text-white/55 max-w-xl mx-auto mb-8">
            Free preview. No account. Real cost estimate. Built by Ryan Mena, born in NOLA.
          </p>
          <div className="flex flex-wrap gap-3 justify-center">
            <Button
              asChild
              className="h-13 px-7 rounded-full bg-white text-[#0E0E0E] font-semibold hover:bg-white/90"
            >
              <Link
                to={buildBookUrl({ projectType: defaultProjectType, source: `landing_${slug}_final` })}
                onClick={() => saveLeadContext({ projectType: defaultProjectType, source: `landing_${slug}_final` })}
                data-testid={`${slug}-cta-final-book`}
              >
                <Calendar className="w-4 h-4 mr-2" /> Book a site visit
              </Link>
            </Button>
            <Button
              onClick={() => navigate("/upload")}
              className="h-13 px-7 rounded-full bg-[#D97757] text-white font-medium hover:bg-[#C56545]"
              data-testid={`${slug}-cta-final`}
            >
              <Upload className="w-4 h-4 mr-2" /> {primaryCta}
            </Button>
            <a href={TEL_LINK}>
              <Button variant="outline" className="h-13 px-7 rounded-full border-white/30 text-white hover:bg-white/10 font-medium">
                <Phone className="w-4 h-4 mr-2" /> Call {PHONE}
              </Button>
            </a>
          </div>
        </section>
      </div>
    </>
  );
}
