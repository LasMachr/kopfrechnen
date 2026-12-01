<script lang="ts">
  import { onMount } from 'svelte';
  import { app } from '../lib/app.svelte';
  import { CORE, OPTIONAL, chapterById, chapterNumber } from '../lib/chapters';
  import type { Chapter } from '../lib/chapters';
  import { currentSection, learnedLevels } from '../lib/learn/round';
  import { chapterDone, chapterLock, chapterStarted, dayText, needsReview, recommend, historyBefore, sectionStatus, sureShare, todayRounds, upcomingChapter } from '../lib/progress';
  import { daysSinceBackup } from '../lib/store/backup';
  import { levelById } from '../lib/tasks';

  let {
    onchapter,
    onmixed,
    onresume,
    onopen,
    onprogress,
    onmistakes,
    onmistakesround
  }: {
    onchapter: (id: number) => void;
    onmixed: () => void;
    onresume: () => void;
    onopen: (id: number) => void;
    onprogress: () => void;
    onmistakes: () => void;
    onmistakesround: () => void;
  } = $props();

  // Wird beim Zurückkehren in die App neu gesetzt, damit „Heute“ nach Mitternacht stimmt.
  let now = $state(Date.now());
  const d = $derived(app.derived!);
  const today = $derived(todayRounds(app.attempts, now));
  const rec = $derived(recommend(d, now, app.lastChapter, today, historyBefore(app.attempts, now)));
  const upcoming = $derived(upcomingChapter(d));
  // viele Runden am Tag: nur die letzten 4 Schritte zeigen, der Rest als „+N“
  const hiddenSteps = $derived(Math.max(0, rec.plan.length - 4));
  // Die Mischrunde wiederholt nur, was schon in einer Kapitelrunde gelernt wurde.
  const anyLearned = $derived(learnedLevels(d).size > 0);
  const coreDone = $derived(CORE.filter((c) => chapterDone(d, c)).length);
  const resumeLabel = $derived.by(() => {
    const m = app.resumable?.mode;
    return m?.kind === 'chapter' ? (chapterById.get(m.chapter)?.name ?? '') : m?.kind === 'test' ? `Kapiteltest · ${chapterById.get(m.chapter)?.name ?? ''}` : m?.kind === 'mistakes' ? 'Falsche Antworten' : 'Mischrunde';
  });
  const dateText = $derived(new Date(now).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }));

  let backupReminder = $state(false);
  let showOptional = $state(false);

  onMount(() => {
    daysSinceBackup().then((days) => {
      const first = app.attempts.find((a) => a.kind === 'round');
      const usedFor = first ? (Date.now() - first.ts) / 86400000 : 0;
      backupReminder = days === null ? usedFor > 14 : days > 14;
    }).catch(() => {});
    const onVisible = () => {
      if (document.hidden) return;
      now = Date.now();
      // angefangene Runde nur 30 Minuten lang fortsetzbar
      if (app.resumable && now - app.resumable.lastActive >= 30 * 60 * 1000) app.resumable = null;
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  });

  async function update() {
    await app.updateSW?.(true);
  }

  function weiter() {
    if (rec.kind === 'mistakes') onmistakesround();
    else if (rec.kind === 'mixed' || !rec.chapter) onmixed();
    else onchapter(rec.chapter.id);
  }

  const hero = $derived.by(() => {
    if (rec.kind === 'mixed') return { label: 'Wiederholen', title: 'Mischrunde', sub: `${rec.dueTotal} fällig · gemischt aus allen Kapiteln` };
    if (rec.kind === 'mistakes') return { label: 'Wiederholen', title: 'Falsche Antworten', sub: `${rec.mistakes} Aufgaben im Ordner` };
    const c = rec.chapter!;
    if (rec.kind === 'deepen') return { label: 'Vertiefen', title: c.name, sub: 'Schwerere Aufgaben, bis alles sitzt' };
    const cur = currentSection(d, c.id);
    return { label: chapterStarted(d, c) ? 'Weiterlernen' : 'Neues Kapitel', title: c.name, sub: cur && c.sections.length > 1 ? levelById.get(cur)!.name : `Kapitel ${chapterNumber.get(c.id)}` };
  });

  const planDone = $derived(today.length >= 3);

  type State = 'locked' | 'new' | 'started' | 'done' | 'sits';
  function stateOf(c: Chapter): State {
    if (chapterLock(d, c)) return 'locked';
    if (c.sections.every((s) => sectionStatus(d, s) === 'sits')) return 'sits';
    if (chapterDone(d, c)) return 'done';
    return chapterStarted(d, c) ? 'started' : 'new';
  }

  function statusText(c: Chapter, st: State): string {
    if (st === 'locked') {
      const lock = chapterLock(d, c)!;
      return lock.at !== null ? `ab ${new Date(lock.at).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })}` : '';
    }
    if (st === 'sits') return 'Sitzt';
    if (st === 'done') return 'Geübt';
    if (st === 'new') return 'Neu';
    if (c.sections.length === 1) return 'Angefangen';
    const done = c.sections.filter((s) => ['practiced', 'sits'].includes(sectionStatus(d, s))).length;
    return `${done}/${c.sections.length}`;
  }
</script>

<div class="screen">
  <div class="scroll content">
    <header>
      <div>
        <div class="date">{dateText}</div>
        <h1>Kopfrechnen</h1>
      </div>
      <button class="icon" onclick={onprogress} aria-label="Fortschritt & Backup">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 20V12M12 20V5M19 20v-6" /></svg>
      </button>
    </header>

    {#if app.needRefresh}
      <div class="notice">
        <span>Neue Version verfügbar.</span>
        <button class="link" onclick={update}>Aktualisieren</button>
      </div>
    {/if}

    <section class="hero">
      {#if app.resumable}
        <div class="hlabel">Unterbrochen</div>
        <div class="htitle">{resumeLabel}</div>
        <div class="hsub">Die Runde wartet auf dich.</div>
        <button class="hbtn" onclick={onresume}>Fortsetzen</button>
      {:else}
        <div class="hlabel">Als Nächstes · {hero.label}</div>
        <div class="htitle">{hero.title}</div>
        <div class="hsub">{hero.sub}</div>
        <button class="hbtn" onclick={weiter}>Starten · 3 Min.</button>
      {/if}
    </section>

    <div class="today">
      <span class="tlabel">Heute</span>
      <div class="steps">
        {#if hiddenSteps}<span class="step done">+{hiddenSteps}</span>{/if}
        {#each rec.plan.slice(hiddenSteps) as p, j}
          {@const i = j + hiddenSteps}
          <span class="step" class:done={p.done} class:now={!p.done && i === today.length && !app.resumable}>
            {#if p.done}<svg viewBox="0 0 16 16" width="12" height="12"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg>{/if}
            {p.slot === 'learn' ? 'Lernen' : 'Wiederholen'}
          </span>
        {/each}
      </div>
    </div>
    <p class="hint">
      {#if planDone}
        Für heute ist der Plan durch. Mehr geht immer, muss aber nicht.
      {:else if rec.kind === 'deepen' && upcoming}
        „{upcoming.chapter.name}“ öffnet {dayText(upcoming.at)}.
      {:else if rec.plan.some((p) => p.slot === 'review')}
        Lernen und Wiederholen wechseln sich ab.
      {:else}
        Erst lernen. Wiederholen kommt dazu, sobald es etwas zu wiederholen gibt.
      {/if}
    </p>

    {#if anyLearned}
      <div class="tiles">
        <button class="tile" onclick={onmixed}>
          <span class="tname">Mischrunde</span>
          <span class="tval">{rec.dueTotal} fällig</span>
        </button>
        <button class="tile" onclick={onmistakes} disabled={!rec.mistakes}>
          <span class="tname">Fehler</span>
          <span class="tval" class:bad={rec.mistakes > 0}>{rec.mistakes ? `${rec.mistakes} ${rec.mistakes === 1 ? 'falsche Antwort' : 'falsche Antworten'}` : 'keine offen'}</span>
        </button>
      </div>
    {/if}

    {#snippet chapterList(list: Chapter[])}
      <div class="list">
        {#each list as c}
          {@const st = stateOf(c)}
          {@const share = sureShare(d, c.sections)}
          {@const isNext = !app.resumable && rec.chapter?.id === c.id && (rec.kind === 'chapter' || rec.kind === 'deepen')}
          <button class="row {st}" class:next={isNext} onclick={() => onopen(c.id)}>
            <span class="badge">
              {#if st === 'sits' || st === 'done'}
                <svg viewBox="0 0 16 16" width="14" height="14"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg>
              {:else}
                {chapterNumber.get(c.id)}
              {/if}
            </span>
            <span class="rmain">
              <span class="rname">{c.name}</span>
              {#if st !== 'locked' && st !== 'new'}
                <span class="bar"><span class="fill" style:width="{Math.max(4, Math.round(share * 100))}%"></span></span>
              {/if}
            </span>
            {#if c.sections.some((s) => needsReview(d, s))}<span class="dot" title="Etwas wiederholen"></span>{/if}
            {#if st === 'locked'}
              <span class="rstatus lock">
                {statusText(c, st)}
                <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3.5" y="7" width="9" height="6.5" rx="1.5" /><path d="M5.5 7V5a2.5 2.5 0 015 0v2" /></svg>
              </span>
            {:else}
              <span class="rstatus">{statusText(c, st)}</span>
            {/if}
          </button>
        {/each}
      </div>
    {/snippet}

    <div class="shead">
      <h2>Kapitel</h2>
      <span class="count">{coreDone} von {CORE.length} geübt</span>
    </div>
    {@render chapterList(CORE)}

    <button class="shead toggle" onclick={() => (showOptional = !showOptional)} aria-expanded={showOptional}>
      <h2>Vertiefung</h2>
      <span class="count">freiwillig <span class="chev" class:open={showOptional}>›</span></span>
    </button>
    {#if showOptional}
      <p class="hint">Für mehr Tempo und Tiefe. Blockiert die Kapitel oben nicht.</p>
      {@render chapterList(OPTIONAL)}
    {/if}

    <button class="link footer" onclick={onprogress}>Fortschritt & Backup</button>
    {#if backupReminder}
      <button class="reminder" onclick={onprogress}>Dein letztes Backup ist älter als 14 Tage.</button>
    {/if}
    <div class="bottom"></div>
  </div>
</div>

<style>
  .content {
    flex: 1;
    min-height: 0;
  }
  header {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    margin: 4px 0 16px;
  }
  .date {
    color: var(--muted);
    font-size: 0.85rem;
    font-weight: 500;
  }
  header h1 {
    margin: 0;
    font-size: 1.9rem;
    letter-spacing: -0.02em;
  }
  .icon {
    width: 42px;
    height: 42px;
    border-radius: 50%;
    background: var(--surface);
    color: var(--accent);
    display: grid;
    place-items: center;
  }
  .notice {
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: var(--surface);
    border-radius: var(--radius);
    padding: 6px 16px;
    margin-bottom: 12px;
  }

  .hero {
    background: linear-gradient(150deg, var(--accent) 0%, var(--accent-deep) 100%);
    color: var(--accent-text);
    border-radius: 20px;
    padding: 20px 20px 18px;
    box-shadow: 0 10px 28px -14px var(--accent);
  }
  .hlabel {
    font-size: 0.78rem;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    opacity: 0.75;
  }
  .htitle {
    font-size: 1.55rem;
    font-weight: 700;
    letter-spacing: -0.01em;
    margin-top: 6px;
    line-height: 1.2;
  }
  .hsub {
    opacity: 0.85;
    margin-top: 2px;
    font-size: 0.95rem;
  }
  .hbtn {
    margin-top: 16px;
    width: 100%;
    padding: 14px;
    border-radius: 12px;
    background: var(--accent-text);
    color: var(--accent-deep);
    font-weight: 700;
    font-size: 1.05rem;
  }
  .hbtn:active,
  .tile:active,
  .row:active {
    opacity: 0.75;
  }

  .today {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: 20px;
  }
  .tlabel {
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--muted);
  }
  .steps {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }
  .step {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 0.8rem;
    font-weight: 600;
    padding: 4px 10px;
    border-radius: 999px;
    background: var(--surface);
    color: var(--muted);
  }
  .step.done {
    background: var(--ok-bg);
    color: var(--ok);
  }
  .step.now {
    box-shadow: inset 0 0 0 1.5px var(--accent);
    color: var(--accent);
  }
  .hint {
    color: var(--muted);
    font-size: 0.85rem;
    margin: 8px 2px 0;
  }

  .tiles {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
    margin-top: 18px;
  }
  .tile {
    background: var(--surface);
    border-radius: var(--radius);
    padding: 14px;
    text-align: left;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .tile:disabled {
    opacity: 0.6;
    cursor: default;
  }
  .tname {
    font-weight: 600;
    font-size: 0.95rem;
  }
  .tval {
    color: var(--muted);
    font-size: 0.85rem;
  }
  .tval.bad {
    color: var(--bad);
  }

  .shead {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    margin: 26px 0 8px;
    width: 100%;
    padding: 0 2px;
    text-align: left;
  }
  .shead h2 {
    margin: 0;
    font-size: 1.1rem;
  }
  .count {
    color: var(--muted);
    font-size: 0.85rem;
  }
  .chev {
    display: inline-block;
    margin-left: 4px;
    transition: transform 0.15s;
  }
  .chev.open {
    transform: rotate(90deg);
  }

  .list {
    background: var(--surface);
    border-radius: var(--radius);
    overflow: hidden;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 12px 14px;
    text-align: left;
    border-top: 1px solid var(--line);
    position: relative;
  }
  .row:first-child {
    border-top: none;
  }
  .row.next::before {
    content: '';
    position: absolute;
    left: 0;
    top: 8px;
    bottom: 8px;
    width: 3px;
    border-radius: 0 3px 3px 0;
    background: var(--accent);
  }
  .badge {
    flex: none;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    font-size: 0.85rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    background: var(--surface-2);
    color: var(--muted);
  }
  .row.next .badge,
  .row.started .badge {
    background: var(--accent);
    color: var(--accent-text);
  }
  .row.done .badge {
    background: var(--ok-bg);
    color: var(--ok);
  }
  .row.sits .badge {
    background: var(--ok);
    color: var(--surface);
  }
  .rmain {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .rname {
    font-weight: 600;
  }
  .row.locked .badge {
    background: transparent;
    box-shadow: inset 0 0 0 1.5px var(--line);
  }
  .rstatus.lock {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    opacity: 0.8;
  }
  .row.locked .rname {
    color: var(--muted);
    font-weight: 500;
  }
  .bar {
    height: 4px;
    border-radius: 2px;
    background: var(--box0);
    overflow: hidden;
  }
  .fill {
    display: block;
    height: 100%;
    background: var(--box5);
    border-radius: 2px;
  }
  .rstatus {
    flex: none;
    color: var(--muted);
    font-size: 0.82rem;
  }
  .row.done .rstatus,
  .row.sits .rstatus {
    color: var(--ok);
    font-weight: 600;
  }
  .dot {
    flex: none;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--bad);
  }
  .footer {
    display: block;
    margin: 20px auto 0;
  }
  .reminder {
    display: block;
    margin: 4px auto 0;
    color: var(--muted);
    font-size: 0.9rem;
    text-decoration: underline;
  }
  .bottom {
    height: 24px;
  }
  .shead.toggle {
    min-height: 44px;
    align-items: center;
    margin-top: 16px;
  }
</style>
