import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as SonnerToaster } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/lib/auth-context";
import LoginPage from "@/pages/login";
import RegisterPage from "@/pages/register";
import VerifyEmailPage from "@/pages/verify-email";
import ForgotPasswordPage from "@/pages/forgot-password";
import ResetPasswordPage from "@/pages/reset-password";
import DashboardPage from "@/pages/dashboard";
import StrategyPerformancePage from "@/pages/strategy-performance";
import AccountPerformancePage from "@/pages/account-performance";
import ApiKeysPage from "@/pages/api-keys";
import SubscriptionPage from "@/pages/subscription";
import CheckoutPage from "@/pages/checkout";
import StrategiesPage from "@/pages/strategies";
import TradingPage from "@/pages/trading";
import TradeLogsPage from "@/pages/logs-trades";
import WebhookLogsPage from "@/pages/logs-webhooks";
import NotFound from "@/pages/not-found";
import AdminOverviewPage from "@/pages/admin/index";
import AdminUsersPage from "@/pages/admin/users";
import AdminPlansPage from "@/pages/admin/plans";
import AdminStrategyPage from "@/pages/admin/strategy";
import AdminPaymentsPage from "@/pages/admin/payments";
import AdminEmailPage from "@/pages/admin/email";
import AdminBillingPage from "@/pages/admin/billing";
import AdminBusinessSettingsPage from "@/pages/admin/business-settings";
import AdminCouponsPage from "@/pages/admin/coupons";
import AdminBlogPage from "@/pages/admin/blog";
import AdminTestimonialsPage from "@/pages/admin/testimonials";
import AdminFaqsPage from "@/pages/admin/faqs";
import FaqPage from "@/pages/faq";
import BillingPage from "@/pages/billing";
import SettingsPage from "@/pages/settings";
import HomePage from "@/pages/home";
import ContactPage from "@/pages/contact";
import TermsPage from "@/pages/terms";
import PrivacyPage from "@/pages/privacy";
import RefundPage from "@/pages/refund";
import DisclaimerPage from "@/pages/disclaimer";
import AmlKycPage from "@/pages/aml-kyc";
import CookiesPage from "@/pages/cookies";
import HowToConnectPage from "@/pages/how-to-connect";
import HowToConnectDeltaPage from "@/pages/how-to-connect-delta";
import HowToConnectBinancePage from "@/pages/how-to-connect-binance";
import PublicStrategiesPage from "@/pages/strategies-public";
import StrategyPreviewPage from "@/pages/strategy-preview";
import BlogPage, { BlogPostPage } from "@/pages/blog";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        const err = error as { response?: { status?: number } };
        if (err?.response?.status === 401) return false;
        return failureCount < 2;
      },
    },
  },
});

function Router() {
  return (
    <Switch>
      <Route path="/" component={HomePage} />
      <Route path="/contact" component={ContactPage} />
      <Route path="/terms" component={TermsPage} />
      <Route path="/privacy" component={PrivacyPage} />
      <Route path="/refund" component={RefundPage} />
      <Route path="/disclaimer" component={DisclaimerPage} />
      <Route path="/aml-kyc" component={AmlKycPage} />
      <Route path="/cookies" component={CookiesPage} />
      <Route path="/how-to-connect" component={HowToConnectPage} />
      <Route path="/how-to-connect-delta" component={HowToConnectDeltaPage} />
      <Route path="/how-to-connect-binance" component={HowToConnectBinancePage} />
      <Route path="/our-strategies" component={PublicStrategiesPage} />
      <Route path="/strategies/:slug/preview">
        {(params) => <StrategyPreviewPage slug={params.slug} />}
      </Route>
      <Route path="/blog" component={BlogPage} />
      <Route path="/blog/:slug">
        {(params) => <BlogPostPage slug={params.slug} />}
      </Route>
      <Route path="/login" component={LoginPage} />
      <Route path="/register" component={RegisterPage} />
      <Route path="/verify-email" component={VerifyEmailPage} />
      <Route path="/forgot-password" component={ForgotPasswordPage} />
      <Route path="/reset-password" component={ResetPasswordPage} />
      <Route path="/dashboard" component={DashboardPage} />
      <Route path="/strategies/:id/performance" component={StrategyPerformancePage} />
      <Route path="/accounts/:apiKeyId/performance" component={AccountPerformancePage} />
      <Route path="/api-keys" component={ApiKeysPage} />
      <Route path="/subscription" component={SubscriptionPage} />
      <Route path="/checkout" component={CheckoutPage} />
      <Route path="/strategies" component={StrategiesPage} />
      <Route path="/trading" component={TradingPage} />
      <Route path="/logs/trades" component={TradeLogsPage} />
      <Route path="/logs/webhooks" component={WebhookLogsPage} />
      <Route path="/admin" component={AdminOverviewPage} />
      <Route path="/admin/users" component={AdminUsersPage} />
      <Route path="/admin/plans" component={AdminPlansPage} />
      <Route path="/admin/strategy" component={AdminStrategyPage} />
      <Route path="/admin/payments" component={AdminPaymentsPage} />
      <Route path="/admin/email" component={AdminEmailPage} />
      <Route path="/admin/billing" component={AdminBillingPage} />
      <Route path="/admin/business-settings" component={AdminBusinessSettingsPage} />
      <Route path="/admin/coupons" component={AdminCouponsPage} />
      <Route path="/admin/blog" component={AdminBlogPage} />
      <Route path="/admin/testimonials" component={AdminTestimonialsPage} />
      <Route path="/admin/faqs" component={AdminFaqsPage} />
      <Route path="/faq" component={FaqPage} />
      <Route path="/billing" component={BillingPage} />
      <Route path="/settings" component={SettingsPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Router />
          </WouterRouter>
          <Toaster />
          <SonnerToaster position="bottom-right" theme="dark" richColors closeButton />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
