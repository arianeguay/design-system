export type PipelineEventName =
  | 'pipeline_start'
  | 'pipeline_complete'
  | 'pipeline_cancelled'
  | 'stage_start'
  | 'stage_complete'
  | 'stage_retry'
  | 'stage_pause'
  | 'stage_context'
  | 'group_start'
  | 'group_iteration'
  | 'group_feedback'
  | 'group_complete'
  | 'map_start'
  | 'map_item_start'
  | 'map_item_complete'
  | 'map_complete'
  | 'batch_dispatch'
  | 'batch_complete'
  | 'hook_ask'
  | 'tool_call_start'
  | 'tool_call_complete';

/**
 * One line of a Studio run log (`.studio/runs/*.jsonl`), with the field names
 * Studio v1.1.0 writes. Later Studio versions may rename or add fields.
 * `depth` > 0 marks a line from a nested call.
 */
export interface PipelineEvent {
  event: PipelineEventName;
  ts: string;
  depth?: number;
  run_id?: string;
  pipeline?: string;
  pipeline_name?: string;
  stage?: string;
  status?: string;
  attempts?: number;
  duration_ms?: number;
  tokens?: { total_tokens: number };
  total_tokens?: number;
  total_tool_calls?: number;
  rejection_reason?: string;
  skipped_reason?: string;
  cancelled_at_stage?: string;
  tool?: string;
  error?: string;
  attempt?: number;
  max_attempts?: number;
  failures?: string[];
  decision?: 'approved' | 'edited' | 'auto_approved' | 'failed';
  question?: string;
  answer?: string;
  group?: string;
  iteration?: number;
  max_iterations?: number;
  iterations?: number;
  map?: string;
  total_items?: number;
  concurrency?: number;
  index?: number;
  label?: string;
  total?: number;
  succeeded?: number;
  failed?: number;
  provider?: string;
  size?: number;
  round?: number;
  [field: string]: unknown;
}

/** The Studio release whose run log this component reads field for field. */
export const STUDIO_LOG_VERSION = '1.1.0';

/** A log line with its offset from the first line, in ms. */
export type TimedEvent = PipelineEvent & { at: number };

export function timeEvents(events: PipelineEvent[]): TimedEvent[] {
  const t0 = events.length ? Date.parse(events[0].ts) : 0;
  return events.map((e) => ({ ...e, at: Date.parse(e.ts) - t0 }));
}

/** Top-level stage names, in the order they first start. */
export function topStages(events: PipelineEvent[]): string[] {
  const seen: string[] = [];
  for (const e of events) if (!e.depth && e.event === 'stage_start' && e.stage && !seen.includes(e.stage)) seen.push(e.stage);
  return seen;
}

export const pipelineConsoleLabels = {
  eyebrow: 'Pipeline replay',
  eventStream: 'Event stream',
  scrollable: 'Event stream, scrollable',
  eventCount: '{shown} of {total} events',
  ready: 'Ready',
  running: 'Running, {time}',
  paused: 'Paused at {time}',
  completed: 'Completed in {time}',
  rejected: 'Rejected after {time}',
  failed: 'Failed after {time}',
  cancelled: 'Cancelled after {time}',
  replay: 'Replay run',
  runPipeline: 'Run pipeline',
  pause: 'Pause',
  resume: 'Resume',
  seeResult: 'See result',
  backToEvents: 'Back to events',
  speed: 'Replay speed',
  wall: 'About {time} at {speed}',
  wallFit: 'About {time}',
  introTitle: 'What this run',
  introAccent: 'shows',
  whatToWatch: 'What to watch',
  result: 'Result',
  stage: {
    waiting: 'Waiting',
    running: 'Running',
    retry: 'Retry, attempt {n}',
    reviewed: 'Reviewed',
    cancelled: 'Cancelled',
    done: 'Done in {time}',
    skipped: 'Skipped',
    rejected: 'Rejected',
  },
  kind: {
    run: 'Run',
    start: 'Start',
    done: 'Done',
    skipped: 'Skipped',
    rejected: 'Rejected',
    retry: 'Retry',
    call: 'Call',
    reply: 'Reply',
    error: 'Error',
    ask: 'Ask',
    review: 'Review',
    loop: 'Loop',
    feedback: 'Feedback',
    map: 'Map',
    items: 'Items',
    item: 'Item',
    batch: 'Batch',
  },
  row: {
    started: 'Started',
    completed: 'Completed',
    rejected: 'Rejected',
    cancelled: 'Cancelled',
    runTotals: '{tokens} tokens, {calls} tool calls',
    failed: 'Failed',
    runRejected: 'iteration limit reached, {tokens} tokens',
    runFailed: '{tokens} tokens',
    cancelledAt: 'at {stage}',
    tokens: '{n} tokens',
    folded: '{n} nested events folded',
    attempt: 'attempt {n} of {max}: {reasons}',
    answer: '{question} Answer: {answer}',
    upTo: 'up to {n} iterations',
    iteration: 'Iteration {n} of {max}',
    passedAfter: 'passed after {n} iterations',
    rejectedAfter: 'rejected after {n} iterations',
    mapStart: '{pipeline}, {n} items, {c} at a time',
    items: '{n} of {total} items',
    failedItems: ', {n} failed',
    mapDone: '{ok} succeeded, {failed} failed',
    sent: 'round {round}: {n} requests sent',
    back: 'round {round}: {ok} back, {failed} failed, {time}',
    ms: '{n} ms',
  },
  decision: {
    approved: 'approved',
    edited: 'approved with edits',
    auto_approved: 'auto-approved, no one to ask',
    failed: 'rejected',
  },
};

export type PipelineConsoleLabels = typeof pipelineConsoleLabels;

export const fill = (tpl: string, vars: Record<string, string | number>) =>
  tpl.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));

const dec = (n: number, digits: number, locale: string) =>
  n.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });

export function dur(ms: number, locale = 'en-US'): string {
  if (ms < 60000) return dec(ms / 1000, 1, locale) + ' s';
  const s = Math.round(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return (h ? h + ' h ' : '') + m + ' min';
}

export function stamp(ms: number, locale = 'en-US'): string {
  if (ms < 60000) return '+' + dec(ms / 1000, 2, locale) + ' s';
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(h ? 2 : 1, '0');
  const ss = String(s % 60).padStart(2, '0');
  return '+' + (h ? h + ':' : '') + mm + ':' + ss;
}

export type Tone = 'stage' | 'done' | 'fail' | 'tool' | 'tool-fail';

export type Row =
  | { type: 'row'; depth: number; indent: number; t: string; kind: string; tone: Tone; run?: boolean; main: string; meta: string }
  | { type: 'divider'; depth: number; main: string }
  | { type: 'progress'; depth: number; indent: number; t: string; total: number; done: number; failed: number; live: boolean };

/** True when the run's last top-level loop ended without passing: the iteration limit was hit. */
export function hitLimit(seen: PipelineEvent[]): boolean {
  const last = seen.filter((e) => e.event === 'group_complete' && !e.depth).pop();
  return !!last && last.status !== 'success';
}

export function buildRows(seen: TimedEvent[], L: PipelineConsoleLabels, num: (n: number) => string, locale = 'en-US'): Row[] {
  let rows: Row[] = [];
  let limit = false;
  const openCall: Record<string, { at: number; folded: number }> = {};
  const openMap: Record<number, Extract<Row, { type: 'progress' }>> = {};
  for (const e of seen) {
    const d = e.depth ?? 0;
    const t = stamp(e.at, locale);
    const add = (kind: string, tone: Tone, main = '', meta = '', indent = d, run = false) =>
      rows.push({ type: 'row', depth: d, indent: Math.min(4, indent), t, kind, tone, run, main, meta });
    if (d > 0) Object.values(openCall).forEach((c) => (c.folded += 1));
    switch (e.event) {
      case 'pipeline_start':
        if (d === 0) add(L.kind.run, 'stage', L.row.started, e.pipeline, 0, true);
        break;
      case 'pipeline_complete':
        if (d > 0) break;
        if (e.status === 'success')
          add(L.kind.run, 'done', L.row.completed, fill(L.row.runTotals, { tokens: num(e.total_tokens ?? 0), calls: e.total_tool_calls ?? 0 }), 0, true);
        else {
          const tokens = num(e.total_tokens ?? 0);
          if (limit) add(L.kind.run, 'fail', L.row.rejected, fill(L.row.runRejected, { tokens }), 0, true);
          else add(L.kind.run, 'fail', L.row.failed, fill(L.row.runFailed, { tokens }), 0, true);
        }
        break;
      case 'pipeline_cancelled':
        add(L.kind.run, 'fail', L.row.cancelled, fill(L.row.cancelledAt, { stage: e.cancelled_at_stage ?? '' }), 0, true);
        break;
      case 'stage_start':
        add(L.kind.start, 'stage', e.stage);
        if (d === 0 && e.stage) openCall[e.stage] = { at: rows.length, folded: 0 };
        break;
      case 'stage_complete': {
        if (e.status === 'skipped') { add(L.kind.skipped, 'tool', e.stage, e.skipped_reason); break; }
        if (e.status !== 'success') { add(L.kind.rejected, 'fail', e.stage, e.rejection_reason); break; }
        let meta = dur(e.duration_ms ?? 0, locale);
        if (e.tokens) meta += ', ' + fill(L.row.tokens, { n: num(e.tokens.total_tokens) });
        const call = d === 0 && e.stage ? openCall[e.stage] : undefined;
        if (call && call.folded > 0) {
          rows = rows.slice(0, call.at).concat(rows.slice(call.at).filter((r) => r.depth === 0));
          meta += ', ' + fill(L.row.folded, { n: num(call.folded) });
        }
        if (d === 0 && e.stage) delete openCall[e.stage];
        add(L.kind.done, 'done', e.stage, meta);
        break;
      }
      case 'stage_retry':
        add(L.kind.retry, 'fail', e.stage, fill(L.row.attempt, { n: e.attempt ?? 0, max: e.max_attempts ?? 0, reasons: (e.failures ?? []).join(', ') }));
        break;
      case 'tool_call_start':
        add(L.kind.call, 'tool', e.tool, '', d + 1);
        break;
      case 'tool_call_complete':
        if (e.error) add(L.kind.error, 'tool-fail', e.tool, e.error, d + 1);
        else add(L.kind.reply, 'tool', e.tool, fill(L.row.ms, { n: e.duration_ms ?? 0 }), d + 1);
        break;
      case 'hook_ask':
        add(L.kind.ask, e.answer === 'yes' ? 'stage' : 'fail', e.tool, fill(L.row.answer, { question: e.question ?? '', answer: e.answer ?? '' }), d + 1);
        break;
      case 'stage_pause':
        add(L.kind.review, e.decision === 'failed' ? 'fail' : 'stage', e.stage, e.decision ? L.decision[e.decision] : '');
        break;
      case 'group_start':
        add(L.kind.loop, 'stage', e.group, fill(L.row.upTo, { n: e.max_iterations ?? 0 }));
        break;
      case 'group_iteration':
        if ((e.iteration ?? 1) > 1) rows.push({ type: 'divider', depth: d, main: fill(L.row.iteration, { n: e.iteration ?? 0, max: e.max_iterations ?? 0 }) });
        break;
      case 'group_feedback':
        add(L.kind.feedback, 'fail', e.group, e.rejection_reason);
        break;
      case 'group_complete': {
        const ok = e.status === 'success';
        if (d === 0) limit = !ok;
        add(L.kind.loop, ok ? 'done' : 'fail', e.group, fill(ok ? L.row.passedAfter : L.row.rejectedAfter, { n: e.iterations ?? 0 }));
        break;
      }
      case 'map_start': {
        add(L.kind.map, 'stage', e.map, fill(L.row.mapStart, { pipeline: e.pipeline ?? '', n: num(e.total_items ?? 0), c: e.concurrency ?? 1 }));
        const p: Extract<Row, { type: 'progress' }> = { type: 'progress', depth: d, indent: Math.min(4, d + 1), t, total: e.total_items ?? 0, done: 0, failed: 0, live: true };
        rows.push(p);
        openMap[d] = p;
        break;
      }
      case 'map_item_complete': {
        const p = openMap[d];
        if (!p) break;
        if (e.status === 'failed') { p.failed += 1; add(L.kind.item, 'fail', e.label, e.error, d + 1); }
        else p.done += 1;
        break;
      }
      case 'map_complete': {
        const p = openMap[d];
        if (p) p.live = false;
        add(L.kind.map, e.failed ? 'fail' : 'done', e.map, fill(L.row.mapDone, { ok: num(e.succeeded ?? 0), failed: e.failed ?? 0 }));
        delete openMap[d];
        break;
      }
      case 'batch_dispatch':
        add(L.kind.batch, 'tool', e.provider, fill(L.row.sent, { round: e.round ?? 1, n: num(e.size ?? 0) }), d + 1);
        break;
      case 'batch_complete':
        add(L.kind.batch, e.failed ? 'tool-fail' : 'tool', e.provider, fill(L.row.back, { round: e.round ?? 1, ok: num(e.succeeded ?? 0), failed: e.failed ?? 0, time: dur(e.duration_ms ?? 0, locale) }), d + 1);
        break;
      default:
        break;
    }
  }
  return rows;
}

export type StageState = 'idle' | 'running' | 'done' | 'skipped' | 'failed';

export function stageStates(stages: string[], seen: PipelineEvent[], L: PipelineConsoleLabels, locale = 'en-US') {
  const st: Record<string, { state: StageState; status: string }> = {};
  for (const s of stages) st[s] = { state: 'idle', status: L.stage.waiting };
  for (const e of seen) {
    if (e.depth) continue;
    if (e.event === 'stage_start' && e.stage) st[e.stage] = { state: 'running', status: L.stage.running };
    if (e.event === 'stage_retry' && e.stage) st[e.stage] = { state: 'running', status: fill(L.stage.retry, { n: e.attempt ?? 0 }) };
    if (e.event === 'stage_pause' && e.stage) st[e.stage] = { state: 'done', status: L.stage.reviewed };
    if (e.event === 'pipeline_cancelled' && e.cancelled_at_stage) st[e.cancelled_at_stage] = { state: 'failed', status: L.stage.cancelled };
    if (e.event === 'stage_complete' && e.stage) {
      if (e.status === 'success') st[e.stage] = { state: 'done', status: fill(L.stage.done, { time: dur(e.duration_ms ?? 0, locale) }) };
      else if (e.status === 'skipped') st[e.stage] = { state: 'skipped', status: L.stage.skipped };
      else st[e.stage] = { state: 'failed', status: L.stage.rejected };
    }
  }
  return stages.map((name, i) => ({ num: String(i + 1).padStart(2, '0'), name, ...(st[name] ?? { state: 'idle' as const, status: L.stage.waiting }) }));
}
