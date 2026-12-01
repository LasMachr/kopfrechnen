<script lang="ts">
  import { app } from '../lib/app.svelte';
  import { chapterById } from '../lib/chapters';
  import { median } from '../lib/learn/derive';
  import { currentSection, dueKeys } from '../lib/learn/round';
  import { canTest, chapterLock, chapterStarted, testedToday, dayText, needsReview, sectionStatus, STATUS_LABEL, sureShare } from '../lib/progress';
  import { itemByKey, levelById } from '../lib/tasks';
  import { detectSlip, parseInput } from '../lib/math/answer';
  import TipCard from '../components/TipCard.svelte';

  let { id, onback, onstart, ontest }: { id: number; onback: () => void; onstart: () => void; ontest: () => void } = $props();

  const d = $derived(app.derived!);
  const c = $derived(chapterById.get(id)!);
  type Tab = 'intro' | 'practice' | 'analysis';
  // svelte-ignore state_referenced_locally
  let tab = $state<Tab>(chapterStarted(app.derived!, chapterById.get(id)!) ? 'practice' : 'intro');
  let openCard = $state<string | null>(null);

  const due = $derived(dueKeys(d, Date.now(), id).length);
  const current = $derived(currentSection(d, id));
  const lock = $derived(chapterLock(d, c));
  const testable = $derived(canTest(d, c, app.attempts));
  const testDone = $derived(!c.optional && testedToday(app.attempts, c.id));
  const passedAt = $derived(d.chapters.get(id)?.testPassedAt ?? null);

  const nums = [2, 3, 4, 5, 6, 7, 8, 9, 10];
  const boxOf = (a: number, b: number) => d.items.get(`1.1:${a}x${b}`)?.box ?? 0;

  function sectionLine(levelId: string): string {
    const level = levelById.get(levelId)!;
    const st = sectionStatus(d, levelId);
    if (st === 'locked') {
      if (lock) return 'Noch zu';
      const i = c.sections.indexOf(levelId);
      return `Öffnet nach Abschnitt ${i}`;
    }
    if (st === 'new') return 'Neu';
    const parts: string[] = [STATUS_LABEL[st]];
    const introduced = level.items.filter((it) => (d.items.get(it.key)?.box ?? 0) > 0).length;
    if (introduced < level.items.length) parts.push(`${introduced} von ${level.items.length} eingeführt`);
    return parts.join(' · ');
  }

  /** Zahlen für die Analyse: nur Abfragen aus Runden */
  function stats(levelId: string) {
    const as = app.attempts.filter((a) => a.kind === 'round' && a.levelId === levelId && (a.firstInRound ?? a.first));
    const last = as.slice(-20);
    const right = last.filter((a) => a.correct).length;
    const times = as.filter((a) => a.correct && a.ms !== null).slice(-30).map((a) => a.ms!);
    const m = median(times);
    return { n: as.length, acc: last.length ? right / last.length : null, ms: m };
  }
  /** Schwächste Aufgaben im Kapitel: niedrigste Trefferquote der letzten Versuche (mindestens 3). */
  const weakest = $derived.by(() => {
    const rows: { label: string; acc: number; n: number; tier: number; tiers: number }[] = [];
    for (const s of c.sections) {
      for (const it of levelById.get(s)!.items) {
        const as = app.attempts.filter((a) => a.kind === 'round' && a.itemKey === it.key && a.mode).slice(-10);
        if (as.length < 3) continue;
        const acc = as.filter((a) => a.correct).length / as.length;
        const st = d.items.get(it.key)!;
        rows.push({ label: it.label, acc, n: as.length, tier: st.tier, tiers: it.tiers ?? 0 });
      }
    }
    return rows.filter((r) => r.acc < 1).sort((a, b) => a.acc - b.acc).slice(0, 5);
  });

  /** Typische Fehler im Kapitel aus den gespeicherten falschen Antworten. */
  const patterns = $derived.by(() => {
    const counts = new Map<string, number>();
    let wrong = 0;
    let fast = 0;
    const secs = new Set(c.sections);
    for (const a of app.attempts) {
      if (a.kind !== 'round' || a.correct || !a.mode || !secs.has(a.levelId)) continue;
      wrong++;
      if (a.fast) fast++;
      const sol = a.solution ? parseInput(a.solution.replace(/^≈\s*/, '').replace(/\./g, '').replace(/\s.*$/, '')) : null;
      const hint = sol ? detectSlip(a.answer, sol.value) : null;
      if (hint) counts.set(hint, (counts.get(hint) ?? 0) + 1);
    }
    return { wrong, fast, hints: [...counts.entries()].sort((x, y) => y[1] - x[1]) };
  });
  const inFolder = $derived(c.sections.flatMap((s) => levelById.get(s)!.items).filter((it) => d.items.get(it.key)?.mistake).length);
  const tierName = ['leicht', 'mittel', 'schwer'];

  const pct = (x: number) => `${Math.round(x * 100)} %`;
  const secs = (ms: number) => (ms / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 });
</script>

<div class="screen">
  <div class="topbar">
    <button class="link" onclick={onback}>‹ Kapitel</button>
  </div>
  <h1>{c.name}</h1>
  <div class="tabs" role="tablist">
    <button role="tab" aria-selected={tab === 'intro'} class:on={tab === 'intro'} onclick={() => (tab = 'intro')}>Einführung</button>
    <button role="tab" aria-selected={tab === 'practice'} class:on={tab === 'practice'} onclick={() => (tab = 'practice')}>Üben</button>
    <button role="tab" aria-selected={tab === 'analysis'} class:on={tab === 'analysis'} onclick={() => (tab = 'analysis')}>Analyse</button>
  </div>

  <div class="scroll content">
    {#if tab === 'intro'}
      <p>{c.about}</p>
      {#each c.sections as s}
        {@const level = levelById.get(s)!}
        {#if c.sections.length > 1}<h2>{level.name}</h2>{:else}<h2>Die Tricks</h2>{/if}
        <div class="tricks">
          {#each level.cards as card}
            <button class="trick" onclick={() => (openCard = card.id)}>
              <span>{card.title}</span><span class="muted">›</span>
            </button>
          {/each}
        </div>
      {/each}
      <p class="muted small">Tippe auf einen Trick: erst die Erklärung, dann zwei Beispiele zum Mitrechnen. Beim ersten Mal kommen die Tricks auch automatisch in der Runde.</p>
    {:else if tab === 'practice'}
      <div class="sections">
        {#each c.sections as s, i}
          {@const st = sectionStatus(d, s)}
          <div class="section {st}" class:current={s === current}>
            <span class="sbadge">
              {#if st === 'practiced' || st === 'sits'}
                <svg viewBox="0 0 16 16" width="14" height="14"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg>
              {:else}{i + 1}{/if}
            </span>
            <div class="smain">
              <div class="srow">
                <b>{levelById.get(s)!.name}</b>
                {#if needsReview(d, s)}<span class="dot"></span>{/if}
              </div>
              <div class="muted small">{sectionLine(s)}{s === current && st !== 'new' ? ' · gerade dran' : ''}</div>
            </div>
          </div>
        {/each}
      </div>
      <p class="muted small explain">
        {#if due}{due} Aufgabe{due === 1 ? '' : 'n'} fällig.{' '}{/if}„Geübt“: 85 % der letzten 20 Antworten richtig. „Sitzt“: auch nach Tagen noch sicher.
      </p>
      {#if lock}
        <p class="locknote">
          {#if lock.at !== null}Dieses Kapitel öffnet {dayText(lock.at)}.{:else if c.optional}Dieses Kapitel öffnet, sobald „{lock.previous.name}“ geübt ist.{:else}Dieses Kapitel öffnet, wenn „{lock.previous.name}“ geübt ist und seit dessen Start 4 Tage vergangen sind.{/if}
          Die Tricks kannst du dir unter „Einführung“ schon ansehen.
        </p>
      {:else}
        <button class="btn primary big" onclick={onstart}>Starten · 3 Min.</button>
      {/if}
      {#if testable}
        <div class="testbox">
          <p class="small"><b>Kannst du das schon?</b> Im Kapiteltest kommen 12 Aufgaben aus allen Abschnitten, ohne Zeitlimit. Ab 11 richtigen gilt das Kapitel als geübt{lock ? ' (es öffnet dafür sofort)' : ''}, und das nächste öffnet gleich. Ein Versuch pro Tag.</p>
          <button class="btn" onclick={ontest}>Kapiteltest machen</button>
        </div>
      {:else if passedAt}
        <p class="muted small">Kapiteltest bestanden.</p>
      {:else if testDone}
        <p class="muted small">Kapiteltest heute schon gemacht. Morgen geht es wieder.</p>
      {/if}
    {:else}
      {#if id === 1}
        <h2>Einmaleins-Raster</h2>
        <div class="grid" role="img" aria-label="Einmaleins-Raster">
          <div></div>
          {#each nums as b}<div class="head">{b}</div>{/each}
          {#each nums as a}
            <div class="head">{a}</div>
            {#each nums as b}
              <div class="cell" style:background="var(--box{boxOf(a, b)})"></div>
            {/each}
          {/each}
        </div>
        <div class="legend muted">
          <span><i style:background="var(--box0)"></i>neu</span>
          <span><i style:background="var(--box1)"></i>unsicher</span>
          <span><i style:background="var(--box3)"></i>wird</span>
          <span><i style:background="var(--box5)"></i>sitzt</span>
        </div>
      {/if}
      <h2>Übersicht</h2>
      {#each c.sections as s}
        {@const x = stats(s)}
        <div class="stat">
          <b>{levelById.get(s)!.name}</b>
          {#if x.n < 20}
            <div class="muted small">Noch zu wenig Daten ({x.n} von 20 Antworten).</div>
          {:else}
            <div class="small">
              {pct(x.acc!)} richtig (letzte 20){#if x.ms !== null} · {secs(x.ms)} s Denkzeit{/if} · {pct(sureShare(d, [s]))} sitzt
            </div>
          {/if}
        </div>
      {/each}
      <h2>Schwachstellen</h2>
      {#if weakest.length}
        {#each weakest as w}
          <div class="stat">
            <b>{w.label}</b>
            <div class="small">{pct(w.acc)} richtig (letzte {w.n}){#if w.tiers}{' · '}Stufe {tierName[w.tier]}{/if}</div>
          </div>
        {/each}
      {:else}
        <p class="muted small">Gerade nichts Wackliges. Hier stehen Aufgaben, die in den letzten Runden nicht immer richtig waren.</p>
      {/if}
      <h2>Typische Fehler</h2>
      {#if patterns.wrong}
        <p class="small">{patterns.wrong} falsche Antworten{#if patterns.fast}, davon {patterns.fast} schnell falsch (sicher geglaubt, aber falsch){/if}.</p>
        {#each patterns.hints as [hint, n]}
          <p class="small">„{hint}“: {n}-mal</p>
        {/each}
        {#if inFolder}<p class="small">{inFolder} Aufgabe{inFolder === 1 ? '' : 'n'} aus diesem Kapitel {inFolder === 1 ? 'liegt' : 'liegen'} im Ordner „Falsche Antworten“.</p>{/if}
      {:else}
        <p class="muted small">Noch keine Fehler. Gut so.</p>
      {/if}
    {/if}
    <div class="bottom"></div>
  </div>

  {#if openCard}
    <div class="cardlayer">
      <div class="topbar"><button class="link" onclick={() => (openCard = null)}>Schließen</button></div>
      {#key openCard}
        <div class="grow"><TipCard cardId={openCard} ondone={() => { app.markCardsSeen([openCard!]); openCard = null; }} /></div>
      {/key}
    </div>
  {/if}
</div>

<style>
  .testbox {
    margin-top: 16px;
    padding: 12px 14px;
    border-radius: 12px;
    border: 1px solid var(--line, rgba(127, 127, 127, 0.3));
  }
  .testbox p {
    margin: 0 0 10px;
  }
  .locknote {
    padding: 12px 14px;
    border-radius: 12px;
    background: var(--surface-2);
  }
  .content {
    flex: 1;
    min-height: 0;
  }
  .tabs {
    display: flex;
    background: var(--surface-2);
    border-radius: 10px;
    padding: 3px;
    margin: 8px 0 12px;
  }
  .tabs button {
    flex: 1;
    min-height: 40px;
    padding: 8px 4px;
    border-radius: 8px;
    font-weight: 500;
    font-size: 0.95rem;
  }
  .tabs button.on {
    background: var(--surface);
    font-weight: 600;
  }
  .tricks,
  .sections {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .trick {
    display: flex;
    justify-content: space-between;
    width: 100%;
    text-align: left;
    background: var(--surface);
    border-radius: 12px;
    padding: 14px;
    font-weight: 500;
  }
  .stat {
    background: var(--surface);
    border-radius: 12px;
    padding: 12px 14px;
    margin-bottom: 8px;
  }
  .sections {
    gap: 0;
    background: var(--surface);
    border-radius: var(--radius);
    overflow: hidden;
  }
  .section {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 14px;
    border-top: 1px solid var(--line);
    position: relative;
  }
  .section:first-child {
    border-top: none;
  }
  .section.current::before {
    content: '';
    position: absolute;
    left: 0;
    top: 8px;
    bottom: 8px;
    width: 3px;
    border-radius: 0 3px 3px 0;
    background: var(--accent);
  }
  .section.locked .smain {
    opacity: 0.55;
  }
  .sbadge {
    flex: none;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    font-size: 0.85rem;
    font-weight: 700;
    background: var(--surface-2);
    color: var(--muted);
  }
  .section.current .sbadge {
    background: var(--accent);
    color: var(--accent-text);
  }
  .section.practiced .sbadge {
    background: var(--ok-bg);
    color: var(--ok);
  }
  .section.sits .sbadge {
    background: var(--ok);
    color: var(--surface);
  }
  .section.locked .sbadge {
    background: transparent;
    box-shadow: inset 0 0 0 1.5px var(--line);
  }
  .smain {
    flex: 1;
    min-width: 0;
  }
  .explain {
    margin: 12px 2px 16px;
  }
  .srow {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .dot {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: var(--bad);
  }
  .small {
    font-size: 0.88rem;
  }
  .grid {
    display: grid;
    grid-template-columns: 22px repeat(9, 1fr);
    gap: 3px;
    max-width: 420px;
  }
  .head {
    font-size: 0.75rem;
    color: var(--muted);
    text-align: center;
    align-self: center;
  }
  .cell {
    aspect-ratio: 1;
    border-radius: 4px;
  }
  .legend {
    display: flex;
    gap: 12px;
    font-size: 0.8rem;
    margin-top: 8px;
    flex-wrap: wrap;
  }
  .legend i {
    display: inline-block;
    width: 10px;
    height: 10px;
    border-radius: 2px;
    margin-right: 4px;
  }
  .cardlayer {
    position: fixed;
    inset: 0;
    background: var(--bg);
    display: flex;
    flex-direction: column;
    padding: calc(var(--safe-top) + 12px) calc(var(--safe-right) + 16px) calc(var(--safe-bottom) + 12px) calc(var(--safe-left) + 16px);
    z-index: 5;
  }
  .grow {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
  }
  .bottom {
    height: 24px;
  }
</style>
