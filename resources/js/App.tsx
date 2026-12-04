import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import { ProtectedRoute } from "./components/auth/ProtectedRoute";
import Auth from "./pages/Auth";
import Verify from "./pages/Verify";
import Home from "./pages/Home";
import AdminDashboard from "./pages/admin/AdminDashboard";
import InternManagement from "./pages/admin/InternManagement";
import BatchMessaging from "./pages/admin/BatchMessaging";
import CertificateManagement from "./pages/admin/CertificateManagement";
import StaffManagement from "./pages/admin/StaffManagement";
import FormManagement from "./pages/admin/FormManagement";
import FormBuilder from "./pages/admin/FormBuilder";
import FormAnalytics from "./pages/admin/FormAnalytics";
import ApplicationManagement from "./pages/admin/ApplicationManagement";
import Reports from "./pages/admin/Reports";
import Settings from "./pages/admin/Settings";
import InternDashboard from "./pages/intern/InternDashboard";
import InternCertificate from "./pages/intern/InternCertificate";
import StaffDashboard from "./pages/staff/StaffDashboard";
import StaffAssessments from "./pages/staff/StaffAssessments";
import StaffSettings from "./pages/staff/StaffSettings";
import ApplicationForm from "./pages/apply/ApplicationForm";
import ApplicationStatusCheck from "./pages/apply/ApplicationStatusCheck";
import ConfirmApplication from "./pages/apply/ConfirmApplication";
import JobFormBuilder from "./pages/admin/JobFormBuilder";
import JobApplicationManagement from "./pages/admin/JobApplicationManagement";
import JobApplicationForm from "./pages/apply/JobApplicationForm";
import NotificationReports from "./pages/admin/NotificationReports";
import NotFound from "./pages/NotFound";
import { Unsubscribe } from "./pages/Unsubscribe";

const queryClient = new QueryClient();

// Main application component
const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Auth />} />
            <Route path="/auth" element={<Navigate to="/login" replace />} />
            <Route path="/verify" element={<Verify />} />
            <Route path="/unsubscribe" element={<Unsubscribe />} />
            
            {/* Public Application Routes */}
            <Route path="/apply" element={<Navigate to="/" replace />} />
            <Route path="/jobs" element={<Navigate to="/" replace />} />
            <Route path="/apply/:slug" element={<ApplicationForm />} />
            <Route path="/apply/job/:slug" element={<JobApplicationForm />} />
            <Route path="/c/:token" element={<ConfirmApplication />} />
            <Route path="/confirm-application/:token" element={<ConfirmApplication />} />
            <Route path="/status" element={<ApplicationStatusCheck />} />
            
            {/* Admin Routes */}
            <Route path="/admin" element={<ProtectedRoute allowedRoles={['admin']}><AdminDashboard /></ProtectedRoute>} />
            <Route path="/admin/interns" element={<ProtectedRoute allowedRoles={['admin']}><InternManagement /></ProtectedRoute>} />
            <Route path="/admin/batch-messaging" element={<ProtectedRoute allowedRoles={['admin']}><BatchMessaging /></ProtectedRoute>} />
            <Route path="/admin/departments" element={<ProtectedRoute allowedRoles={['admin']}><StaffManagement /></ProtectedRoute>} />
            <Route path="/admin/certificates" element={<ProtectedRoute allowedRoles={['admin']}><CertificateManagement /></ProtectedRoute>} />
            <Route path="/admin/staff" element={<ProtectedRoute allowedRoles={['admin']}><StaffManagement /></ProtectedRoute>} />
            <Route path="/admin/forms" element={<ProtectedRoute allowedRoles={['admin']}><FormManagement /></ProtectedRoute>} />
            <Route path="/admin/forms/new" element={<ProtectedRoute allowedRoles={['admin']}><FormBuilder /></ProtectedRoute>} />
            <Route path="/admin/forms/:id" element={<ProtectedRoute allowedRoles={['admin']}><FormBuilder /></ProtectedRoute>} />
            <Route path="/admin/forms/:id/analytics" element={<ProtectedRoute allowedRoles={['admin']}><FormAnalytics /></ProtectedRoute>} />
            <Route path="/admin/job-forms" element={<ProtectedRoute allowedRoles={['admin']}><FormManagement /></ProtectedRoute>} />
            <Route path="/admin/job-forms/new" element={<ProtectedRoute allowedRoles={['admin']}><JobFormBuilder /></ProtectedRoute>} />
            <Route path="/admin/job-forms/:id" element={<ProtectedRoute allowedRoles={['admin']}><JobFormBuilder /></ProtectedRoute>} />
            <Route path="/admin/job-forms/:id/analytics" element={<ProtectedRoute allowedRoles={['admin']}><FormAnalytics /></ProtectedRoute>} />
            <Route path="/admin/applications" element={<ProtectedRoute allowedRoles={['admin']}><ApplicationManagement /></ProtectedRoute>} />
            <Route path="/admin/job-applications" element={<ProtectedRoute allowedRoles={['admin']}><JobApplicationManagement /></ProtectedRoute>} />
            <Route path="/admin/job-batch-messaging" element={<ProtectedRoute allowedRoles={['admin']}><BatchMessaging /></ProtectedRoute>} />
            <Route path="/admin/notification-reports" element={<ProtectedRoute allowedRoles={['admin']}><NotificationReports /></ProtectedRoute>} />
            <Route path="/admin/notification-logs" element={<ProtectedRoute allowedRoles={['admin']}><NotificationReports /></ProtectedRoute>} />
            <Route path="/admin/reports" element={<ProtectedRoute allowedRoles={['admin']}><Reports /></ProtectedRoute>} />
            <Route path="/admin/roles" element={<ProtectedRoute allowedRoles={['admin']}><StaffManagement /></ProtectedRoute>} />
            <Route path="/admin/positions" element={<ProtectedRoute allowedRoles={['admin']}><StaffManagement /></ProtectedRoute>} />
            <Route path="/admin/settings" element={<ProtectedRoute allowedRoles={['admin']}><Settings /></ProtectedRoute>} />
            
            {/* Staff Routes */}
            <Route path="/staff" element={<ProtectedRoute allowedRoles={['staff']}><StaffDashboard /></ProtectedRoute>} />
            <Route path="/staff/assessments" element={<ProtectedRoute allowedRoles={['staff']}><StaffAssessments /></ProtectedRoute>} />
            <Route path="/staff/settings" element={<ProtectedRoute allowedRoles={['staff']}><StaffSettings /></ProtectedRoute>} />
            
            {/* Intern Routes */}
            <Route path="/intern" element={<ProtectedRoute allowedRoles={['intern']}><InternDashboard /></ProtectedRoute>} />
            <Route path="/intern/certificate" element={<ProtectedRoute allowedRoles={['intern']}><InternCertificate /></ProtectedRoute>} />
            
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
