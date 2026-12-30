<script lang="ts">
  import Modal from '../Modal.svelte'
  import * as backend from '../../lib/backend'
  import type { PeoplePreview } from '../../lib/backend'
  import { t, type MessageKey } from '../../lib/i18n'
  import type { DerivedColumnOut } from '../../lib/ops'

  // "Parse people field": preview the transform on a text column, then add the parsed column
  // (session only; the source files are never changed).
  let {
    table,
    column,
    onclose,
    onadded,
  }: {
    table: string
    column: string
    onclose: () => void
    onadded: (column: DerivedColumnOut, name: string) => void
  } = $props()

  let preview = $state.raw<PeoplePreview | null>(null)
  let error = $state<string | null>(null)
  let adding = $state(false)

  $effect(() => {
    const [t, c] = [table, column]
    void backend.peoplePreview(t, c, 50).then((result) => {
      if (result.ok) preview = result.value
      else error = result.error
    })
  })

  const OUTCOME: Record<string, MessageKey> = {
    names: 'tables.people.parsed',
    unparsed: 'tables.people.unparsed',
    empty: 'tables.people.empty',
  }

  async function add() {
    if (!preview) return
    adding = true
    error = null
    const result = await backend.addPeopleColumn(table, column)
    adding = false
    if (result.ok) onadded(result.value, preview.newColumn)
    else error = result.error
  }
</script>

<Modal title={t('tables.people.title', { table, column })} width={720} {onclose}>
  <p class="intro muted">
    {t('tables.people.introBefore')}<code>[{"{"}'firstName': 'Ada', 'lastName': 'Lovelace'{"}"}]</code>{t('tables.people.introAfter')}
    <code>Ada Lovelace</code>{t('tables.people.introJoin')}<code>; </code>{t('tables.people.introKeep')}
  </p>
  {#if error}
    <p class="error" role="alert">{error}</p>
  {/if}
  {#if preview}
    <p class="counts">
      <strong>{preview.rows.toLocaleString()}</strong> {t('tables.people.rowsLabel')}
      <span class="ok">{t('tables.people.parsedCount', { count: preview.names.toLocaleString() })}</span> ·
      <span class:warn={preview.unparsed > 0}>{t('tables.people.keptCount', { count: preview.unparsed.toLocaleString() })}</span> ·
      <span class="muted">{t('tables.people.emptyCount', { count: preview.empty.toLocaleString() })}</span>
    </p>
    <div class="table-scroll">
      <table>
        <thead>
          <tr><th>{column}</th><th>{preview.newColumn}</th></tr>
        </thead>
        <tbody>
          {#each preview.samples as s, i (i)}
            <tr class={s.outcome}>
              <td class="raw" title={s.raw ?? ''}>{s.raw ?? ''}</td>
              <td title={OUTCOME[s.outcome] ? t(OUTCOME[s.outcome]) : s.outcome}>{s.parsed ?? ''}</td>
            </tr>
          {:else}
            <tr><td colspan="2" class="muted">{t('tables.people.noValues')}</td></tr>
          {/each}
        </tbody>
      </table>
    </div>
    <p class="note muted">
      {t('tables.people.noteBefore')}<strong>{preview.newColumn}</strong>{t('tables.people.noteAfter')}
    </p>
  {:else if !error}
    <p class="muted">{t('tables.people.parsing')}</p>
  {/if}
  {#snippet footer()}
    <button onclick={onclose}>{t('tables.people.cancel')}</button>
    <button class="primary" onclick={add} disabled={!preview || adding || preview.names === 0}>
      {adding ? t('tables.people.adding') : t('tables.people.add', { name: preview?.newColumn ?? t('tables.people.defaultName', { column }) })}
    </button>
  {/snippet}
</Modal>

<style>
  .intro {
    margin: 0 0 8px;
    font-size: 12px;
  }

  .counts {
    margin: 6px 0;
  }

  .ok {
    color: var(--color-brand);
  }

  .warn {
    color: var(--color-accent-dark);
  }

  .error {
    color: var(--color-danger);
  }

  .table-scroll {
    max-height: 320px;
    overflow: auto;
    border: 1px solid var(--color-border);
  }

  table {
    width: 100%;
    border-collapse: collapse;
    table-layout: fixed;
    font-size: 12px;
  }

  th,
  td {
    padding: 3px 8px;
    border-bottom: 1px solid var(--color-border);
    overflow: hidden;
    text-align: left;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  th {
    position: sticky;
    top: 0;
    background: var(--color-chrome);
  }

  .raw {
    font-family: var(--font-mono);
    font-size: 11px;
    color: var(--color-text-muted);
  }

  tr.unparsed td:last-child {
    color: var(--color-accent-dark);
    font-style: italic;
  }

  .note {
    margin: 8px 0 0;
    font-size: 12px;
  }
</style>
