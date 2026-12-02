import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import ErrorBoundary from './components/ErrorBoundary';
import LoginPage      from './pages/LoginPage';
import NewCheckPage   from './pages/NewCheckPage';
import CasesPage      from './pages/CasesPage';
import CaseDetailPage from './pages/CaseDetailPage';
import DashboardPage  from './pages/DashboardPage';
import AdminPage      from './pages/AdminPage';
import Layout         from './components/Layout';
import GlobalStyles   from './components/ui/GlobalStyles';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'100vh', background:'#F5F5F5' }}>
      <div style={{ color:'#028090', fontSize:14 }}>Loading…</div>
    </div>
  );
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function AdminRoute({ children }) {
  const { user, loading, isAdmin } = useAuth();
  if (loading) return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'100vh', background:'#F5F5F5' }}>
      <div style={{ color:'#028090', fontSize:14 }}>Loading…</div>
    </div>
  );
  if (!user) return <Navigate to="/login" replace />;
  if (!isAdmin) return <Navigate to="/" replace />;
  return children;
}

function AppRoutes() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
      <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route index                element={<Navigate to="/check" replace />} />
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
