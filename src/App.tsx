import React, { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { Toaster } from 'react-hot-toast';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ProtectedRoute, RoleRoute } from './routes/ProtectedRoute';
import { AppShell } from './components/layout/AppShell';
import { SplashScreen } from './pages/SplashScreen';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { Dashboard } from './pages/Dashboard';
import { FamilyMembers } from './pages/FamilyMembers';
import { FamilyMemberDetail } from './pages/FamilyMemberDetail';
import { Medicines } from './pages/Medicines';
import { Schedule } from './pages/Schedule';
import { CalendarView } from './pages/CalendarView';
import { RefillAlerts } from './pages/RefillAlerts';
import { Analytics } from './pages/Analytics';
import { Caregivers } from './pages/Caregivers';
import { MedicineHistory } from './pages/MedicineHistory';
import { Notifications } from './pages/Notifications';
import { Settings } from './pages/Settings';
import { AdminDashboard } from './pages/AdminDashboard';

function RootRedirect() {
  const { isAuthenticated, isInitializing, user } = useAuth();
  if (isInitializing) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Navigate to={user?.role === 'admin' ? '/admin' : '/dashboard'} replace />;
}

function PublicOnlyRoute({ children }: { children: React.ReactElement }) {
  const { isAuthenticated, isInitializing, user } = useAuth();
  if (isInitializing) return null;
  if (isAuthenticated) {
    return <Navigate to={user?.role === 'admin' ? '/admin' : '/dashboard'} replace />;
  }
  return children;
}

export default function App() {
  // Show splash screen strictly once per fresh page load / refresh
  const [showSplash, setShowSplash] = useState(true);

  return (
    <ThemeProvider>
      <AuthProvider>
        <AnimatePresence>
          {showSplash && <SplashScreen onComplete={() => setShowSplash(false)} />}
        </AnimatePresence>

        <BrowserRouter>
          <Routes>
            <Route path="/" element={<RootRedirect />} />
            <Route
              path="/login"
              element={
                <PublicOnlyRoute>
                  <Login />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/register"
              element={
                <PublicOnlyRoute>
                  <Register />
                </PublicOnlyRoute>
              }
            />

            <Route element={<ProtectedRoute />}>
              <Route element={<AppShell />}>
                {/* Patient & Caregiver Shared Routes (RBAC enforced on backend & RoleRoute) */}
                <Route element={<RoleRoute allowedRoles={['patient', 'caregiver']} />}>
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route path="/family" element={<FamilyMembers />} />
                  <Route path="/family/:id" element={<FamilyMemberDetail />} />
                  <Route path="/medicines" element={<Medicines />} />
                  <Route path="/schedule" element={<Schedule />} />
                  <Route path="/calendar" element={<CalendarView />} />
                  <Route path="/refills" element={<RefillAlerts />} />
                  <Route path="/analytics" element={<Analytics />} />
                  <Route path="/caregivers" element={<Caregivers />} />
                  <Route path="/history" element={<MedicineHistory />} />
                </Route>

                {/* Admin Routes */}
                <Route element={<RoleRoute allowedRoles={['admin']} />}>
                  <Route path="/admin" element={<AdminDashboard />} />
                </Route>

                {/* All Authenticated Roles */}
                <Route path="/notifications" element={<Notifications />} />
                <Route path="/settings" element={<Settings />} />
              </Route>
            </Route>

            <Route path="*" element={<RootRedirect />} />
          </Routes>
        </BrowserRouter>

        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3500,
            style: {
              borderRadius: '10px',
              background: '#0F172A',
              color: '#F8FAFC',
              border: '1px solid #1E293B',
              fontSize: '13px',
            },
          }}
        />
      </AuthProvider>
    </ThemeProvider>
  );
}
