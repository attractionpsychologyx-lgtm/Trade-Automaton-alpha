import { PublicLayout } from "@/components/layout/public-layout";
import { FileText } from "lucide-react";

const sections = [
  {
    title: "1. Acceptance of Terms",
    content: `By accessing or using ALPHARAPID ("the Platform"), you agree to be bound by these Terms and Conditions. If you do not agree to these terms, please do not use our service. We reserve the right to update these terms at any time, and continued use of the Platform constitutes acceptance of the updated terms.`,
  },
  {
    title: "2. Description of Service",
    content: `ALPHARAPID is an automated crypto trading platform designed to execute trades on Delta Exchange India based on TradingView webhook signals. The Platform allows users to connect their Delta Exchange API keys, subscribe to trading strategies, and have trades executed automatically on their behalf.`,
  },
  {
    title: "3. User Accounts",
    content: `You must register for an account to use our services. You are responsible for maintaining the confidentiality of your account credentials. You must provide accurate and complete information during registration and keep your account information updated. You are solely responsible for all activities that occur under your account. You must notify us immediately of any unauthorized access or security breach.`,
  },
  {
    title: "4. API Keys and Trading",
    content: `By providing your Delta Exchange API keys to ALPHARAPID, you authorize us to execute trades on your behalf. You acknowledge that:\n\n• Cryptocurrency trading involves substantial risk of loss\n• Past performance of any strategy does not guarantee future results\n• You are solely responsible for all trading losses\n• We are not financial advisors and nothing on this Platform constitutes financial advice\n• You must ensure your API keys have appropriate trading permissions set on Delta Exchange\n• You should whitelist our server IP address on Delta Exchange for security`,
  },
  {
    title: "5. Subscription Plans and Payments",
    content: `Access to premium features requires a paid subscription. Subscription fees are charged as per the selected plan. Payments are processed through our supported payment gateways. Offline payments are subject to manual verification by our team. Subscriptions do not auto-renew; you must manually renew before expiry. Refunds are not provided for partially used subscription periods except in cases of platform failure attributable solely to ALPHARAPID.`,
  },
  {
    title: "6. Risk Disclaimer",
    content: `CRYPTOCURRENCY TRADING IS HIGHLY SPECULATIVE AND INVOLVES SUBSTANTIAL RISK OF LOSS. YOU MAY LOSE ALL OF YOUR INVESTED CAPITAL. ALPHARAPID DOES NOT GUARANTEE ANY SPECIFIC TRADING RESULTS OR PROFITS. THE TRADING STRATEGIES AVAILABLE ON OUR PLATFORM ARE PROVIDED FOR EDUCATIONAL AND AUTOMATION PURPOSES ONLY AND DO NOT CONSTITUTE INVESTMENT ADVICE. YOU SHOULD ONLY TRADE WITH FUNDS YOU CAN AFFORD TO LOSE.`,
  },
  {
    title: "7. Prohibited Activities",
    content: `You agree not to:\n\n• Use the Platform for any illegal purpose or in violation of applicable laws\n• Attempt to reverse engineer, hack, or compromise the Platform's security\n• Share your account credentials with others\n• Use automated bots or scrapers to access the Platform\n• Attempt to manipulate or interfere with trading systems\n• Misrepresent your identity or affiliation`,
  },
  {
    title: "8. Limitation of Liability",
    content: `To the maximum extent permitted by applicable law, ALPHARAPID shall not be liable for any indirect, incidental, special, consequential, or punitive damages, including but not limited to trading losses, loss of profits, loss of data, or business interruption arising from your use of the Platform. Our total liability shall not exceed the amount paid by you for the Platform in the three months preceding the claim.`,
  },
  {
    title: "9. Service Availability",
    content: `We strive to maintain high availability but do not guarantee uninterrupted service. The Platform may be temporarily unavailable due to maintenance, updates, or circumstances beyond our control including exchange API downtime. We are not responsible for missed trades or losses resulting from service interruptions.`,
  },
  {
    title: "10. Termination",
    content: `We reserve the right to suspend or terminate your account at our discretion if you violate these Terms. You may terminate your account at any time by contacting us. Upon termination, your access to the Platform will cease and any active trading will be stopped.`,
  },
  {
    title: "11. Governing Law",
    content: `These Terms shall be governed by and construed in accordance with the laws of India. Any disputes arising shall be subject to the exclusive jurisdiction of the courts of India.`,
  },
  {
    title: "12. Contact",
    content: `For questions about these Terms, please contact us at support@alpharapid.com or visit our Contact page.`,
  },
];

export default function TermsPage() {
  return (
    <PublicLayout>
      <section className="py-20 px-4 sm:px-6 text-center relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/5 to-transparent pointer-events-none" />
        <div className="max-w-2xl mx-auto relative">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-xs text-primary font-medium mb-5">
            <FileText className="w-3.5 h-3.5" />
            Legal
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold text-foreground mb-4 tracking-tight">
            Terms & <span className="text-primary">Conditions</span>
          </h1>
          <p className="text-muted-foreground">Last updated: April 2026</p>
        </div>
      </section>

      <section className="pb-20 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto">
          <div className="bg-card border border-border rounded-2xl p-6 sm:p-10 space-y-8">
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20">
              <p className="text-xs text-amber-400 font-medium">
                ⚠ Important: Cryptocurrency trading involves significant financial risk. Please read these terms carefully before using ALPHARAPID.
              </p>
            </div>
            {sections.map((section) => (
              <div key={section.title} className="space-y-3">
                <h2 className="text-base font-bold text-foreground">{section.title}</h2>
                <div className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
                  {section.content}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
