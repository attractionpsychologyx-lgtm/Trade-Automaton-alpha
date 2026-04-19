import { PublicLayout } from "@/components/layout/public-layout";
import { ShieldCheck } from "lucide-react";

export default function AmlKycPage() {
  return (
    <PublicLayout>
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-12 h-12 rounded-xl bg-green-500/10 border border-green-500/25 flex items-center justify-center">
            <ShieldCheck className="w-6 h-6 text-green-400" />
          </div>
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold text-foreground">AML &amp; KYC Policy</h1>
            <p className="text-xs text-muted-foreground mt-1">Last updated: April 2026</p>
          </div>
        </div>

        <div className="space-y-6 text-sm text-muted-foreground leading-relaxed">

          <section>
            <h2 className="text-lg font-bold text-foreground mb-2">1. Our Role</h2>
            <p>
              ALPHARAPID is a Software-as-a-Service product that automates the execution of
              trading orders on third-party cryptocurrency exchanges. We do{" "}
              <strong className="text-foreground">not</strong> hold customer funds, do not
              custody crypto-assets, do not facilitate fiat-to-crypto conversion, and do not
              operate as a money transmitter, exchange, or wallet provider.
            </p>
            <p>
              Custody, deposit, withdrawal, KYC verification, and AML monitoring of trading
              activity are the responsibility of the user's chosen cryptocurrency exchange (e.g.
              Binance, Bybit, OKX, Kraken, Delta, etc.), all of which run their own regulatory
              compliance programs.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground mb-2">2. User Responsibilities</h2>
            <p>By using ALPHARAPID, you represent and warrant that you:</p>
            <ul className="list-disc pl-6 space-y-1 mt-2">
              <li>Are at least 18 years old (or the age of majority in your jurisdiction).</li>
              <li>Have completed all KYC / AML obligations required by your chosen exchange.</li>
              <li>Are not a citizen or resident of any country sanctioned by the United Nations, the European Union, the United Kingdom, the United States (OFAC), or India.</li>
              <li>Are not on any sanctions list, terror watchlist, or other restricted-persons list maintained by any government or regulatory body.</li>
              <li>Will not use ALPHARAPID to launder money, evade taxes, finance terrorism, traffic illicit goods, or for any unlawful purpose.</li>
              <li>Are using funds derived from legitimate sources.</li>
              <li>Will comply with all applicable laws of your jurisdiction, including tax reporting.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground mb-2">3. Subscription Payment Verification</h2>
            <p>
              While ALPHARAPID does not process or hold trading funds, we do collect subscription
              fees through licensed third-party payment processors (such as Stripe, Razorpay,
              PayPal, NOWPayments, etc.). These processors run their own KYC and AML programs and
              may require additional verification before processing payment. We may also collect
              the following information from you in order to issue invoices and detect fraud:
            </p>
            <ul className="list-disc pl-6 space-y-1 mt-2">
              <li>Full name and email address</li>
              <li>Country of residence</li>
              <li>Payment method details (handled directly by the payment processor — we do not store card numbers)</li>
              <li>IP address at time of payment</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground mb-2">4. Suspicious Activity</h2>
            <p>
              ALPHARAPID reserves the right, at its sole discretion, to suspend, terminate, or
              refuse service to any account where we detect or suspect:
            </p>
            <ul className="list-disc pl-6 space-y-1 mt-2">
              <li>Use of fraudulent or stolen payment instruments.</li>
              <li>Multiple accounts created to abuse free trials, refunds, or coupons.</li>
              <li>Activity inconsistent with the user's declared identity, country, or stated purpose.</li>
              <li>Signs of account takeover or unauthorized API key use.</li>
              <li>Use that violates the Terms &amp; Conditions or this AML/KYC Policy.</li>
            </ul>
            <p className="mt-2">
              Where required by law, we may report suspicious activity to the appropriate
              regulatory or law-enforcement authorities and cooperate with their investigations.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground mb-2">5. Sanctions &amp; Restricted Jurisdictions</h2>
            <p>
              ALPHARAPID does not knowingly provide its services to users located in jurisdictions
              subject to comprehensive sanctions (currently including but not limited to: Cuba,
              Iran, North Korea, Syria, the Crimea, Donetsk, Luhansk, and Zaporizhzhia regions of
              Ukraine). We may use IP-based geolocation and other tools to enforce this. Use of
              VPNs or other tools to circumvent these restrictions is a violation of our Terms.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground mb-2">6. Record Keeping</h2>
            <p>
              We retain account, payment, and audit-trail records for a minimum of 5 years (or
              longer if required by applicable law) for the purposes of fraud prevention, dispute
              resolution, regulatory compliance, and tax reporting.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground mb-2">7. Changes</h2>
            <p>
              This policy may be updated from time to time. The current version is always
              available on this page. Continued use of ALPHARAPID after a change constitutes
              acceptance of the updated policy.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground mb-2">8. Contact</h2>
            <p>
              For questions about this AML/KYC Policy, contact us at{" "}
              <a href="mailto:compliance@alpharapid.com" className="text-primary hover:underline">compliance@alpharapid.com</a>.
            </p>
          </section>

        </div>
      </section>
    </PublicLayout>
  );
}
