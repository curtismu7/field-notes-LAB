import React from "react";
import fs from "node:fs";
import { getJson, setMode } from "./api";
import { applyTheme, savedTheme } from "./theme";
import TopMenu, { applyFontSize } from "./top-menu/TopMenu.jsx";
import TalkTrackDialog from "./talk-track/TalkTrackDialog.jsx";
import HelpDialog from "./help-dialog/HelpDialog.jsx";
import { HELP_SECTIONS } from "./helpContent";
import ShelfLink from "./components/ShelfLink.jsx";
import VerifyMark from "./components/VerifyMark.jsx";
import PageList from "./components/PageList.jsx";
import PageView from "./components/PageView.jsx";
import About from "./components/About.jsx";
import ModeModal from "./mode-modal/ModeModal.jsx";

// Hash routes: #/ (the page list), #/page/<slug> (optionally #/page/<slug>#<heading id>), #/about.
export function parseRoute(hash) {
  const h = String(hash || "").replace(/^#\/?/, "");
  const m = /^page\/([A-Za-z0-9][A-Za-z0-9._-]{0,119})(?:#([A-Za-z0-9_-]{1,80}))?$/.exec(h);
  if (m) return m[2] ? { name: "page", slug: m[1], anchor: m[2] } : { name: "page", slug: m[1] };
  if (h === "about") return { name: "about" };
  return { name: "list" };
}

// The Real-or-mock modal's lines (shared/mode-modal), shortened from the old banner. `unknown` is the server not answering: the modal reads MOCK then.
export const MODE_LINES = {
  mock: "The sanitized pages shipped in this repo (pages/); hosts, namespaces and ids in them are placeholders. Nothing is fetched from the network.",
  real: "Your full, unsanitized notes from FIELD_NOTES_DIR, read-only, loopback only. They can name real hosts and tenants, so do not share this screen with a customer.",
  unknown: "Mode unknown: the server did not answer, so this reads as MOCK. Nothing is shown until it does.",
};

// Version for the TopMenu About button: read once from the lab root package.json.
const LAB_VERSION = (() => { try { return JSON.parse(fs.readFileSync(new URL("../../package.json", import.meta.url), "utf8")).version || null; } catch { return null; } })();

export default function App() {
  const [route, setRoute] = React.useState(() => parseRoute(window.location.hash));
  const [info, setInfo] = React.useState(undefined); // undefined = loading, null = failed
  const [epoch, setEpoch] = React.useState(0); // bumped on every mode switch: every page reloads its data
  const [switchError, setSwitchError] = React.useState("");
  const [theme, setTheme] = React.useState(savedTheme);
  const [talkOpen, setTalkOpen] = React.useState(false);
  const [helpOpen, setHelpOpen] = React.useState(false);
  const [talkSteps, setTalkSteps] = React.useState([]);
  React.useEffect(() => { fetch("/api/talk-track").then((r) => (r.ok ? r.json() : null)).then((d) => setTalkSteps((d && d.talkTrack) || [])).catch(() => {}); }, []);
  const [fontStep, setFontStep] = React.useState(() => { try { const f = localStorage.getItem("fieldnotes.font"); return ["S", "M", "L"].includes(f) ? f : "M"; } catch { return "M"; } });

  React.useEffect(() => { applyTheme(theme); }, [theme]);
  React.useEffect(() => {
    applyFontSize(fontStep);
    try { localStorage.setItem("fieldnotes.font", fontStep); } catch { /* blocked */ }
  }, [fontStep]);
  React.useEffect(() => {
    const on = () => { setRoute(parseRoute(window.location.hash)); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  const loadInfo = React.useCallback(() => getJson("/api/info").then(setInfo, () => setInfo(null)), []);
  React.useEffect(() => { loadInfo(); }, [loadInfo, epoch]);

  const real = info?.source === "real";
  async function switchTo(source) {
    setSwitchError("");
    const r = await setMode(source);
    if (!r.ok) setSwitchError(r.body?.detail || `Could not switch (HTTP ${r.status}).`);
    setEpoch((e) => e + 1);
  }

  const realHint = info && !info.realAvailable ? info.realHint || "Real is not configured. Mock keeps working." : "";
  const modeLines = { mock: info === null ? MODE_LINES.unknown : MODE_LINES.mock, real: MODE_LINES.real };
  const nav = [["list", "#/", "Pages"], ["about", "#/about", "About"]];
  const current = route.name === "page" ? "list" : route.name;

  return (
    <div className="app">
      <a className="skip-link" href="#main" data-testid="skip-link" onClick={(e) => { e.preventDefault(); document.getElementById("main")?.focus(); }}>Skip to content</a>
      <header className="shell-bar">
        <span className="shell-brand"><span className="shell-logo" aria-hidden="true">FN</span> Field Notes <span className="shell-badge" data-testid="mode">{info ? (real ? "Real" : "Mock") : "..."}</span></span>
        <nav className="shell-nav" aria-label="Sections">
          {nav.map(([id, href, label]) => <a key={id} href={href} data-testid={`nav-${id}`} aria-current={current === id ? "page" : undefined}>{label}</a>)}
        </nav>
        <span className="shell-right">
          <TopMenu
            mode={info && { value: real ? "real" : "mock", onChange: switchTo, realAvailable: info.realAvailable, realHint: realHint || undefined }}
            theme={{ value: theme, onChange: setTheme }}
            talkTrack={{ active: talkOpen, onToggle: () => setTalkOpen((v) => !v) }}
            fontSize={{ value: fontStep, onChange: setFontStep }}
            help={{ onClick: () => setHelpOpen(true), title: "What this lab is, and what is simulated" }}
            version={LAB_VERSION}
          >
            <ShelfLink />
            <VerifyMark id="field-notes-lab" />
          </TopMenu>
        </span>
      </header>
      <main className="page" id="main" tabIndex={-1}>
        {realHint && <p className="muted" id="real-hint" data-testid="real-hint">Real is unavailable: {realHint}</p>}
        {switchError && <p className="field-error" role="alert" data-testid="switch-error">{switchError}</p>}
        {info === null ? null : route.name === "page" ? <PageView slug={route.slug} anchor={route.anchor} epoch={epoch} source={info?.source} />
          : route.name === "about" ? <About info={info} /> : <PageList epoch={epoch} source={info?.source} />}
        <TalkTrackDialog isOpen={talkOpen} onClose={() => setTalkOpen(false)} talk={talkSteps} />
        <HelpDialog isOpen={helpOpen} onClose={() => setHelpOpen(false)} sections={HELP_SECTIONS} docsUrl="https://github.com/curtismu7/field-notes-LAB#readme" />

      </main>
      <ModeModal mode={real ? "real" : "mock"} lines={modeLines} storageKey="fnotes-mode" />
    </div>
  );
}
