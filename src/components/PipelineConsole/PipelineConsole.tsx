'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  buildRows,
  dur,
  fill,
  hitLimit,
  pipelineConsoleLabels,
  stageStates,
  timeEvents,
  topStages,
  type PipelineConsoleLabels,
  type PipelineEvent,
} from './logic';
import './PipelineConsole.module.css';

export interface PipelineConsoleIntro {
  tag?: string;
  body: React.ReactNode;
  watch?: { stage: string; text: string }[];
}

export interface PipelineConsoleResult {
  title: string;
  meta?: string;
  body: React.ReactNode;
}

export interface PipelineConsoleProps {
  /** Lines of a Studio v1.1.0 run log, parsed from JSONL, in file order. */
  events: PipelineEvent[];
  /** Stage strip order. Defaults to the top-level stages in the order they start. */
  stages?: string[];
  /** Show only the lines logged up to this offset (ms), as if the run were live. Ignored with an intro, which shows nothing before Run. */
  stopAtMs?: number;
  replayable?: boolean;
  showSpeed?: boolean;
  showPause?: boolean;
  /** Opens on a "what this run shows" panel; Run pipeline starts the replay. */
  intro?: PipelineConsoleIntro;
  /** What the run produced; opens when a replay ends, or first when the run is shown complete. */
  result?: PipelineConsoleResult;
  width?: 'normal' | 'full';
  /** Body height in px, shared by intro, stream and result so the page never shifts. 0 grows with content. */
  height?: number;
  labels?: Partial<PipelineConsoleLabels>;
  locale?: string;
  className?: string;
}

const SPEEDS = [1, 5, 25, 100];
const TICK_MS = 100;

type View = 'intro' | 'log' | 'result';

function SpeedPicker({ speed, onPick, label }: { speed: number; onPick: (s: number) => void; label: string }) {
  return (
    <div className="ds-pc-speeds" role="group" aria-label={label}>
      {SPEEDS.map((s) => (
        <button key={s} type="button" className="ds-pc-speed" aria-pressed={s === speed} onClick={() => onPick(s)}>
          {s}×
        </button>
      ))}
    </div>
  );
}

export default function PipelineConsole({
  events,
  stages,
  stopAtMs = -1,
  replayable = false,
  showSpeed = false,
  showPause = false,
  intro,
  result,
  width = 'normal',
  height = 520,
  labels,
  locale = 'en-US',
  className,
}: PipelineConsoleProps) {
  const L: PipelineConsoleLabels = useMemo(
    () => ({
      ...pipelineConsoleLabels,
      ...labels,
      stage: { ...pipelineConsoleLabels.stage, ...labels?.stage },
      kind: { ...pipelineConsoleLabels.kind, ...labels?.kind },
      row: { ...pipelineConsoleLabels.row, ...labels?.row },
      decision: { ...pipelineConsoleLabels.decision, ...labels?.decision },
    }),
    [labels],
  );
  const num = (n: number) => n.toLocaleString(locale);
  const timed = useMemo(() => timeEvents(events), [events]);
  const strip = useMemo(() => stages ?? topStages(events), [stages, events]);
  const end = timed.length ? timed[timed.length - 1].at : 0;
  const total = timed.length;
  const staticShown = intro ? 0 : stopAtMs >= 0 ? timed.filter((e) => e.at <= stopAtMs).length : total;

  const [clock, setClock] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [view, setView] = useState<View>(intro ? 'intro' : result && staticShown === total ? 'result' : 'log');

  const rate = showSpeed ? speed : Math.max(1, end / 15000);
  const playing = clock !== null && clock < end;
  const finished = clock !== null && clock >= end;

  useEffect(() => {
    if (!playing || paused) return;
    const id = setInterval(() => setClock((c) => Math.min(end, (c ?? 0) + TICK_MS * rate)), TICK_MS);
    return () => clearInterval(id);
  }, [playing, paused, rate, end]);

  useEffect(() => {
    if (!finished || !result) return;
    const id = setTimeout(() => setView('result'), 1200);
    return () => clearTimeout(id);
  }, [finished, result]);

  const shown = clock === null ? staticShown : timed.filter((e) => e.at <= clock).length;
  const seen = timed.slice(0, shown);
  const complete = shown === total && total > 0;
  const last = seen[seen.length - 1];
  const rows = buildRows(seen, L, num, locale);
  const strips = stageStates(strip, seen, L, locale);

  let status = L.ready;
  let statusTone = '';
  if (shown > 0 && !complete) {
    const now = playing ? (clock ?? 0) : last.at;
    if (paused && playing) status = fill(L.paused, { time: dur(now, locale) });
    else {
      status = '● ' + fill(L.running, { time: dur(now, locale) });
      statusTone = 'is-live';
    }
  }
  if (complete) {
    if (last.event === 'pipeline_cancelled') {
      status = fill(L.cancelled, { time: dur(last.at, locale) });
      statusTone = 'is-fail';
    } else if (last.status === 'success') status = fill(L.completed, { time: dur(last.at, locale) });
    else {
      status = fill(hitLimit(seen) ? L.rejected : L.failed, { time: dur(last.at, locale) });
      statusTone = 'is-fail';
    }
  }

  const start = () => {
    setPaused(false);
    setView('log');
    setClock(0);
  };
  const paneStyle = { height: height ? height + 'px' : 'auto' };
  const logStyle = { height: height ? height - 40 + 'px' : 'auto' };
  const name = events.find((e) => e.event === 'pipeline_start' && !e.depth)?.pipeline ?? '';
  const canSeeResult = complete && view === 'log';
  const wall = showSpeed
    ? fill(L.wall, { time: dur(end / speed, locale), speed: speed + '×' })
    : fill(L.wallFit, { time: dur(end / rate, locale) });

  return (
    <section className={['ds-pc', 'ds-pc-' + width, className].filter(Boolean).join(' ')} aria-label={L.eyebrow}>
      <div className="ds-pc-head">
        <div className="ds-pc-top">
          <div className="ds-pc-titles">
            <span className="ds-pc-eyebrow">{L.eyebrow}</span>
            <h2 className="ds-pc-name">{name}</h2>
          </div>
          <div className="ds-pc-side">
            <span className={'ds-pc-status ' + statusTone}>{status}</span>
            <span className="ds-pc-sr" aria-live="polite">
              {complete || paused ? status : playing ? L.stage.running : ''}
            </span>
            {view !== 'intro' && (showSpeed || showPause || replayable || result) && (
              <div className="ds-pc-ctrl">
                {showSpeed && <SpeedPicker speed={speed} onPick={setSpeed} label={L.speed} />}
                {showPause && (
                  <button
                    type="button"
                    className={'ds-pc-btn ds-pc-pause' + (playing ? '' : ' is-off')}
                    aria-disabled={!playing}
                    onClick={() => playing && setPaused((p) => !p)}
                  >
                    {paused ? L.resume : L.pause}
                  </button>
                )}
                {replayable && (
                  <button type="button" className="ds-pc-btn" onClick={start}>
                    {L.replay}
                  </button>
                )}
                {result && (
                  <button
                    type="button"
                    className={'ds-pc-btn' + (canSeeResult ? '' : ' is-off')}
                    aria-disabled={!canSeeResult}
                    onClick={() => canSeeResult && setView('result')}
                  >
                    {L.seeResult}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
        <ol className="ds-pc-stages" style={{ '--n': strips.length } as React.CSSProperties}>
          {strips.map((s) => (
            <li key={s.name} className={'ds-pc-stage is-' + s.state}>
              <div className="ds-pc-bar" />
              <div className="ds-pc-sname">
                <span className="ds-pc-snum">{s.num}</span>
                <span>{s.name}</span>
              </div>
              <div className="ds-pc-sstatus">{s.status}</div>
            </li>
          ))}
        </ol>
      </div>

      {view === 'intro' && intro && (
        <div className="ds-pc-intro ds-pc-pane" style={paneStyle}>
          {intro.tag && <span className="ds-pc-eyebrow">{intro.tag}</span>}
          <h3 className="ds-pc-ititle">
            {L.introTitle} <span className="t-accent-serif ds-pc-serif">{L.introAccent}</span>
          </h3>
          <div className="ds-pc-ibody">{intro.body}</div>
          {intro.watch && intro.watch.length > 0 && (
            <>
              <span className="ds-pc-label">{L.whatToWatch}</span>
              <ul className="ds-pc-watch">
                {intro.watch.map((w, i) => (
                  <li key={i}>
                    <span className="ds-pc-wstage">{w.stage}</span>
                    <span>{w.text}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="ds-pc-ctrl ds-pc-introctrl">
            <button type="button" className="ds-pc-btn is-primary" onClick={start}>
              {L.runPipeline}
            </button>
            {showSpeed && <SpeedPicker speed={speed} onPick={setSpeed} label={L.speed} />}
            <span className="ds-pc-wall">{wall}</span>
          </div>
        </div>
      )}

      {view === 'log' && (
        <>
          <div className="ds-pc-streamhead">
            <span>{L.eventStream}</span>
            <span>{fill(L.eventCount, { shown: num(shown), total: num(total) })}</span>
          </div>
          <div className="ds-pc-scroll" style={logStyle} tabIndex={0} aria-label={L.scrollable}>
            <div className="ds-pc-log">
              {rows.map((r, i) => {
                if (r.type === 'divider')
                  return (
                    <div key={i} className="ds-pc-divider">
                      <span>{r.main}</span>
                      <span />
                    </div>
                  );
                if (r.type === 'progress') {
                  const n = r.done + r.failed;
                  const meta =
                    fill(L.row.items, { n: num(n), total: num(r.total) }) +
                    (r.failed ? fill(L.row.failedItems, { n: r.failed }) : '');
                  return (
                    <div key={i} className={'ds-pc-row is-tool ind' + r.indent + (r.live ? ' is-live' : '')}>
                      <span className="ds-pc-t">{r.t}</span>
                      <span className="ds-pc-kind">{L.kind.items}</span>
                      <span className="ds-pc-msg">
                        <span className="ds-pc-track">
                          <span className="ds-pc-fill" style={{ width: (r.total ? (n / r.total) * 100 : 0) + '%' }} />
                        </span>
                        <span className="ds-pc-meta">{meta}</span>
                      </span>
                    </div>
                  );
                }
                return (
                  <div key={i} className={'ds-pc-row is-' + r.tone + ' ind' + r.indent + (r.run ? ' is-run' : '')}>
                    <span className="ds-pc-t">{r.t}</span>
                    <span className="ds-pc-kind">{r.kind}</span>
                    <span className="ds-pc-msg">
                      <span className="ds-pc-main">{r.main}</span>
                      <span className="ds-pc-meta">{r.meta}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      {view === 'result' && result && (
        <div className="ds-pc-result ds-pc-pane" style={paneStyle}>
          <div className="ds-pc-rtop">
            <span className="ds-pc-eyebrow">{L.result}</span>
            <button type="button" className="ds-pc-btn" onClick={() => setView('log')}>
              {L.backToEvents}
            </button>
          </div>
          <h3 className="ds-pc-rtitle">{result.title}</h3>
          {result.meta && <span className="ds-pc-rmeta">{result.meta}</span>}
          <div className="ds-pc-rbody">{result.body}</div>
        </div>
      )}
    </section>
  );
}
