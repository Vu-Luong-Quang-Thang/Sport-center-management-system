import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import {
  ChangePasswordPage,
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
  RoleDashboardPage,
  UnauthorizedPage,
  VerifyEmailPage,
  useAuth,
} from '@/features/auth';
import { BookingsModulePage } from '@/features/bookings';
import { CatalogModulePage } from '@/features/catalog';
import {
  FrontDeskModulePage,
  MembershipsModulePage,
  UsersManagementModulePage,
} from '@/features/memberships';
import { SchedulingModulePage } from '@/features/scheduling';
import { FRONT_DESK_ROLES, STAFF_ROLES, USER_ROLES, getRoleHomePath } from '@/lib/roles';
import { GuestOnlyRoute } from './GuestOnlyRoute';
import { ProtectedRoute } from './ProtectedRoute';

function RootRedirect() {
  const { isAuthenticated, isLoading, role } = useAuth();
  if (isLoading) {
    return <LoadingScreen />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <Navigate to={getRoleHomePath(role)} replace />;
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<RootRedirect />} />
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
              <Route path="/users" element={<UsersManagementModulePage />} />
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
              <Route path="/front-desk" element={<FrontDeskModulePage />} />
            </Route>

            <Route element={<ProtectedRoute allowedRoles={STAFF_ROLES} />}>
              <Route path="/catalog" element={<CatalogModulePage />} />
              <Route path="/scheduling" element={<SchedulingModulePage />} />
            </Route>

            <Route path="/memberships" element={<MembershipsModulePage />} />
            <Route path="/bookings" element={<BookingsModulePage />} />
            <Route path="/change-password" element={<ChangePasswordPage />} />
          </Route>
        </Route>

        <Route path="*" element={<RootRedirect />} />
      </Routes>
    </BrowserRouter>
  );
}
