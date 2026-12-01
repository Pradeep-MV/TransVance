import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';

dayjs.extend(utc);
dayjs.extend(timezone);

const IST = 'Asia/Kolkata';

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});

const inrCompactFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  notation: 'compact',
  maximumFractionDigits: 1,
});

export const formatINR = (amount) => {
  const num = Number(amount || 0);
  return inrFormatter.format(Number.isFinite(num) ? num : 0);
};

export const formatINRCompact = (amount) => {
  const num = Number(amount || 0);
  return inrCompactFormatter.format(Number.isFinite(num) ? num : 0);
};

export const formatDateIST = (dateVal, fmt = 'DD MMM YYYY') => {
  if (!dateVal) return '—';
  return dayjs(dateVal).tz(IST).format(fmt);
};

export const formatDateTimeIST = (dateVal) => {
  if (!dateVal) return '—';
  return dayjs(dateVal).tz(IST).format('DD MMM YYYY, hh:mm A [IST]');
};

export const getStatusChipColor = (status) => {
  switch (status) {
    case 'Completed':
    case 'Fully Paid':
    case 'Approved':
    case 'Active':
      return 'success';
    case 'In Transit':
    case 'Assigned':
    case 'Partially Paid':
      return 'info';
    case 'Delivered':
    case 'Pending':
    case 'Draft':
      return 'warning';
    case 'Cancelled':
    case 'Inactive':
    case 'Overpaid':
    case 'Rejected':
      return 'error';
    default:
      return 'default';
  }
};
