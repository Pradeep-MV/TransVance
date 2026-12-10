import { useMemo } from 'react';
import { Box, Button, Card, CardContent, Chip, Stack, Typography } from '@mui/material';
import MapRoundedIcon from '@mui/icons-material/MapRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import ScheduleRoundedIcon from '@mui/icons-material/ScheduleRounded';
import StraightenRoundedIcon from '@mui/icons-material/StraightenRounded';
import { formatDateTimeIST } from '../../utils/formatters';

/**
 * Decode standard Google Encoded Polyline string into [{ lat, lng }].
 */
const decodePolyline = (encoded) => {
  if (!encoded) return [];
  const points = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let byte;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    const dLat = result & 1 ? ~(result >> 1) : result >> 1;
    lat += dLat;

    shift = 0;
    result = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    const dLng = result & 1 ? ~(result >> 1) : result >> 1;
    lng += dLng;

    points.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return points;
};

export const RouteMapPreview = ({ routeInfo, dropPoints = [] }) => {
  const originCoords = routeInfo?.originCoords;
  const destCoords = routeInfo?.destinationCoords;
  const waypoints = useMemo(() => {
    if (Array.isArray(routeInfo?.waypoints) && routeInfo.waypoints.length > 0) {
      return routeInfo.waypoints.filter((w) => w?.coords?.lat && w?.coords?.lng);
    }
    if (Array.isArray(dropPoints) && dropPoints.length > 1) {
      return dropPoints
        .slice(0, -1)
        .filter((d) => d?.coords?.lat && d?.coords?.lng);
    }
    return [];
  }, [routeInfo?.waypoints, dropPoints]);

  const hasCoords = Boolean(
    originCoords?.lat && originCoords?.lng && destCoords?.lat && destCoords?.lng
  );

  const svgData = useMemo(() => {
    const decoded = decodePolyline(routeInfo?.encodedPolyline);
    const waypointCoords = waypoints.map((w) => w.coords);
    const pts =
      decoded.length >= 2
        ? decoded
        : hasCoords
          ? [originCoords, ...waypointCoords, destCoords]
          : [];

    if (pts.length < 2) return null;

    const allBoundsPts = hasCoords ? [...pts, originCoords, ...waypointCoords, destCoords] : pts;
    const lats = allBoundsPts.map((p) => p.lat);
    const lngs = allBoundsPts.map((p) => p.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);

    const width = 560;
    const height = 220;
    const pad = 38;
    const spanLng = Math.max(0.008, maxLng - minLng);
    const spanLat = Math.max(0.008, maxLat - minLat);

    const project = (p) => {
      const x = pad + ((p.lng - minLng) / spanLng) * (width - pad * 2);
      const y = height - pad - ((p.lat - minLat) / spanLat) * (height - pad * 2);
      return { x, y };
    };

    const projected = pts.map(project);
    const pathD = projected
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');

    const start = hasCoords ? project(originCoords) : projected[0];
    const end = hasCoords ? project(destCoords) : projected[projected.length - 1];
    const projectedWaypoints = waypointCoords.map((wc, idx) => ({
      ...project(wc),
      label: `D${idx + 1}`,
    }));

    return {
      width,
      height,
      pathD,
      start,
      end,
      waypoints: projectedWaypoints,
    };
  }, [routeInfo?.encodedPolyline, originCoords, destCoords, waypoints, hasCoords]);

  if (!routeInfo?.estimatedDistanceKm && !hasCoords) {
    return null;
  }

  const waypointsParam = waypoints
    .map((w) => `${w.coords.lat},${w.coords.lng}`)
    .join('|');

  const externalMapsUrl = hasCoords
    ? `https://www.google.com/maps/dir/?api=1&origin=${originCoords.lat},${originCoords.lng}&destination=${destCoords.lat},${destCoords.lng}${
        waypointsParam ? `&waypoints=${encodeURIComponent(waypointsParam)}` : ''
      }&travelmode=driving`
    : routeInfo?.originAddress && routeInfo?.destinationAddress
      ? `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
          routeInfo.originAddress
        )}&destination=${encodeURIComponent(routeInfo.destinationAddress)}&travelmode=driving`
      : null;

  const totalDrops = Math.max(1, waypoints.length + 1);

  return (
    <Card variant="outlined" className="tv-3d-plate" sx={{ bgcolor: 'background.default', mt: 1.5 }}>
      <CardContent sx={{ p: 2 }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 1, mb: 1.5 }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <MapRoundedIcon color="primary" fontSize="small" />
            <Typography variant="subtitle2" fontWeight={700}>
              3D Route Telemetry ({totalDrops} Drop {totalDrops > 1 ? 'Points' : 'Point'} • Informational Only)
            </Typography>
            {routeInfo?.source && (
              <Chip
                size="small"
                variant="outlined"
                color={routeInfo.source === 'google_routes_api' ? 'success' : 'info'}
                label={
                  routeInfo.source === 'google_routes_api'
                    ? 'Google Routes API'
                    : routeInfo.source === 'osrm_road_route'
                      ? 'Live Road Route'
                      : 'Distance Estimate'
                }
              />
            )}
          </Stack>

          {externalMapsUrl && (
            <Button
              size="small"
              variant="outlined"
              endIcon={<OpenInNewRoundedIcon fontSize="small" />}
              component="a"
              href={externalMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open in Google Maps
            </Button>
          )}
        </Box>

        <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap sx={{ mb: 1.5 }}>
          {routeInfo?.estimatedDistanceKm !== null && routeInfo?.estimatedDistanceKm !== undefined && (
            <Chip
              icon={<StraightenRoundedIcon />}
              label={`Est. Distance: ${routeInfo.estimatedDistanceKm} km`}
              color="primary"
              size="small"
            />
          )}
          {routeInfo?.estimatedDurationText && (
            <Chip
              icon={<ScheduleRoundedIcon />}
              label={`Est. Travel Time: ${routeInfo.estimatedDurationText}`}
              color="secondary"
              size="small"
            />
          )}
          {routeInfo?.calculatedAt && (
            <Typography variant="caption" color="text.secondary" sx={{ alignSelf: 'center' }}>
              Calculated: {formatDateTimeIST(routeInfo.calculatedAt)}
            </Typography>
          )}
        </Stack>

        {svgData && (
          <Box
            sx={{
              borderRadius: 2.5,
              overflow: 'hidden',
              border: '1px solid rgba(56, 189, 248, 0.25)',
              background: 'linear-gradient(160deg, #050E1E 0%, #0A192F 60%, #102B54 100%)',
              position: 'relative',
              boxShadow: 'inset 0 0 28px rgba(37, 99, 235, 0.22)',
            }}
          >
            <svg viewBox={`0 0 ${svgData.width} ${svgData.height}`} style={{ width: '100%', height: 200, display: 'block' }}>
              <defs>
                <pattern id="tvMapGrid" width="28" height="28" patternUnits="userSpaceOnUse">
                  <path d="M 28 0 L 0 0 0 28" fill="none" stroke="rgba(148,163,184,0.12)" strokeWidth="1" />
                </pattern>
                <filter id="routeGlow" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#0284C7" floodOpacity="0.65" />
                </filter>
              </defs>
              <rect width={svgData.width} height={svgData.height} fill="url(#tvMapGrid)" />

              {/* Elevated 3D path shadow trace */}
              <path
                d={svgData.pathD}
                fill="none"
                stroke="#020617"
                strokeWidth="6.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                transform="translate(0, 5)"
                opacity="0.55"
              />
              {/* Main glowing path */}
              <path
                d={svgData.pathD}
                fill="none"
                stroke="#38BDF8"
                strokeWidth="3.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                filter="url(#routeGlow)"
              />

              {/* Intermediate 3D Drop Pins */}
              {svgData.waypoints.map((wp) => (
                <g key={wp.label}>
                  <ellipse cx={wp.x} cy={wp.y + 4} rx="8" ry="3.5" fill="#020617" opacity="0.65" />
                  <circle cx={wp.x} cy={wp.y} r="9.5" fill="#2563EB" stroke="#FFFFFF" strokeWidth="2.2" />
                  <text x={wp.x} y={wp.y + 3.2} textAnchor="middle" fill="#FFFFFF" fontSize="8.5" fontWeight="800">
                    {wp.label}
                  </text>
                </g>
              ))}

              {/* Origin Pin A */}
              <ellipse cx={svgData.start.x} cy={svgData.start.y + 4.5} rx="9" ry="4" fill="#020617" opacity="0.65" />
              <circle cx={svgData.start.x} cy={svgData.start.y} r="10.5" fill="#16A34A" stroke="#FFFFFF" strokeWidth="2.5" />
              <text x={svgData.start.x} y={svgData.start.y + 3.5} textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="800">
                A
              </text>

              {/* Final Drop Pin */}
              <ellipse cx={svgData.end.x} cy={svgData.end.y + 4.5} rx="9" ry="4" fill="#020617" opacity="0.65" />
              <circle cx={svgData.end.x} cy={svgData.end.y} r="10.5" fill="#DC2626" stroke="#FFFFFF" strokeWidth="2.5" />
              <text x={svgData.end.x} y={svgData.end.y + 3.5} textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="800">
                {waypoints.length > 0 ? `D${totalDrops}` : 'B'}
              </text>
            </svg>
            <Box
              sx={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                gap: 1,
                px: 1.5,
                py: 0.85,
                bgcolor: 'rgba(6, 17, 36, 0.92)',
                color: '#E2E8F0',
                fontSize: '0.72rem',
              }}
            >
              <span>
                Origin (A): {originCoords?.lat?.toFixed(4)}, {originCoords?.lng?.toFixed(4)}
              </span>
              {waypoints.length > 0 && (
                <span>
                  Intermediate Stops: {waypoints.length}
                </span>
              )}
              <span>
                Final Drop ({waypoints.length > 0 ? `D${totalDrops}` : 'B'}): {destCoords?.lat?.toFixed(4)}, {destCoords?.lng?.toFixed(4)}
              </span>
            </Box>
          </Box>
        )}
      </CardContent>
    </Card>
  );
};
