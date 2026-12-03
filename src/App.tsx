import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { lazy, Suspense, useEffect } from "react";
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import AuthCallback from "./pages/auth/AuthCallback";
// DashboardLayout lives in src/components; use a correct relative path
import DashboardLayout from "@/components/DashboardLayout";
import Dashboard from "./pages/dashboard/Dashboard";
import CreateSchool from "./pages/dashboard/CreateSchool";
import Applicants from "./pages/dashboard/Applicants";
import ApplicantDetail from "./pages/dashboard/ApplicantDetail";
import Classes from "./pages/dashboard/Classes";
import AdmissionPayments from "./pages/dashboard/AdmissionPayments";
import AdmissionsSettings from "./pages/dashboard/AdmissionsSettings";
import Analytics from "./pages/dashboard/Analytics";
import Payments from "./pages/dashboard/Payments";
import Settings from "./pages/dashboard/Settings";
import PendingVerification from "./pages/dashboard/PendingVerification";
import HomePage from "./pages/HomePage";
import Privacy from "./pages/Privacy";
import TermsAndConditions from "./pages/TermsAndConditions";
import NotFound from "./pages/NotFound";
import { AuthProvider, useAuth } from "./context/AuthContext";

const ParentLayout = lazy(() => import('./pages/parents/ParentLayout'));
const FindSchools = lazy(() => import('./pages/parents/FindSchools'));
const SchoolDetail = lazy(() => import('./pages/parents/SchoolDetail'));
const ApplyToSchool = lazy(() => import('./pages/parents/ApplyToSchool'));
const PaymentCallback = lazy(() => import('./pages/parents/PaymentCallback'));
const ParentAuth = lazy(() => import('./pages/parents/ParentAuth'));
const MyApplications = lazy(() => import('./pages/parents/MyApplications'));

const queryClient = new QueryClient();

const App = () => (
  // 🚨 CRITICAL FIX: AuthProvider MUST be the outermost functional context
  // This ensures the useAuth hook works everywhere.
  <AuthProvider>
    {/* All other contexts and providers that may be required by AuthProvider's children */}
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <ScrollToPageTop />

          <Suspense fallback={<div role="status" className="p-12 text-center">Loading…</div>}>
          <Routes>
            {/* Home Page */}
            <Route path="/" element={<HomePage />} />
            
            <Route path="/parents" element={<ParentLayout />}>
              <Route index element={<FindSchools />} />
              <Route path="discover" element={<FindSchools />} />
              <Route path="schools/:schoolId" element={<SchoolDetail />} />
              <Route path="schools/:schoolId/apply/:classId" element={<ApplyToSchool />} />
              <Route path="applications" element={<MyApplications />} />
              <Route path="auth" element={<ParentAuth />} />
            </Route>

            {/* Legal Pages */}
            <Route path="/payment/callback" element={<PaymentCallback />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<TermsAndConditions />} />

            {/* Auth Routes */}
            <Route path="/auth/login" element={<SchoolAuthPage><Login /></SchoolAuthPage>} />
            <Route path="/auth/register" element={<SchoolAuthPage><Register /></SchoolAuthPage>} />
            <Route path="/auth/callback" element={<AuthCallback />} />

            {/* Dashboard Routes */}
            <Route path="/dashboard" element={<DashboardLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="create-school" element={<CreateSchool />} />
              <Route path="pending-approval" element={<PendingVerification />} />
              <Route path="applicants" element={<Applicants />} />
              <Route path="applicants/:id" element={<ApplicantDetail />} />
              <Route path="classes" element={<Classes />} />
              <Route path="admission-payments" element={<AdmissionPayments />} />
              <Route path="admissions-settings" element={<AdmissionsSettings />} />
              <Route path="analytics" element={<Analytics />} />
              <Route path="payments" element={<Payments />} />
              <Route path="settings" element={<Settings />} />
            </Route>

            {/* 404 */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </AuthProvider>
);

function SchoolAuthPage({ children }: { children: React.ReactNode }) {
  const { session } = useAuth();
  return session ? <Navigate to="/dashboard" replace /> : <>{children}</>;
}

function ScrollToPageTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => { if (!hash) window.scrollTo(0, 0); }, [pathname, hash]);
  return null;
}

export default App;
