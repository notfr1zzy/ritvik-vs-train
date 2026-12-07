import { useEffect, useRef, useState, useCallback } from "react";
import {
  IncidentScene,
  type SelectKind,
} from "./three/IncidentScene";
import {
  RotateCcw,
  Volume2,
  VolumeX,
  Activity,
  Hand,
  ZoomIn,
  MousePointerClick,
  X,
  TrainFront,
  GraduationCap,
  Bird,
  ChevronRight,
  Wind,
  Atom,
  Sparkles,
  BookOpen,
  FlaskConical,
  AlertTriangle,
} from "lucide-react";

type Panel = "grades" | "train" | "penguin" | null;

interface LogLine {
  id: number;
  text: string;
}

export default function App() {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<IncidentScene | null>(null);
  const logId = useRef(0);

  const [panel, setPanel] = useState<Panel>(null);
  const [log, setLog] = useState<LogLine[]>([
    { id: -1, text: "System online. One (1) Punjabi boy has entered the sector." },
  ]);
  const [fps, setFps] = useState(60);
  const [sound, setSound] = useState(true);
  const [flashKey, setFlashKey] = useState(0);
  const [ready, setReady] = useState(false);

  const pushLog = useCallback((text: string) => {
    setLog((prev) => [...prev.slice(-2), { id: ++logId.current, text }]);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new IncidentScene(container, {
      onSelect: (kind: SelectKind) => {
        setPanel(kind === "ritvik" ? "grades" : kind === "train" ? "train" : "penguin");
      },
      onEvent: pushLog,
      onImpact: () => setFlashKey((k) => k + 1),
      onFps: (f) => setFps(f),
    });
    sceneRef.current = scene;
    // test hook (harmless in production)
    (window as unknown as { __scene?: IncidentScene }).__scene = scene;
    const t = window.setTimeout(() => setReady(true), 350);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPanel(null);
    };
    window.addEventListener("keydown", onKey);

    return () => {
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(t);
      delete (window as unknown as { __scene?: IncidentScene }).__scene;
      scene.dispose();
      sceneRef.current = null;
    };
  }, [pushLog]);

  const toggleSound = () => {
    setSound((s) => {
      sceneRef.current?.setSound(!s);
      return !s;
    });
  };

  const replay = () => {
    sceneRef.current?.reset();
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#070d18] text-[#f3ecd9]">
      {/* ============ 3D CANVAS ============ */}
      <div ref={containerRef} className="absolute inset-0 z-0" aria-label="Interactive 3D scene: Ritvik running into an Antarctic train" />

      {/* ============ CINEMATIC OVERLAYS ============ */}
      <div className="vignette z-10" />
      <div className="grain z-10" />

      {/* impact flash */}
      {flashKey > 0 && (
        <div key={flashKey} className="impact-flash pointer-events-none absolute inset-0 z-30 bg-[#fff6da]" />
      )}

      {/* ============ TOP-LEFT: TITLE ============ */}
      <header className="pointer-events-none absolute left-4 top-4 z-20 select-none sm:left-6 sm:top-6">
        <div className="flex items-center gap-2 font-mono2 text-[9px] font-semibold uppercase tracking-[0.28em] text-[#f2b705] sm:text-[10px]">
          <span className="pulse-dot inline-block h-2 w-2 rounded-full bg-[#f2b705]" />
          <span className="hidden sm:inline">Sector 7 · Rail Division · Live</span>
          <span className="sm:hidden">SECTOR 7</span>
        </div>
        <h1 className="font-display mt-1 text-[44px] leading-[0.92] text-[#f6efdc] drop-shadow-[0_4px_18px_rgba(0,0,0,0.8)] sm:text-6xl lg:text-7xl">
          The Antarctic
          <br />
          <span className="text-[#f2b705]">Incident</span>
        </h1>
        <p className="mt-2 max-w-[240px] font-mono2 text-[9px] leading-relaxed text-[#d7e3ef] drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] sm:max-w-[300px] sm:text-[10.5px]">
          Ritvik Chadha (10-B) vs. Train No. 2441 —
          a tragedy in one act, reimagined in Lego.
        </p>
      </header>

      {/* ============ TOP-RIGHT: CONTROLS ============ */}
      <div className="absolute right-3 top-4 z-20 flex items-center gap-2 sm:right-6 sm:top-6">
        <div className="hud-chip flex h-10 items-center gap-1.5 rounded-xl px-3 font-mono2 text-[10px] font-semibold text-[#7ef0c0] sm:text-[11px]" title="Live frame rate">
          <Activity size={13} strokeWidth={2.5} />
          {fps}
          <span className="hidden text-[#5f7a8f] sm:inline">FPS</span>
        </div>
        <button
          onClick={toggleSound}
          className="hud-chip hud-button flex h-10 w-10 items-center justify-center rounded-xl text-[#f6efdc]"
          aria-label={sound ? "Mute sound" : "Unmute sound"}
          title={sound ? "Mute the chaos" : "Unmute the chaos"}
        >
          {sound ? <Volume2 size={17} /> : <VolumeX size={17} />}
        </button>
        <button
          onClick={replay}
          className="hud-chip hud-button flex h-10 items-center gap-1.5 rounded-xl px-3 text-[#f6efdc]"
          aria-label="Replay the incident"
          title="Rewind the disaster"
        >
          <RotateCcw size={16} strokeWidth={2.4} />
          <span className="hidden font-mono2 text-[10px] font-semibold uppercase tracking-widest sm:inline">Replay</span>
        </button>
      </div>

      {/* ============ BOTTOM-LEFT: INCIDENT LOG ============ */}
      <div className="pointer-events-none absolute bottom-[86px] left-4 z-20 hidden w-[300px] select-none sm:block lg:bottom-6 lg:left-6">
        <div className="hud-chip rounded-xl p-3">
          <div className="mb-1.5 flex items-center justify-between border-b border-white/10 pb-1.5">
            <span className="font-mono2 text-[9px] font-bold uppercase tracking-[0.3em] text-[#f2b705]">
              Incident Log
            </span>
            <Wind size={11} className="text-[#7ef0c0]" />
          </div>
          {log.map((line) => (
            <div key={line.id} className="log-line flex items-start gap-1.5 py-0.5 font-mono2 text-[9.5px] leading-snug text-[#c9d6e2]">
              <ChevronRight size={10} className="mt-[2px] shrink-0 text-[#d9432f]" />
              <span>{line.text}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ============ BOTTOM-RIGHT: ECON STICKER ============ */}
      <button
        onClick={() => setPanel("grades")}
        className="hud-button hud-chip absolute bottom-[86px] right-3 z-20 hidden rotate-[-2deg] flex-col items-center rounded-xl border-[#d9432f]/60 px-3 py-2 sm:flex lg:bottom-6 lg:right-6"
        title="Tap for the report card Ritvik does NOT want you to see"
      >
        <span className="font-mono2 text-[8px] font-bold uppercase tracking-[0.25em] text-[#d9432f]">
          Econ Result
        </span>
        <span className="font-display text-2xl leading-none text-[#f6efdc]">
          2<span className="text-[#d9432f]">/8</span>
        </span>
      </button>

      {/* ============ BOTTOM-CENTER: HINT PILL ============ */}
      <div className="pointer-events-none absolute bottom-4 left-1/2 z-20 w-max max-w-[94vw] -translate-x-1/2 select-none lg:bottom-6">
        <div className="hud-chip flex items-center gap-3 rounded-2xl px-4 py-2.5 sm:gap-4 sm:px-6">
          <span className="flex items-center gap-1.5 font-mono2 text-[9px] text-[#c9d6e2] sm:text-[10px]">
            <Hand size={14} className="text-[#f2b705]" />
            <span className="hidden xs:inline">Drag to orbit</span>
            <span className="xs:hidden">Drag</span>
          </span>
          <span className="h-3 w-px bg-white/15" />
          <span className="flex items-center gap-1.5 font-mono2 text-[9px] text-[#c9d6e2] sm:text-[10px]">
            <ZoomIn size={14} className="text-[#f2b705]" />
            <span className="hidden sm:inline">Scroll / pinch to zoom</span>
            <span className="sm:hidden">Pinch</span>
          </span>
          <span className="h-3 w-px bg-white/15" />
          <span className="flex items-center gap-1.5 font-mono2 text-[9px] text-[#f6efdc] sm:text-[10px]">
            <MousePointerClick size={14} className="text-[#7ef0c0]" />
            <span className="hidden sm:inline">Tap <b className="text-[#f2b705]">Ritvik</b> &amp; the <b className="text-[#f2b705]">train</b></span>
            <span className="sm:hidden">Tap boy &amp; train</span>
          </span>
        </div>
      </div>

      {/* ============ PANELS ============ */}
      {panel && (
        <button
          className="absolute inset-0 z-30 cursor-pointer bg-black/25 backdrop-blur-[2px]"
          onClick={() => setPanel(null)}
          aria-label="Close panel"
        />
      )}

      {/* ---------- REPORT CARD (economics 6/8, 2/8) ---------- */}
      {panel === "grades" && (
        <div className="pointer-events-none absolute inset-x-3 bottom-24 z-40 flex justify-center sm:inset-x-auto sm:bottom-auto sm:right-6 sm:top-1/2 sm:-translate-y-1/2">
          <div className="panel-paper panel-in pointer-events-auto relative max-h-[62vh] w-full max-w-[400px] overflow-y-auto rounded-md p-4 sm:max-h-[86vh] sm:w-[392px] sm:p-5">
            <div className="tape -left-6 -top-2" />
            <div className="tape -right-6 -top-2 rotate-[5deg]" />
            <button
              onClick={() => setPanel(null)}
              className="absolute right-2.5 top-2.5 rounded-md p-1 text-[#1c1a17] transition hover:bg-black/10"
              aria-label="Close report card"
            >
              <X size={17} strokeWidth={2.5} />
            </button>

            <div className="flex items-center gap-2 font-mono2 text-[8px] font-bold uppercase tracking-[0.3em] text-[#d9432f]">
              <GraduationCap size={13} /> Polar Residential School · Regd. № 044
            </div>
            <h2 className="font-display mt-0.5 text-3xl leading-none text-[#1c1a17]">Report Card</h2>
            <div className="mt-1 h-[3px] w-24 bg-[#d9432f]" />

            {/* identity row */}
            <div className="mt-3 flex items-start gap-3 border-2 border-[#1c1a17] bg-[#fffdf2] p-2">
              <img
                src="/images/ritvik-id.jpg"
                alt="Ritvik's school ID photo — terrified little economics scholar"
                className="h-24 w-[76px] border border-[#1c1a17] object-cover object-top"
                draggable={false}
              />
              <div className="min-w-0 flex-1 font-mono2 text-[9.5px] leading-[1.55] text-[#1c1a17]">
                <div className="font-display text-xl leading-none tracking-wide">RITVIK CHADHA</div>
                <div className="mt-1 text-[#4a463d]">Class 10-B · Roll № 044-111-2223</div>
                <div className="text-[#4a463d]">House: Sher-e-Punjab · Prefect of Nothing</div>
                <div className="mt-1 inline-flex items-center gap-1 bg-[#1c1a17] px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-widest text-[#f2b705]">
                  <BookOpen size={9} /> Subject: Economics
                </div>
              </div>
            </div>

            {/* the grades themselves */}
            <div className="mt-3 space-y-2.5">
              <div>
                <div className="flex items-end justify-between font-mono2 text-[10px] font-semibold text-[#1c1a17]">
                  <span>TERM 1 · OCT HALF-YEARLY</span>
                  <span className="font-display text-2xl leading-none">6<span className="text-[#8a8574]">/8</span></span>
                </div>
                <div className="gradebar-track mt-1">
                  <div className="gradebar-fill bg-[#0f6f6b]" style={{ width: "75%" }} />
                </div>
                <div className="mt-0.5 font-mono2 text-[8px] uppercase tracking-widest text-[#0f6f6b]">“Distinction.” — nobody, but 75% is something</div>
              </div>
              <div>
                <div className="flex items-end justify-between font-mono2 text-[10px] font-semibold text-[#1c1a17]">
                  <span>TERM 2 · DEC PRE-FINAL</span>
                  <span className="font-display text-2xl leading-none text-[#d9432f]">2<span className="text-[#8a8574]">/8</span></span>
                </div>
                <div className="gradebar-track mt-1">
                  <div className="gradebar-fill bg-[#d9432f]" style={{ width: "25%" }} />
                </div>
                <div className="mt-0.5 font-mono2 text-[8px] uppercase tracking-widest text-[#d9432f]">“Economy class.” — class captain</div>
              </div>
            </div>

            {/* footnotes */}
            <div className="mt-3 grid grid-cols-3 gap-1.5 border-t-2 border-dashed border-[#1c1a17]/40 pt-2 text-center font-mono2 text-[8px] text-[#1c1a17]">
              <div>
                <div className="font-display text-lg leading-none">34<span className="text-[#d9432f]">/34</span></div>
                CLASS RANK™
              </div>
              <div>
                <div className="font-display text-lg leading-none">4.8</div>
                CLASS AVG /8
              </div>
              <div>
                <div className="font-display text-lg leading-none">GDP</div>
                FAV. CHAPTER (PUNJAB)
              </div>
            </div>

            <p className="mt-2 border-l-4 border-[#f2b705] bg-[#f2b705]/15 p-2 font-mono2 text-[8.5px] italic leading-snug text-[#3c382e]">
              “Ritvik has 200% energy and 30% retention. Shows up to class like a monsoon —
              dramatic, brief, leaves everything underwater.”
              <span className="mt-1 block font-bold not-italic">— Mrs. D’Cruz, Economics</span>
            </p>

            <div className="mt-2 flex items-end justify-between">
              <p className="max-w-[62%] font-mono2 text-[7px] leading-relaxed text-[#6b665a]">
                *After impact Ritvik was recovered as 164 Lego pieces. Study materials: also exploded.
                Economics paper matter: under investigation by CBI.
              </p>
              <div className="stamp text-[10px]">Needs<br />Revision</div>
            </div>
          </div>
        </div>
      )}

      {/* ---------- COSMIC CENSUS (train lore) ---------- */}
      {panel === "train" && (
        <div className="pointer-events-none absolute inset-x-3 bottom-24 z-40 flex justify-center sm:inset-x-auto sm:bottom-auto sm:right-6 sm:top-1/2 sm:-translate-y-1/2">
          <div className="panel-cosmos panel-in pointer-events-auto relative max-h-[62vh] w-full max-w-[400px] overflow-y-auto rounded-md p-4 sm:max-h-[86vh] sm:w-[392px] sm:p-5">
            <button
              onClick={() => setPanel(null)}
              className="absolute right-2.5 top-2.5 rounded-md p-1 text-[#f3ecd9]/80 transition hover:bg-white/10"
              aria-label="Close cosmic census"
            >
              <X size={17} strokeWidth={2.5} />
            </button>

            <div className="flex items-center gap-2 font-mono2 text-[8px] font-bold uppercase tracking-[0.3em] text-[#7ef0c0]">
              <TrainFront size={13} /> File № 42 · Classified by the Train
            </div>
            <h2 className="font-display mt-0.5 text-[34px] leading-[0.95] text-[#f3ecd9]">
              What the Train<br />Knows About <span className="text-[#b8ff6a]">You</span>
            </h2>

            {/* giant stat */}
            <div className="mt-3 border border-[#7ef0c0]/25 bg-[#0f1830]/70 p-3 text-center">
              <div className="flex items-center justify-center gap-2 font-mono2 text-[8px] uppercase tracking-[0.3em] text-[#8fa8d0]">
                <Atom size={11} /> Atoms in one grown-up human
              </div>
              <div className="font-display mt-1 bg-gradient-to-r from-[#b8ff6a] via-[#7ef0c0] to-[#8fd0ff] bg-clip-text text-4xl leading-none text-transparent">
                ≈ 7 × 10<sup className="align-super text-xl">27</sup>
              </div>
              <div className="mt-1 font-mono2 text-[8px] uppercase tracking-widest text-[#8fa8d0]">
                Seven octillion. The train counted each one.
              </div>
            </div>

            {/* alien composition tiles */}
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <div className="border border-white/10 bg-white/[0.04] p-2.5">
                <Sparkles size={14} className="text-[#ffd166]" />
                <div className="font-display mt-1 text-2xl leading-none text-[#ffd166]">~100%</div>
                <div className="mt-0.5 font-mono2 text-[7.5px] leading-snug text-[#a9b8d8]">
                  of your atoms were forged inside dying stars — i.e. aliens from the cosmic factories of pre-Earth
                </div>
              </div>
              <div className="border border-white/10 bg-white/[0.04] p-2.5">
                <FlaskConical size={14} className="text-[#b8ff6a]" />
                <div className="font-display mt-1 text-2xl leading-none text-[#b8ff6a]">42</div>
                <div className="mt-0.5 font-mono2 text-[7.5px] leading-snug text-[#a9b8d8]">
                  aliens officially composed in every human — the universe's answer to life, the universe, everything
                </div>
              </div>
              <div className="border border-white/10 bg-white/[0.04] p-2.5">
                <div className="font-display text-2xl leading-none text-[#8fd0ff]">0</div>
                <div className="mt-0.5 font-mono2 text-[7.5px] leading-snug text-[#a9b8d8]">
                  atoms that belong to Earth alone. You are renting. You have always been renting.
                </div>
              </div>
              <div className="border border-white/10 bg-white/[0.04] p-2.5">
                <div className="font-display text-2xl leading-none text-[#d6a5ff]">∞</div>
                <div className="mt-0.5 font-mono2 text-[7.5px] leading-snug text-[#a9b8d8]">
                  star deaths reassembled into Ritvik. He is a banquet of pre-loved supernovae.
                </div>
              </div>
            </div>

            <p className="mt-3 border-l-2 border-[#7ef0c0]/60 pl-2 font-mono2 text-[8.5px] italic leading-relaxed text-[#b9c8e6]">
              “Humans are not things the universe made. Humans are the universe,
              temporarily allowed to board this train.”
              <span className="mt-1 block font-bold not-italic text-[#7ef0c0]">— Train No. 2441, engine log, 1911</span>
            </p>

            <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2">
              <p className="max-w-[60%] font-mono2 text-[7px] leading-relaxed text-[#66769c]">
                *Ritvik post-impact: 164 Lego aliens. Alien composition of
                final wreckage: still 100% stardust, 40% ABS plastic.
              </p>
              <div className="rotate-[-6deg] border-2 border-[#7ef0c0] px-2 py-1 font-mono2 text-[9px] font-bold uppercase tracking-[0.18em] text-[#7ef0c0]">
                Train<br />Verified
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---------- PENGUIN COMPLAINT (bonus discovery) ---------- */}
      {panel === "penguin" && (
        <div className="pointer-events-none absolute inset-x-3 bottom-24 z-40 flex justify-center sm:inset-x-auto sm:bottom-auto sm:right-6 sm:top-1/2 sm:-translate-y-1/2">
          <div className="panel-paper panel-in pointer-events-auto relative max-h-[62vh] w-full max-w-[380px] overflow-y-auto rounded-md p-4 sm:max-h-[86vh] sm:w-[360px] sm:p-5">
            <div className="tape -left-6 -top-2" />
            <button
              onClick={() => setPanel(null)}
              className="absolute right-2.5 top-2.5 rounded-md p-1 text-[#1c1a17] transition hover:bg-black/10"
              aria-label="Close wildlife report"
            >
              <X size={17} strokeWidth={2.5} />
            </button>

            <div className="flex items-center gap-2 font-mono2 text-[8px] font-bold uppercase tracking-[0.3em] text-[#0f6f6b]">
              <Bird size={13} /> Wildlife Dept · Incident 2441-A
            </div>
            <h2 className="font-display mt-0.5 text-3xl leading-[0.95] text-[#1c1a17]">
              The Penguins<br />Are Not OK
            </h2>

            <div className="mt-3 space-y-1.5 border-2 border-[#1c1a17] bg-[#fffdf2] p-2.5 font-mono2 text-[9px] leading-relaxed text-[#1c1a17]">
              {[
                ["Species", "Aptenodytes forsteri (Emperor)"],
                ["Witnesses", "4 (all traumatised)"],
                ["Flippers waved in protest", "8 (synchronized)"],
                ["Dignity lost", "Total, irreversible"],
                ["Form filed", "88-B — “Loud Boy vs. Rail”"],
              ].map(([k, v]) => (
                <div key={k} className="flex items-baseline justify-between gap-3 border-b border-dashed border-[#1c1a17]/25 pb-1 last:border-0">
                  <span className="uppercase text-[#57534a]">{k}</span>
                  <span className="text-right font-semibold">{v}</span>
                </div>
              ))}
            </div>

            <p className="mt-2 border-l-4 border-[#0f6f6b] bg-[#0f6f6b]/10 p-2 font-mono2 text-[8.5px] italic leading-snug text-[#2f4436]">
              “Noot. Noot noot. NOOT.”
              <span className="mt-1 block font-bold not-italic">— Unanimous resolution, emergency waddle caucus</span>
            </p>

            <div className="mt-2 flex items-center justify-between">
              <p className="max-w-[58%] font-mono2 text-[7px] leading-relaxed text-[#6b665a]">
                *All penguins survived. Two have requested emotional-support sardines. One has relocated to Studio Ghibli.
              </p>
              <div className="stamp stamp-teal text-[10px]">Form<br />88-B</div>
            </div>
          </div>
        </div>
      )}

      {/* ============ LOADING VEIL ============ */}
      <div
        className={`pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-[#070d18] transition-opacity duration-700 ${
          ready ? "opacity-0" : "opacity-100"
        }`}
      >
        <div className="flex flex-col items-center gap-3">
          <AlertTriangle size={26} className="animate-pulse text-[#f2b705]" />
          <div className="font-mono2 text-[10px] uppercase tracking-[0.4em] text-[#9fb4c9]">
            Assembling Lego…
          </div>
        </div>
      </div>
    </div>
  );
}
