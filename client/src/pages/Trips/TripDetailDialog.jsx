import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  MenuItem,
  Skeleton,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import PrintRoundedIcon from '@mui/icons-material/PrintRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import CancelRoundedIcon from '@mui/icons-material/CancelRounded';
import UploadFileRoundedIcon from '@mui/icons-material/UploadFileRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import UpdateRoundedIcon from '@mui/icons-material/UpdateRounded';
import DescriptionRoundedIcon from '@mui/icons-material/DescriptionRounded';
import ManageAccountsRoundedIcon from '@mui/icons-material/ManageAccountsRounded';
import { extractErrorMessage, tripApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatDateIST, formatDateTimeIST, formatINR, getStatusChipColor } from '../../utils/formatters';
import { RouteMapPreview } from '../../components/maps/RouteMapPreview';
import { TripInvoiceDialog } from '../../components/invoices/TripInvoiceDialog';

const TRIP_STATUSES = ['Draft', 'Assigned', 'In Transit', 'Delivered', 'Completed', 'Cancelled'];

const escapeHtml = (str) =>
  String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

export const TripDetailDialog = ({ open, onClose, detailData, loading, onRefresh }) => {
  const { hasRole } = useAuth();
  const { showToast } = useToast();
  const isAdmin = hasRole('Admin');
  const canOperate = hasRole('Admin', 'Operations');

  const [tab, setTab] = useState(0);

  // Status update state
  const [nextStatus, setNextStatus] = useState('');
  const [statusRemarks, setStatusRemarks] = useState('');
  const [actualDistance, setActualDistance] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Fare approval state (Admin)
  const [approvalRemarks, setApprovalRemarks] = useState('');
  const [adjNegFare, setAdjNegFare] = useState('');
  const [adjAddCharges, setAdjAddCharges] = useState('');
  const [adjDeductions, setAdjDeductions] = useState('');
  const [approvingFare, setApprovingFare] = useState(false);

  // Document upload state
  const [selectedFile, setSelectedFile] = useState(null);
  const [docName, setDocName] = useState('');
  const [uploadingDoc, setUploadingDoc] = useState(false);

  // Invoice preview + Admin reassignment state
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [accountsList, setAccountsList] = useState([]);
  const [selectedAccountsId, setSelectedAccountsId] = useState('');
  const [reassignRemarks, setReassignRemarks] = useState('');
  const [reassigning, setReassigning] = useState(false);

  const trip = detailData?.trip;
  const fin = detailData?.financialSummary;

  useEffect(() => {
    if (isAdmin && open) {
      tripApi
        .getAccountsAssignees()
        .then((res) => setAccountsList(res.data || []))
        .catch(() => {});
    }
  }, [isAdmin, open]);

  useEffect(() => {
    if (trip) {
      setSelectedAccountsId(trip.assignedAccountsUser?._id || '');
    }
  }, [trip]);

  const handleReassignAccounts = async () => {
    if (!trip || !selectedAccountsId) return;
    setReassigning(true);
    try {
      const res = await tripApi.assignAccounts(trip._id, {
        assignedAccountsUser: selectedAccountsId,
        remarks: reassignRemarks,
      });
      showToast(res.message, 'success');
      setReassignRemarks('');
      await onRefresh(trip._id);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to reassign Accounts user'), 'error');
    } finally {
      setReassigning(false);
    }
  };

  const handleStatusUpdate = async (e) => {
    e.preventDefault();
    if (!trip || !nextStatus) return;
    setUpdatingStatus(true);
    try {
      const res = await tripApi.updateStatus(trip._id, {
        status: nextStatus,
        remarks: statusRemarks,
        ...(actualDistance !== '' ? { actualTravelledDistanceKm: Number(actualDistance) } : {}),
      });
      showToast(res.message, 'success');
      setStatusRemarks('');
      await onRefresh(trip._id);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to update trip status'), 'error');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleFareDecision = async (action) => {
    if (!trip) return;
    setApprovingFare(true);
    try {
      const payload = {
        action,
        remarks: approvalRemarks,
      };
      if (adjNegFare !== '') payload.negotiatedFare = Number(adjNegFare);
      if (adjAddCharges !== '') payload.additionalCharges = Number(adjAddCharges);
      if (adjDeductions !== '') payload.deductions = Number(adjDeductions);

      const res = await tripApi.approveFare(trip._id, payload);
      showToast(res.message, action === 'Approved' ? 'success' : 'warning');
      setApprovalRemarks('');
      setAdjNegFare('');
      setAdjAddCharges('');
      setAdjDeductions('');
      await onRefresh(trip._id);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to process fare approval'), 'error');
    } finally {
      setApprovingFare(false);
    }
  };

  const handleUploadDoc = async (e) => {
    e.preventDefault();
    if (!trip || !selectedFile) {
      showToast('Select a file first', 'warning');
      return;
    }
    setUploadingDoc(true);
    try {
      const fd = new FormData();
      fd.append('file', selectedFile);
      if (docName.trim()) fd.append('documentName', docName.trim());
      const res = await tripApi.uploadDocument(trip._id, fd);
      showToast(res.message, 'success');
      setSelectedFile(null);
      setDocName('');
      await onRefresh(trip._id);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Document upload failed'), 'error');
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleDownloadDoc = async (doc) => {
    try {
      const res = await tripApi.downloadDocument(trip._id, doc._id);
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', doc.documentName || 'document');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to download document'), 'error');
    }
  };

  const handlePrintTrip = () => {
    if (!trip || !fin) return;
    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) {
      showToast('Allow popups in your browser to print trip details.', 'warning');
      return;
    }

    win.document.write(`
      <!doctype html>
      <html>
        <head>
          <title>Trip Sheet - ${escapeHtml(trip.tripId)}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 28px; color: #0f172a; }
            .hdr { display: flex; justify-content: space-between; border-bottom: 2px solid #0f294a; padding-bottom: 12px; margin-bottom: 18px; }
            .brand { font-size: 20px; font-weight: 800; color: #0f294a; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 18px; }
            .box { border: 1px solid #cbd5e1; border-radius: 6px; padding: 12px; }
            .box h4 { margin: 0 0 8px 0; font-size: 13px; color: #0f294a; text-transform: uppercase; }
            .row { font-size: 13px; margin: 4px 0; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th, td { border: 1px solid #cbd5e1; padding: 8px 10px; font-size: 13px; text-align: left; }
            th { background: #f1f5f9; }
            .num { text-align: right; font-variant-numeric: tabular-nums; }
            .sigs { display: flex; justify-content: space-between; margin-top: 48px; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="hdr">
            <div>
              <div class="brand">TransVance Logistics Pvt. Ltd.</div>
              <div style="font-size:12px;color:#475569;">Transport Smarter. Settle Faster. • Trip Dispatch & Fare Sheet</div>
            </div>
            <div style="text-align:right;">
              <div style="font-size:16px;font-weight:700;">${escapeHtml(trip.tripId)}</div>
              <div style="font-size:12px;">Date: ${escapeHtml(formatDateIST(trip.tripDate))} | Status: ${escapeHtml(trip.status)}</div>
            </div>
          </div>
          <div class="grid">
            <div class="box">
              <h4>Transport Partner & Vehicle</h4>
              <div class="row"><strong>Person:</strong> ${escapeHtml(trip.transportPerson?.personName)} (${escapeHtml(trip.transportPerson?.personId)})</div>
              <div class="row"><strong>Mobile:</strong> ${escapeHtml(trip.transportPerson?.mobile)}</div>
              <div class="row"><strong>Vehicle:</strong> ${escapeHtml(trip.vehicle?.vehicleNumber)} (${escapeHtml(trip.vehicle?.vehicleType)})</div>
              <div class="row"><strong>Driver:</strong> ${escapeHtml(trip.driverName || '—')} ${trip.driverMobile ? `(${escapeHtml(trip.driverMobile)})` : ''}</div>
            </div>
            <div class="box">
              <h4>Route & Consignment</h4>
              <div class="row"><strong>Loading:</strong> ${escapeHtml(trip.loadingLocation)}</div>
              <div class="row"><strong>Unloading:</strong> ${escapeHtml(trip.unloadingLocation)}</div>
              <div class="row"><strong>Goods:</strong> ${escapeHtml(trip.goodsDescription)}</div>
              <div class="row"><strong>PO / Ref:</strong> ${escapeHtml(trip.referenceNumber || '—')}</div>
              <div class="row"><strong>Est. Distance:</strong> ${trip.routeInfo?.estimatedDistanceKm ? `${escapeHtml(trip.routeInfo.estimatedDistanceKm)} km` : '—'}</div>
            </div>
          </div>
          <table>
            <thead>
              <tr><th>Financial Component</th><th class="num">Amount (INR)</th></tr>
            </thead>
            <tbody>
              <tr><td>Manual Negotiated Fare</td><td class="num">${escapeHtml(formatINR(fin.negotiatedFare))}</td></tr>
              <tr><td>Additional Charges</td><td class="num">${escapeHtml(formatINR(fin.additionalCharges))}</td></tr>
              <tr><td>Deductions</td><td class="num">- ${escapeHtml(formatINR(fin.deductions))}</td></tr>
              <tr><th>Final Approved Fare (${escapeHtml(trip.fareApproval?.status)})</th><th class="num">${escapeHtml(formatINR(fin.finalApprovedFare))}</th></tr>
              <tr><td>Allocated Advances</td><td class="num">${escapeHtml(formatINR(fin.allocatedAdvances))}</td></tr>
              <tr><td>Final Payments</td><td class="num">${escapeHtml(formatINR(fin.finalPayments))}</td></tr>
              <tr><th>Trip Outstanding Balance</th><th class="num">${escapeHtml(formatINR(fin.outstanding))}</th></tr>
            </tbody>
          </table>
          <div class="sigs">
            <div>Prepared By: _____________________</div>
            <div>Approved By: ${escapeHtml(trip.fareApproval?.approvedBy?.name || '_____________________')}</div>
            <div>Driver / Partner Sign: _____________________</div>
          </div>
          <script>window.onload = function(){ window.print(); }</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth>
      <DialogTitle sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
        <Box>
          <Typography variant="h6" fontWeight={800}>
            {trip ? `${trip.tripId} — ${trip.loadingLocation} → ${trip.unloadingLocation}` : 'Trip Details'}
          </Typography>
          {trip && (
            <Typography variant="caption" color="text.secondary">
              {trip.transportPerson?.personName} ({trip.vehicle?.vehicleNumber}) • {formatDateIST(trip.tripDate)}
            </Typography>
          )}
        </Box>
        {trip && (
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
            <Chip label={trip.status} size="small" color={getStatusChipColor(trip.status)} />
            <Chip
              label={`Fare: ${trip.fareApproval?.status || 'Pending'}`}
              size="small"
              color={getStatusChipColor(trip.fareApproval?.status)}
              variant="outlined"
            />
            {trip.invoice?.invoiceNumber && (
              <Chip
                label={`${trip.invoice.invoiceNumber} (${trip.invoice.paymentStatus})`}
                size="small"
                color="secondary"
                variant="outlined"
              />
            )}
            <Button
              size="small"
              variant="contained"
              color="secondary"
              startIcon={<DescriptionRoundedIcon />}
              onClick={() => setInvoiceOpen(true)}
            >
              Invoice
            </Button>
            <Button size="small" variant="outlined" startIcon={<PrintRoundedIcon />} onClick={handlePrintTrip}>
              Print
            </Button>
          </Stack>
        )}
      </DialogTitle>

      <DialogContent dividers>
        {loading ? (
          <Skeleton variant="rounded" height={320} />
        ) : trip && fin ? (
          <Box>
            <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
              <Tab label="Financial Summary & Approval" />
              <Tab label={`Status & Timeline (${detailData.statusHistory?.length || 0})`} />
              <Tab label={`Documents (${trip.supportingDocuments?.length || 0})`} />
              <Tab label={`Audit Trail (${detailData.auditLogs?.length || 0})`} />
            </Tabs>

            {tab === 0 && (
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2.5 }}>
                <Card variant="outlined">
                  <CardContent>
                    <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                      Trip & Consignment Details
                    </Typography>
                    <Stack spacing={0.7} sx={{ fontSize: '0.875rem' }}>
                      <Typography variant="body2">
                        <strong>Transport Person:</strong> {trip.transportPerson?.personName} ({trip.transportPerson?.personId})
                      </Typography>
                      <Typography variant="body2">
                        <strong>Vehicle:</strong> {trip.vehicle?.vehicleNumber} • {trip.vehicle?.vehicleType}
                      </Typography>
                      <Typography variant="body2">
                        <strong>Driver:</strong> {trip.driverName || '—'} {trip.driverMobile ? `(${trip.driverMobile})` : ''}
                      </Typography>
                      <Typography variant="body2">
                        <strong>Goods:</strong> {trip.goodsDescription}
                      </Typography>
                      <Typography variant="body2">
                        <strong>Pickup:</strong> {trip.loadingLocation}
                      </Typography>
                      {Array.isArray(trip.dropPoints) && trip.dropPoints.length > 1 ? (
                        <Box>
                          <Typography variant="body2" fontWeight={700}>
                            Drop Points ({trip.dropPoints.length}):
                          </Typography>
                          {trip.dropPoints.map((dp, idx) => (
                            <Typography key={`${dp.address}-${idx}`} variant="caption" display="block" sx={{ pl: 1 }}>
                              <strong>Drop {idx + 1}:</strong> {dp.address}
                            </Typography>
                          ))}
                        </Box>
                      ) : (
                        <Typography variant="body2">
                          <strong>Drop Location:</strong> {trip.unloadingLocation}
                        </Typography>
                      )}
                      <Typography variant="body2">
                        <strong>PO / Ref:</strong> {trip.referenceNumber || '—'}
                      </Typography>
                      <Typography variant="body2">
                        <strong>Loading / Delivery:</strong> {formatDateIST(trip.loadingDate)} →{' '}
                        {formatDateIST(trip.expectedDeliveryDate)} (Actual: {formatDateIST(trip.actualDeliveryDate)})
                      </Typography>
                      <Typography variant="body2">
                        <strong>Est. Route Distance:</strong>{' '}
                        {trip.routeInfo?.estimatedDistanceKm
                          ? `${trip.routeInfo.estimatedDistanceKm} km (${trip.routeInfo.estimatedDurationText || '—'})`
                          : 'Not entered'}
                      </Typography>
                      <Typography variant="body2">
                        <strong>Actual Distance:</strong>{' '}
                        {trip.actualTravelledDistanceKm ? `${trip.actualTravelledDistanceKm} km` : '—'}
                      </Typography>
                      <Typography variant="body2">
                        <strong>Created By (Operations):</strong>{' '}
                        {trip.createdBy?.name || '—'} {trip.createdBy?.userId ? `(${trip.createdBy.userId})` : ''}
                      </Typography>
                      <Typography variant="body2">
                        <strong>Assigned Accounts Owner:</strong>{' '}
                        {trip.assignedAccountsUser?.name || 'Unassigned'}{' '}
                        {trip.assignedAccountsUser?.userId ? `(${trip.assignedAccountsUser.userId})` : ''}
                      </Typography>
                    </Stack>
                  </CardContent>
                </Card>

                <Card variant="outlined">
                  <CardContent>
                    <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                      Trip Financial Summary (Manual Negotiated Fare)
                    </Typography>
                    <Stack spacing={0.8}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="body2">Negotiated Fare</Typography>
                        <Typography variant="body2" className="tv-mono">{formatINR(fin.negotiatedFare)}</Typography>
                      </Box>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="body2">Additional Charges</Typography>
                        <Typography variant="body2" className="tv-mono">+ {formatINR(fin.additionalCharges)}</Typography>
                      </Box>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="body2">Deductions</Typography>
                        <Typography variant="body2" className="tv-mono">- {formatINR(fin.deductions)}</Typography>
                      </Box>
                      <Divider />
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="subtitle2" fontWeight={800}>Final Approved Fare</Typography>
                        <Typography variant="subtitle2" fontWeight={800} className="tv-mono" color="primary">
                          {formatINR(fin.finalApprovedFare)}
                        </Typography>
                      </Box>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="body2">Allocated Advances</Typography>
                        <Typography variant="body2" className="tv-mono">{formatINR(fin.allocatedAdvances)}</Typography>
                      </Box>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="body2">Final Payments</Typography>
                        <Typography variant="body2" className="tv-mono">{formatINR(fin.finalPayments)}</Typography>
                      </Box>
                      <Divider />
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="subtitle2" fontWeight={800}>
                          Outstanding ({fin.settlementStatus})
                        </Typography>
                        <Typography variant="subtitle2" fontWeight={800} className="tv-mono" color="warning.main">
                          {formatINR(fin.outstanding)}
                        </Typography>
                      </Box>
                    </Stack>

                    {trip.fareApproval?.approvedBy && (
                      <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1.5 }}>
                        {trip.fareApproval.status} by {trip.fareApproval.approvedBy.name} on{' '}
                        {formatDateTimeIST(trip.fareApproval.approvedAt)}
                      </Typography>
                    )}
                  </CardContent>
                </Card>

                {/* Route Map Preview */}
                {(trip.routeInfo?.estimatedDistanceKm || trip.routeInfo?.originCoords?.lat) && (
                  <Box sx={{ gridColumn: { md: '1 / -1' } }}>
                    <RouteMapPreview routeInfo={trip.routeInfo} dropPoints={trip.dropPoints} />
                  </Box>
                )}

                {/* Admin Accounts Reassignment Box */}
                {isAdmin && (
                  <Card variant="outlined" sx={{ gridColumn: { md: '1 / -1' } }}>
                    <CardContent>
                      <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                        Admin Accounts Assignment & Audit Reassignment
                      </Typography>
                      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems="center">
                        <TextField
                          select
                          size="small"
                          label="Assigned Accounts Staff"
                          value={selectedAccountsId}
                          onChange={(e) => setSelectedAccountsId(e.target.value)}
                          sx={{ minWidth: 260 }}
                        >
                          {accountsList.map((u) => (
                            <MenuItem key={u._id} value={u._id}>
                              {u.userId} — {u.name} ({u.email})
                            </MenuItem>
                          ))}
                        </TextField>
                        <TextField
                          size="small"
                          label="Reassignment Audit Remarks"
                          value={reassignRemarks}
                          onChange={(e) => setReassignRemarks(e.target.value)}
                          sx={{ flex: 1, minWidth: 220 }}
                        />
                        <Button
                          variant="contained"
                          startIcon={<ManageAccountsRoundedIcon />}
                          disabled={
                            reassigning ||
                            !selectedAccountsId ||
                            selectedAccountsId === (trip.assignedAccountsUser?._id || '')
                          }
                          onClick={handleReassignAccounts}
                        >
                          {reassigning ? 'Updating...' : 'Reassign Accounts'}
                        </Button>
                      </Stack>
                    </CardContent>
                  </Card>
                )}

                {/* Admin Fare Approval Box */}
                {isAdmin && trip.status !== 'Cancelled' && (
                  <Card variant="outlined" sx={{ gridColumn: { md: '1 / -1' } }}>
                    <CardContent>
                      <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                        Admin Fare Approval & Revision
                      </Typography>
                      <Box
                        sx={{
                          display: 'grid',
                          gridTemplateColumns: { xs: '1fr', sm: 'repeat(4, 1fr)' },
                          gap: 1.5,
                          mb: 1.5,
                        }}
                      >
                        <TextField
                          size="small"
                          type="number"
                          label={`Negotiated (${fin.negotiatedFare})`}
                          value={adjNegFare}
                          onChange={(e) => setAdjNegFare(e.target.value)}
                        />
                        <TextField
                          size="small"
                          type="number"
                          label={`Add. Charges (${fin.additionalCharges})`}
                          value={adjAddCharges}
                          onChange={(e) => setAdjAddCharges(e.target.value)}
                        />
                        <TextField
                          size="small"
                          type="number"
                          label={`Deductions (${fin.deductions})`}
                          value={adjDeductions}
                          onChange={(e) => setAdjDeductions(e.target.value)}
                        />
                        <TextField
                          size="small"
                          label="Approval / Rejection Remarks"
                          value={approvalRemarks}
                          onChange={(e) => setApprovalRemarks(e.target.value)}
                        />
                      </Box>
                      <Stack direction="row" spacing={1.5}>
                        <Button
                          variant="contained"
                          color="success"
                          startIcon={<CheckCircleRoundedIcon />}
                          disabled={approvingFare}
                          onClick={() => handleFareDecision('Approved')}
                        >
                          Approve Fare
                        </Button>
                        <Button
                          variant="outlined"
                          color="error"
                          startIcon={<CancelRoundedIcon />}
                          disabled={approvingFare}
                          onClick={() => handleFareDecision('Rejected')}
                        >
                          Reject Fare
                        </Button>
                      </Stack>
                    </CardContent>
                  </Card>
                )}
              </Box>
            )}

            {tab === 1 && (
              <Stack spacing={2.5}>
                {canOperate && trip.status !== 'Cancelled' && (
                  <Card variant="outlined">
                    <CardContent>
                      <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                        Update Trip Status
                      </Typography>
                      <form onSubmit={handleStatusUpdate}>
                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems="flex-start">
                          <TextField
                            select
                            size="small"
                            label="New Status"
                            value={nextStatus || trip.status}
                            onChange={(e) => setNextStatus(e.target.value)}
                            sx={{ minWidth: 170 }}
                          >
                            {TRIP_STATUSES.map((s) => (
                              <MenuItem key={s} value={s}>
                                {s}
                              </MenuItem>
                            ))}
                          </TextField>
                          <TextField
                            size="small"
                            type="number"
                            label="Actual Distance (km)"
                            value={actualDistance}
                            onChange={(e) => setActualDistance(e.target.value)}
                            sx={{ width: 170 }}
                          />
                          <TextField
                            size="small"
                            label="Status Remarks"
                            value={statusRemarks}
                            onChange={(e) => setStatusRemarks(e.target.value)}
                            sx={{ flex: 1 }}
                          />
                          <Button
                            type="submit"
                            variant="contained"
                            startIcon={<UpdateRoundedIcon />}
                            disabled={updatingStatus || !(nextStatus || trip.status)}
                          >
                            Update
                          </Button>
                        </Stack>
                      </form>
                    </CardContent>
                  </Card>
                )}

                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Timestamp (IST)</TableCell>
                        <TableCell>From</TableCell>
                        <TableCell>To</TableCell>
                        <TableCell>Changed By</TableCell>
                        <TableCell>Remarks</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {(detailData.statusHistory || []).map((h) => (
                        <TableRow key={h._id}>
                          <TableCell>{formatDateTimeIST(h.changedAt)}</TableCell>
                          <TableCell>{h.previousStatus || '—'}</TableCell>
                          <TableCell>
                            <Chip label={h.newStatus} size="small" color={getStatusChipColor(h.newStatus)} />
                          </TableCell>
                          <TableCell>{h.changedBy?.name || 'System'}</TableCell>
                          <TableCell>{h.remarks || '—'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Stack>
            )}

            {tab === 2 && (
              <Stack spacing={2.5}>
                {canOperate && (
                  <Card variant="outlined">
                    <CardContent>
                      <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                        Upload Supporting Document (LR / E-Way Bill / POD / Invoice)
                      </Typography>
                      <form onSubmit={handleUploadDoc}>
                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems="center">
                          <TextField
                            size="small"
                            label="Document Title (optional)"
                            value={docName}
                            onChange={(e) => setDocName(e.target.value)}
                            sx={{ minWidth: 220 }}
                          />
                          <Button variant="outlined" component="label" startIcon={<UploadFileRoundedIcon />}>
                            {selectedFile ? selectedFile.name : 'Choose File (Max 5MB)'}
                            <input
                              type="file"
                              hidden
                              accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx"
                              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                            />
                          </Button>
                          <Button type="submit" variant="contained" disabled={uploadingDoc || !selectedFile}>
                            {uploadingDoc ? 'Uploading...' : 'Upload'}
                          </Button>
                        </Stack>
                      </form>
                    </CardContent>
                  </Card>
                )}

                {(trip.supportingDocuments || []).length === 0 ? (
                  <Alert severity="info">No supporting documents uploaded for this trip yet.</Alert>
                ) : (
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Document Name</TableCell>
                          <TableCell>Type</TableCell>
                          <TableCell>Size</TableCell>
                          <TableCell>Uploaded (IST)</TableCell>
                          <TableCell align="right">Download</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {trip.supportingDocuments.map((doc) => (
                          <TableRow key={doc._id}>
                            <TableCell sx={{ fontWeight: 600 }}>{doc.documentName}</TableCell>
                            <TableCell>{doc.mimeType}</TableCell>
                            <TableCell>{Math.round((doc.size || 0) / 1024)} KB</TableCell>
                            <TableCell>{formatDateTimeIST(doc.uploadedAt)}</TableCell>
                            <TableCell align="right">
                              <Button
                                size="small"
                                startIcon={<DownloadRoundedIcon />}
                                onClick={() => handleDownloadDoc(doc)}
                              >
                                Download
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
              </Stack>
            )}

            {tab === 3 && (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Timestamp (IST)</TableCell>
                      <TableCell>Staff User</TableCell>
                      <TableCell>Action</TableCell>
                      <TableCell>Remarks</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {(detailData.auditLogs || []).map((log) => (
                      <TableRow key={log._id}>
                        <TableCell>{formatDateTimeIST(log.createdAt)}</TableCell>
                        <TableCell>
                          {log.userName} ({log.userRole})
                        </TableCell>
                        <TableCell>
                          <Chip label={log.action} size="small" variant="outlined" />
                        </TableCell>
                        <TableCell>{log.remarks || '—'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Box>
        ) : null}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
      <TripInvoiceDialog
        open={invoiceOpen}
        onClose={() => setInvoiceOpen(false)}
        tripId={trip?._id}
      />
    </Dialog>
  );
};
