import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import PipelineConsole from './PipelineConsole';
import { pipelineConsoleLabels as L, type PipelineEvent } from './logic';

const at = (s: number) => new Date(Date.UTC(2026, 0, 1, 0, 0, s)).toISOString();
const run: PipelineEvent[] = [
  { event: 'pipeline_start', pipeline: 'recipe', ts: at(0) },
  { event: 'stage_start', stage: 'draft', ts: at(1) },
  { event: 'stage_complete', stage: 'draft', status: 'success', duration_ms: 1000, ts: at(2) },
  { event: 'pipeline_complete', status: 'success', ts: at(3) },
];

const render = (props: Partial<Parameters<typeof PipelineConsole>[0]>) =>
  renderToStaticMarkup(createElement(PipelineConsole, { events: run, ...props }));

describe('PipelineConsole', () => {
  it('shows a run with an intro as not started before Run', () => {
    const html = render({ intro: { body: 'What this run shows' }, replayable: true });
    expect(html).toContain(`<span class="ds-pc-status ">${L.ready}</span>`);
    expect(html).toContain('ds-pc-stage is-idle');
    expect(html).not.toContain('ds-pc-stage is-done');
  });

  it('shows the whole run without an intro', () => {
    const html = render({});
    expect(html).not.toContain(`<span class="ds-pc-status ">${L.ready}</span>`);
    expect(html).toContain('ds-pc-stage is-done');
  });
});
