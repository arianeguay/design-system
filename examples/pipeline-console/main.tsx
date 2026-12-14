import React from 'react';
import { createRoot } from 'react-dom/client';
import { PipelineConsole, STUDIO_LOG_VERSION } from '../../src';
import { happy, rejected, retry, review, wiki } from './runs';

const theme = new URLSearchParams(location.search).get('theme') === 'dark' ? 'dark' : 'light';
const draft = (
  <>
    <p>Hi Mom,</p>
    <p>Sunday works for us. We will be there around five and we are bringing dessert, so no need to plan one.</p>
    <p>See you Sunday!</p>
  </>
);

function Section({ id, title, text, children }: { id: string; title: string; text: string; children: React.ReactNode }) {
  return (
    <section id={id} className="ex-section">
      <div className="ex-copy">
        <h2 className="t-h3">{title}</h2>
        <p className="t-body">{text}</p>
      </div>
      {children}
    </section>
  );
}

function Page() {
  return (
    <main data-theme={theme} className="ex-page">
      <header className="ex-copy">
        <span className="t-eyebrow">PipelineConsole</span>
        <h1 className="t-h2">Studio run replays</h1>
        <p className="t-body">Invented runs, written in the log format of Studio v{STUDIO_LOG_VERSION}. Add ?theme=dark for the dark page.</p>
      </header>
      <Section id="happy" title="A run that goes through" text="Replayable, with speed and pause.">
        <PipelineConsole events={happy} replayable showSpeed showPause />
      </Section>
      <Section id="retry" title="A retry, caught while live" text="Shown up to 11.3 s, so check-tone is still running.">
        <PipelineConsole events={retry} stopAtMs={11320} height={0} />
      </Section>
      <Section id="rejected" title="A run the validator rejects" text="The loop runs twice and stops at its iteration limit.">
        <PipelineConsole events={rejected} height={0} />
      </Section>
      <Section id="review" title="Intro, review and hook" text="Opens on its intro; the result opens when the replay ends.">
        <PipelineConsole
          events={review}
          showSpeed
          showPause
          replayable
          intro={{
            tag: 'Demo, review and hook',
            body: 'classify is skipped for a known contact, the loop passes on its second draft, and a person approves the reply with edits. Then a hook stops the send.',
            watch: [
              { stage: '04 check-tone', text: 'waits 39 s for a person, approved with edits' },
              { stage: '05 send-reply', text: 'the pre_tool_use hook blocks mail.send' },
            ],
          }}
          result={{ title: 'Reply held back', meta: 'Approved with edits, then blocked by a hook', body: draft }}
        />
      </Section>
      <Section id="wiki" title="A whole book" text="Nested calls fold once they finish. Shown at 2 h 40 min, with the retry of 5 pages under way.">
        <PipelineConsole events={wiki} stopAtMs={9640000} width="full" height={0} />
      </Section>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<Page />);
