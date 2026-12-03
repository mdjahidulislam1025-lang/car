import React, { useEffect, useRef } from 'react';
import {
  DHAKA_ZONES,
  OPEN_WORLD_LOCATIONS,
  OPEN_WORLD_ROAD_SEGMENTS,
  TRACK_CATALOG,
} from '@street-racing/game-config';
import type { DhakaZoneId, RaceTelemetrySnapshot } from '@street-racing/shared-types';
import {
  TurnArrowIcon,
  drawDestinationCanvasMarker,
  drawPassengerCanvasMarker,
} from './NavigationMarkers';

interface CockpitOverlayProps {
  telemetry: RaceTelemetrySnapshot;
  trackId: string;
  dhakaZoneId?: DhakaZoneId;
}

export const CockpitOverlay: React.FC<CockpitOverlayProps> = ({
  telemetry,
  trackId,
  dhakaZoneId,
}) => {
  const gpsCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const track = TRACK_CATALOG.find((t) => t.trackId === trackId) ?? TRACK_CATALOG[0];
  const activeZone = dhakaZoneId
    ? DHAKA_ZONES.find((z) => z.zoneId === dhakaZoneId)
    : undefined;
  const ow = telemetry.openWorld;
  const life = ow?.life;
  const nav = life?.navigation;
  const activeBooking = life?.activeBooking ?? null;
  const isDropoff =
    activeBooking &&
    (activeBooking.status === 'PASSENGER_ONBOARD' ||
      activeBooking.status === 'DRIVING_TO_DESTINATION');

  const destinationLabel = activeBooking
    ? isDropoff
      ? activeBooking.destinationName
      : activeBooking.pickupName
    : ow
      ? ow.activeWaypointLabel ?? ow.currentCityName
      : activeZone
        ? activeZone.name
        : track.name;

  // Remaining distance to lap line / active open-world GPS waypoint / taxi booking
  const progress = Math.max(0, Math.min(1, telemetry.trackProgress ?? 0));
  const remainingMeters = nav && nav.targetType !== 'none'
    ? nav.distanceRemainingMeters
    : activeBooking && life
      ? life.routeDistanceRemainingM
      : ow
        ? ow.activeWaypointLabel
          ? ow.waypointDistanceMeters
          : 0
        : Math.max(25, Math.round((1 - progress) * track.lengthMeters));
  const distanceLabel = activeBooking || (nav && nav.targetType !== 'none')
    ? remainingMeters >= 1000
      ? `${(remainingMeters / 1000).toFixed(1)} km`
      : `${remainingMeters} m`
    : ow && !ow.activeWaypointLabel
      ? ow.weather.toUpperCase()
      : remainingMeters >= 1000
        ? `${(remainingMeters / 1000).toFixed(1)} km`
        : `${remainingMeters} m`;
  const etaStr =
    nav && nav.targetType !== 'none'
      ? nav.etaSeconds < 60
        ? `${nav.etaSeconds}s`
        : `${Math.ceil(nav.etaSeconds / 60)}m`
      : null;

  // Steering wheel rotation: positive steerAngle = left turn -> counter-clockwise CSS deg
  const wheelDeg = Math.max(-52, Math.min(52, -(telemetry.steerAngle ?? 0) * 95));
  const rpmRatio = Math.max(0, Math.min(1, telemetry.rpm / 8500));
  const speedRatio = Math.max(0, Math.min(1, telemetry.speedKmh / 320));
  const gearLabel =
    telemetry.gear === 0 ? 'N' : telemetry.gear === -1 ? 'R' : String(telemetry.gear);

  // Format elapsed time as MM:SS
  const totalSec = Math.floor((telemetry.elapsedMs || 0) / 1000);
  const clockStr = `${String(Math.floor(totalSec / 60)).padStart(2, '0')}:${String(
    totalSec % 60,
  ).padStart(2, '0')}`;

  // Draw live track-up rotating GPS navigation canvas centered on player vehicle
  useEffect(() => {
    const canvas = gpsCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const cx = w * 0.5;
    const cy = h * 0.64;

    ctx.clearRect(0, 0, w, h);

    // Night-mode urban map background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, '#0f1b33');
    bgGrad.addColorStop(1, '#091122');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle city block grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 1;
    for (let x = 14; x < w; x += 26) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 14; y < h; y += 26) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const px = telemetry.playerX ?? track.waypoints[0].x;
    const pz = telemetry.playerZ ?? track.waypoints[0].z;
    const heading = telemetry.playerHeading ?? 0;

    // World-to-screen track-up transform: rotate so car forward (+sin(h), +cos(h)) points UP (-Y)
    const scale = ow ? 0.28 : 0.52;
    const sinH = Math.sin(heading);
    const cosH = Math.cos(heading);
    const projectPoint = (wx: number, wz: number): [number, number] => {
      const dx = wx - px;
      const dz = wz - pz;
      const forward = dx * sinH + dz * cosH;
      const right = -dx * cosH + dz * sinH;
      return [cx + right * scale, cy - forward * scale];
    };

    if (ow) {
      // Draw connected 4-city Open World roads
      for (const seg of OPEN_WORLD_ROAD_SEGMENTS) {
        ctx.beginPath();
        seg.points.forEach((pt, idx) => {
          const [sx, sy] = projectPoint(pt.x, pt.z);
          if (idx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.strokeStyle = 'rgba(30, 58, 138, 0.72)';
        ctx.lineWidth = 8;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.strokeStyle =
          seg.kind === 'bridge'
            ? '#38bdf8'
            : seg.kind === 'tunnel'
              ? '#a855f7'
              : '#60a5fa';
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      // Draw road-graph shortest-path GPS polyline for active taxi booking or waypoint
      const routePts = nav?.waypoints?.length ? nav.waypoints : life?.navigationRoutePoints ?? [];
      if (routePts.length >= 2) {
        ctx.beginPath();
        routePts.forEach((pt, idx) => {
          const [sx, sy] = projectPoint(pt.x, pt.z);
          if (idx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.strokeStyle = nav?.targetType === 'waypoint' ? '#38bdf8' : isDropoff ? '#f59e0b' : '#10b981';
        ctx.lineWidth = 4.5;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      if (activeBooking) {
        const isPickupStage =
          activeBooking.status === 'ACCEPTED' ||
          activeBooking.status === 'DRIVING_TO_PICKUP' ||
          activeBooking.status === 'ARRIVED_AT_PICKUP';
        if (isPickupStage) {
          const [gx, gy] = projectPoint(activeBooking.pickupX, activeBooking.pickupZ);
          drawPassengerCanvasMarker(ctx, gx, gy, activeBooking.status === 'ARRIVED_AT_PICKUP');
        } else {
          const [gx, gy] = projectPoint(activeBooking.destinationX, activeBooking.destinationZ);
          drawDestinationCanvasMarker(ctx, gx, gy, Boolean(nav?.canConfirmDropoff));
        }
      }

      // Draw activity location pins + active waypoint highlight
      for (const loc of OPEN_WORLD_LOCATIONS) {
        const [lx, ly] = projectPoint(loc.x, loc.z);
        const isWp = loc.id === ow.activeWaypointId;
        if (isWp) {
          ctx.beginPath();
          ctx.setLineDash([4, 4]);
          ctx.moveTo(cx, cy);
          ctx.lineTo(lx, ly);
          ctx.strokeStyle = '#f43f5e';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.beginPath();
        ctx.arc(lx, ly, isWp ? 4.8 : 3.0, 0, Math.PI * 2);
        ctx.fillStyle = isWp ? '#f43f5e' : loc.accentColor;
        ctx.fill();
      }
    } else {
      const pts = track.waypoints;

      // Outer road casing
      ctx.beginPath();
      pts.forEach((pt, idx) => {
        const [sx, sy] = projectPoint(pt.x, pt.z);
        if (idx === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      ctx.closePath();
      ctx.strokeStyle = 'rgba(30, 58, 138, 0.78)';
      ctx.lineWidth = 11;
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Glowing cyan GPS navigation route
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4.5;
      ctx.stroke();

      // Rival traffic / opponent markers
      for (const dot of telemetry.racerDots) {
        if (dot.isPlayer) continue;
        const [rx, ry] = projectPoint(dot.x, dot.z);
        ctx.beginPath();
        ctx.arc(rx, ry, 3.8, 0, Math.PI * 2);
        ctx.fillStyle = '#fbbf24';
        ctx.fill();
      }
    }

    // Player crimson navigation arrow at center
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#f43f5e';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(7, 8);
    ctx.lineTo(0, 4);
    ctx.lineTo(-7, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [
    activeBooking,
    isDropoff,
    life,
    nav,
    ow,
    telemetry.playerHeading,
    telemetry.playerX,
    telemetry.playerZ,
    telemetry.racerDots,
    track.waypoints,
  ]);

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden select-none">
      {/* Subtle windshield top shade & right A-pillar framing */}
      <div className="absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-black/35 to-transparent" />

      {/* Top-Left Interior Rearview Mirror (Compact so upper road/gantries stay clear) */}
      <div className="absolute left-3 top-12 hidden md:block lg:left-6">
        <div className="mx-auto h-2 w-6 rounded-t bg-[#0a0d14] border-x border-t border-white/10" />
        <div className="relative h-10 w-36 overflow-hidden rounded-xl border-2 border-[#11151d] bg-gradient-to-b from-[#17284a] via-[#1c2334] to-[#0a0d14] shadow-xl lg:h-11 lg:w-44">
          <svg viewBox="0 0 220 64" className="h-full w-full opacity-90">
            <rect width="220" height="32" fill="#132242" />
            <rect y="32" width="220" height="32" fill="#181c26" />
            <polygon points="75,32 145,32 195,64 25,64" fill="#232836" />
            <circle cx="96" cy="40" r="2.2" fill="#fde68a" />
            <circle cx="104" cy="40" r="2.2" fill="#fde68a" />
            <circle cx="136" cy="44" r="3" fill="#fef08a" />
            <circle cx="152" cy="44" r="3" fill="#fef08a" />
            <circle cx="62" cy="39" r="2" fill="#ef4444" />
            <circle cx="70" cy="39" r="2" fill="#ef4444" />
          </svg>
          <div className="pointer-events-none absolute inset-0 rounded-lg border border-white/10" />
        </div>
      </div>

      {/* Right A-Pillar + Exterior Wing Mirror */}
      <div
        className="absolute right-0 top-0 bottom-0 hidden w-8 bg-gradient-to-l from-[#07090d] via-[#0e121a] to-transparent lg:block"
        style={{ clipPath: 'polygon(65% 0%, 100% 0%, 100% 100%, 10% 100%)' }}
      />
      <div className="absolute right-0 bottom-20 hidden lg:block">
        <div className="relative h-14 w-16 overflow-hidden rounded-l-2xl border-2 border-r-0 border-[#0f131b] bg-gradient-to-b from-[#17284a] via-[#1c2334] to-[#0a0d14] shadow-xl">
          <svg viewBox="0 0 96 80" className="h-full w-full">
            <rect width="96" height="40" fill="#152950" />
            <rect y="40" width="96" height="40" fill="#1b202b" />
            <circle cx="38" cy="54" r="3.2" fill="#fde68a" />
            <circle cx="52" cy="54" r="3.2" fill="#fde68a" />
            <circle cx="72" cy="50" r="2.2" fill="#fca5a5" />
          </svg>
          <div className="pointer-events-none absolute inset-0 rounded-l-xl border border-white/10" />
        </div>
      </div>

      {/* Ultra-Low Cockpit Dashboard + GPS + Instrument Cluster + Rotating Steering Wheel */}
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-center px-2 sm:px-6">
        <div className="relative flex w-full max-w-6xl items-end justify-between gap-2 sm:gap-5">
          {/* Sleek Low Dashboard Shell */}
          <div
            className="pointer-events-none absolute inset-x-[-8%] bottom-0 h-20 rounded-t-[32px] border-t border-white/15 bg-gradient-to-b from-[#141822]/92 via-[#0d1018]/96 to-[#07090d] shadow-[0_-10px_32px_rgba(0,0,0,0.85)] sm:h-24"
          />

          {/* Electric Cyan Ambient LED Dashboard Accent Strip */}
          <div className="pointer-events-none absolute inset-x-[4%] bottom-[22px] h-[2px] rounded-full bg-gradient-to-r from-cyan-500 via-sky-300 to-orange-500 opacity-85 shadow-[0_0_12px_#06b6d4] sm:bottom-[26px]" />

          {/* LEFT / CENTER CONSOLE: Low-Profile Wide GPS Navigation Display */}
          <div className="relative z-10 mb-1 hidden flex-col gap-1 sm:flex sm:w-[40%] md:w-[38%]">
            <div className="flex h-16 overflow-hidden rounded-xl border border-[#1e2536] bg-[#0a0e18]/95 shadow-[0_6px_18px_rgba(0,0,0,0.75)] md:h-20">
              <div className="flex w-[44%] flex-col justify-between border-r border-white/10 bg-[#0e1526] p-1.5 md:p-2">
                <div>
                  <div className="flex items-center gap-1 text-white">
                    <TurnArrowIcon
                      type={nav?.nextTurnType ?? 'straight'}
                      className="h-3.5 w-3.5 shrink-0 text-sky-400"
                    />
                    <span className="font-mono-num tabular-nums text-xs font-bold tracking-tight md:text-sm">
                      {distanceLabel}
                    </span>
                    {etaStr && (
                      <span className="font-mono-num text-[9px] text-cyan-300">
                        · {etaStr}
                      </span>
                    )}
                  </div>
                  <div className="truncate text-[10px] font-semibold text-slate-200 md:text-[11px]">
                    {nav?.nextTurnText || destinationLabel}
                  </div>
                </div>
                <div className="flex items-center justify-between text-[9px] font-medium text-slate-400">
                  <span className="truncate tabular-nums">
                    {nav?.currentRoadName ?? (ow ? ow.currentCityName : `Lap ${telemetry.lap}/${telemetry.totalLaps}`)}
                  </span>
                  <span className="font-mono-num tabular-nums text-sky-300">
                    {clockStr}
                  </span>
                </div>
              </div>

              <div className="relative flex-1 bg-[#091122]">
                <canvas
                  ref={gpsCanvasRef}
                  width={220}
                  height={96}
                  className="block h-full w-full"
                />
                <div className="absolute right-1 top-1 rounded bg-black/60 px-1 py-0.5 text-[7px] font-bold uppercase tracking-wider text-sky-300">
                  GPS
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT DRIVER STATION: Low-Mounted Digital Cluster + Lowered Steering Wheel */}
          <div className="relative z-10 mx-auto flex w-full max-w-[230px] flex-col items-center sm:mx-0 sm:w-[46%] sm:max-w-[320px]">
            {/* Compact Digital Instrument Cluster (Tucked Inside Steering Wheel Opening) */}
            <div className="relative z-10 -mb-6 w-[86%] rounded-t-[16px] rounded-b-lg border border-[#24304a] bg-[#070a12]/88 px-2.5 py-1 shadow-[0_0_20px_rgba(37,99,235,0.2)] sm:-mb-9 sm:w-[84%] sm:rounded-t-[18px] sm:px-3.5 sm:py-1.5">
              {/* Top SR Sport Header */}
              <div className="mb-0.5 flex items-center justify-between text-[8px] font-semibold text-slate-400">
                <span className="font-mono-num tabular-nums">{clockStr}</span>
                <span className="font-display font-bold tracking-widest text-cyan-400">
                  SR APEX
                </span>
                <span className="font-mono-num tabular-nums">
                  {ow ? 'FREE' : `P${telemetry.position}`}
                </span>
              </div>

              {/* Hexagonal Gauges + Digital Speedometer */}
              <div className="flex items-center justify-between gap-1">
                <div className="flex flex-col items-center">
                  <svg viewBox="0 0 64 68" className="h-6 w-6 sm:h-8 sm:w-8">
                    <path
                      d="M 48 8 L 16 20 L 12 46 L 44 60"
                      fill="none"
                      stroke="#1e293b"
                      strokeWidth="5.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M 48 8 L 16 20 L 12 46 L 44 60"
                      fill="none"
                      stroke="#06b6d4"
                      strokeWidth="5.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray="115"
                      strokeDashoffset={115 - 115 * speedRatio}
                    />
                  </svg>
                  <span className="font-mono-num text-[7px] font-semibold text-slate-400">
                    {life ? `FUEL ${life.fuelPct}%` : `NOS ${telemetry.nitro}%`}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 text-center">
                  <div>
                    <div className="font-display font-mono-num text-lg font-bold leading-none text-white sm:text-2xl">
                      {telemetry.speedKmh}
                    </div>
                    <div className="text-[7px] font-semibold uppercase tracking-widest text-slate-400">
                      km/h
                    </div>
                  </div>
                  <div className="flex h-5 w-5 items-center justify-center rounded border border-orange-500/45 bg-orange-950/35 font-display text-[11px] font-bold text-orange-300 sm:h-7 sm:w-7 sm:text-sm">
                    {gearLabel}
                  </div>
                </div>

                <div className="flex flex-col items-center">
                  <svg viewBox="0 0 64 68" className="h-6 w-6 sm:h-8 sm:w-8">
                    <path
                      d="M 16 8 L 48 20 L 52 46 L 20 60"
                      fill="none"
                      stroke="#1e293b"
                      strokeWidth="5.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M 16 8 L 48 20 L 52 46 L 20 60"
                      fill="none"
                      stroke={rpmRatio > 0.85 ? '#ef4444' : '#38bdf8'}
                      strokeWidth="5.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray="115"
                      strokeDashoffset={115 - 115 * rpmRatio}
                    />
                  </svg>
                  <span className="font-mono-num text-[7px] font-semibold text-slate-400">
                    {Math.round(telemetry.rpm / 100) / 10}k
                  </span>
                </div>
              </div>
            </div>

            {/* Live-Rotating Sports Steering Wheel + Driver Hands (Low at Bottom Edge) */}
            <div
              className="relative z-20 -mb-7 h-24 w-36 transition-transform duration-75 ease-out will-change-transform sm:-mb-12 sm:h-36 sm:w-56"
              style={{ transform: `rotate(${wheelDeg}deg)` }}
            >
              <svg viewBox="0 0 360 270" className="h-full w-full drop-shadow-[0_12px_24px_rgba(0,0,0,0.85)]">
                <defs>
                  <linearGradient id="wheelLeather" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#272c38" />
                    <stop offset="50%" stopColor="#141821" />
                    <stop offset="100%" stopColor="#0a0d12" />
                  </linearGradient>
                  <linearGradient id="metalSpoke" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#475569" />
                    <stop offset="50%" stopColor="#1e293b" />
                    <stop offset="100%" stopColor="#0f172a" />
                  </linearGradient>
                </defs>

                {/* Paddle Shifters Behind Spokes */}
                <rect x="74" y="114" width="22" height="44" rx="4" fill="#1e293b" stroke="#475569" strokeWidth="1.5" />
                <text x="85" y="140" textAnchor="middle" fill="#cbd5e1" fontSize="14" fontWeight="bold">-</text>
                <rect x="264" y="114" width="22" height="44" rx="4" fill="#1e293b" stroke="#475569" strokeWidth="1.5" />
                <text x="275" y="140" textAnchor="middle" fill="#cbd5e1" fontSize="14" fontWeight="bold">+</text>

                {/* Outer Perforated Sports Steering Rim */}
                <circle
                  cx="180"
                  cy="168"
                  r="128"
                  fill="none"
                  stroke="url(#wheelLeather)"
                  strokeWidth="26"
                />
                {/* Racing Orange 12-o'clock Center Stripe */}
                <rect x="174" y="27" width="12" height="26" rx="2" fill="#f97316" />
                {/* Subtle cyan inner rim stitching */}
                <circle
                  cx="180"
                  cy="168"
                  r="116"
                  fill="none"
                  stroke="#06b6d4"
                  strokeOpacity="0.45"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                />

                {/* Left, Right & Bottom Spokes */}
                <path d="M 62 150 L 142 156 L 138 190 L 66 184 Z" fill="url(#metalSpoke)" stroke="#334155" strokeWidth="1.5" />
                <path d="M 298 150 L 218 156 L 222 190 L 294 184 Z" fill="url(#metalSpoke)" stroke="#334155" strokeWidth="1.5" />
                <path d="M 162 204 L 198 204 L 194 282 L 166 282 Z" fill="url(#metalSpoke)" stroke="#334155" strokeWidth="1.5" />

                {/* Multi-Function Thumb Controls */}
                <rect x="86" y="158" width="38" height="24" rx="4" fill="#0f172a" stroke="#334155" strokeWidth="1" />
                <circle cx="96" cy="170" r="3" fill="#38bdf8" />
                <circle cx="112" cy="170" r="3" fill="#94a3b8" />
                <rect x="236" y="158" width="38" height="24" rx="4" fill="#0f172a" stroke="#334155" strokeWidth="1" />
                <circle cx="248" cy="170" r="3" fill="#e11d48" />
                <circle cx="264" cy="170" r="3" fill="#94a3b8" />

                {/* Center Horn Hub with Original Street Racing Crown Crest */}
                <circle cx="180" cy="174" r="46" fill="#141821" stroke="#334155" strokeWidth="2.5" />
                <circle cx="180" cy="174" r="41" fill="none" stroke="#e11d48" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="3 3" />
                <circle cx="180" cy="174" r="20" fill="#090d16" stroke="#fbbf24" strokeWidth="1.8" />
                {/* Stylized Gold Crown Emblem */}
                <path
                  d="M 169 180 L 171 168 L 176 173 L 180 165 L 184 173 L 189 168 L 191 180 Z"
                  fill="#fbbf24"
                />

                {/* Left Driver Hand & Wristwatch */}
                <g>
                  <path d="M 18 268 L 48 184 L 78 194 L 54 270 Z" fill="#1e2430" />
                  <rect x="35" y="198" width="28" height="11" rx="3" transform="rotate(20 49 203)" fill="#475569" stroke="#94a3b8" strokeWidth="1" />
                  <ellipse cx="64" cy="168" rx="18" ry="24" transform="rotate(-12 64 168)" fill="#d49b78" stroke="#a67253" strokeWidth="1.5" />
                  <ellipse cx="75" cy="158" rx="7" ry="10" transform="rotate(-24 75 158)" fill="#dfa987" />
                </g>

                {/* Right Driver Hand */}
                <g>
                  <path d="M 342 268 L 312 184 L 282 194 L 306 270 Z" fill="#1e2430" />
                  <ellipse cx="296" cy="168" rx="18" ry="24" transform="rotate(12 296 168)" fill="#d49b78" stroke="#a67253" strokeWidth="1.5" />
                  <ellipse cx="285" cy="158" rx="7" ry="10" transform="rotate(24 285 158)" fill="#dfa987" />
                </g>
              </svg>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
