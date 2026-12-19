import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ScrollToTop from './components/ScrollToTop';
import AnalyticsBridge from '@/components/AnalyticsBridge';
// Add page imports here
import Layout from "@/components/Layout";
import Projects from "@/pages/Projects";
import BuildWizard from "@/pages/BuildWizard";
import Library from "@/pages/Library";
import Releases from "@/pages/Releases";
import Pipeline from "@/pages/Pipeline";
import Settings from "@/pages/Settings";
import About from "@/pages/About";
import AdminCodes from "@/pages/AdminCodes";
import SkillBuilder from "@/pages/SkillBuilder";
import Testers from "@/pages/Testers";
import TesterDashboard from "@/pages/TesterDashboard";
import Reports from "@/pages/Reports";
import Analytics from "@/pages/Analytics";
import Pricing from "@/pages/Pricing";
import ThankYou from "@/pages/ThankYou";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import ForgotPassword from "@/pages/ForgotPassword";
import ResetPassword from "@/pages/ResetPassword";
import OAuthConsent from "@/pages/OAuthConsent";
import Terms from "@/pages/Terms";
import TestPortal from "@/pages/TestPortal";

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();

  // Public payment-return route: buyers may not have an account, so render it
  // without the auth gate (see the checkout `thankYouPageUrl`).
  if (window.location.pathname === "/ThankYou") {
    return <ThankYou />;
  }

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  // Handle authentication errors
  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      // Redirect to login automatically
      navigateToLogin();
      return null;
    }
  }

  // Render the main app
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Projects />} />
        <Route path="/build/:projectId" element={<BuildWizard />} />
        <Route path="/library" element={<Library />} />
        <Route path="/releases" element={<Releases />} />
        <Route path="/pipeline" element={<Pipeline />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/about" element={<About />} />
        <Route path="/admin-codes" element={<AdminCodes />} />
        <Route path="/testers" element={<Testers />} />
        <Route path="/tester-dashboard" element={<TesterDashboard />} />
        <Route path="/skills" element={<SkillBuilder />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/analytics" element={<Analytics />} />
        <Route path="/pricing" element={<Pricing />} />
        <Route path="/ThankYou" element={<ThankYou />} />
      </Route>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/oauth/consent" element={<OAuthConsent />} />
      <Route path="/terms" element={<Terms />} />
      <Route path="/portal" element={<TestPortal />} />
      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};


function App() {

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <ScrollToTop />
          <AnalyticsBridge />
          <AuthenticatedApp />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App