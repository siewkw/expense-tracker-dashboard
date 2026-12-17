import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { PrivateRoute } from './components/PrivateRoute';
import { AddExpense } from './pages/AddExpense';
import { Automations } from './pages/Automations';
import { Budgets } from './pages/Budgets';
import { ChangeLog } from './pages/ChangeLog';
import { Dashboard } from './pages/Dashboard';
import { ForgotPassword } from './pages/ForgotPassword';
import { ExportTransactions } from './pages/ImportExport';
import { Investments } from './pages/Investments';
import { Income } from './pages/Income';
import { Login } from './pages/Login';
import { Reports } from './pages/Reports';
import { Settings } from './pages/Settings';
import { SignUp } from './pages/SignUp';
import { Transactions } from './pages/Transactions';
import { TripDashboard } from './pages/TripDashboard';
import { Trips } from './pages/Trips';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/sign-up" element={<SignUp />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route element={<PrivateRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="/add-expense" element={<AddExpense />} />
          <Route path="/transactions" element={<Transactions />} />
          <Route path="/trips" element={<Trips />} />
          <Route path="/trips/:tripId" element={<TripDashboard />} />
          <Route path="/import-export" element={<ExportTransactions />} />
          <Route path="/budgets" element={<Budgets />} />
          <Route path="/automations" element={<Automations />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/investments" element={<Investments />} />
          <Route path="/income" element={<Income />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/changelog" element={<ChangeLog />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
