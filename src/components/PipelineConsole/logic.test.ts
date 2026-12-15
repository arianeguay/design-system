import { describe, expect, it } from 'vitest';
import { buildRows, pipelineConsoleLabels as L, stageStates, timeEvents, topStages, type PipelineEvent, type Row } from './logic';

const num = (n: number) => String(n);

let clock = 0;
const line = (event: PipelineEvent['event'], fields: Partial<PipelineEvent> = {}): PipelineEvent => ({
  event,
  ts: new Date(Date.UTC(2026, 0, 1) + (clock += 1000)).toISOString(),
  ...fields,
});

const rows = (events: PipelineEvent[]) => buildRows(timeEvents(events), L, num);
const states = (events: PipelineEvent[]) => stageStates(topStages(events), events, L).map((s) => [s.name, s.state, s.status]);
const visible = (r: Row[]) => r.map((x) => (x.type === 'row' ? `${x.kind} ${x.main}` : x.type === 'divider' ? `-- ${x.main}` : `progress ${x.done}/${x.total}`));

describe('PipelineConsole logic', () => {
  it('reads a happy run', () => {
    const run = [
      line('pipeline_start', { pipeline: 'recipe' }),
      line('stage_start', { stage: 'draft' }),
      line('stage_complete', { stage: 'draft', status: 'success', duration_ms: 1500, tokens: { total_tokens: 120 } }),
      line('stage_start', { stage: 'review' }),
      line('stage_complete', { stage: 'review', status: 'success', duration_ms: 800 }),
      line('pipeline_complete', { status: 'success', total_tokens: 300, total_tool_calls: 4 }),
    ];
    const r = rows(run);
    expect(visible(r)).toEqual(['Run Started', 'Start draft', 'Done draft', 'Start review', 'Done review', 'Run Completed']);
    expect(r.at(-1)).toMatchObject({ tone: 'done', meta: '300 tokens, 4 tool calls' });
    expect(r[2]).toMatchObject({ meta: '1.5 s, 120 tokens' });
    expect(states(run)).toEqual([
      ['draft', 'done', 'Done in 1.5 s'],
      ['review', 'done', 'Done in 0.8 s'],
    ]);
  });

  it('shows a stage retry and the stage running again', () => {
    const run = [
      line('pipeline_start', { pipeline: 'recipe' }),
      line('stage_start', { stage: 'draft' }),
      line('stage_retry', { stage: 'draft', attempt: 2, max_attempts: 3, failures: ['missing title', 'bad yaml'] }),
    ];
    expect(rows(run).at(-1)).toMatchObject({ kind: 'Retry', tone: 'fail', main: 'draft', meta: 'attempt 2 of 3: missing title, bad yaml' });
    expect(states(run)).toEqual([['draft', 'running', 'Retry, attempt 2']]);

    run.push(line('stage_complete', { stage: 'draft', status: 'success', duration_ms: 2000 }));
    expect(states(run)).toEqual([['draft', 'done', 'Done in 2.0 s']]);
  });

  it('marks a rejected stage and a run rejected at the iteration limit', () => {
    const run = [
      line('pipeline_start', { pipeline: 'recipe' }),
      line('group_start', { group: 'refine', max_iterations: 2 }),
      line('stage_start', { stage: 'critic' }),
      line('stage_complete', { stage: 'critic', status: 'rejected', rejection_reason: 'too salty' }),
      line('group_complete', { group: 'refine', status: 'failed', iterations: 2 }),
      line('pipeline_complete', { status: 'failed', total_tokens: 900 }),
    ];
    const r = rows(run);
    expect(r[3]).toMatchObject({ kind: 'Rejected', tone: 'fail', main: 'critic', meta: 'too salty' });
    expect(r[4]).toMatchObject({ kind: 'Loop', tone: 'fail', meta: 'rejected after 2 iterations' });
    expect(r.at(-1)).toMatchObject({ main: 'Rejected', meta: 'iteration limit reached, 900 tokens' });
    expect(states(run)).toEqual([['critic', 'failed', 'Rejected']]);
  });

  it('reads a failure that is not the iteration limit as Failed', () => {
    const run = [
      line('pipeline_start', { pipeline: 'recipe' }),
      line('stage_start', { stage: 'draft' }),
      line('stage_complete', { stage: 'draft', status: 'failed' }),
      line('pipeline_complete', { status: 'failed', total_tokens: 50 }),
    ];
    expect(rows(run).at(-1)).toMatchObject({ main: 'Failed', meta: '50 tokens' });
  });

  it('shows a cancelled run on the stage it stopped at', () => {
    const run = [
      line('pipeline_start', { pipeline: 'recipe' }),
      line('stage_start', { stage: 'draft' }),
      line('stage_complete', { stage: 'draft', status: 'success', duration_ms: 1000 }),
      line('stage_start', { stage: 'plate' }),
      line('pipeline_cancelled', { cancelled_at_stage: 'plate' }),
    ];
    expect(rows(run).at(-1)).toMatchObject({ kind: 'Run', tone: 'fail', main: 'Cancelled', meta: 'at plate' });
    expect(states(run)).toEqual([
      ['draft', 'done', 'Done in 1.0 s'],
      ['plate', 'failed', 'Cancelled'],
    ]);
  });

  it('folds the nested rows of a depth-0 call once it completes', () => {
    const run = [
      line('pipeline_start', { pipeline: 'recipe' }),
      line('stage_start', { stage: 'shop' }),
      line('pipeline_start', { pipeline: 'grocery', depth: 1 }),
      line('stage_start', { stage: 'list', depth: 1 }),
      line('tool_call_start', { tool: 'search', depth: 1 }),
      line('tool_call_complete', { tool: 'search', depth: 1, duration_ms: 40 }),
      line('stage_complete', { stage: 'list', depth: 1, status: 'success', duration_ms: 300 }),
    ];
    expect(visible(rows(run))).toEqual(['Run Started', 'Start shop', 'Start list', 'Call search', 'Reply search', 'Done list']);
    expect(states(run)).toEqual([['shop', 'running', 'Running']]);

    run.push(line('pipeline_complete', { depth: 1, status: 'success' }));
    run.push(line('stage_complete', { stage: 'shop', status: 'success', duration_ms: 3000 }));
    const r = rows(run);
    expect(visible(r)).toEqual(['Run Started', 'Start shop', 'Done shop']);
    expect(r.at(-1)).toMatchObject({ meta: '3.0 s, 6 nested events folded' });
  });

  it('tracks the progress of a map with failed items', () => {
    const run = [
      line('pipeline_start', { pipeline: 'menu' }),
      line('stage_start', { stage: 'cook' }),
      line('map_start', { map: 'dishes', pipeline: 'recipe', total_items: 3, concurrency: 2 }),
      line('map_item_complete', { index: 0, status: 'success' }),
      line('map_item_complete', { index: 1, label: 'soup', status: 'failed', error: 'timeout' }),
    ];
    const live = rows(run);
    expect(live[3]).toMatchObject({ type: 'progress', total: 3, done: 1, failed: 1, live: true });
    expect(live.at(-1)).toMatchObject({ kind: 'Item', tone: 'fail', main: 'soup', meta: 'timeout' });

    run.push(line('map_item_complete', { index: 2, status: 'success' }));
    run.push(line('map_complete', { map: 'dishes', succeeded: 2, failed: 1 }));
    const done = rows(run);
    expect(done[3]).toMatchObject({ type: 'progress', done: 2, failed: 1, live: false });
    expect(done.at(-1)).toMatchObject({ kind: 'Map', tone: 'fail', meta: '2 succeeded, 1 failed' });
  });
});
