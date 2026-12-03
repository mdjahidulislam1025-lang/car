import React from 'react';
import {
  ArrowUp,
  CornerUpLeft,
  CornerUpRight,
  Flag,
  MapPin,
  RotateCcw,
  Signpost,
  User,
} from 'lucide-react';
import type { TurnInstructionType } from '@street-racing/shared-types';

export const TurnArrowIcon: React.FC<{
  type: TurnInstructionType;
  className?: string;
}> = ({ type, className = 'h-5 w-5' }) => {
  switch (type) {
    case 'left':
      return <CornerUpLeft className={className} />;
    case 'slight_left':
      return <ArrowUp className={`${className} -rotate-45`} />;
    case 'right':
      return <CornerUpRight className={className} />;
    case 'slight_right':
      return <ArrowUp className={`${className} rotate-45`} />;
    case 'uturn':
      return <RotateCcw className={className} />;
    case 'highway':
    case 'bridge':
    case 'tunnel':
    case 'exit':
      return <Signpost className={className} />;
    case 'arrived':
    case 'destination_ahead':
      return <Flag className={className} />;
    case 'straight':
    default:
      return <ArrowUp className={className} />;
  }
};

export const PassengerMarker: React.FC<{
  label?: string;
  compact?: boolean;
}> = ({ label = 'Passenger', compact = false }) => (
  <span className="inline-flex items-center gap-1 rounded border border-emerald-400/60 bg-emerald-950/90 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
    <User className="h-3 w-3 shrink-0 text-emerald-400" />
    {!compact && <span className="truncate">{label}</span>}
  </span>
);

export const DestinationMarker: React.FC<{
  label?: string;
  compact?: boolean;
}> = ({ label = 'Destination', compact = false }) => (
  <span className="inline-flex items-center gap-1 rounded border border-amber-400/60 bg-amber-950/90 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
    <MapPin className="h-3 w-3 shrink-0 text-amber-400" />
    {!compact && <span className="truncate">{label}</span>}
  </span>
);

export function drawPassengerCanvasMarker(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  arrived = false,
  label?: string,
): void {
  ctx.save();
  ctx.translate(x, y);

  // Outer highlight ring
  ctx.beginPath();
  ctx.arc(0, 0, arrived ? 10 : 8, 0, Math.PI * 2);
  ctx.fillStyle = arrived ? 'rgba(16, 185, 129, 0.35)' : 'rgba(16, 185, 129, 0.22)';
  ctx.fill();
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Inner passenger dot + person shoulders silhouette
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#10b981';
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, -1.5, 1.6, 0, Math.PI * 2);
  ctx.fill();

  if (label) {
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#a7f3d0';
    ctx.fillText(label.slice(0, 14), 0, -11);
  }
  ctx.restore();
}

export function drawDestinationCanvasMarker(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  arrived = false,
  label?: string,
): void {
  ctx.save();
  ctx.translate(x, y);

  // Outer destination halo
  ctx.beginPath();
  ctx.arc(0, 0, arrived ? 10 : 8, 0, Math.PI * 2);
  ctx.fillStyle = arrived ? 'rgba(245, 158, 11, 0.36)' : 'rgba(245, 158, 11, 0.22)';
  ctx.fill();
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Diamond / checkered flag pin
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(5.5, 0);
  ctx.lineTo(0, 6);
  ctx.lineTo(-5.5, 0);
  ctx.closePath();
  ctx.fillStyle = '#f59e0b';
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  if (label) {
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde68a';
    ctx.fillText(label.slice(0, 14), 0, -11);
  }
  ctx.restore();
}
