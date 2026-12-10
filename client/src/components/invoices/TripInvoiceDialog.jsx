import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import PrintRoundedIcon from '@mui/icons-material/PrintRounded';
import DescriptionRoundedIcon from '@mui/icons-material/DescriptionRounded';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { extractErrorMessage, invoiceApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatDateIST, formatINR, getStatusChipColor } from '../../utils/formatters';

const escapeHtml = (str) =>
  String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

export const generateInvoicePDF = (inv) => {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const comp = inv.company || {};
  const t = inv.trip || {};
  const fin = inv.financials || {};

  // Navy header band
  doc.setFillColor(10, 25, 47);
  doc.rect(0, 0, 210, 34, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(17);
  doc.setFont(undefined, 'bold');
  doc.text(comp.companyName || 'TransVance Logistics Pvt. Ltd.', 14, 14);

  doc.setFontSize(9);
  doc.setFont(undefined, 'normal');
  doc.text(comp.tagline || 'Transport Smarter. Settle Faster.', 14, 20);
  doc.text(`GSTIN: ${comp.gstNumber || 'N/A'} | PAN: ${comp.panNumber || 'N/A'}`, 14, 26);

  doc.setFontSize(15);
  doc.setFont(undefined, 'bold');
  doc.text('TRIP INVOICE', 196, 14, { align: 'right' });
  doc.setFontSize(10);
  doc.text(inv.invoiceNumber || '—', 196, 21, { align: 'right' });
  doc.setFontSize(8.5);
  doc.setFont(undefined, 'normal');
  doc.text(`Status: ${inv.paymentStatus || 'Unpaid'}`, 196, 27, { align: 'right' });

  // Meta grid
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9.5);
  doc.setFont(undefined, 'bold');
  doc.text('Billed To / Transport Partner', 14, 44);
  doc.text('Trip & Invoice Details', 112, 44);

  doc.setFont(undefined, 'normal');
  doc.setFontSize(9);
  doc.text(`${inv.transportPerson?.personName || '—'} (${inv.transportPerson?.personId || '—'})`, 14, 50);
  doc.text(`${inv.transportPerson?.companyName || 'Individual Operator'}`, 14, 55);
  doc.text(`Mobile: ${inv.transportPerson?.mobile || '—'}`, 14, 60);
  doc.text(
    `Vehicle: ${inv.vehicle?.vehicleNumber || '—'} (${inv.vehicle?.vehicleType || '—'})`,
    14,
    65
  );

  doc.text(`Trip ID: ${t.tripId || '—'}`, 112, 50);
  doc.text(`Invoice Date: ${formatDateIST(inv.invoiceDate)}`, 112, 55);
  doc.text(`Trip Status: ${t.status || '—'} (Fare: ${t.fareApprovalStatus || 'Pending'})`, 112, 60);
  doc.text(
    `Accounts Owner: ${inv.assignedAccountsUser?.name || 'Unassigned'} (${inv.assignedAccountsUser?.userId || '—'})`,
    112,
    65
  );

  // Route & distance box
  autoTable(doc, {
    startY: 73,
    head: [['Pickup Location', 'Delivery Location', 'Est. km', 'Actual km', 'Goods / Reference']],
    body: [
      [
        t.pickupLocation || '—',
        t.deliveryLocation || '—',
        t.estimatedDistanceKm != null ? `${t.estimatedDistanceKm} km` : '—',
        t.actualTravelledDistanceKm != null ? `${t.actualTravelledDistanceKm} km` : '—',
        `${t.goodsDescription || '—'}${t.referenceNumber ? ` (${t.referenceNumber})` : ''}`,
      ],
    ],
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [15, 41, 74], textColor: 255 },
  });

  // Financial summary table
  const afterRouteY = doc.lastAutoTable.finalY + 8;
  autoTable(doc, {
    startY: afterRouteY,
    head: [['Fare & Settlement Component', 'Notes', 'Amount (INR)']],
    body: [
      ['Manually Negotiated Fare', 'Entered manually by Operations/Admin', formatINR(fin.negotiatedFare)],
      ['Additional Charges', 'Loading / detention / extras', `+ ${formatINR(fin.additionalCharges)}`],
      ['Deductions', 'Shortage / penalty deductions', `- ${formatINR(fin.deductions)}`],
      ['Approved Negotiated Fare', `Approval: ${t.fareApprovalStatus || 'Pending'}`, formatINR(fin.approvedNegotiatedFare)],
      ['Allocated Advances', `${(inv.advances || []).length} allocation entry(ies)`, `- ${formatINR(fin.allocatedAdvances)}`],
      ['Final Payments Recorded', `${(inv.payments || []).length} completed payment(s)`, `- ${formatINR(fin.finalPayments)}`],
      ['Outstanding Balance', `Invoice Status: ${inv.paymentStatus}`, formatINR(fin.outstandingBalance)],
    ],
    styles: { fontSize: 9, cellPadding: 2.6 },
    headStyles: { fillColor: [37, 99, 235], textColor: 255 },
    columnStyles: { 2: { halign: 'right', fontStyle: 'bold' } },
  });

  const finalY = doc.lastAutoTable.finalY + 10;
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Note: Negotiated fare is manually determined and never calculated automatically from Google Maps distance.',
    14,
    finalY
  );
  doc.text(`Generated by TransVance ERP • IST`, 14, finalY + 5);

  doc.save(`${inv.invoiceNumber || t.tripId || 'trip-invoice'}.pdf`);
};

export const printInvoiceWindow = (inv) => {
  const win = window.open('', '_blank', 'width=960,height=760');
  if (!win) return false;
  const t = inv.trip || {};
  const fin = inv.financials || {};
  const comp = inv.company || {};

  win.document.write(`
    <!doctype html>
    <html>
      <head>
        <title>Invoice ${escapeHtml(inv.invoiceNumber)}</title>
        <style>
          body { font-family: 'Segoe UI', Arial, sans-serif; padding: 28px; color: #0f172a; }
          .banner { background: #0a192f; color: #fff; padding: 18px 22px; border-radius: 10px; display: flex; justify-content: space-between; align-items: center; }
          .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin: 18px 0; }
          .box { border: 1px solid #dce4f0; border-radius: 8px; padding: 12px 14px; background: #f8fbff; }
          table { width: 100%; border-collapse: collapse; margin-top: 14px; }
          th, td { border: 1px solid #dce4f0; padding: 8px 10px; font-size: 13px; text-align: left; }
          th { background: #0f294a; color: #fff; }
          .right { text-align: right; font-variant-numeric: tabular-nums; }
          .total { background: #eff6ff; font-weight: 700; }
          .note { margin-top: 16px; font-size: 11px; color: #64748b; }
        </style>
      </head>
      <body>
        <div class="banner">
          <div>
            <h2 style="margin:0">${escapeHtml(comp.companyName || 'TransVance Logistics Pvt. Ltd.')}</h2>
            <div style="font-size:12px;opacity:.85">${escapeHtml(comp.address || '')} | GSTIN: ${escapeHtml(comp.gstNumber || 'N/A')}</div>
          </div>
          <div style="text-align:right">
            <div style="font-size:18px;font-weight:700">${escapeHtml(inv.invoiceNumber)}</div>
            <div style="font-size:12px">Date: ${escapeHtml(formatDateIST(inv.invoiceDate))} | Status: ${escapeHtml(inv.paymentStatus)}</div>
          </div>
        </div>
        <div class="grid">
          <div class="box">
            <strong>Transport Partner & Vehicle</strong><br/>
            ${escapeHtml(inv.transportPerson?.personName || '—')} (${escapeHtml(inv.transportPerson?.personId || '—')})<br/>
            ${escapeHtml(inv.transportPerson?.companyName || '')} • ${escapeHtml(inv.transportPerson?.mobile || '')}<br/>
            Vehicle: ${escapeHtml(inv.vehicle?.vehicleNumber || '—')} (${escapeHtml(inv.vehicle?.vehicleType || '—')})
          </div>
          <div class="box">
            <strong>Trip & Route Info</strong><br/>
            Trip ID: ${escapeHtml(t.tripId || '—')} (${escapeHtml(t.status || '—')})<br/>
            Route: ${escapeHtml(t.pickupLocation)} → ${escapeHtml(t.deliveryLocation)}<br/>
            Est. KM: ${t.estimatedDistanceKm ?? '—'} km | Actual KM: ${t.actualTravelledDistanceKm ?? '—'} km
          </div>
        </div>
        <table>
          <thead><tr><th>Description</th><th class="right">Amount</th></tr></thead>
          <tbody>
            <tr><td>Negotiated Fare (Manual)</td><td class="right">${escapeHtml(formatINR(fin.negotiatedFare))}</td></tr>
            <tr><td>Additional Charges</td><td class="right">+ ${escapeHtml(formatINR(fin.additionalCharges))}</td></tr>
            <tr><td>Deductions</td><td class="right">- ${escapeHtml(formatINR(fin.deductions))}</td></tr>
            <tr class="total"><td>Approved Negotiated Fare</td><td class="right">${escapeHtml(formatINR(fin.approvedNegotiatedFare))}</td></tr>
            <tr><td>Allocated Advances</td><td class="right">- ${escapeHtml(formatINR(fin.allocatedAdvances))}</td></tr>
            <tr><td>Final Payments</td><td class="right">- ${escapeHtml(formatINR(fin.finalPayments))}</td></tr>
            <tr class="total"><td>Outstanding Balance (${escapeHtml(inv.paymentStatus)})</td><td class="right">${escapeHtml(formatINR(fin.outstandingBalance))}</td></tr>
          </tbody>
        </table>
        <div class="note">Negotiated fare is entered manually and never calculated from Google Maps distance.</div>
        <script>window.onload = function(){ window.print(); }</script>
      </body>
    </html>
  `);
  win.document.close();
  return true;
};

export const TripInvoiceDialog = ({
  open,
  onClose,
  tripId = null,
  invoiceId = null,
  initialInvoice = null,
}) => {
  const { hasRole } = useAuth();
  const { showToast } = useToast();
  const canDownloadPdf = hasRole('Admin', 'Accounts');

  const [invoice, setInvoice] = useState(initialInvoice);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialInvoice && !tripId && !invoiceId) {
      setInvoice(initialInvoice);
      return;
    }

    const loadInvoice = async () => {
      setLoading(true);
      setError('');
      try {
        const res = invoiceId
          ? await invoiceApi.getById(invoiceId)
          : await invoiceApi.getByTripId(tripId);
        setInvoice(res.data);
      } catch (err) {
        setError(extractErrorMessage(err, 'Unable to load trip invoice.'));
      } finally {
        setLoading(false);
      }
    };

    if (tripId || invoiceId) {
      loadInvoice();
    }
  }, [open, tripId, invoiceId, initialInvoice]);

  const handleAuthorizedDownload = async (mode) => {
    if (!invoice?._id) return;
    setDownloading(true);
    try {
      const res = await invoiceApi.authorizeDownload(invoice._id);
      const fresh = res.data;
      setInvoice(fresh);
      if (mode === 'pdf') {
        generateInvoicePDF(fresh);
        showToast(`Downloaded ${fresh.invoiceNumber}.pdf`, 'success');
      } else {
        printInvoiceWindow(fresh);
      }
    } catch (err) {
      showToast(extractErrorMessage(err, 'Not authorized to download or print invoice'), 'error');
    } finally {
      setDownloading(false);
    }
  };

  const t = invoice?.trip;
  const fin = invoice?.financials;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ bgcolor: '#0A192F', color: '#FFFFFF', py: 2 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <Stack direction="row" spacing={1.2} alignItems="center">
            <DescriptionRoundedIcon />
            <Box>
              <Typography variant="h6" fontWeight={800}>
                {invoice ? `Invoice ${invoice.invoiceNumber}` : 'Trip Invoice Preview'}
              </Typography>
              {t && (
                <Typography variant="caption" sx={{ color: '#93C5FD' }}>
                  Trip {t.tripId} • Issued {formatDateIST(invoice.invoiceDate)}
                </Typography>
              )}
            </Box>
          </Stack>
          {invoice && (
            <Chip
              label={invoice.paymentStatus}
              size="small"
              color={getStatusChipColor(
                invoice.paymentStatus === 'Paid'
                  ? 'Fully Paid'
                  : invoice.paymentStatus === 'Unpaid'
                    ? 'Pending'
                    : invoice.paymentStatus
              )}
              sx={{ fontWeight: 700 }}
            />
          )}
        </Box>
      </DialogTitle>

      <DialogContent dividers sx={{ bgcolor: '#F8FBFF' }}>
        {loading ? (
          <Skeleton variant="rounded" height={340} />
        ) : error ? (
          <Alert severity="error">{error}</Alert>
        ) : invoice && t && fin ? (
          <Stack spacing={2.5}>
            {!canDownloadPdf && (
              <Alert severity="info">
                Preview mode: Only authorized <strong>Accounts</strong> or <strong>Admin</strong> staff can download
                or print invoice PDFs.
              </Alert>
            )}

            {/* Partner + Trip Metadata */}
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
              <Box sx={{ p: 2, bgcolor: '#FFFFFF', borderRadius: 2, border: '1px solid #DCE4F0' }}>
                <Typography variant="caption" fontWeight={800} color="secondary" sx={{ textTransform: 'uppercase' }}>
                  Transport Partner & Vehicle
                </Typography>
                <Typography variant="subtitle1" fontWeight={700} sx={{ mt: 0.5 }}>
                  {invoice.transportPerson?.personName || '—'} ({invoice.transportPerson?.personId || '—'})
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {invoice.transportPerson?.companyName || 'Individual Operator'} • {invoice.transportPerson?.mobile || '—'}
                </Typography>
                <Typography variant="body2" sx={{ mt: 0.8 }}>
                  <strong>Vehicle:</strong> {invoice.vehicle?.vehicleNumber || '—'} ({invoice.vehicle?.vehicleType || '—'})
                </Typography>
              </Box>

              <Box sx={{ p: 2, bgcolor: '#FFFFFF', borderRadius: 2, border: '1px solid #DCE4F0' }}>
                <Typography variant="caption" fontWeight={800} color="secondary" sx={{ textTransform: 'uppercase' }}>
                  Trip & Ownership Info
                </Typography>
                <Typography variant="body2" sx={{ mt: 0.5 }}>
                  <strong>Trip ID:</strong> {t.tripId} • <Chip label={t.status} size="small" />
                </Typography>
                <Typography variant="body2">
                  <strong>Pickup:</strong> {t.pickupLocation}
                </Typography>
                <Typography variant="body2">
                  <strong>Pickup:</strong> {t.pickupLocation}
                </Typography>
                {Array.isArray(t.dropPoints) && t.dropPoints.length > 1 ? (
                  <Box sx={{ my: 0.4 }}>
                    <Typography variant="body2" fontWeight={700}>
                      Drop Points ({t.dropPoints.length}):
                    </Typography>
                    {t.dropPoints.map((dp, idx) => (
                      <Typography key={`${dp.address}-${idx}`} variant="caption" display="block" sx={{ pl: 1 }}>
                        {idx + 1}. {dp.address}
                      </Typography>
                    ))}
                  </Box>
                ) : (
                  <Typography variant="body2">
                    <strong>Delivery:</strong> {t.deliveryLocation}
                  </Typography>
                )}
                <Typography variant="body2">
                  <strong>Distance:</strong> Est. {t.estimatedDistanceKm ?? '—'} km | Actual{' '}
                  {t.actualTravelledDistanceKm ?? '—'} km
                </Typography>
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                  Ops Creator: {invoice.createdBy?.name || '—'} • Assigned Accounts:{' '}
                  {invoice.assignedAccountsUser?.name || 'Unassigned'}
                </Typography>
              </Box>
            </Box>

            {/* Fare Breakdown */}
            <Box sx={{ bgcolor: '#FFFFFF', borderRadius: 2, border: '1px solid #DCE4F0', overflow: 'hidden' }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Fare & Settlement Particulars</TableCell>
                    <TableCell>Reference / Notes</TableCell>
                    <TableCell align="right">Amount (₹)</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  <TableRow>
                    <TableCell>Manually Negotiated Fare</TableCell>
                    <TableCell>Consignment: {t.goodsDescription}</TableCell>
                    <TableCell align="right" className="tv-mono">{formatINR(fin.negotiatedFare)}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>Additional Charges</TableCell>
                    <TableCell>Detention / loading extras</TableCell>
                    <TableCell align="right" className="tv-mono">+ {formatINR(fin.additionalCharges)}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>Deductions</TableCell>
                    <TableCell>Penalties / adjustments</TableCell>
                    <TableCell align="right" className="tv-mono">- {formatINR(fin.deductions)}</TableCell>
                  </TableRow>
                  <TableRow sx={{ bgcolor: '#EFF6FF' }}>
                    <TableCell sx={{ fontWeight: 800 }}>Approved Negotiated Fare</TableCell>
                    <TableCell>Fare Status: {t.fareApprovalStatus}</TableCell>
                    <TableCell align="right" className="tv-mono" sx={{ fontWeight: 800, color: '#0A192F' }}>
                      {formatINR(fin.approvedNegotiatedFare)}
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>Allocated Advances</TableCell>
                    <TableCell>
                      {(invoice.advances || []).map((a) => a.advanceId).join(', ') || 'None allocated'}
                    </TableCell>
                    <TableCell align="right" className="tv-mono" sx={{ color: 'success.main' }}>
                      - {formatINR(fin.allocatedAdvances)}
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>Final Payments</TableCell>
                    <TableCell>
                      {(invoice.payments || []).map((p) => p.paymentId).join(', ') || 'No final payments'}
                    </TableCell>
                    <TableCell align="right" className="tv-mono" sx={{ color: 'success.main' }}>
                      - {formatINR(fin.finalPayments)}
                    </TableCell>
                  </TableRow>
                  <TableRow sx={{ bgcolor: '#0A192F' }}>
                    <TableCell sx={{ color: '#FFFFFF', fontWeight: 800 }}>Outstanding Balance</TableCell>
                    <TableCell sx={{ color: '#93C5FD', fontWeight: 600 }}>{invoice.paymentStatus}</TableCell>
                    <TableCell align="right" className="tv-mono" sx={{ color: '#FFFFFF', fontWeight: 800, fontSize: '1rem' }}>
                      {formatINR(fin.outstandingBalance)}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </Box>

            <Divider />
            <Typography variant="caption" color="text.secondary">
              Negotiated fare is entered manually by authorized staff and never calculated using Google Maps distance.
            </Typography>
          </Stack>
        ) : null}
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose}>Close</Button>
        {canDownloadPdf && invoice && (
          <>
            <Button
              variant="outlined"
              startIcon={<PrintRoundedIcon />}
              disabled={downloading}
              onClick={() => handleAuthorizedDownload('print')}
            >
              Print Invoice
            </Button>
            <Button
              variant="contained"
              startIcon={<DownloadRoundedIcon />}
              disabled={downloading}
              onClick={() => handleAuthorizedDownload('pdf')}
            >
              {downloading ? 'Preparing...' : 'Download PDF'}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
};
