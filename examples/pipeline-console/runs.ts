// Invented runs, written line for line in the shape Studio v1.1.0 logs.
import type { PipelineEvent } from '../../src';

type Line = Omit<PipelineEvent, 'ts'> & { at: number };

const T0 = Date.parse('2026-01-05T09:00:00.000Z');
const log = (lines: Line[]): PipelineEvent[] =>
  lines
    .slice()
    .sort((a, b) => a.at - b.at)
    .map(({ at, ...rest }) => ({ ...rest, ts: new Date(T0 + at).toISOString() }) as PipelineEvent);

const tk = (n: number) => ({ prompt_tokens: Math.round(n * 0.8), completion_tokens: n - Math.round(n * 0.8), total_tokens: n });

const open: Line[] = [
  { event: 'pipeline_start', at: 0, pipeline: 'reply-drafter', run_id: 'a1b2c3d4' },
  { event: 'stage_start', at: 40, stage: 'read-thread', stage_index: 0, total_stages: 4, max_attempts: 3 },
  { event: 'tool_call_start', at: 60, tool: 'mail.get_thread', params: {} },
  { event: 'tool_call_complete', at: 410, tool: 'mail.get_thread', result: {}, duration_ms: 350 },
  { event: 'stage_complete', at: 1220, stage: 'read-thread', status: 'success', attempts: 1, duration_ms: 1180, tokens: tk(1840) },
];
const classify: Line[] = [
  { event: 'stage_start', at: 1240, stage: 'classify' },
  { event: 'stage_complete', at: 2860, stage: 'classify', status: 'success', attempts: 1, duration_ms: 1620, tokens: tk(920) },
];

export const happy = log([
  ...open,
  ...classify,
  { event: 'stage_start', at: 2880, stage: 'draft-reply' },
  { event: 'tool_call_start', at: 2900, tool: 'notes.search', params: {} },
  { event: 'tool_call_complete', at: 3140, tool: 'notes.search', result: {}, duration_ms: 240 },
  { event: 'stage_complete', at: 6420, stage: 'draft-reply', status: 'success', attempts: 1, duration_ms: 3540, tokens: tk(4210) },
  { event: 'stage_start', at: 6440, stage: 'check-tone' },
  { event: 'stage_complete', at: 8010, stage: 'check-tone', status: 'success', attempts: 1, duration_ms: 1570, tokens: tk(1380) },
  { event: 'pipeline_complete', at: 8030, pipeline_name: 'reply-drafter', status: 'success', duration_ms: 8030, total_tokens: 8350, total_tool_calls: 2, total_stages: 4 },
]);

export const retry = log([
  ...open,
  ...classify,
  { event: 'stage_start', at: 2880, stage: 'draft-reply' },
  { event: 'tool_call_start', at: 2900, tool: 'notes.search', params: {} },
  { event: 'tool_call_complete', at: 7900, tool: 'notes.search', result: null, error: 'timed out after 5 s', duration_ms: 5000 },
  { event: 'stage_retry', at: 7920, stage: 'draft-reply', attempt: 2, max_attempts: 3, failures: ['reply over 120 words'] },
  { event: 'stage_complete', at: 11300, stage: 'draft-reply', status: 'success', attempts: 2, duration_ms: 8420, tokens: tk(6980) },
  { event: 'stage_start', at: 11320, stage: 'check-tone' },
  { event: 'stage_complete', at: 12900, stage: 'check-tone', status: 'success', attempts: 1, duration_ms: 1580, tokens: tk(1410) },
  { event: 'pipeline_complete', at: 12920, pipeline_name: 'reply-drafter', status: 'success', duration_ms: 12920, total_tokens: 11150, total_tool_calls: 2, total_stages: 4 },
]);

const loop = (t: number, second: 'rejected' | 'success'): Line[] => [
  { event: 'group_start', at: t, group: 'draft-and-check', max_iterations: 2 },
  { event: 'group_iteration', at: t + 10, group: 'draft-and-check', iteration: 1, max_iterations: 2 },
  { event: 'stage_start', at: t + 20, stage: 'draft-reply' },
  { event: 'stage_complete', at: t + 3320, stage: 'draft-reply', status: 'success', attempts: 1, duration_ms: 3300, tokens: tk(3940) },
  { event: 'stage_start', at: t + 3340, stage: 'check-tone' },
  { event: 'stage_complete', at: t + 4920, stage: 'check-tone', status: 'rejected', attempts: 1, duration_ms: 1580, rejection_reason: 'tone check failed' },
  { event: 'group_feedback', at: t + 4930, group: 'draft-and-check', iteration: 1, rejection_reason: 'too formal for a reply to family' },
  { event: 'group_iteration', at: t + 4940, group: 'draft-and-check', iteration: 2, max_iterations: 2 },
  { event: 'stage_start', at: t + 4960, stage: 'draft-reply' },
  { event: 'stage_complete', at: t + 8220, stage: 'draft-reply', status: 'success', attempts: 1, duration_ms: 3260, tokens: tk(4020) },
  { event: 'stage_start', at: t + 8240, stage: 'check-tone' },
  second === 'rejected'
    ? { event: 'stage_complete', at: t + 9820, stage: 'check-tone', status: 'rejected', attempts: 1, duration_ms: 1580, rejection_reason: 'still too formal' }
    : { event: 'stage_complete', at: t + 9820, stage: 'check-tone', status: 'success', attempts: 1, duration_ms: 1580, tokens: tk(1390) },
  { event: 'group_complete', at: t + 9830, group: 'draft-and-check', iterations: 2, status: second === 'rejected' ? 'failed' : 'success' },
];

export const rejected = log([
  ...open,
  ...classify,
  ...loop(2880, 'rejected'),
  { event: 'pipeline_complete', at: 12720, pipeline_name: 'reply-drafter', status: 'failed', duration_ms: 12720, total_tokens: 13470, total_tool_calls: 1, total_stages: 4 },
]);

export const review = log([
  ...open,
  { event: 'stage_start', at: 1240, stage: 'classify' },
  { event: 'stage_complete', at: 1260, stage: 'classify', status: 'skipped', attempts: 0, duration_ms: 20, skipped_reason: 'sender is a known contact' },
  ...loop(1280, 'success'),
  { event: 'stage_pause', at: 50000, stage: 'check-tone', decision: 'edited', original_output: {}, resolved_output: {} },
  { event: 'stage_start', at: 50020, stage: 'send-reply' },
  { event: 'tool_call_start', at: 50100, tool: 'mail.send', params: {} },
  { event: 'hook_ask', at: 50110, tool: 'mail.send', question: 'Send to 2 people outside the thread?', answer: 'no' },
  { event: 'tool_call_complete', at: 56400, tool: 'mail.send', result: null, error: 'blocked by pre_tool_use hook', duration_ms: 6290 },
  { event: 'pipeline_cancelled', at: 56420, run_id: 'a1b2c3d4', cancelled_at_stage: 'send-reply', duration_ms: 56420 },
]);

function child(out: Line[], call: string, t: number, ms: number, tokens: number, steps: string[]) {
  out.push({ event: 'stage_start', at: t, stage: call });
  out.push({ event: 'pipeline_start', at: t + 100, depth: 1, pipeline: call });
  steps.forEach((s, i) => {
    const at = t + 200 + Math.round((i / steps.length) * (ms - 400));
    out.push({ event: 'stage_start', at, depth: 1, stage: s });
    out.push({ event: 'stage_complete', at: at + 1000, depth: 1, stage: s, status: 'success', attempts: 1, duration_ms: 1000 });
  });
  out.push({ event: 'pipeline_complete', at: t + ms - 100, depth: 1, pipeline_name: call, status: 'success', duration_ms: ms, total_tokens: tokens, total_tool_calls: 0 });
  out.push({ event: 'stage_complete', at: t + ms, stage: call, status: 'success', attempts: 1, duration_ms: ms, tokens: tk(tokens) });
}

function fanOut(out: Line[], t0: number, t1: number, total: number, fails: Record<number, { label: string; error: string }>) {
  for (let i = 0; i < total; i++) {
    const at = t0 + Math.round(((i + 1) / total) * (t1 - t0));
    const f = fails[i];
    out.push(
      f
        ? { event: 'map_item_complete', at, depth: 2, map: 'generate', index: i, total_items: total, status: 'failed', label: f.label, error: f.error }
        : { event: 'map_item_complete', at, depth: 2, map: 'generate', index: i, total_items: total, status: 'success', label: 'page ' + (i + 1) },
    );
  }
}

const wikiLines: Line[] = [{ event: 'pipeline_start', at: 0, pipeline: 'wiki-full' }];
child(wikiLines, 'wiki-extraction', 400, 2471600, 1284300, ['epub-parse', 'section-filter', 'entity-extraction', 'entity-clustering']);
child(wikiLines, 'wiki-resolution', 2473000, 1937000, 2016880, ['chapter-summary', 'resolve-clusters', 'alias-resolution', 'write-registry']);
child(wikiLines, 'wiki-preparation', 4411000, 2419000, 1512040, ['entity-status', 'entity-affiliation', 'place-facts']);
wikiLines.push(
  { event: 'stage_start', at: 6831000, stage: 'pages-export' },
  { event: 'pipeline_start', at: 6831100, depth: 1, pipeline: 'pages-export' },
  { event: 'stage_start', at: 6831200, depth: 1, stage: 'generate-wiki-pages-plan' },
  { event: 'stage_complete', at: 6862000, depth: 1, stage: 'generate-wiki-pages-plan', status: 'success', attempts: 1, duration_ms: 30800 },
  { event: 'stage_start', at: 6862100, depth: 1, stage: 'wiki-pages-verdict' },
  { event: 'pipeline_start', at: 6862200, depth: 2, pipeline: 'wiki-pages' },
  { event: 'map_start', at: 6862300, depth: 2, map: 'generate', pipeline: 'wiki-page-item', total_items: 312, concurrency: 4 },
  { event: 'batch_dispatch', at: 6863000, depth: 2, map: 'generate', provider: 'anthropic', size: 312, round: 1 },
);
fanOut(wikiLines, 6863000, 9520000, 312, {
  41: { label: 'Jack Pumpkinhead', error: 'validator rejected both drafts: names a character absent from the source' },
  97: { label: 'General Jinjur', error: 'batch item expired' },
  150: { label: 'The Gump', error: 'validator rejected both drafts: page under 80 words' },
  203: { label: 'Mombi', error: 'batch item expired' },
  288: { label: 'Emerald City gates', error: 'output is not valid JSON' },
});
wikiLines.push(
  { event: 'batch_complete', at: 9520100, depth: 2, map: 'generate', provider: 'anthropic', size: 312, round: 1, succeeded: 307, failed: 5, duration_ms: 2657100 },
  { event: 'map_complete', at: 9520200, depth: 2, map: 'generate', total: 312, succeeded: 307, failed: 5, status: 'partial' },
  { event: 'pipeline_complete', at: 9520300, depth: 2, pipeline_name: 'wiki-pages', status: 'success', duration_ms: 2658100, total_tokens: 9880400, total_tool_calls: 0 },
  { event: 'stage_complete', at: 9520400, depth: 1, stage: 'wiki-pages-verdict', status: 'success', attempts: 1, duration_ms: 2658300, tokens: tk(9880400) },
  { event: 'stage_start', at: 9521100, depth: 1, stage: 'wiki-pages-retry-verdict' },
  { event: 'pipeline_start', at: 9521200, depth: 2, pipeline: 'wiki-pages' },
  { event: 'map_start', at: 9521300, depth: 2, map: 'generate', pipeline: 'wiki-page-item', total_items: 5, concurrency: 4 },
);
fanOut(wikiLines, 9522000, 9700000, 5, {});
wikiLines.push(
  { event: 'map_complete', at: 9700100, depth: 2, map: 'generate', total: 5, succeeded: 5, failed: 0, status: 'success' },
  { event: 'pipeline_complete', at: 9700200, depth: 2, pipeline_name: 'wiki-pages', status: 'success', duration_ms: 178900, total_tokens: 162300, total_tool_calls: 0 },
  { event: 'stage_complete', at: 9700300, depth: 1, stage: 'wiki-pages-retry-verdict', status: 'success', attempts: 1, duration_ms: 179200, tokens: tk(162300) },
  { event: 'pipeline_complete', at: 9700400, depth: 1, pipeline_name: 'pages-export', status: 'success', duration_ms: 2869300, total_tokens: 10042700, total_tool_calls: 0 },
  { event: 'stage_complete', at: 9700500, stage: 'pages-export', status: 'success', attempts: 1, duration_ms: 2869500, tokens: tk(10042700) },
  { event: 'pipeline_complete', at: 9700600, pipeline_name: 'wiki-full', status: 'success', duration_ms: 9700600, total_tokens: 14855920, total_tool_calls: 0, total_stages: 4 },
);
export const wiki = log(wikiLines);
