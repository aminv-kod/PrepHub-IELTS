/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './AuthContext';
import { auth } from './firebase';
import Login from './components/Login';
import AdminDashboard from './components/AdminDashboard';
import AdminLayout from './components/AdminLayout';
import CreateTest from './components/CreateTest';
import TakeTest from './components/TakeTest';
import ResultView from './components/ResultView';
import GradeTest from './components/GradeTest';
import TestStatistics from './components/TestStatistics';

import QuestionBank from './components/QuestionBank';

const ProtectedRoute = ({ children, requireAdmin = false }: { children: React.ReactNode, requireAdmin?: boolean }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <div className="flex items-center justify-center h-screen">Loading...</div>;

  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;

  if (requireAdmin && user.role !== 'admin') {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={
            <ProtectedRoute>
              <DashboardRouter />
            </ProtectedRoute>
          } />
          <Route path="/admin/create-test" element={
            <ProtectedRoute requireAdmin>
              <AdminLayout>
                <CreateTest />
              </AdminLayout>
            </ProtectedRoute>
          } />
          <Route path="/admin/grade/:resultId" element={
            <ProtectedRoute requireAdmin>
              <AdminLayout>
                <GradeTest />
              </AdminLayout>
            </ProtectedRoute>
          } />
          <Route path="/admin/statistics/:testId" element={
            <ProtectedRoute requireAdmin>
              <AdminLayout>
                <TestStatistics />
              </AdminLayout>
            </ProtectedRoute>
          } />
          <Route path="/admin/library/:type" element={
            <ProtectedRoute requireAdmin>
              <AdminLayout>
                <QuestionBank />
              </AdminLayout>
            </ProtectedRoute>
          } />
          <Route path="/test/:testId" element={<TakeTest />} />
          <Route path="/result/:resultId" element={<ResultView />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

const DashboardRouter = () => {
  const { user } = useAuth();
  if (user?.role === 'admin') {
    return (
      <AdminLayout>
        <AdminDashboard />
      </AdminLayout>
    );
  }
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center py-12 sm:px-6 lg:px-8">
      <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10 text-center max-w-md w-full">
        <h2 className="text-2xl font-bold text-gray-900 mb-4">Welcome</h2>
        <p className="text-gray-600 mb-6">
          To take a test, please use the specific link provided by your administrator or teacher.
        </p>
        <button
          onClick={() => auth.signOut()}
          className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700"
        >
          Sign Out
        </button>
      </div>
    </div>
  );
};
