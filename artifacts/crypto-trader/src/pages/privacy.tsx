import { PublicLayout } from "@/components/layout/public-layout";
import { Shield } from "lucide-react";

const sections = [
  {
    title: "1. Information We Collect",
    content: `We collect information you provide directly to us when you:\n\n• Create an account (name, email address, password)\n• Connect your Delta Exchange API keys (encrypted and stored securely)\n• Subscribe to a plan (payment details processed by our payment partners)\n• Contact us for support (communication records)\n• Use our Platform (trading activity, logs, preferences)\n\nWe also automatically collect:\n\n• Device and browser information\n• IP address and approximate location\n• Usage data and activity logs within the Platform`,
  },
  {
    title: "2. How We Use Your Information",
    content: `We use the information we collect to:\n\n• Provide, maintain, and improve our services\n• Process transactions and activate your subscription\n• Execute trades on your behalf via Delta Exchange API\n• Send important account and security notifications\n• Respond to your comments, questions, and requests\n• Monitor and analyze usage patterns to improve the Platform\n• Detect, investigate, and prevent fraudulent transactions and abuse\n• Comply with legal obligations`,
  },
  {
    title: "3. API Keys and Trading Data",
    content: `Your Delta Exchange API keys are:\n\n• Encrypted using AES-256 encryption before storage\n• Never transmitted to third parties\n• Used exclusively to execute trades on your behalf on Delta Exchange\n• Stored on secure servers with access controls\n\nYou can delete your API keys from the Platform at any time. We do not store your Delta Exchange account password — only the API keys you explicitly provide.`,
  },
  {
    title: "4. Information Sharing",
    content: `We do not sell, trade, or rent your personal information to third parties. We may share your information with:\n\n• Payment processors (Razorpay, PayU, Stripe, etc.) to process your subscription payments — only the minimum information required\n• Service providers who assist us in operating the Platform under strict confidentiality agreements\n• Law enforcement or government authorities when required by applicable law\n• Successors in the event of a merger, acquisition, or sale of assets\n\nWe will notify you of any such changes that affect your personal data.`,
  },
  {
    title: "5. Data Security",
    content: `We implement industry-standard security measures to protect your personal information:\n\n• AES-256 encryption for sensitive data (API keys, passwords)\n• Secure HTTPS connections for all data transmission\n• Regular security audits and vulnerability assessments\n• Server IP whitelisting for Delta Exchange API calls\n• Access controls limiting who can access your data\n\nHowever, no method of transmission over the Internet or electronic storage is 100% secure. While we strive to use commercially acceptable means to protect your data, we cannot guarantee absolute security.`,
  },
  {
    title: "6. Data Retention",
    content: `We retain your personal information for as long as your account is active or as needed to provide our services. You may request deletion of your account and associated data at any time by contacting us. We may retain certain information as required by law or for legitimate business purposes such as resolving disputes or enforcing our agreements. Trading logs may be retained for up to 2 years for compliance purposes.`,
  },
  {
    title: "7. Your Rights",
    content: `You have the right to:\n\n• Access the personal information we hold about you\n• Correct inaccurate or incomplete information\n• Request deletion of your personal information (subject to legal obligations)\n• Withdraw consent for data processing where consent is the legal basis\n• Data portability — receive your data in a structured, machine-readable format\n• Lodge a complaint with a supervisory authority\n\nTo exercise these rights, contact us at support@alpharapid.com`,
  },
  {
    title: "8. Cookies",
    content: `We use cookies and similar tracking technologies to maintain your session and remember your preferences. Session cookies are deleted when you close your browser. We do not use third-party advertising cookies. You can control cookie settings through your browser settings, though disabling cookies may affect Platform functionality.`,
  },
  {
    title: "9. Third-Party Links",
    content: `Our Platform may contain links to third-party websites including Delta Exchange. This Privacy Policy does not apply to those websites. We encourage you to read the privacy policies of any third-party sites you visit. We are not responsible for the privacy practices of third-party websites.`,
  },
  {
    title: "10. Children's Privacy",
    content: `ALPHARAPID is not intended for use by individuals under the age of 18. We do not knowingly collect personal information from minors. If you believe a minor has provided us with personal information, please contact us and we will promptly delete it.`,
  },
  {
    title: "11. Changes to This Policy",
    content: `We may update this Privacy Policy from time to time. We will notify you of significant changes by email or by posting a prominent notice on our Platform. Continued use of the Platform after changes take effect constitutes acceptance of the updated policy.`,
  },
  {
    title: "12. Contact Us",
    content: `If you have questions, concerns, or requests regarding this Privacy Policy or our data practices, please contact us:\n\nEmail: support@alpharapid.com\nWebsite: /contact`,
  },
];

export default function PrivacyPage() {
  return (
    <PublicLayout>
      <section className="py-20 px-4 sm:px-6 text-center relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/5 to-transparent pointer-events-none" />
        <div className="max-w-2xl mx-auto relative">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-xs text-primary font-medium mb-5">
            <Shield className="w-3.5 h-3.5" />
            Legal
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold text-foreground mb-4 tracking-tight">
            Privacy <span className="text-primary">Policy</span>
          </h1>
          <p className="text-muted-foreground">Last updated: April 2026</p>
        </div>
      </section>

      <section className="pb-20 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto">
          <div className="bg-card border border-border rounded-2xl p-6 sm:p-10 space-y-8">
            <div className="p-4 rounded-xl bg-primary/5 border border-primary/20">
              <p className="text-xs text-primary font-medium">
                Your privacy matters to us. We are committed to protecting your personal information and being transparent about how we use it.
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
