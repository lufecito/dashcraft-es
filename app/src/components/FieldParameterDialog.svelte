<script lang="ts">
  import Modal from './Modal.svelte'
  import { t } from '../lib/i18n'
  import type { FieldParameterFieldParam, FieldParameterOut } from '../lib/ops.gen'
  import {
    addField,
    draftOf,
    draftProblem,
    fieldKey,
    fieldOptions,
    fieldParams,
    filterOptions,
    moveField,
    removeField,
    renameField,
    type FieldOption,
    type FieldParameterDraft,
    type FieldSource,
  } from '../lib/fieldParameters'

  // Modeling → New parameter → Fields (M11.2), as Power BI Desktop's Parameters dialog: a name,
  // the model's measures and columns to add, and the parameter's fields in order with their
  // display names. OK creates the field parameter (`model.fieldParameter.create`) or redefines an
  // existing one (`model.fieldParameter.update`) as one undo step.
  let {
    info,
    tables,
    apply,
    onclose,
  }: {
    /** `model.fieldParameter.get` of the parameter to edit, or `null` for a new one. */
    info: FieldParameterOut | null
    /** The model's tables (the fields to offer, the names taken). */
    tables: FieldSource[]
    /** Applies the definition; resolves an error message, or `null` once it is done. */
    apply: (name: string, fields: FieldParameterFieldParam[]) => Promise<string | null>
    onclose: () => void
  } = $props()

  const editing = $derived(info !== null)
  const taken = $derived(tables.map((t) => t.name))
  // svelte-ignore state_referenced_locally
  let draft = $state.raw<FieldParameterDraft>(draftOf(info, tables.map((t) => t.name)))
  let query = $state('')
  let picked = $state<string[]>([])
  let error = $state<string | null>(null)
  let busy = $state(false)
  let announce = $state('')

  const options = $derived(fieldOptions(tables, info?.name ?? null))
  const shown = $derived(filterOptions(options, query))
  const listed = $derived(new Set(draft.fields.map((f) => fieldKey(f).toLowerCase())))
  const byTable = $derived(
    shown.reduce<Map<string, FieldOption[]>>((m, o) => {
      m.set(o.table, [...(m.get(o.table) ?? []), o])
      return m
    }, new Map()),
  )

  function edit(next: FieldParameterDraft) {
    draft = next
    error = null
  }

  function add() {
    let next = draft
    for (const key of picked) {
      const option = options.find((o) => fieldKey(o) === key)
      if (option) next = addField(next, option)
    }
    edit(next)
    if (next !== draft) announce = t('advanced.fp.announceFields', { count: next.fields.length })
    picked = []
  }

  function move(index: number, delta: -1 | 1) {
    const next = moveField(draft, index, delta)
    if (next === draft) return
    edit(next)
    const f = next.fields[index + delta]
    if (f)
      announce = t('advanced.fp.announceMoved', {
        name: f.displayName,
        position: index + delta + 1,
        total: next.fields.length,
      })
    // Keep the focus on the moved row's button so it can be moved again.
    queueMicrotask(() => document.getElementById(`fp-${delta < 0 ? 'up' : 'down'}-${index + delta}`)?.focus())
  }

  function remove(index: number) {
    const f = draft.fields[index]
    edit(removeField(draft, index))
    if (f) announce = t('advanced.fp.announceRemoved', { name: f.displayName })
    queueMicrotask(() => document.getElementById(`fp-name-${Math.min(index, draft.fields.length - 1)}`)?.focus())
  }

  function rowKeydown(event: KeyboardEvent, index: number) {
    if (!event.altKey) return
    if (event.key === 'ArrowUp') move(index, -1)
    else if (event.key === 'ArrowDown') move(index, 1)
    else return
    event.preventDefault()
  }

  async function submit() {
    if (busy) return
    const problem = draftProblem(draft, taken, editing)
    if (problem) {
      error = problem
      return
    }
    busy = true
    error = null
    const failed = await apply(draft.name.trim(), fieldParams(draft))
    busy = false
    if (failed) error = failed
    else onclose()
  }
</script>

<Modal title={t('advanced.fp.title')} width={760} {onclose}>
  <div class="content">
    <p class="muted">{t('advanced.fp.intro')}</p>
    <div class="row">
      <label for="fp-name">{t('advanced.fp.name')}</label>
      <input
        id="fp-name"
        value={draft.name}
        readonly={editing}
        title={editing ? t('advanced.fp.renameTable') : undefined}
        oninput={(e) => edit({ ...draft, name: e.currentTarget.value })}
      />
    </div>
    <div class="lists">
      <div class="list">
        <label for="fp-fields">{t('advanced.fp.fields')}</label>
        <input id="fp-search" aria-label={t('advanced.fp.searchFields')} placeholder={t('advanced.fp.search')} bind:value={query} />
        <select id="fp-fields" multiple size="14" bind:value={picked} ondblclick={add} onkeydown={(e) => e.key === 'Enter' && (e.preventDefault(), add())}>
          {#each [...byTable] as [table, list] (table)}
            <optgroup label={table}>
              {#each list as o (fieldKey(o))}
                <option value={fieldKey(o)} disabled={listed.has(fieldKey(o).toLowerCase())} title={`${fieldKey(o)} (${o.kind === 'measure' ? t('advanced.fp.kind.measure') : t('advanced.fp.kind.column')})`}>
                  {o.kind === 'measure' ? 'Σ ' : ''}{o.field}
                </option>
              {/each}
            </optgroup>
          {/each}
        </select>
        <button class="secondary" onclick={add} disabled={picked.length === 0} title={t('advanced.fp.addTitle')}>{t('advanced.fp.add')}</button>
      </div>
      <div class="list">
        <span id="fp-selected-label">{t('advanced.fp.selectedLabel')}</span>
        {#if draft.fields.length === 0}
          <p class="note">{t('advanced.fp.noFields')}</p>
        {:else}
          <ol class="selected" aria-labelledby="fp-selected-label">
            {#each draft.fields as f, i (fieldKey(f))}
              <li>
                <input
                  id={`fp-name-${i}`}
                  aria-label={t('advanced.fp.displayNameOf', { field: fieldKey(f) })}
                  title={fieldKey(f)}
                  value={f.displayName}
                  oninput={(e) => edit(renameField(draft, i, e.currentTarget.value))}
                  onkeydown={(e) => rowKeydown(e, i)}
                />
                <button id={`fp-up-${i}`} class="icon" aria-label={t('advanced.fp.moveUpLabel', { name: f.displayName })} title={t('advanced.fp.moveUpTitle')} disabled={i === 0} onclick={() => move(i, -1)} onkeydown={(e) => rowKeydown(e, i)}>▲</button>
                <button id={`fp-down-${i}`} class="icon" aria-label={t('advanced.fp.moveDownLabel', { name: f.displayName })} title={t('advanced.fp.moveDownTitle')} disabled={i === draft.fields.length - 1} onclick={() => move(i, 1)} onkeydown={(e) => rowKeydown(e, i)}>▼</button>
                <button class="icon" aria-label={t('advanced.fp.removeLabel', { name: f.displayName })} title={t('advanced.fp.removeTitle')} onclick={() => remove(i)}>✕</button>
              </li>
            {/each}
          </ol>
        {/if}
      </div>
    </div>
    <p class="muted">{t('advanced.fp.note')}</p>
    <p class="sr-only" aria-live="polite">{announce}</p>
    {#if error}<p class="error" role="alert">{error}</p>{/if}
  </div>
  {#snippet footer()}
    <button class="primary" onclick={() => void submit()} aria-disabled={busy}>{busy ? t('system.action.applying') : editing ? t('system.action.ok') : t('system.action.create')}</button>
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

  .row {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .row > label {
    min-width: 80px;
  }

  input {
    height: 26px;
    padding: 0 6px;
    border: 1px solid var(--color-border-strong);
    border-bottom-color: var(--color-border-accessible);
    border-radius: 2px;
    background: var(--color-pane);
    color: var(--color-text);
    font: inherit;
  }

  input[readonly] {
    color: var(--color-text-muted);
  }

  #fp-name {
    width: 260px;
  }

  .lists {
    display: grid;
    grid-template-columns: 1fr 1.3fr;
    gap: 16px;
  }

  .list {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }

  .list select {
    width: 100%;
    border: 1px solid var(--color-border-strong);
    background: var(--color-pane);
    color: var(--color-text);
    font: inherit;
  }

  .list > button {
    align-self: flex-start;
  }

  .selected {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin: 0;
    padding: 0;
    list-style: none;
    max-height: 300px;
    overflow: auto;
  }

  .selected li {
    display: flex;
    align-items: center;
    gap: 4px;
  }

  .selected input {
    flex: 1;
    min-width: 0;
  }

  button.secondary,
  button.icon {
    height: 26px;
    padding: 0 12px;
    border: 1px solid var(--color-border-strong);
    border-radius: 2px;
    background: var(--color-pane);
    color: var(--color-text);
    cursor: pointer;
  }

  button.icon {
    width: 28px;
    padding: 0;
  }

  button.secondary:disabled,
  button.icon:disabled {
    opacity: 0.5;
    cursor: default;
  }

  input:focus-visible,
  select:focus-visible,
  button:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: -2px;
  }

  .muted,
  .note {
    margin: 0;
    color: var(--color-text-muted);
  }

  .error {
    margin: 0;
    color: var(--color-danger);
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
</style>
