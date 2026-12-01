<script lang="ts">
  import { onMount } from 'svelte';
  import { app } from '../lib/app.svelte';
  import { PlacementRun, type PlacementTask } from '../lib/learn/placement';
  import { createRng } from '../lib/math/rng';
  import Keypad from '../components/Keypad.svelte';
  import AnswerBox from '../components/AnswerBox.svelte';

  let { ondone, oncancel }: { ondone: () => void; oncancel: () => void } = $props();

  const titles: Record<string, string> = {
    tippen: 'Zum Aufwärmen: so schnell wie bequem tippen',
    '1.1': 'Kleines Einmaleins',
    '1.2': 'Großes Einmaleins & Quadrate',
    '1.3': 'Malnehmen im Kopf',
    '1.A': 'Plus & Minus',
    '1.B': 'Kommazahlen',
    '1.C': 'Teilen'
  };

  let run: PlacementRun;
  let current = $state.raw<PlacementTask | null>(null);
  let input = $state('');
  let locked = $state(false);
  let progress = $state(0);
  let saving = $state(false);
  let saveFailed = $state(false);
  let confirmCancel = $state(false);
  let start = 0;

  onMount(() => {
    run = new PlacementRun(createRng(), Date.now());
    next();
  });

  function next() {
    current = run.next(Date.now());
    progress = run.progress;
    input = '';
    if (!current) finish();
    else start = performance.now();
  }

  function submit() {
    if (!current || locked) return;
    locked = true;
    run.answer(input, performance.now() - start);
    setTimeout(() => {
      locked = false;
      next();
    }, 250);
  }

  async function finish() {
    saving = true;
    const now = Date.now();
    try {
      await app.addPlacement(run.result(now), run.attempts(`p${now.toString(36)}`, now));
      ondone();
    } catch (e) {
      console.error(e);
      saveFailed = true;
    }
  }
</script>

<div class="screen">
  <div class="topbar">
    <button class="link" disabled={saving} onclick={() => { if (!saving) confirmCancel = true; }}>Abbrechen</button>
    <span class="muted">Einstufung</span>
    <div class="bar"><div class="fill" style:width="{progress * 100}%"></div></div>
  </div>
  {#if current}
    <div class="area">
      <div class="muted">{titles[current.section]}</div>
      <div class="prompt">{current.task.prompt}</div>
      {#if current.task.note}<div class="muted">{current.task.note}</div>{/if}
    </div>
    <AnswerBox value={input} />
    <div class="gap"></div>
    <Keypad bind:value={input} showMinus={current.task.needsMinus} showFraction={current.task.needsFraction} disabled={locked} onsubmit={submit} />
  {:else if saving}
    <div class="area"><p>{saveFailed ? 'Speichern hat nicht geklappt. Bitte die App neu öffnen.' : 'Wird ausgewertet …'}</p></div>
  {/if}
  {#if confirmCancel}
    <div class="overlay">
      <div class="card">
        <p>Einstufung abbrechen? Die bisherigen Antworten werden nicht gespeichert. Du kannst sie später unter „Fortschritt“ nachholen.</p>
        <button class="btn primary" onclick={oncancel}>Einstufung beenden</button>
        <div class="gap"></div>
        <button class="btn" onclick={() => (confirmCancel = false)}>Weitermachen</button>
      </div>
    </div>
  {/if}
</div>

<style>
  .overlay {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.45);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
    z-index: 10;
  }
  .overlay .card {
    width: 100%;
    max-width: 360px;
  }
  .overlay p {
    margin: 0 0 12px;
  }
  .topbar {
    gap: 12px;
  }
  .bar {
    flex: 1;
    height: 4px;
    background: var(--surface-2);
    border-radius: 2px;
    overflow: hidden;
  }
  .fill {
    height: 100%;
    background: var(--accent);
    opacity: 0.6;
  }
  .area {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
  }
  .prompt {
    font-size: clamp(2.2rem, 11vw, 3.2rem);
    font-weight: 600;
    margin-top: 8px;
    font-variant-numeric: tabular-nums;
  }
  .gap {
    height: 10px;
  }
</style>
