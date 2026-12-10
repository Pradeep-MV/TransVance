import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import {
  autocompletePlaces,
  calculateRoute,
  getPlaceDetails,
  hasGoogleMapsKey,
} from '../services/mapsService.js';

export const getMapsStatus = asyncHandler(async (_req, res) => {
  const configured = hasGoogleMapsKey();
  return sendSuccess(res, {
    message: 'Maps integration status',
    data: {
      configured,
      mode: configured ? 'google_maps' : 'hub_fallback',
    },
  });
});

export const searchPlaces = asyncHandler(async (req, res) => {
  const { input = '' } = req.query;
  const suggestions = await autocompletePlaces(input);
  return sendSuccess(res, {
    message: 'Place suggestions fetched',
    data: suggestions,
  });
});

export const fetchPlaceDetails = asyncHandler(async (req, res) => {
  const { placeId = '' } = req.query;
  const details = await getPlaceDetails(placeId);
  return sendSuccess(res, {
    message: 'Place details fetched',
    data: details,
  });
});

export const computeRoute = asyncHandler(async (req, res) => {
  const route = await calculateRoute(req.body);
  return sendSuccess(res, {
    message: 'Estimated route distance and travel time calculated',
    data: route,
  });
});
