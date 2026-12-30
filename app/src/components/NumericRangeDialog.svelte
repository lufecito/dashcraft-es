<script lang="ts">
  import { onMount } from 'svelte'
  import Modal from './Modal.svelte'
  import { t } from '../lib/i18n'
  import type { CreateWhatIfParams } from '../lib/ops.gen'
  import { DATA_TYPES, checkDraft, countNote, newDraft, type WhatIfDraft } from '../lib/whatIf'

  // Modeling → New parameter → Numeric range (M11.3), as Power BI Desktop's Parameters dialog for
  // a what-if parameter: name, data type, minimum, maximum, increment, default and "Add slicer to
  // this page". Create adds the table, its `<Name> Value` measure and the slider in one undo step
  // (`model.whatIf.create`).
  let {
    tables,
    measures,
    page,
    apply,
    onclose,
  }: {
    /** The model's table names (taken names). */
    tables: string[]
    /** The model's measure names (`<Name> Value` must be free). */
    measures: string[]
    /** The display name of the report page shown, to add the slider to (`null` outside the Report view). */
    page: string | null
    /** Creates the parameter; resolves an error message, or `null` once it is done. */
    apply: (params: Omit<CreateWhatIfParams, 'docId'>) => Promise<string | null>
    onclose: () => void
  } = $props()

  // svelte-ignore state_referenced_locally
  let draft = $state<WhatIfDraft>({ ...newDraft(tables, measures), addSlicer: page !== null })
  let error = $state<string | null>(null)
  let busy = $state(false)

  const checked = $derived(checkDraft(draft, tables, measures))
  const note = $derived('count' in checked ? countNote(checked.count) : null)
  const summary = $derived('count' in checked ? t('advanced.whatIf.summary', { count: checked.count.toLocaleString('es') }) : '')

  async function submit() {
    if (busy) return
    const result = checkDraft(draft, tables, measures)
    if ('problem' in result) {
      error = result.problem
      return
    }
    busy = true
    error = null
    const failed = await apply(result.params)
    busy = false
    if (failed) error = failed
    else onclose()
  }

  // As in Desktop, the dialog opens with the name selected.
  onMount(() => {
    const name = document.getElementById('wi-name') as HTMLInputElement | null
    name?.focus()
    name?.select()
  })

  function keydown(event: KeyboardEvent) {
    if (event.key === 'Enter' && (event.target as HTMLElement).tagName === 'INPUT' && (event.target as HTMLInputElement).type !== 'checkbox') {
      event.preventDefault()
      void submit()
    }
  }
</script>

<Modal title={t('advanced.whatIf.title')} width={460} {onclose}>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="content" onkeydown={keydown}>
    <p class="muted">{t('advanced.whatIf.introBefore')}<code>[{draft.name.trim() || 'Parameter'} Value]</code>.</p>
    <div class="grid">
      <label for="wi-name">{t('advanced.whatIf.name')}</label>
      <input id="wi-name" bind:value={draft.name} oninput={() => (error = null)} />
      <label for="wi-type">{t('advanced.whatIf.dataType')}</label>
      <select id="wi-type" bind:value={draft.dataType} onchange={() => (error = null)}>
        {#each DATA_TYPES as t (t.value)}
          <option value={t.value}>{t.label}</option>
        {/each}
      </select>
      <label for="wi-min">{t('advanced.whatIf.minimum')}</label>
      <input id="wi-min" inputmode="decimal" bind:value={draft.minimum} oninput={() => (error = null)} />
      <label for="wi-max">{t('advanced.whatIf.maximum')}</label>
      <input id="wi-max" inputmode="decimal" bind:value={draft.maximum} oninput={() => (error = null)} />
      <label for="wi-inc">{t('advanced.whatIf.increment')}</label>
      <input id="wi-inc" inputmode="decimal" bind:value={draft.increment} oninput={() => (error = null)} aria-describedby="wi-count" />
      <label for="wi-default">{t('advanced.whatIf.default')}</label>
      <input id="wi-default" inputmode="decimal" bind:value={draft.default} oninput={() => (error = null)} placeholder={t('advanced.whatIf.none')} aria-describedby="wi-default-help" />
    </div>
    <p id="wi-default-help" class="muted">{t('advanced.whatIf.defaultHelp')}</p>
    <label class="check" title={page !== null ? t('advanced.whatIf.sliderOnPage', { page }) : t('advanced.whatIf.openPage')}>
      <input type="checkbox" bind:checked={draft.addSlicer} disabled={page === null} />
      {t('advanced.whatIf.addSlicer')}
    </label>
    <p id="wi-count" class="muted" aria-live="polite">{summary}{note ? ` — ${note}` : ''}</p>
    {#if error}<p class="error" role="alert">{error}</p>{/if}
  </div>
  {#snippet footer()}
    <button class="primary" onclick={() => void submit()} aria-disabled={busy}>{busy ? t('system.action.creating') : t('system.action.create')}</button>
    <button onclick={onclose}>{t('system.action.cancel')}</button>
  {/snippet}
</Modal>

<style>
  .content {
    display: flex;
    flex-direction: column;
    gap: 10px;
    font-size: 13px;
  }

  .grid {
    display: grid;
    grid-template-columns: 110px 1fr;
    align-items: center;
    gap: 8px 10px;
  }

  input:not([type='checkbox']),
  select {
    height: 26px;
    padding: 0 6px;
    border: 1px solid var(--color-border-strong);
    border-bottom-color: var(--color-border-accessible);
    border-radius: 2px;
    background: var(--color-pane);
    color: var(--color-text);
    font: inherit;
  }

  .check {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  input:focus-visible,
  select:focus-visible,
  button:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: -2px;
  }

  code {
    font-family: var(--font-mono, monospace);
  }

  .muted {
    margin: 0;
    color: var(--color-text-muted);
  }

  .error {
    margin: 0;
    color: var(--color-danger);
  }
</style>
