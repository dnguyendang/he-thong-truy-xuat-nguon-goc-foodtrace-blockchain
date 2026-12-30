import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './hooks/useAuth';
import Layout from './components/Layout';
import { Loading } from './components/ui';
import Home from './pages/public/Home';
import Login from './pages/public/Login';
import TracePage from './pages/public/TracePage';
import QrPage from './pages/public/QrPage';
import AdminQrCodes from './pages/admin/QrCodes';
import AdminDashboard from './pages/admin/Dashboard';
import Enterprises from './pages/admin/Enterprises';
import Users from './pages/admin/Users';
import Products from './pages/admin/Products';
import EnterpriseMap from './pages/admin/EnterpriseMap';
import AdminBatches from './pages/admin/Batches';
import Blockchain from './pages/admin/Blockchain';
import Settings from './pages/admin/Settings';
import EntDashboard from './pages/enterprise/Dashboard';
import Production from './pages/enterprise/Production';
import Inventory from './pages/enterprise/Inventory';
import Process from './pages/enterprise/Process';
import Ship from './pages/enterprise/Ship';
import Receive from './pages/enterprise/Receive';
import History from './pages/enterprise/History';
import EntTrace from './pages/enterprise/Trace';
import QrCodes from './pages/enterprise/QrCodes';

function Guard({ role }) {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/app'} replace />;
  return <Layout />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/trace/:code" element={<TracePage />} />
      <Route path="/qr" element={<QrPage />} />
      <Route path="/admin" element={<Guard role="ADMIN" />}>
        <Route index element={<AdminDashboard />} />
        <Route path="enterprises" element={<Enterprises />} />
        <Route path="users" element={<Users />} />
        <Route path="products" element={<Products />} />
        <Route path="map" element={<EnterpriseMap />} />
        <Route path="batches" element={<AdminBatches />} />
        <Route path="qr" element={<AdminQrCodes />} />
        <Route path="blockchain" element={<Blockchain />} />
        <Route path="settings" element={<Settings />} />
      </Route>
      <Route path="/app" element={<Guard role="ENTERPRISE" />}>
        <Route index element={<EntDashboard />} />
        <Route path="production" element={<Production />} />
        <Route path="inventory" element={<Inventory />} />
        <Route path="process" element={<Process />} />
        <Route path="ship" element={<Ship />} />
        <Route path="receive" element={<Receive />} />
        <Route path="history" element={<History />} />
        <Route path="trace" element={<EntTrace />} />
        <Route path="qr" element={<QrCodes />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
