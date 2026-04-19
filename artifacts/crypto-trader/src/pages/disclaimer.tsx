import { PublicLayout } from "@/components/layout/public-layout";
import { AlertTriangle } from "lucide-react";

export default function DisclaimerPage() {
  return (
    <PublicLayout>
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center">
            <AlertTriangle className="w-6 h-6 text-amber-400" />
          </div>
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold text-foreground">Risk Disclaimer</h1>
            <p className="text-xs text-muted-foreground mt-1">Last updated: April 2026</p>
          </div>
        </div>

        <div className="border border-amber-500/30 bg-amber-500/5 rounded-xl p-5 mb-6">
          <p className="text-sm text-amber-300 font-semibold mb-1">⚠ Read this carefully before using ALPHARAPID.</p>
          <p className="text-xs text-amber-200/90">
            Automated cryptocurrency trading carries a high level of risk and is not suitable for every investor. You may lose some or all of your invested capital.
          </p>
        </div>

        <div className="space-y-6 text-sm text-muted-foreground leading-relaxed">

          <section>
            <h2 className="text-lg font-bold text-foreground mb-2">1. Not Financial or Investment Advice</h2>
            <p>
              ALPHARAPID is a Software-as-a-Service (SaaS) product that provides automated trade
              execution software. We are <strong className="text-foreground">not</strong> a registered
              investment advisor, broker-dealer, financial planner, or licensed financial
              institution in any jurisdiction. Nothing on this website, in our software, or in any
              communication from us constitutes investment, legal, tax, or financial advice.
            </p>
            <p>
              You should consult a qualified, licensed professional in your jurisdiction before
              making any financial or trading decisions.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground mb-2">2. High Risk of Loss</h2>
            <p>
              Cryptocurrency trading — especially leveraged or derivatives trading — involves
              substantial risk and may not be suitable for all investors. The high degree of
              leverage that exchanges may offer can work for or against you. You should carefully
              consider your investment objectives, level of experience, and risk appetite before
              deciding to trade.
            </p>
            <p>
              <strong className="text-foreground">
                You may lose some or all of your initial investment. Only trade with funds that you
                can afford to lose.
              </strong>
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground mb-2">3. No Guarantee of Performance</h2>
            <p>
              Past performance of our algorithm — whether shown in marketing material, blog posts,
              backtests, or live results — is <strong className="text-foreground">not</strong> a
              reliable indicator of future results. Backtested results have inherent limitations
              and may not reflect the impact of slippage, exchange downtime, liquidity, market
              conditions, or other real-world factors. Live trading results vary significantly
              between users due to differences in account size, exchange, leverage, latency, and
              configuration.
            </p>
            <p>
              ALPHARAPID does <strong className="text-foreground">not</strong> guarantee any specific
              return, profit, or trading outcome.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground mb-2">4. Algorithmic / Automated Trading Risks</h2>
            <ul className="list-disc pl-6 space-y-1 mt-2">
              <li>Algorithms can and do produce losing trades, including consecutive losing trades.</li>
              <li>Software, server, network, exchange API, or third-party outages may cause missed orders, partial fills, duplicate orders, or delayed execution.</li>
              <li>Sudden market events ("black swan" moves) can result in losses larger than expected, including losses exceeding stop-loss levels.</li>
              <li>Changes in exchange fees, funding rates, or maintenance margin can materially affect outcomes.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground mb-2">5. Regulatory &amp; Jurisdictional Risk</h2>
            <p>
              Cryptocurrency regulations vary significantly between jurisdictions and change
              frequently. You are solely responsible for ensuring that your use of ALPHARAPID and
              your trading activity is legal in your country of residence and complies with all
              applicable laws, including tax obligations.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground mb-2">6. Third-Party Exchanges</h2>
            <p>
              ALPHARAPID connects to third-party cryptocurrency exchanges via their official APIs.
              We are not responsible for the security, availability, solvency, listing decisions,
              policies, or any actions of those exchanges. Funds remain held at the exchange of
              your choice — we never take custody of your funds.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground mb-2">7. Limitation of Liability</h2>
            <p>
              By using ALPHARAPID, you acknowledge and accept all risks described above. To the
              maximum extent permitted by law, ALPHARAPID, its operators, employees, and affiliates
              are not liable for any loss of capital, profit, opportunity, data, or any
              consequential damages arising from your use of, or inability to use, the service.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground mb-2">8. Acknowledgment</h2>
            <p>
              By creating an account and using ALPHARAPID, you acknowledge that you have read,
              understood, and accepted this Risk Disclaimer in full.
            </p>
          </section>

        </div>
      </section>
    </PublicLayout>
  );
}
