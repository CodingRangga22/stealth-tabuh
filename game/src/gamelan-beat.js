// THE RULE: the night gamelan's strike schedule; a strike window hides footsteps, between strikes every step is heard.

/** The three tempos a courtyard's gamelan can play. Slower gamelan = longer silent windows, longer waits. */
export const TEMPOS = {
  lambat: { key: 'lambat', name: 'LAMBAT', bpm: 44, note: 'slow - long gong windows' },
  sedang: { key: 'sedang', name: 'SEDANG', bpm: 58, note: 'steady' },
  cepat: { key: 'cepat', name: 'CEPAT', bpm: 78, note: 'fast - short windows, many' },
};

/** One gongan cycle is 8 beats. Each strike opens a silent window (in beats) that hides every footstep. */
export const GONGAN_BEATS = 8;
export const STRIKES = [
  { beat: 0, kind: 'gong', window: 1.25, label: 'GONG' },
  { beat: 2, kind: 'kempul', window: 0.5, label: 'kempul' },
  { beat: 4, kind: 'kenong', window: 0.75, label: 'kenong' },
  { beat: 6, kind: 'kempul', window: 0.5, label: 'kempul' },
];

/** Beats played before t = 0, so a level opens a moment before its first gong. */
const OPENING_BEAT = 5.25;

/** A gamelan ensemble keeps its own tempo; a drummer can change it mid-gongan without breaking the phase. */
export function createEnsemble(tempoKey, name) {
  const tempo = TEMPOS[tempoKey] ?? TEMPOS.sedang;
  return { name: name ?? 'gamelan', tempo: tempo.key, bpm: tempo.bpm, beat0: OPENING_BEAT, t0: 0 };
}

/** Beats played by time t (seconds since the level began). */
export function beatAt(ensemble, t) {
  return ensemble.beat0 + ((t - ensemble.t0) * ensemble.bpm) / 60;
}

/** Seconds per beat right now. */
export function beatSeconds(ensemble) {
  return 60 / ensemble.bpm;
}

/** Change tempo at time t, keeping the beat continuous (the drummer leads the gamelan into a new speed). */
export function setTempo(ensemble, t, tempoKey) {
  const tempo = TEMPOS[tempoKey];
  if (!tempo || tempo.key === ensemble.tempo) return false;
  ensemble.beat0 = beatAt(ensemble, t);
  ensemble.t0 = t;
  ensemble.tempo = tempo.key;
  ensemble.bpm = tempo.bpm;
  return true;
}

function cyclePosition(beat) {
  return ((beat % GONGAN_BEATS) + GONGAN_BEATS) % GONGAN_BEATS;
}

/** The strike whose silent window covers time t, with seconds left in it; null between strikes. */
export function strikeWindowAt(ensemble, t) {
  const pos = cyclePosition(beatAt(ensemble, t));
  const spb = beatSeconds(ensemble);
  for (const strike of STRIKES) {
    const into = pos - strike.beat;
    if (into >= 0 && into < strike.window) return { strike, left: (strike.window - into) * spb, since: into * spb };
  }
  return null;
}

/** True while a strike's window hides footsteps at time t. */
export function isSilent(ensemble, t) {
  return strikeWindowAt(ensemble, t) !== null;
}

/** The coming strikes within `horizon` seconds (assuming the tempo holds), each with start and window length. */
export function upcomingStrikes(ensemble, t, horizon, before = 0) {
  const spb = beatSeconds(ensemble);
  const startBeat = beatAt(ensemble, t - before);
  const endBeat = beatAt(ensemble, t + horizon);
  const out = [];
  const firstCycle = Math.floor(startBeat / GONGAN_BEATS) - 1;
  for (let cycle = firstCycle; cycle * GONGAN_BEATS <= endBeat; cycle += 1) {
    for (const strike of STRIKES) {
      const beat = cycle * GONGAN_BEATS + strike.beat;
      if (beat + strike.window < startBeat || beat > endBeat) continue;
      out.push({ strike, at: (beat - beatAt(ensemble, t)) * spb, length: strike.window * spb });
    }
  }
  return out;
}

/** Seconds until the next strike of a kind ('gong', or any when kind is null). */
export function secondsToNext(ensemble, t, kind = null) {
  const list = upcomingStrikes(ensemble, t, GONGAN_BEATS * beatSeconds(ensemble) + 0.01);
  for (const item of list) if (item.at > 1e-6 && (kind === null || item.strike.kind === kind)) return item.at;
  return Infinity;
}

/** Strikes whose beat fell in (tPrev, t]: what the gamelan plays this frame (sound and pulse). */
export function strikesCrossed(ensemble, tPrev, t) {
  const b0 = beatAt(ensemble, tPrev);
  const b1 = beatAt(ensemble, t);
  const out = [];
  for (let cycle = Math.floor(b0 / GONGAN_BEATS); cycle * GONGAN_BEATS <= b1; cycle += 1) {
    for (const strike of STRIKES) {
      const beat = cycle * GONGAN_BEATS + strike.beat;
      if (beat > b0 && beat <= b1) out.push(strike);
    }
  }
  return out;
}

/** Share of a gongan that is silent: how much of the night hides you at this tempo. */
export function silentShare() {
  return STRIKES.reduce((sum, s) => sum + s.window, 0) / GONGAN_BEATS;
}
