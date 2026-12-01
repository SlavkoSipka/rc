import { Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from './AdminLayout';
import { AdminInvoiceEditorPage } from './pages/AdminInvoiceEditorPage';
import { AdminAnnouncementPage } from './pages/AdminAnnouncementPage';
import { AdminEnvelopesPage } from './pages/AdminEnvelopesPage';
import { AdminInvoicesPage } from './pages/AdminInvoicesPage';
import { AdminLabelsPage } from './pages/AdminLabelsPage';
import { AdminOrdersPage } from './pages/AdminOrdersPage';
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
        <Route path="envelopes" element={<AdminEnvelopesPage />} />
        <Route path="labels" element={<AdminLabelsPage />} />
        <Route path="najava" element={<AdminAnnouncementPage />} />
      </Route>
    </Routes>
  );
}
