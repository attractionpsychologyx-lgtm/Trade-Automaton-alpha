import { PublicLayout } from "@/components/layout/public-layout";
import { Cookie } from "lucide-react";

export default function CookiesPage() {
  return (
    <PublicLayout>
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-12 h-12 rounded-xl bg-purple-500/10 border border-purple-500/25 flex items-center justify-center">
            <Cookie className="w-6 h-6 text-purple-400" />
          </div>
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold text-foreground">Cookie Policy</h1>
            <p className="text-xs text-muted-foreground mt-1">Last updated: April 2026</p>
          </div>
        </div>

        <div className="space-y-6 text-sm text-muted-foreground leading-relaxed">

          <section>
            <h2 className="text-lg font-bold text-foreground mb-2">1. What Are Cookies?</h2>
            <p>
              Cookies are small text files that are placed on your device by websites you visit.
              They are widely used to make websites work, work more efficiently, and provide
              information to site operators.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground mb-2">2. Cookies We Use</h2>
            <p>ALPHARAPID uses only cookies that are strictly necessary to operate the service:</p>
            <div className="border border-border rounded-xl overflow-hidden mt-3">
              <table className="w-full text-xs">
                <thead className="bg-card">
                  <tr className="text-left text-foreground">
                    <th className="px-3 py-2 font-semibold">Cookie</th>
                    <th className="px-3 py-2 font-semibold">Purpose</th>
                    <th className="px-3 py-2 font-semibold">Lifetime</th>
                  </tr>
                </thead>
                <tbody className="text-muted-foreground">
                  <tr className="border-t border-border">
                    <td className="px-3 py-2 font-mono">connect.sid</td>
                    <td className="px-3 py-2">Login session identifier — keeps you signed in.</td>
                    <td className="px-3 py-2">7 days</td>
                  </tr>
                  <tr className="border-t border-border">
                    <td className="px-3 py-2 font-mono">XSRF-TOKEN</td>
                    <td className="px-3 py-2">Protects against cross-site request forgery on form submissions.</td>
                    <td className="px-3 py-2">Session</td>
                  </tr>
                  <tr className="border-t border-border">
                    <td className="px-3 py-2 font-mono">currency-pref</td>
                    <td className="px-3 py-2">Remembers your preferred currency display (USD / INR).</td>
                    <td className="px-3 py-2">90 days</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="mt-3">
              We do <strong className="text-foreground">not</strong> use third-party advertising
              cookies, behavioral retargeting, or social-media tracking pixels.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground mb-2">3. Analytics</h2>
            <p>
              We may use first-party privacy-respecting analytics (such as Plausible or
              self-hosted analytics) to understand aggregate site usage. These do not place
              tracking cookies and do not identify individual users.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground mb-2">4. Managing Cookies</h2>
            <p>
              You can control or delete cookies through your browser settings. However, disabling
              the strictly-necessary cookies above will prevent you from logging into the
              ALPHARAPID dashboard.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground mb-2">5. Updates</h2>
            <p>
              We may update this Cookie Policy from time to time. The current version is always
              available on this page.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground mb-2">6. Contact</h2>
            <p>
              Questions? Email us at{" "}
              <a href="mailto:support@alpharapid.com" className="text-primary hover:underline">support@alpharapid.com</a>.
            </p>
          </section>

        </div>
      </section>
    </PublicLayout>
  );
}
