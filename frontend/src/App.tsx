import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { Login } from './pages/Login';

// Customer Pages
import { CustomerHome } from './pages/customer/Home';
import { BookVisit } from './pages/customer/BookVisit';
import { FindBranch } from './pages/customer/FindBranch';
import { MyTokens } from './pages/customer/MyTokens';
import { Feedback } from './pages/customer/Feedback';

// Employee Pages
import { EmployeeDashboard } from './pages/employee/Dashboard';
import { EmployeeSkills } from './pages/employee/Skills';

// Manager Pages
import { ManagerOverview } from './pages/manager/Overview';
import { ManagerForecast } from './pages/manager/Forecast';
import { ManagerSimulation } from './pages/manager/Simulation';

// Admin Pages
import { NetworkOverview } from './pages/admin/NetworkOverview';
import { BranchConfig } from './pages/admin/BranchConfig';
import { StaffManagement } from './pages/admin/StaffManagement';
import { ServicesConfig } from './pages/admin/ServicesConfig';

// Protected Route Component
const ProtectedRoute: React.FC<{ children: React.ReactNode; allowedRoles: string[] }> = ({ children, allowedRoles }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 font-sans text-sm">
        Authenticating Secure Connection...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    // Redirect to their default dashboard if logged in but unauthorized for this route
    if (user.role === 'customer') return <Navigate to="/customer" replace />;
    if (user.role === 'employee') return <Navigate to="/employee" replace />;
    if (user.role === 'branch_manager') return <Navigate to="/manager" replace />;
    if (user.role === 'admin') return <Navigate to="/admin" replace />;
  }

  return <>{children}</>;
};

export const AppContent: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        
        {/* Customer Routes */}
        <Route path="/customer" element={
          <ProtectedRoute allowedRoles={['customer']}>
            <CustomerHome />
          </ProtectedRoute>
        } />
        <Route path="/customer/book-visit" element={
          <ProtectedRoute allowedRoles={['customer']}>
            <BookVisit />
          </ProtectedRoute>
        } />
        <Route path="/customer/find-branch" element={
          <ProtectedRoute allowedRoles={['customer']}>
            <FindBranch />
          </ProtectedRoute>
        } />
        <Route path="/customer/my-tokens" element={
          <ProtectedRoute allowedRoles={['customer']}>
            <MyTokens />
          </ProtectedRoute>
        } />
        <Route path="/customer/feedback" element={
          <ProtectedRoute allowedRoles={['customer']}>
            <Feedback />
          </ProtectedRoute>
        } />

        {/* Employee Routes */}
        <Route path="/employee" element={
          <ProtectedRoute allowedRoles={['employee']}>
            <EmployeeDashboard />
          </ProtectedRoute>
        } />
        <Route path="/employee/skills" element={
          <ProtectedRoute allowedRoles={['employee']}>
            <EmployeeSkills />
          </ProtectedRoute>
        } />

        {/* Manager Routes */}
        <Route path="/manager" element={
          <ProtectedRoute allowedRoles={['branch_manager']}>
            <ManagerOverview />
          </ProtectedRoute>
        } />
        <Route path="/manager/forecast" element={
          <ProtectedRoute allowedRoles={['branch_manager']}>
            <ManagerForecast />
          </ProtectedRoute>
        } />
        <Route path="/manager/recommendations" element={
          <ProtectedRoute allowedRoles={['branch_manager']}>
            <ManagerOverview />
          </ProtectedRoute>
        } />
        <Route path="/manager/simulator" element={
          <ProtectedRoute allowedRoles={['branch_manager']}>
            <ManagerSimulation />
          </ProtectedRoute>
        } />

        {/* Admin Routes */}
        <Route path="/admin" element={
          <ProtectedRoute allowedRoles={['admin']}>
            <NetworkOverview />
          </ProtectedRoute>
        } />
        <Route path="/admin/branches" element={
          <ProtectedRoute allowedRoles={['admin']}>
            <BranchConfig />
          </ProtectedRoute>
        } />
        <Route path="/admin/staff" element={
          <ProtectedRoute allowedRoles={['admin']}>
            <StaffManagement />
          </ProtectedRoute>
        } />
        <Route path="/admin/services" element={
          <ProtectedRoute allowedRoles={['admin']}>
            <ServicesConfig />
          </ProtectedRoute>
        } />

        {/* Fallbacks */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <SocketProvider>
        <AppContent />
      </SocketProvider>
    </AuthProvider>
  );
};

export default App;
