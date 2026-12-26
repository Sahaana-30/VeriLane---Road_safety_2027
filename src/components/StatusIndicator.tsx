import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  RotateCcw,
  Wrench,
} from 'lucide-react';
import { STATUS_STYLES, type CaseStatus } from '../types/verilane';

interface StatusIndicatorProps {
  status: CaseStatus;
  label: string;
  size?: 'sm' | 'md';
  bordered?: boolean;
}

const STATUS_ICON_MAP = {
  reported: AlertCircle,
  measured: Clock,
  action_assigned: Wrench,
  remeasured: ClipboardCheck,
  closed: CheckCircle2,
  reopened: RotateCcw,
} as const;

export function StatusIndicator({
  status,
  label,
  size = 'sm',
  bordered = false,
}: StatusIndicatorProps) {
  const style = STATUS_STYLES[status];
  const Icon = STATUS_ICON_MAP[status];

  if (bordered) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm border text-[13px] font-medium tracking-[0.02em] whitespace-nowrap ${style.softBgClass} ${style.borderClass} ${style.textClass}`}
      >
        <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium whitespace-nowrap ${style.textClass} ${
        size === 'md' ? 'text-[14px]' : 'text-[13px]'
      }`}
    >
      <Icon className={size === 'md' ? 'w-4 h-4 shrink-0' : 'w-3.5 h-3.5 shrink-0'} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
