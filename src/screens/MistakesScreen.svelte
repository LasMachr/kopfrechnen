<script lang="ts">
  import { app } from '../lib/app.svelte';
  import { chapterNumber, chapterOfLevel } from '../lib/chapters';
  import { MISTAKE_FIXES } from '../lib/learn/derive';
  import { mistakeKeys } from '../lib/learn/round';
  import { itemByKey, levelOfItem } from '../lib/tasks';

  let { onback, onstart }: { onback: () => void; onstart: () => void } = $props();

  const d = $derived(app.derived!);
  const keys = $derived(mistakeKeys(d).reverse()); // neueste zuerst
  const dateText = (ts: number) => new Date(ts).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' });
  const show = (s: string) => s.replace('-', '−');
</script>

<div class="screen">
  <div class="topbar">
    <button class="link" onclick={onback}>‹ Zurück</button>
  </div>
  <h1>Falsche Antworten</h1>
  <div class="scroll content">
    {#if keys.length}
      <p class="muted small">Hier landet jede Aufgabe, die du falsch beantwortet hast. Sie bleibt, bis du sie {MISTAKE_FIXES}-mal richtig gelöst hast. Rechenwege kommen in der Fehler-Runde mit neuen Zahlen.</p>
      <button class="btn primary big" onclick={onstart}>Fehler üben · {keys.length} {keys.length === 1 ? 'Aufgabe' : 'Aufgaben'}</button>
      <div class="list">
        {#each keys as key}
          {@const st = d.items.get(key)!}
          {@const m = st.mistake!}
          {@const c = chapterOfLevel.get(levelOfItem.get(key)!.id)!}
          <div class="row">
            <div class="top">
              <b>{itemByKey.get(key)!.label}</b>
              <span class="muted small">{chapterNumber.get(c.id)} · {c.name}</span>
            </div>
            <div class="small">{m.prompt}</div>
            <div class="small">
              <span class="bad">deine Antwort {m.answer ? show(m.answer) : '–'}</span> · <span class="ok">richtig {m.solution}</span>
            </div>
            <div class="muted small">{dateText(m.ts)}{m.fixes ? ` · schon ${m.fixes}-mal richtig` : ''}</div>
          </div>
        {/each}
      </div>
    {:else}
      <p>Der Ordner ist leer. Alles, was du falsch machst, landet hier, bis es sitzt.</p>
    {/if}
    <div class="bottom"></div>
  </div>
</div>

<style>
  .content {
    flex: 1;
    min-height: 0;
  }
  .list {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: 16px;
  }
  .row {
    background: var(--surface);
    border-radius: 12px;
    padding: 10px 14px;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .top {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    align-items: baseline;
  }
  .bad {
    color: var(--bad);
  }
  .ok {
    color: var(--ok, var(--accent));
  }
  .bottom {
    height: 24px;
  }
</style>
