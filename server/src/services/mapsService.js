import { AppError } from '../utils/apiResponse.js';

// Comprehensive Bengaluru, Karnataka & All-India logistics hubs shown in dropdown
const KARNATAKA_FALLBACK_PLACES = [
  // Bengaluru Urban & Rural Hubs
  { id: 'ka_peenya', name: 'Peenya Industrial Area, Bengaluru', address: 'Peenya Industrial Area Phase 2, Bengaluru, Karnataka 560058', lat: 13.0285, lng: 77.5197 },
  { id: 'ka_yeshwanthpur', name: 'Yeshwanthpur, Bengaluru', address: 'Yeshwanthpur Industrial Suburb, Bengaluru, Karnataka 560022', lat: 13.025, lng: 77.5492 },
  { id: 'ka_ecity', name: 'Electronic City, Bengaluru', address: 'Electronic City Phase 1, Bengaluru, Karnataka 560100', lat: 12.8452, lng: 77.6602 },
  { id: 'ka_bommasandra', name: 'Bommasandra, Bengaluru', address: 'Bommasandra Industrial Area, Bengaluru, Karnataka 560099', lat: 12.8168, lng: 77.6852 },
  { id: 'ka_whitefield', name: 'Whitefield, Bengaluru', address: 'Whitefield Export Promotion Industrial Park, Bengaluru, Karnataka 560066', lat: 12.9698, lng: 77.75 },
  { id: 'ka_yelahanka', name: 'Yelahanka, Bengaluru', address: 'Yelahanka New Town, Bengaluru, Karnataka 560064', lat: 13.1007, lng: 77.5963 },
  { id: 'ka_koramangala', name: 'Koramangala, Bengaluru', address: 'Koramangala 4th Block, Bengaluru, Karnataka 560034', lat: 12.9352, lng: 77.6245 },
  { id: 'ka_rajajinagar', name: 'Rajajinagar, Bengaluru', address: 'Rajajinagar Industrial Estate, Bengaluru, Karnataka 560010', lat: 12.9916, lng: 77.5515 },
  { id: 'ka_mahadevapura', name: 'Mahadevapura, Bengaluru', address: 'Mahadevapura Industrial Area, Bengaluru, Karnataka 560048', lat: 12.9915, lng: 77.6939 },
  { id: 'ka_jigani', name: 'Jigani Industrial Area, Bengaluru', address: 'Jigani Industrial Area, Anekal, Bengaluru, Karnataka 560105', lat: 12.7833, lng: 77.6431 },
  { id: 'ka_kumbalgodu', name: 'Kumbalgodu Industrial Area, Bengaluru', address: 'Kumbalgodu Industrial Area, Mysore Road, Bengaluru, Karnataka 560074', lat: 12.8794, lng: 77.4487 },
  { id: 'ka_devanahalli', name: 'Devanahalli Cargo Hub, Bengaluru', address: 'Kempegowda International Airport Cargo Village, Devanahalli, Karnataka 560300', lat: 13.1986, lng: 77.7066 },
  { id: 'ka_bidadi', name: 'Bidadi Industrial Area, Ramanagara', address: 'Bidadi Industrial Area, Ramanagara, Karnataka 562109', lat: 12.7967, lng: 77.3826 },
  { id: 'ka_nelamangala', name: 'Nelamangala, Bengaluru Rural', address: 'Nelamangala Logistics Park, Karnataka 562123', lat: 13.0994, lng: 77.3936 },
  { id: 'ka_hoskote', name: 'Hoskote Industrial Area, Bengaluru Rural', address: 'Hoskote Industrial Area, Karnataka 562114', lat: 13.0706, lng: 77.7982 },
  { id: 'ka_dobbaspet', name: 'Dobbaspet Industrial Area, Karnataka', address: 'Dobbaspet KIADB Industrial Area, Bengaluru Rural, Karnataka 562111', lat: 13.2377, lng: 77.2464 },
  { id: 'ka_narasapura', name: 'Narasapura Industrial Area, Kolar', address: 'Narasapura KIADB Industrial Area, Kolar, Karnataka 563133', lat: 13.1337, lng: 78.0156 },

  // Rest of Karnataka Hubs
  { id: 'ka_tumakuru', name: 'Tumakuru, Karnataka', address: 'Vasanthanarasapura Industrial Area, Tumakuru, Karnataka 572138', lat: 13.3379, lng: 77.1173 },
  { id: 'ka_mysuru', name: 'Mysuru, Karnataka', address: 'Hebbal Industrial Area, Mysuru, Karnataka 570016', lat: 12.3526, lng: 76.609 },
  { id: 'ka_hassan', name: 'Hassan, Karnataka', address: 'KIADB Industrial Area, Hassan, Karnataka 573201', lat: 13.0068, lng: 76.1004 },
  { id: 'ka_shivamogga', name: 'Shivamogga, Karnataka', address: 'Machenahalli Industrial Area, Shivamogga, Karnataka 577222', lat: 13.8768, lng: 75.6542 },
  { id: 'ka_davanagere', name: 'Davanagere, Karnataka', address: 'Karur Industrial Area, Davanagere, Karnataka 577002', lat: 14.4644, lng: 75.9218 },
  { id: 'ka_ballari', name: 'Ballari, Karnataka', address: 'Mundargi Industrial Area, Ballari, Karnataka 583101', lat: 15.1394, lng: 76.9214 },
  { id: 'ka_hubballi', name: 'Hubballi, Karnataka', address: 'Gokul Road Industrial Estate, Hubballi, Karnataka 580030', lat: 15.3647, lng: 75.124 },
  { id: 'ka_dharwad', name: 'Dharwad, Karnataka', address: 'Belur Industrial Area, Dharwad, Karnataka 580011', lat: 15.5122, lng: 74.9372 },
  { id: 'ka_belagavi', name: 'Belagavi, Karnataka', address: 'Udyambag Industrial Area, Belagavi, Karnataka 590008', lat: 15.8226, lng: 74.4995 },
  { id: 'ka_mangaluru', name: 'Mangaluru, Karnataka', address: 'Baikampady Industrial Area, Mangaluru, Karnataka 575011', lat: 12.9482, lng: 74.8124 },
  { id: 'ka_udupi', name: 'Udupi, Karnataka', address: 'Shivally Industrial Area, Manipal, Udupi, Karnataka 576104', lat: 13.3409, lng: 74.7421 },
  { id: 'ka_kalaburagi', name: 'Kalaburagi, Karnataka', address: 'Nandur Kesaratagi Industrial Area, Kalaburagi, Karnataka 585102', lat: 17.3297, lng: 76.8343 },
  { id: 'ka_vijayapura', name: 'Vijayapura, Karnataka', address: 'Aliyabad Industrial Area, Vijayapura, Karnataka 586104', lat: 16.8302, lng: 75.71 },

  // Neighboring South & All-India Freight Hubs
  { id: 'hub_hosur', name: 'Hosur, Tamil Nadu', address: 'SIPCOT Industrial Complex, Hosur, Tamil Nadu 635126', lat: 12.7409, lng: 77.8253 },
  { id: 'hub_chennai', name: 'Chennai, Tamil Nadu', address: 'Sriperumbudur Freight Corridor, Chennai, Tamil Nadu 602105', lat: 13.0827, lng: 80.2707 },
  { id: 'hub_coimbatore', name: 'Coimbatore, Tamil Nadu', address: 'Neelambur Logistics Park, Coimbatore, Tamil Nadu 641062', lat: 11.0168, lng: 76.9558 },
  { id: 'hub_kochi', name: 'Kochi, Kerala', address: 'Kalamassery Industrial Estate, Kochi, Kerala 683104', lat: 10.0553, lng: 76.3219 },
  { id: 'hub_hyderabad', name: 'Hyderabad, Telangana', address: 'Patancheru Industrial Estate, Hyderabad, Telangana 502319', lat: 17.385, lng: 78.4867 },
  { id: 'hub_visakhapatnam', name: 'Visakhapatnam, Andhra Pradesh', address: 'Autonagar Industrial Park, Visakhapatnam, Andhra Pradesh 530012', lat: 17.6868, lng: 83.2185 },
  { id: 'hub_navi_mumbai', name: 'Navi Mumbai, Maharashtra', address: 'Kalamboli Logistics Park, Navi Mumbai, Maharashtra 410218', lat: 19.033, lng: 73.0297 },
  { id: 'hub_bhiwandi', name: 'Bhiwandi, Maharashtra', address: 'Bhiwandi Freight Hub, Thane, Maharashtra 421302', lat: 19.2813, lng: 73.0483 },
  { id: 'hub_thane', name: 'Thane, Maharashtra', address: 'Thane Industrial Estate, Maharashtra 400601', lat: 19.2183, lng: 72.9781 },
  { id: 'hub_pune', name: 'Pune, Maharashtra', address: 'Chakan MIDC Logistics Hub, Pune, Maharashtra 410501', lat: 18.5204, lng: 73.8567 },
  { id: 'hub_nashik', name: 'Nashik, Maharashtra', address: 'Ambad MIDC, Nashik, Maharashtra 422010', lat: 19.9975, lng: 73.7898 },
  { id: 'hub_nagpur', name: 'Nagpur, Maharashtra', address: 'MIHAN Cargo Hub, Nagpur, Maharashtra 441108', lat: 21.1458, lng: 79.0882 },
  { id: 'hub_surat', name: 'Surat, Gujarat', address: 'Sachin GIDC Transport Nagar, Surat, Gujarat 394230', lat: 21.1702, lng: 72.8311 },
  { id: 'hub_vadodara', name: 'Vadodara, Gujarat', address: 'Makarpura GIDC, Vadodara, Gujarat 390010', lat: 22.3072, lng: 73.1812 },
  { id: 'hub_ahmedabad', name: 'Ahmedabad, Gujarat', address: 'Narol Transport Hub, Ahmedabad, Gujarat 382405', lat: 23.0225, lng: 72.5714 },
  { id: 'hub_rajkot', name: 'Rajkot, Gujarat', address: 'Metoda GIDC, Rajkot, Gujarat 360021', lat: 22.3039, lng: 70.8022 },
  { id: 'hub_indore', name: 'Indore, Madhya Pradesh', address: 'Pithampur Industrial Area, Indore, Madhya Pradesh 454775', lat: 22.7196, lng: 75.8577 },
  { id: 'hub_bhopal', name: 'Bhopal, Madhya Pradesh', address: 'Mandideep Industrial Hub, Bhopal, Madhya Pradesh 462046', lat: 23.2599, lng: 77.4126 },
  { id: 'hub_raipur', name: 'Raipur, Chhattisgarh', address: 'Urla Industrial Complex, Raipur, Chhattisgarh 493221', lat: 21.2514, lng: 81.6296 },
  { id: 'hub_jaipur', name: 'Jaipur, Rajasthan', address: 'Vishwakarma Industrial Area, Jaipur, Rajasthan 302013', lat: 26.9124, lng: 75.7873 },
  { id: 'hub_gurugram', name: 'Gurugram, Haryana', address: 'IMT Manesar Logistics Park, Gurugram, Haryana 122051', lat: 28.4595, lng: 77.0266 },
  { id: 'hub_delhi', name: 'New Delhi, Delhi', address: 'Sanjay Gandhi Transport Nagar, New Delhi, Delhi 110042', lat: 28.7041, lng: 77.1025 },
  { id: 'hub_lucknow', name: 'Lucknow, Uttar Pradesh', address: 'Transport Nagar, Kanpur Road, Lucknow, Uttar Pradesh 226012', lat: 26.8467, lng: 80.9462 },
  { id: 'hub_ludhiana', name: 'Ludhiana, Punjab', address: 'Focal Point Transport Nagar, Ludhiana, Punjab 141010', lat: 30.901, lng: 75.8573 },
  { id: 'hub_kolkata', name: 'Kolkata, West Bengal', address: 'Dankuni Freight Terminal, Kolkata, West Bengal 712311', lat: 22.5726, lng: 88.3639 },
  { id: 'hub_bhubaneswar', name: 'Bhubaneswar, Odisha', address: 'Mancheswar Industrial Estate, Bhubaneswar, Odisha 751010', lat: 20.3009, lng: 85.8511 },
];

export const hasGoogleMapsKey = () => {
  const key = (process.env.GOOGLE_MAPS_API_KEY || '').trim();
  return Boolean(key && key !== 'your_google_maps_server_api_key_here');
};

const formatDurationText = (totalMinutes) => {
  const mins = Math.max(1, Math.round(totalMinutes));
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hrs === 0) return `${rem} mins`;
  if (rem === 0) return `${hrs} hrs`;
  return `${hrs} hrs ${rem} mins`;
};

const encodeSignedNumber = (num) => {
  let sgnNum = num << 1;
  if (num < 0) sgnNum = ~sgnNum;
  let out = '';
  while (sgnNum >= 0x20) {
    out += String.fromCharCode((0x20 | (sgnNum & 0x1f)) + 63);
    sgnNum >>= 5;
  }
  out += String.fromCharCode(sgnNum + 63);
  return out;
};

const encodePolyline = (points) => {
  let lastLat = 0;
  let lastLng = 0;
  let result = '';
  for (const pt of points) {
    const lat = Math.round(pt.lat * 1e5);
    const lng = Math.round(pt.lng * 1e5);
    result += encodeSignedNumber(lat - lastLat);
    result += encodeSignedNumber(lng - lastLng);
    lastLat = lat;
    lastLng = lng;
  }
  return result;
};

const haversineKm = (a, b) => {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.sqrt(h));
};

const findLocalPlaceByText = (text) => {
  const normalized = (text || '').toLowerCase();
  if (!normalized) return null;
  return (
    KARNATAKA_FALLBACK_PLACES.find(
      (h) =>
        normalized.includes(h.name.split(',')[0].toLowerCase()) ||
        h.address.toLowerCase().includes(normalized)
    ) || null
  );
};

const nominatimSearch = async (query, limit = 8) => {
  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('q', query);
  url.searchParams.set('countrycodes', 'in');
  // Bias toward Karnataka / Bengaluru while not restricting outside if user picks another Indian city
  url.searchParams.set('viewbox', '74.0,18.5,78.6,11.5');
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('addressdetails', '1');
  url.searchParams.set('limit', String(limit));

  const res = await fetch(url.toString(), {
    headers: {
      'User-Agent': 'TransVance-ERP/1.0 (transport-management)',
      'Accept-Language': 'en',
    },
    signal: AbortSignal.timeout(4500),
  });

  if (!res.ok) return [];
  const rows = await res.json();
  return (rows || []).map((r) => ({
    placeId: `osm_${r.place_id}`,
    description: r.display_name,
    mainText: r.name || r.display_name?.split(',')[0] || query,
    secondaryText: r.display_name,
    lat: parseFloat(r.lat),
    lng: parseFloat(r.lon),
    source: 'osm_nominatim',
  }));
};

const googleTextSearchPlace = async (query) => {
  if (!hasGoogleMapsKey()) return null;
  try {
    const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': process.env.GOOGLE_MAPS_API_KEY,
        'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location',
      },
      body: JSON.stringify({
        textQuery: query,
        regionCode: 'IN',
        locationBias: {
          circle: {
            center: { latitude: 12.9716, longitude: 77.5946 },
            radius: 50000.0,
          },
        },
        maxResultCount: 1,
      }),
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const p = data.places?.[0];
    if (!p?.location) return null;
    return {
      formattedAddress: p.formattedAddress || p.displayName?.text || query,
      lat: p.location.latitude,
      lng: p.location.longitude,
    };
  } catch {
    return null;
  }
};

const formatHubOption = (h) => ({
  placeId: h.id,
  description: h.address,
  mainText: h.name,
  secondaryText: h.address,
  lat: h.lat,
  lng: h.lng,
  source: 'hub_preset',
});

export const autocompletePlaces = async (input) => {
  const q = (input || '').trim();
  const lower = q.toLowerCase();

  // When search input is empty or very short, return full hub dropdown list immediately
  if (q.length < 2) {
    const matching = q
      ? KARNATAKA_FALLBACK_PLACES.filter(
          (h) => h.name.toLowerCase().includes(lower) || h.address.toLowerCase().includes(lower)
        )
      : KARNATAKA_FALLBACK_PLACES;
    return matching.map(formatHubOption);
  }

  const hubMatches = KARNATAKA_FALLBACK_PLACES.filter(
    (h) => h.name.toLowerCase().includes(lower) || h.address.toLowerCase().includes(lower)
  ).map(formatHubOption);

  // 1. Live Google Places Autocomplete (New) when GOOGLE_MAPS_API_KEY is configured
  if (hasGoogleMapsKey()) {
    try {
      const res = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': process.env.GOOGLE_MAPS_API_KEY,
        },
        body: JSON.stringify({
          input: q,
          includedRegionCodes: ['in'],
          locationBias: {
            circle: {
              center: { latitude: 12.9716, longitude: 77.5946 },
              radius: 50000.0,
            },
          },
        }),
        signal: AbortSignal.timeout(4500),
      });

      if (res.ok) {
        const data = await res.json();
        const items = (data.suggestions || [])
          .filter((s) => s.placePrediction)
          .map((s) => ({
            placeId: s.placePrediction.placeId,
            description: s.placePrediction.text?.text || '',
            mainText: s.placePrediction.structuredFormat?.mainText?.text || '',
            secondaryText: s.placePrediction.structuredFormat?.secondaryText?.text || '',
            source: 'google_places_api',
          }));
        if (items.length > 0) return [...hubMatches, ...items].slice(0, 20);
      }
    } catch {
      // Fall through to live OpenStreetMap Nominatim search
    }
  }

  // 2. Live OpenStreetMap Nominatim place & business search (no API key required)
  try {
    let osmResults = await nominatimSearch(`${q}, Karnataka`, 6);
    if (osmResults.length === 0) {
      osmResults = await nominatimSearch(q, 6);
    }
    if (osmResults.length > 0 || hubMatches.length > 0) {
      return [...hubMatches, ...osmResults].slice(0, 20);
    }
  } catch {
    // Fall through to hub matches
  }

  return hubMatches.slice(0, 20);
};

export const getPlaceDetails = async (placeId) => {
  const localPlace = KARNATAKA_FALLBACK_PLACES.find((h) => h.id === placeId);
  if (localPlace) {
    return {
      placeId: localPlace.id,
      formattedAddress: localPlace.address,
      lat: localPlace.lat,
      lng: localPlace.lng,
      source: 'karnataka_fallback',
    };
  }

  if (!hasGoogleMapsKey()) {
    throw new AppError('Place ID not found and GOOGLE_MAPS_API_KEY is not configured.', 400);
  }

  const res = await fetch(
    `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`,
    {
      headers: {
        'X-Goog-Api-Key': process.env.GOOGLE_MAPS_API_KEY,
        'X-Goog-FieldMask': 'id,formattedAddress,location',
      },
      signal: AbortSignal.timeout(4500),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new AppError(`Google Places lookup failed: ${errText || res.statusText}`, 502);
  }

  const data = await res.json();
  return {
    placeId: data.id || placeId,
    formattedAddress: data.formattedAddress || '',
    lat: data.location?.latitude ?? null,
    lng: data.location?.longitude ?? null,
    source: 'google_places_api',
  };
};

const toRoutesWaypoint = (address, coords) => {
  if (coords && typeof coords.lat === 'number' && typeof coords.lng === 'number') {
    return {
      location: {
        latLng: { latitude: coords.lat, longitude: coords.lng },
      },
    };
  }
  return { address };
};

const resolveAddressCoords = async (address, coords) => {
  if (coords && typeof coords.lat === 'number' && typeof coords.lng === 'number') {
    return { coords, resolvedAddress: address };
  }

  // Try Google Places Text Search if key is configured
  const gMatch = await googleTextSearchPlace(address);
  if (gMatch) {
    return {
      coords: { lat: gMatch.lat, lng: gMatch.lng },
      resolvedAddress: gMatch.formattedAddress || address,
    };
  }

  // Try live Nominatim search (biased to Bengaluru/Karnataka first)
  try {
    let osm = await nominatimSearch(`${address}, Bengaluru, Karnataka`, 1);
    if (osm.length === 0) osm = await nominatimSearch(address, 1);
    if (osm.length > 0 && Number.isFinite(osm[0].lat) && Number.isFinite(osm[0].lng)) {
      return {
        coords: { lat: osm[0].lat, lng: osm[0].lng },
        resolvedAddress: address,
      };
    }
  } catch {
    // continue to local Karnataka fallback
  }

  const local = findLocalPlaceByText(address);
  if (local) {
    return {
      coords: { lat: local.lat, lng: local.lng },
      resolvedAddress: address || local.address,
    };
  }

  return { coords: null, resolvedAddress: address };
};

export const calculateRoute = async ({
  originAddress,
  destinationAddress = '',
  originCoords = null,
  destinationCoords = null,
  dropPoints = [],
}) => {
  const normalizedDrops =
    Array.isArray(dropPoints) && dropPoints.length > 0
      ? dropPoints.filter((d) => d?.address && d.address.trim().length >= 2)
      : destinationAddress
        ? [{ address: destinationAddress, coords: destinationCoords }]
        : [];

  if (normalizedDrops.length === 0) {
    throw new AppError('At least one Unloading / Drop location is required.', 400);
  }

  const finalDrop = normalizedDrops[normalizedDrops.length - 1];
  const intermediateDrops = normalizedDrops.slice(0, -1);

  // 1. Live Google Routes API v2 when GOOGLE_MAPS_API_KEY is configured
  if (hasGoogleMapsKey()) {
    try {
      const intermediates = intermediateDrops.map((dp) =>
        toRoutesWaypoint(dp.address, dp.coords)
      );
      const res = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': process.env.GOOGLE_MAPS_API_KEY,
          'X-Goog-FieldMask':
            'routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline,routes.legs.startLocation,routes.legs.endLocation',
        },
        body: JSON.stringify({
          origin: toRoutesWaypoint(originAddress, originCoords),
          destination: toRoutesWaypoint(finalDrop.address, finalDrop.coords),
          ...(intermediates.length > 0 ? { intermediates } : {}),
          travelMode: 'DRIVE',
          routingPreference: 'TRAFFIC_AWARE',
          units: 'METRIC',
        }),
        signal: AbortSignal.timeout(5000),
      });

      if (res.ok) {
        const data = await res.json();
        const route = data.routes?.[0];
        if (route) {
          const distanceKm = Math.max(
            0.1,
            Math.round(((route.distanceMeters || 0) / 1000) * 10) / 10
          );
          const durationSec = parseInt(String(route.duration || '0s').replace('s', ''), 10) || 0;
          const durationMins = Math.max(1, Math.round(durationSec / 60));
          const legs = route.legs || [];
          const firstLeg = legs[0];
          const lastLeg = legs[legs.length - 1];

          const resolvedWaypoints = intermediateDrops.map((dp, idx) => ({
            address: dp.address,
            coords: {
              lat: legs[idx]?.endLocation?.latLng?.latitude ?? dp.coords?.lat ?? null,
              lng: legs[idx]?.endLocation?.latLng?.longitude ?? dp.coords?.lng ?? null,
            },
          }));

          const resolvedFinalCoords = {
            lat: lastLeg?.endLocation?.latLng?.latitude ?? finalDrop.coords?.lat ?? null,
            lng: lastLeg?.endLocation?.latLng?.longitude ?? finalDrop.coords?.lng ?? null,
          };

          return {
            originAddress,
            destinationAddress: finalDrop.address,
            originCoords: {
              lat: firstLeg?.startLocation?.latLng?.latitude ?? originCoords?.lat ?? null,
              lng: firstLeg?.startLocation?.latLng?.longitude ?? originCoords?.lng ?? null,
            },
            destinationCoords: resolvedFinalCoords,
            waypoints: resolvedWaypoints,
            dropPoints: [
              ...resolvedWaypoints,
              { address: finalDrop.address, coords: resolvedFinalCoords },
            ],
            estimatedDistanceKm: distanceKm,
            estimatedDurationMinutes: durationMins,
            estimatedDurationText: formatDurationText(durationMins),
            encodedPolyline: route.polyline?.encodedPolyline || '',
            calculatedAt: new Date().toISOString(),
            source: 'google_routes_api',
          };
        }
      }
    } catch {
      // Fall through to coordinate resolution + OSRM / Haversine
    }
  }

  // 2. Resolve coordinates from text/Nominatim/fallback for Origin + all Drop Points
  const [originResolved, ...dropsResolved] = await Promise.all([
    resolveAddressCoords(originAddress, originCoords),
    ...normalizedDrops.map((dp) => resolveAddressCoords(dp.address, dp.coords)),
  ]);

  if (!originResolved.coords || dropsResolved.some((dr) => !dr.coords)) {
    throw new AppError(
      'Could not locate one or more pickup/drop company names. Select suggestions from the dropdown or enter coordinates.',
      400
    );
  }

  const oC = originResolved.coords;
  const resolvedDropList = dropsResolved.map((dr, i) => ({
    address: dr.resolvedAddress || normalizedDrops[i].address,
    coords: dr.coords,
  }));
  const lastDrop = resolvedDropList[resolvedDropList.length - 1];
  const waypointStops = resolvedDropList.slice(0, -1);
  const allCoords = [oC, ...resolvedDropList.map((d) => d.coords)];

  // 3. Try live OSRM road driving route across all ordered waypoints
  try {
    const coordsPath = allCoords.map((c) => `${c.lng},${c.lat}`).join(';');
    const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${coordsPath}?overview=full&geometries=polyline`;
    const osrmRes = await fetch(osrmUrl, { signal: AbortSignal.timeout(4500) });
    if (osrmRes.ok) {
      const osrmData = await osrmRes.json();
      const osrmRoute = osrmData.routes?.[0];
      if (osrmRoute) {
        const estimatedDistanceKm = Math.max(
          0.1,
          Math.round(((osrmRoute.distance || 0) / 1000) * 10) / 10
        );
        const estimatedDurationMinutes = Math.max(
          1,
          Math.round((osrmRoute.duration || 0) / 60)
        );
        return {
          originAddress: originResolved.resolvedAddress,
          destinationAddress: lastDrop.address,
          originCoords: oC,
          destinationCoords: lastDrop.coords,
          waypoints: waypointStops,
          dropPoints: resolvedDropList,
          estimatedDistanceKm,
          estimatedDurationMinutes,
          estimatedDurationText: formatDurationText(estimatedDurationMinutes),
          encodedPolyline: osrmRoute.geometry || encodePolyline(allCoords),
          calculatedAt: new Date().toISOString(),
          source: 'osrm_road_route',
        };
      }
    }
  } catch {
    // Fall through to cumulative Haversine multi-leg estimate
  }

  // 4. Deterministic cumulative Haversine multi-leg fallback
  let straightKm = 0;
  for (let i = 0; i < allCoords.length - 1; i += 1) {
    straightKm += haversineKm(allCoords[i], allCoords[i + 1]);
  }
  const estimatedDistanceKm = Math.max(0.2, Math.round(straightKm * 1.25 * 10) / 10);
  const avgSpeedKmh = estimatedDistanceKm < 30 ? 24 : 50;
  const estimatedDurationMinutes = Math.max(2, Math.round((estimatedDistanceKm / avgSpeedKmh) * 60));

  return {
    originAddress: originResolved.resolvedAddress,
    destinationAddress: lastDrop.address,
    originCoords: oC,
    destinationCoords: lastDrop.coords,
    waypoints: waypointStops,
    dropPoints: resolvedDropList,
    estimatedDistanceKm,
    estimatedDurationMinutes,
    estimatedDurationText: formatDurationText(estimatedDurationMinutes),
    encodedPolyline: encodePolyline(allCoords),
    calculatedAt: new Date().toISOString(),
    source: 'estimated_fallback',
  };
};
