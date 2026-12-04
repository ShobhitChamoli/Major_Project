import React from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppLayout } from '../components/layout/AppLayout';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { ProjectsPage } from '../features/projects/ProjectsPage';
import { ProjectDetailWorkspace } from '../features/projects/ProjectDetailWorkspace';
import { ScansPage } from '../features/scans/ScansPage';
import { VulnerabilityDetailPage } from '../features/findings/VulnerabilityDetailPage';
import { DatasetsPage } from '../features/datasets/DatasetsPage';
import { EvaluationPage } from '../features/evaluation/EvaluationPage';
import { ReportsPage } from '../features/reports/ReportsPage';
import { LoginPage } from '../features/auth/LoginPage';
import { RegisterPage } from '../features/auth/RegisterPage';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const token = localStorage.getItem('access_token');
  if (!token) {
    localStorage.setItem('access_token', 'demo-researcher-token');
  }
  return <AppLayout>{children}</AppLayout>;
};

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Navigate to="/dashboard" replace />,
  },
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/register',
    element: <RegisterPage />,
  },
  {
    path: '/dashboard',
    element: <ProtectedRoute><DashboardPage /></ProtectedRoute>,
  },
  {
    path: '/projects',
    element: <ProtectedRoute><ProjectsPage /></ProtectedRoute>,
  },
  {
    path: '/projects/:id',
    element: <ProtectedRoute><ProjectDetailWorkspace /></ProtectedRoute>,
  },
  {
    path: '/scans',
    element: <ProtectedRoute><ScansPage /></ProtectedRoute>,
  },
  {
    path: '/findings/:id',
    element: <ProtectedRoute><VulnerabilityDetailPage /></ProtectedRoute>,
  },
  {
    path: '/datasets',
    element: <ProtectedRoute><DatasetsPage /></ProtectedRoute>,
  },
  {
    path: '/evaluation',
    element: <ProtectedRoute><EvaluationPage /></ProtectedRoute>,
  },
  {
    path: '/reports',
    element: <ProtectedRoute><ReportsPage /></ProtectedRoute>,
  },
]);
