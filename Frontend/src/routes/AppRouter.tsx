import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import {
  ChangePasswordPage,
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
  VerifyEmailPage,
} from '@/features/auth';
import { CatalogModulePage } from '@/features/catalog';
import { RoleDashboardPage } from '@/features/dashboard';
import { EnrollmentModulePage } from '@/features/enrollment';
import {
  FrontDeskModulePage,
  MembershipsModulePage,
  UsersManagementModulePage,
} from '@/features/memberships';
import { PaymentsModulePage } from '@/features/payments';
import { ReportsModulePage } from '@/features/reports';
import { SchedulingModulePage } from '@/features/scheduling';
import { PAYMENT_ROLES } from '@/config/navigation';
import { FRONT_DESK_ROLES, STAFF_ROLES, USER_ROLES } from '@/lib/roles';
import { HomePage } from '@/pages/HomePage';
import { UnauthorizedPage } from '@/pages/UnauthorizedPage';
import { GuestOnlyRoute } from './GuestOnlyRoute';
import { ProtectedRoute } from './ProtectedRoute';

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/unauthorized" element={<UnauthorizedPage />} />

        <Route element={<GuestOnlyRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Route>

        <Route path="/verify-email" element={<VerifyEmailPage />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route element={<ProtectedRoute allowedRoles={[USER_ROLES.CENTER_MANAGER]} />}>
              <Route
                path="/dashboard/manager"
                element={<RoleDashboardPage expectedRole={USER_ROLES.CENTER_MANAGER} />}
              />
              <Route path="/users/*" element={<UsersManagementModulePage />} />
              <Route path="/reports/*" element={<ReportsModulePage />} />
            </Route>

            <Route element={<ProtectedRoute allowedRoles={[USER_ROLES.RECEPTIONIST]} />}>
              <Route
                path="/dashboard/receptionist"
                element={<RoleDashboardPage expectedRole={USER_ROLES.RECEPTIONIST} />}
              />
            </Route>

            <Route element={<ProtectedRoute allowedRoles={[USER_ROLES.COACH]} />}>
              <Route
                path="/dashboard/coach"
                element={<RoleDashboardPage expectedRole={USER_ROLES.COACH} />}
              />
            </Route>

            <Route element={<ProtectedRoute allowedRoles={[USER_ROLES.MEMBER]} />}>
              <Route
                path="/dashboard/member"
                element={<RoleDashboardPage expectedRole={USER_ROLES.MEMBER} />}
              />
            </Route>

            <Route element={<ProtectedRoute allowedRoles={FRONT_DESK_ROLES} />}>
              <Route path="/front-desk/*" element={<FrontDeskModulePage />} />
            </Route>

            <Route element={<ProtectedRoute allowedRoles={STAFF_ROLES} />}>
              <Route path="/scheduling/*" element={<SchedulingModulePage />} />
            </Route>

            <Route element={<ProtectedRoute allowedRoles={PAYMENT_ROLES} />}>
              <Route path="/payments/*" element={<PaymentsModulePage />} />
            </Route>

            {/* Module wildcards allow each track to add nested <Routes> without editing AppRouter */}
            <Route path="/memberships/*" element={<MembershipsModulePage />} />
            <Route path="/catalog/*" element={<CatalogModulePage />} />
            <Route path="/bookings/*" element={<EnrollmentModulePage />} />
            <Route path="/change-password" element={<ChangePasswordPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
