import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/auth-context";
import ProtectedRoute from "./routes/ProtectedRoute";
import MainLayout from "./layouts/MainLayout";
import Login from "./pages/Login";
import ErrorBoundary from "./components/ErrorBoundary";

// Halaman dimuat per rute (code-splitting) supaya bundle awal kecil
// dan halaman pertama cepat terbuka di ponsel.
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Rooms = lazy(() => import("./pages/Rooms"));
const RoomForm = lazy(() => import("./pages/RoomForm"));
const Tenants = lazy(() => import("./pages/Tenants"));
const TenantForm = lazy(() => import("./pages/TenantForm"));
const Invoices = lazy(() => import("./pages/Invoices"));
const PaymentForm = lazy(() => import("./pages/PaymentForm"));
const Reports = lazy(() => import("./pages/Reports"));
const NotFound = lazy(() => import("./pages/NotFound"));
const ComponentPreview = lazy(() => import("./pages/ComponentPreview"));

function PageFallback() {
  return (
    <div className="space-y-4" role="status" aria-label="Memuat halaman">
      <div className="h-8 w-56 max-w-full animate-pulse rounded-lg bg-line" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((item) => (
          <div key={item} className="h-36 animate-pulse rounded-card bg-surface" />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-card bg-surface" />
    </div>
  );
}

// Kalau sudah login, halaman /login langsung melempar ke beranda.
function LoginRoute() {
  const { user, loading } = useAuth();
  if (loading) return null;
  return user ? <Navigate to="/" replace /> : <Login />;
}

export default function App() {
  return (
    <ErrorBoundary>
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route path="/login" element={<LoginRoute />} />

        {/* Halaman pratinjau komponen: hanya ada saat npm run dev */}
        {import.meta.env.DEV && (
          <Route path="/komponen" element={<ComponentPreview />} />
        )}

        {/* Semua halaman di bawah ini wajib login */}
        <Route element={<ProtectedRoute />}>
          <Route element={<MainLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="tagihan" element={<Invoices />} />

            {/* Khusus pemilik kos */}
            <Route element={<ProtectedRoute allowedRoles={["owner"]} />}>
              <Route path="kamar" element={<Rooms />} />
              <Route path="kamar/baru" element={<RoomForm />} />
              <Route path="kamar/:id/ubah" element={<RoomForm />} />
              <Route path="penghuni" element={<Tenants />} />
              <Route path="penghuni/baru" element={<TenantForm />} />
              <Route path="penghuni/:id/ubah" element={<TenantForm />} />
              <Route path="tagihan/:id/bayar" element={<PaymentForm />} />
              <Route path="laporan" element={<Reports />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
    </ErrorBoundary>
  );
}
