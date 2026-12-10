import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import { buildPersonLedger } from '../services/ledgerService.js';

export const getPersonLedger = asyncHandler(async (req, res) => {
  const { personId } = req.params;
  const { startDate = '', endDate = '' } = req.query;
  const ledger = await buildPersonLedger(personId, { startDate, endDate, user: req.user });

  return sendSuccess(res, {
    message: 'Person ledger generated',
    data: ledger,
  });
});
