import { WorkProgress, WorkStage } from '../../core/api/order.service';

/** Someone in the workshop who makes garments. A name on the admin's list: workers do not sign in. */
export interface Worker { id: string; name: string; active: boolean }

/** One worker's garments in the orders now being made. */
export interface WorkerLoad { id: string | null; name: string | null; notStarted: number; cutting: number; stitching: number; finishing: number; done: number }

/** The stages of a garment, in order, as staff read them. */
export const WORK_STAGES: readonly { id: WorkStage; label: string; short: string }[] = [
  { id: 'NOT_STARTED', label: 'Not started', short: 'To do' },
  { id: 'CUTTING', label: 'Cutting', short: 'Cut' },
  { id: 'STITCHING', label: 'Stitching', short: 'Stitch' },
  { id: 'FINISHING', label: 'Finishing', short: 'Finish' },
  { id: 'DONE', label: 'Done', short: 'Done' },
];

export const WORK_STAGE_LABEL: Record<WorkStage, string> = Object.fromEntries(WORK_STAGES.map((s) => [s.id, s.label])) as Record<WorkStage, string>;

/** Bootstrap's colour for a stage's badge. */
export const WORK_STAGE_TONE: Record<WorkStage, string> = {
  NOT_STARTED: 'text-bg-light border', CUTTING: 'text-bg-warning', STITCHING: 'text-bg-info', FINISHING: 'text-bg-primary', DONE: 'text-bg-success',
};

/** The stage that follows, or null at the end. One press moves a garment on. */
export function nextStage(stage: WorkStage | undefined): WorkStage | null {
  const at = WORK_STAGES.findIndex((s) => s.id === (stage ?? 'NOT_STARTED'));
  return at >= 0 && at < WORK_STAGES.length - 1 ? WORK_STAGES[at + 1].id : null;
}

/** "2 of 3 done", and how full the bar is. An order with no garments (accessories only) has nothing to make. */
export function progressOf(work: WorkProgress | undefined): { text: string; percent: number } | null {
  if (!work || !work.garments) {
    return null;
  }
  return { text: `${work.done} of ${work.garments} done`, percent: Math.round((work.done / work.garments) * 100) };
}

/** The names of an order's workers, and whether a garment is still waiting for one. */
export function workersOf(work: WorkProgress | undefined, names: ReadonlyMap<string, string>): string {
  return (work?.workerIds ?? []).map((id) => names.get(id) ?? 'Former worker').join(', ');
}
