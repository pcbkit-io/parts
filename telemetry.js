// What this site tells PostHog (project pcbkit-parts, docs/telemetry.md): the pages opened, what is
// pressed, searches and downloads, and failures. Until a visitor allows cookies they are counted
// without any and nothing is recorded. It goes by pcbkit.io, which passes it on.
const KEY = 'phc_mPGTQSNPbqV3gTyhpfLvaZuFq7X6eW4aDLFrrziMfacB';
const HOST = 'https://pcbkit.io/ingest';
/** Only the published site tells anything: a copy of it, or this machine's, does not. */
const ON = location.hostname === 'parts.pcbkit.io';

const waiting = [];
let client = null;

/** Tells of `event` now, or as soon as posthog-js is there. */
export function tell(event, properties) {
  if (client !== null) {
    client.capture(event, properties);
  } else if (ON) {
    waiting.push([event, properties, new Date()]);
  }
}

const card = document.querySelector('[data-consent]');

function ask(pending) {
  card.hidden = !pending;
}

function begin() {
  // posthog-js takes what was asked of it before it came from this array.
  const init = [
    KEY,
    {
      api_host: HOST,
      cross_subdomain_cookie: false,
      ui_host: 'https://us.posthog.com',
      defaults: '2026-08-30',
      cookieless_mode: 'on_reject',
      opt_out_capturing_by_default: true,
      opt_out_capturing_persistence_type: 'cookie',
      capture_exceptions: true,
      capture_heatmaps: true,
      capture_dead_clicks: true,
      disable_surveys: true,
      enable_recording_console_log: false,
      session_recording: { maskAllInputs: true, recordHeaders: false, recordBody: false },
      loaded: (posthog) => {
        client = posthog;
        for (const [event, properties, timestamp] of waiting.splice(0)) {
          posthog.capture(event, properties, { timestamp });
        }
        ask(posthog.get_explicit_consent_status() === 'pending');
      },
    },
    'posthog',
  ];
  window.posthog = Object.assign([], { _i: [init], __SV: 1 });
  const script = document.createElement('script');
  script.src = `${HOST}/static/array.js`;
  script.async = true;
  script.crossOrigin = 'anonymous';
  document.head.append(script);
}

document.addEventListener('click', ({ target }) => {
  const answer = target.closest('[data-consent-answer]')?.dataset.consentAnswer;
  if (answer !== undefined) {
    if (answer === 'yes') {
      client?.opt_in_capturing();
    } else {
      client?.opt_out_capturing();
    }
    ask(false);
  }
  if (target.closest('[data-consent-again]') !== null) {
    ask(true);
  }
  const link = target.closest('a');
  if (link === null) {
    return;
  }
  const to = new URL(link.href);
  if (link.dataset.file !== undefined) {
    tell('file_downloaded', { file: link.dataset.file, part: link.dataset.part });
  } else if (to.hostname === 'kicad.pcbkit.io') {
    tell('library_taken', { how: to.pathname.includes('-light-') ? 'light' : 'package' });
  } else if (to.hostname === 'pcbkit.io') {
    tell('pcbkit_opened', { to: to.pathname });
  }
});

if (ON) {
  // A crawler runs the page as a browser does, but moves nothing.
  const watched = new AbortController();
  for (const kind of ['pointermove', 'pointerdown', 'touchstart', 'keydown', 'wheel']) {
    addEventListener(
      kind,
      ({ isTrusted }) => {
        if (isTrusted && !watched.signal.aborted) {
          watched.abort();
          tell('visitor_present', { by: kind });
        }
      },
      { capture: true, passive: true, signal: watched.signal },
    );
  }
  begin();
}
