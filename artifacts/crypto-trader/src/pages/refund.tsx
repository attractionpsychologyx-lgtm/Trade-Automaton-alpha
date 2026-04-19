import { PublicLayout } from "@/components/layout/public-layout";
import { Receipt } from "lucide-react";

export default function RefundPage() {
  return (
    <PublicLayout>
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center">
            <Receipt className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold text-foreground">Refund &amp; Cancellation Policy</h1>
            <p className="text-xs text-muted-foreground mt-1">Last updated: April 2026</p>
          </div>
        </div>

        <div className="prose prose-invert max-w-none space-y-6 text-sm text-muted-foreground leading-relaxed">

          <section>
            <h2 className="text-lg font-bold text-foreground mb-2">1. Overview</h2>
            <p>
              ALPHARAPID is a digital subscription-based Software-as-a-Service (SaaS) product that
              provides access to automated algorithmic trading software. This policy describes the
              circumstances under which subscription fees may be refunded and the cancellation
              process for active subscriptions.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground mb-2">2. 7-Day Money-Back Guarantee</h2>
            <p>
              We offer a <strong className="text-foreground">7-day money-back guarantee</strong> on
              your <strong className="text-foreground">first ever paid subscription</strong>, subject to the
              following conditions:
            </p>
            <ul className="list-disc pl-6 space-y-1 mt-2">
              <li>The refund request must be raised within 7 calendar days of the original payment date.</li>
              <li>The refund applies only to the <em>first</em> subscription purchased on a given account — renewals and subsequent purchases are non-refundable.</li>
              <li>Refunds will not be granted if the platform has been used to execute more than 25 automated trades during the trial period (we treat this as material usage).</li>
              <li>The refund is processed back to the original payment method within 5–10 business days.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground mb-2">3. Non-Refundable Cases</h2>
            <p>Refunds will <strong className="text-foreground">not</strong> be issued in the following cases:</p>
            <ul className="list-disc pl-6 space-y-1 mt-2">
              <li>Subscription renewals (after the first purchase).</li>
              <li>Trading losses incurred while using ALPHARAPID. Trading involves risk of loss; we provide software, not investment outcomes.</li>
              <li>API key misconfiguration, exchange-side errors, or insufficient balance on the user's exchange account.</li>
              <li>Termination of an account due to violation of our Terms &amp; Conditions or Acceptable Use Policy.</li>
              <li>Subscriptions purchased more than 7 days ago.</li>
              <li>Partial-month / unused-period refunds for the running subscription cycle.</li>
              <li>Crypto-currency payments where the network confirmation is delayed beyond our control.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground mb-2">4. How to Request a Refund</h2>
            <p>
              To request a refund eligible under Section 2, email{" "}
              <a href="mailto:support@alpharapid.com" className="text-primary hover:underline">support@alpharapid.com</a>{" "}
              from the email address registered on your account, including:
            </p>
            <ul className="list-disc pl-6 space-y-1 mt-2">
              <li>Your registered email and account ID.</li>
              <li>Invoice number / transaction reference of the payment.</li>
              <li>Reason for the refund request.</li>
            </ul>
            <p className="mt-2">
              We will respond within 2 business days. Approved refunds are processed within 5–10
              business days back to the original payment method. The exact credit time depends on
              your bank or payment provider.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground mb-2">5. Cancellation</h2>
            <p>
              You can cancel your subscription at any time from your account dashboard or by
              contacting support. After cancellation:
            </p>
            <ul className="list-disc pl-6 space-y-1 mt-2">
              <li>Auto-trading remains active until the end of your current paid period.</li>
              <li>The subscription will not auto-renew (we currently do not auto-renew without explicit user action).</li>
              <li>Your account, settings, and historical data are preserved — you can resume any time by purchasing a new plan.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground mb-2">6. Chargebacks &amp; Disputes</h2>
            <p>
              We strongly encourage users to contact us first before initiating a chargeback with
              their bank or card issuer. Chargebacks raised before contacting our support team may
              result in immediate termination of the account. We will defend chargebacks for any
              subscriptions where service was clearly delivered (logged trades, accessed dashboard,
              etc.).
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground mb-2">7. Changes to This Policy</h2>
            <p>
              ALPHARAPID may revise this Refund &amp; Cancellation Policy from time to time. The
              updated version will be posted on this page with a new "Last updated" date. Continued
              use of the service after changes constitutes acceptance of the revised policy.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground mb-2">8. Contact</h2>
            <p>
              For any questions or refund requests, contact us at{" "}
              <a href="mailto:support@alpharapid.com" className="text-primary hover:underline">support@alpharapid.com</a>.
            </p>
          </section>

        </div>
      </section>
    </PublicLayout>
  );
}
