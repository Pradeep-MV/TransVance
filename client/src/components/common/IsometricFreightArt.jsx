import { Box } from '@mui/material';

/**
 * 3D Isometric Cargo Container Truck & Elevated Route Nodes SVG
 */
export const IsometricTruckScene = ({ height = 165 }) => (
  <Box
    sx={{
      width: '100%',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      filter: 'drop-shadow(0 18px 28px rgba(2, 12, 32, 0.55))',
    }}
  >
    <svg viewBox="0 0 460 190" style={{ width: '100%', height, display: 'block' }}>
      <defs>
        <linearGradient id="isoRoadTop" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1E3A5F" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#0F294A" stopOpacity="0.95" />
        </linearGradient>
        <linearGradient id="isoContainerTop" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#EFF6FF" />
          <stop offset="100%" stopColor="#DBEAFE" />
        </linearGradient>
        <linearGradient id="isoContainerRight" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
        <linearGradient id="isoContainerLeft" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#93C5FD" />
          <stop offset="100%" stopColor="#60A5FA" />
        </linearGradient>
        <linearGradient id="isoGlowPath" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#4ADE80" />
        </linearGradient>
      </defs>

      {/* 3D Isometric Elevated Road Slab */}
      <polygon points="30,130 240,42 430,118 220,178" fill="url(#isoRoadTop)" stroke="#38BDF8" strokeOpacity="0.28" strokeWidth="1.2" />
      <polygon points="30,130 220,178 220,188 30,140" fill="#071327" />
      <polygon points="220,178 430,118 430,128 220,188" fill="#0A1D3B" />

      {/* Animated Glowing Route Trace Across 3D Plane */}
      <path
        d="M 78 134 L 188 102 L 310 112 L 385 110"
        fill="none"
        stroke="url(#isoGlowPath)"
        strokeWidth="3.5"
        strokeDasharray="6 6"
        strokeLinecap="round"
      />

      {/* Stop Pin A (Origin - 3D Column) */}
      <ellipse cx="78" cy="134" rx="10" ry="5" fill="#020617" opacity="0.55" />
      <path d="M78 102 C71 102 66 107 66 114 C66 123 78 134 78 134 C78 134 90 123 90 114 C90 107 85 102 78 102 Z" fill="#16A34A" stroke="#FFFFFF" strokeWidth="1.8" />
      <text x="78" y="117" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="800">A</text>

      {/* Drop Pin D1 */}
      <ellipse cx="310" cy="112" rx="9" ry="4.5" fill="#020617" opacity="0.55" />
      <path d="M310 82 C304 82 299 86.5 299 93 C299 101 310 112 310 112 C310 112 321 101 321 93 C321 86.5 316 82 310 82 Z" fill="#2563EB" stroke="#FFFFFF" strokeWidth="1.8" />
      <text x="310" y="96" textAnchor="middle" fill="#FFFFFF" fontSize="8.5" fontWeight="800">D1</text>

      {/* Drop Pin D2 */}
      <ellipse cx="385" cy="110" rx="9" ry="4.5" fill="#020617" opacity="0.55" />
      <path d="M385 80 C379 80 374 84.5 374 91 C374 99 385 110 385 110 C385 110 396 99 396 91 C396 84.5 391 80 385 80 Z" fill="#0EA5E9" stroke="#FFFFFF" strokeWidth="1.8" />
      <text x="385" y="94" textAnchor="middle" fill="#FFFFFF" fontSize="8.5" fontWeight="800">D2</text>

      {/* 3D Isometric Freight Truck */}
      <g transform="translate(132, 32)">
        {/* Truck Ground Shadow */}
        <polygon points="10,74 108,34 150,50 52,92" fill="#020617" opacity="0.55" />

        {/* Container Body (3D Prism) */}
        <polygon points="8,42 86,10 120,24 42,56" fill="url(#isoContainerTop)" />
        <polygon points="8,42 42,56 42,84 8,70" fill="url(#isoContainerLeft)" />
        <polygon points="42,56 120,24 120,52 42,84" fill="url(#isoContainerRight)" />

        {/* Container Rib Details */}
        <line x1="62" y1="48" x2="62" y2="75" stroke="#1E40AF" strokeWidth="1.5" opacity="0.55" />
        <line x1="82" y1="40" x2="82" y2="67" stroke="#1E40AF" strokeWidth="1.5" opacity="0.55" />
        <line x1="102" y1="32" x2="102" y2="59" stroke="#1E40AF" strokeWidth="1.5" opacity="0.55" />

        {/* Truck Cab (3D Extrusion) */}
        <polygon points="122,34 146,24 166,32 142,42" fill="#FFFFFF" />
        <polygon points="122,34 142,42 142,60 122,52" fill="#93C5FD" />
        <polygon points="142,42 166,32 166,50 142,60" fill="#1D4ED8" />

        {/* Windshield & Headlights */}
        <polygon points="145,42 163,34 163,43 145,51" fill="#0A192F" />
        <circle cx="152" cy="54" r="2.2" fill="#FDE047" />
        <circle cx="162" cy="50" r="2.2" fill="#FDE047" />

        {/* Wheels */}
        <ellipse cx="32" cy="80" rx="7" ry="9" fill="#0F172A" stroke="#64748B" strokeWidth="2" />
        <ellipse cx="98" cy="56" rx="7" ry="9" fill="#0F172A" stroke="#64748B" strokeWidth="2" />
        <ellipse cx="148" cy="58" rx="6.5" ry="8.5" fill="#0F172A" stroke="#64748B" strokeWidth="2" />
      </g>
    </svg>
  </Box>
);

/**
 * Compact 3D Isometric Cube Emblem for Dashboard Command Hero
 */
export const IsometricCubeBadge = () => (
  <svg viewBox="0 0 64 64" style={{ width: 52, height: 52, flexShrink: 0, filter: 'drop-shadow(0 8px 14px rgba(0,0,0,0.35))' }}>
    <polygon points="32,6 56,19 32,32 8,19" fill="#60A5FA" />
    <polygon points="8,19 32,32 32,58 8,45" fill="#2563EB" />
    <polygon points="56,19 32,32 32,58 56,45" fill="#1E3A8A" />
    <polyline points="8,19 32,32 56,19" fill="none" stroke="#DBEAFE" strokeWidth="1.5" />
    <line x1="32" y1="32" x2="32" y2="58" stroke="#93C5FD" strokeWidth="1.5" />
  </svg>
);
