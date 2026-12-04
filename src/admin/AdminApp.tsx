import { Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from './AdminLayout';
import { AdminInvoiceEditorPage } from './pages/AdminInvoiceEditorPage';
import { AdminAnnouncementPage } from './pages/AdminAnnouncementPage';
import { AdminCouponsPage } from './pages/AdminCouponsPage';
import { AdminEnvelopesPage } from './pages/AdminEnvelopesPage';
import { AdminInvoicesPage } from './pages/AdminInvoicesPage';
import { AdminLabelsPage } from './pages/AdminLabelsPage';
import { AdminMenuPage } from './pages/AdminMenuPage';
import { AdminOrdersPage } from './pages/AdminOrdersPage';
import { AdminProductEditorPage } from './pages/AdminProductEditorPage';
import { AdminProductsPage } from './pages/AdminProductsPage';

// Everything under /admin, loaded only when an admin page is opened
export default function AdminApp() {
  return (
    <Routes>
      <Route element={<AdminLayout />}>
        <Route index element={<Navigate to="orders" replace />} />
        <Route path="orders" element={<AdminOrdersPage />} />
        <Route path="orders/:orderId" element={<AdminInvoiceEditorPage />} />
        <Route path="invoices" element={<AdminInvoicesPage />} />
        <Route path="invoices/:invoiceId" element={<AdminInvoiceEditorPage />} />
        <Route path="products" element={<AdminProductsPage />} />
        <Route path="products/new" element={<AdminProductEditorPage />} />
        <Route path="products/:productId" element={<AdminProductEditorPage />} />
        <Route path="kuponi" element={<AdminCouponsPage />} />
        <Route path="envelopes" element={<AdminEnvelopesPage />} />
        <Route path="labels" element={<AdminLabelsPage />} />
        <Route path="meni" element={<AdminMenuPage />} />
        <Route path="najava" element={<AdminAnnouncementPage />} />
      </Route>
    </Routes>
  );
}
