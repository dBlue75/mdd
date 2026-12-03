import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import ErrorBoundary from './components/ErrorBoundary';
import LandingPage    from './pages/LandingPage';
import LoginPage      from './pages/LoginPage';
import NewCheckPage   from './pages/NewCheckPage';
import CasesPage      from './pages/CasesPage';
import CaseDetailPage from './pages/CaseDetailPage';
import DashboardPage  from './pages/DashboardPage';
import AdminPage      from './pages/AdminPage';
import Layout         from './components/Layout';
import GlobalStyles   from './components/ui/GlobalStyles';
import { THEME }      from './constants/theme';

function LoadingScreen() {
  return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'100vh', background:THEME.cream }}>
      <div style={{ color:THEME.tealText, fontSize:14 }}>Loading…</div>
    </div>
  );
}

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function AdminRoute({ children }) {
  const { user, loading, isAdmin } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  if (!isAdmin) return <Navigate to="/" replace />;
  return children;
}

// "/" is the public landing page for visitors and the app's front door for users.
// While auth is loading we show the loading screen, so a logged-in user never sees
// the landing page flash by.
export function HomeRoute() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (user) return <Navigate to="/check" replace />;
  return <LandingPage />;
}

export function AppRoutes() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/" element={<HomeRoute />} />
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
      {/* The app: same URLs as before, inside the protected layout (a pathless route). */}
      <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route path="check"         element={<NewCheckPage />} />
        <Route path="cases"         element={<CasesPage />} />
        <Route path="cases/:id"     element={<CaseDetailPage />} />
        <Route path="dashboard"     element={<DashboardPage />} />
        <Route path="admin"         element={<AdminRoute><AdminPage /></AdminRoute>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <GlobalStyles />
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}
