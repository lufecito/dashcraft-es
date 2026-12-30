<script lang="ts">
  import { untrack } from 'svelte'
  import Icon from './Icon.svelte'
  import Modal from './Modal.svelte'
  import { keepRadio } from '../lib/focus'
  import { ops, type CultureEditOut, type CultureOut, type ModelCulturesOut, type TranslatableObjectOut } from '../lib/ops'
  import {
    captionCount,
    cultureNameError,
    objectLabel,
    propertiesOf,
    translatedValue,
    translationIndex,
    translationKey,
    translationParams,
    visibleObjects,
    type TranslationProperty,
  } from '../lib/translations'
  import { t } from '../lib/i18n'

  // Modeling → Translations (M11.7): a DashCraft addition, as Power BI Desktop has no translation
  // editor (Tabular Editor and Translations Builder have one). The model's cultures on the left
  // (Add a language tag such as pt-PT, Delete), and a grid of the translatable objects (the
  // model, tables, columns, measures, hierarchies, levels) with the selected culture's caption,
  // description and display folder. Each cell applies when it changes (Enter or leaving it)
  // through `model.translation.set` as one undo step; Esc in a changed cell restores it. View as
  // a culture shows its captions in the Data pane and the visuals.
  let {
    docId,
    data,
    onclose,
    onchanged,
  }: {
    docId: string
    data: ModelCulturesOut
    onclose: () => void
    /** A culture or translation edit applied (one undo step): show `message` and reload the views. */
    onchanged: (result: CultureEditOut, message: string) => void
  } = $props()

  /** Rows shown at most; the search narrows larger models. */
  const MAX_ROWS = 400
  const PROPERTIES: readonly TranslationProperty[] = ['caption', 'description', 'displayFolder']
  const PROP_LABEL: Record<TranslationProperty, string> = {
    caption: t('advanced.translations.prop.caption'),
    description: t('advanced.translations.prop.description'),
    displayFolder: t('advanced.translations.prop.displayFolder'),
  }
  const KIND_LABEL: Record<TranslatableObjectOut['kind'], string> = {
    model: t('advanced.translations.kind.model'),
    table: t('advanced.translations.kind.table'),
    column: t('advanced.translations.kind.column'),
    measure: t('advanced.translations.kind.measure'),
    hierarchy: t('advanced.translations.kind.hierarchy'),
    level: t('advanced.translations.kind.level'),
  }
  const propLabel = (p: TranslationProperty) => PROP_LABEL[p]
  const kindLabel = (k: TranslatableObjectOut['kind']) => KIND_LABEL[k]
  const objLabel = (o: TranslatableObjectOut) => (o.kind === 'model' ? KIND_LABEL.model : objectLabel(o))
  function cultureProblem(name: string): string | null {
    const error = cultureNameError(name, cultures)
    if (!error) return null
    if (error.startsWith('Enter a culture')) return t('advanced.translations.enterCulture')
    if (error.startsWith("'")) return t('advanced.translations.invalidCulture', { name: name.trim() })
    return t('advanced.translations.cultureExists', { name: name.trim() })
  }

  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

  /** The cultures as the last edits left them (the `data` prop catches up after the views reload). */
  let cultures = $state<CultureOut[]>(untrack(() => data.cultures.map((c) => ({ ...c }))))
  let selected = $state<string | null>(untrack(() => data.cultures[0]?.name ?? null))
  let newName = $state('')
  let query = $state('')
  let untranslatedOnly = $state(false)
  let showHidden = $state(false)
  let confirmDelete = $state(false)
  let busy = $state(false)
  let error = $state<string | null>(null)
  let done = $state('')
  let addButton = $state<HTMLButtonElement | null>(null)

  const culture = $derived(cultures.find((c) => same(c.name, selected ?? '')) ?? null)
  const translations = $derived(translationIndex(culture?.translations))
  const nameProblem = $derived(newName.trim() === '' ? null : cultureProblem(newName))
  const rows = $derived(visibleObjects(data.objects, translations, query, untranslatedOnly, showHidden))
  const hiddenCount = $derived(data.objects.filter((o) => o.hidden).length)

  /** A culture radio changed: while an edit applies, the culture it started on stays selected. */
  function pick(input: HTMLInputElement, name: string) {
    if (busy) keepRadio(input, culture?.name ?? null)
    else select(name)
  }

  function select(name: string) {
    selected = name
    confirmDelete = false
    error = null
  }

  /** Runs one culture edit; on success the dialog shows the culture it returns. */
  async function edit(run: () => ReturnType<typeof ops.modelTranslationSet>, message: (out: CultureEditOut) => string): Promise<CultureEditOut | null> {
    if (busy) return null
    busy = true
    error = null
    done = ''
    const result = await run()
    busy = false
    if (!result.ok) {
      error = result.error
      return null
    }
    const out = result.value
    const updated = out.culture
    if (updated) cultures = cultures.some((c) => same(c.name, updated.name)) ? cultures.map((c) => (same(c.name, updated.name) ? updated : c)) : [...cultures, updated]
    done = out.changed ? message(out) : t('advanced.translations.nothingChanged')
    if (out.changed) onchanged(out, done)
    return out
  }

  async function add() {
    const name = newName.trim()
    const problem = cultureProblem(name)
    if (problem) {
      error = problem
      return
    }
    const out = await edit(() => ops.modelCultureCreate({ docId, name }), (o) => t('advanced.translations.newCultureToast', { name: o.culture?.name ?? name }))
    if (out?.culture) {
      selected = out.culture.name
      newName = ''
    }
  }

  async function remove() {
    if (!culture) return
    const name = culture.name
    const out = await edit(() => ops.modelCultureDelete({ docId, culture: name }), () => t('advanced.translations.deletedToast', { name }))
    if (!out) return
    cultures = cultures.filter((c) => !same(c.name, name))
    confirmDelete = false
    selected = cultures[0]?.name ?? null
    queueMicrotask(() => addButton?.focus())
  }

  async function setValue(input: HTMLInputElement, o: TranslatableObjectOut, property: TranslationProperty) {
    if (!culture) return
    const before = translatedValue(translations, o, property)
    const text = input.value
    if (text.trim() === before.trim()) return
    const name = culture.name
    const what = t('advanced.translations.what', { property: propLabel(property).toLowerCase(), object: objLabel(o) })
    const out = await edit(
      () => ops.modelTranslationSet(translationParams(docId, name, o, property, text)),
      () =>
        text.trim() === ''
          ? t('advanced.translations.cleared', { culture: name, what })
          : t('advanced.translations.translated', { what, culture: name }),
    )
    if (!out) input.value = before
  }

  function cellKeydown(event: KeyboardEvent, o: TranslatableObjectOut, property: TranslationProperty) {
    const input = event.currentTarget as HTMLInputElement
    if (event.key === 'Enter') {
      event.preventDefault()
      void setValue(input, o, property)
    } else if (event.key === 'Escape') {
      const before = translatedValue(translations, o, property)
      if (input.value !== before) {
        event.stopPropagation()
        input.value = before
      }
    }
  }

  function addKeydown(event: KeyboardEvent) {
    if (event.key === 'Enter') {
      event.preventDefault()
      void add()
    }
  }
</script>

<Modal title={t('advanced.translations.title')} width={1000} {onclose}>
  <p class="muted intro">
    {t('advanced.translations.intro')}
  </p>
  <div class="columns" aria-busy={busy}>
    <section class="pane" aria-labelledby="cultures-heading">
      <h3 id="cultures-heading">{t('advanced.translations.cultures')}</h3>
      {#if data.defaultCulture}<p class="muted small">{t('advanced.translations.modelCulture', { name: data.defaultCulture })}</p>{/if}
      {#if cultures.length === 0}
        <p class="muted small empty">{t('advanced.translations.empty')}</p>
      {:else}
        <div class="list" role="radiogroup" aria-labelledby="cultures-heading">
          {#each cultures as c (c.name)}
            <label class="item" class:selected={culture?.name === c.name}>
              <input type="radio" name="culture" value={c.name} checked={culture?.name === c.name} onchange={(e) => pick(e.currentTarget, c.name)} />
              <span class="name">{c.name}</span>
              <span class="muted small" title={t('advanced.translations.captionedTitle')}>{captionCount(c, data.objects)} / {data.objects.length}</span>
            </label>
          {/each}
        </div>
      {/if}
      <label for="culture-new">{t('advanced.translations.newCulture')}</label>
      <div class="actions">
        <input
          id="culture-new"
          type="text"
          bind:value={newName}
          onkeydown={addKeydown}
          placeholder="pt-PT"
          aria-invalid={nameProblem !== null}
          aria-describedby={nameProblem ? 'culture-new-error' : undefined}
          spellcheck="false"
          autocomplete="off"
        />
        <button bind:this={addButton} onclick={() => void add()} disabled={newName.trim() === '' || nameProblem !== null} title={t('advanced.translations.addTitle')}>
          <Icon name="add" size={14} /> {t('advanced.translations.add')}
        </button>
      </div>
      {#if nameProblem}<p id="culture-new-error" class="error small">{nameProblem}</p>{/if}
      <button onclick={() => (confirmDelete = true)} disabled={!culture} title={culture ? t('advanced.translations.deleteTitle', { name: culture.name }) : t('advanced.translations.selectFirst')}>{t('advanced.translations.delete')}</button>
      {#if confirmDelete && culture}
        <div class="confirm" role="group" aria-label={t('advanced.functionDialog.confirmDelete')}>
          <p class="small">{t('advanced.translations.deleteQuestion', { name: culture.name, count: culture.translations.length })}</p>
          <button class="danger" onclick={() => void remove()}>{t('advanced.translations.deleteButton')}</button>
          <button onclick={() => (confirmDelete = false)}>{t('system.action.keepIt')}</button>
        </div>
      {/if}
      {#if culture?.linguisticMetadata}
        <p class="muted small">{t('advanced.translations.linguisticMetadata')}</p>
      {/if}
    </section>

    <section class="pane detail" aria-label={t('advanced.translations.detail')}>
      {#if !culture}
        <p class="muted small empty">{t('advanced.translations.emptyDetail')}</p>
      {:else}
        <div class="filters">
          <input type="search" bind:value={query} placeholder={t('advanced.translations.search')} aria-label={t('advanced.translations.search')} />
          <label class="check"><input type="checkbox" bind:checked={untranslatedOnly} /> {t('advanced.translations.withoutCaption')}</label>
          {#if hiddenCount > 0}
            <label class="check"><input type="checkbox" bind:checked={showHidden} /> {t('advanced.translations.showHidden', { count: hiddenCount })}</label>
          {/if}
        </div>
        <div class="grid-scroll">
          <table class="grid" aria-label={t('advanced.translations.tableLabel', { name: culture.name })} aria-rowcount={rows.length + 1}>
            <thead>
              <tr>
                <th scope="col">{t('advanced.translations.object')}</th>
                {#each PROPERTIES as p (p)}<th scope="col">{propLabel(p)} ({culture.name})</th>{/each}
              </tr>
            </thead>
            <tbody>
              {#each rows.slice(0, MAX_ROWS) as o (translationKey(o))}
                {@const label = objectLabel(o)}
                {@const props = propertiesOf(o)}
                <tr class:hidden-item={o.hidden}>
                  <th scope="row" class="object" class:member={o.kind !== 'model' && o.kind !== 'table'} title={`${kindLabel(o.kind)} ${label}${o.hidden ? t('advanced.translations.hidden') : ''}`}>
                    <span class="kind muted small">{kindLabel(o.kind)}</span>
                    <span class="name">{o.kind === 'model' || o.kind === 'table' ? o.name : o.kind === 'level' ? `${o.hierarchy} › ${o.name}` : o.name}</span>
                  </th>
                  {#each PROPERTIES as p (p)}
                    <td>
                      {#if props.includes(p)}
                        <input
                          type="text"
                          value={translatedValue(translations, o, p)}
                          placeholder={p === 'caption' ? o.name : ''}
                          aria-label={t('advanced.translations.cellLabel', { property: propLabel(p), kind: kindLabel(o.kind).toLowerCase(), label, culture: culture.name })}
                          onchange={(e) => void setValue(e.currentTarget, o, p)}
                          onkeydown={(e) => cellKeydown(e, o, p)}
                          spellcheck="false"
                          autocomplete="off"
                        />
                      {:else}
                        <span class="muted small" aria-label={t('advanced.translations.notTranslatable')}>—</span>
                      {/if}
                    </td>
                  {/each}
                </tr>
              {/each}
            </tbody>
          </table>
          {#if rows.length === 0}
            <p class="muted small empty">{t('advanced.translations.noMatch')}</p>
          {:else if rows.length > MAX_ROWS}
            <p class="muted small empty">{t('advanced.translations.showing', { shown: MAX_ROWS, total: rows.length })}</p>
          {/if}
        </div>
      {/if}
    </section>
  </div>
  {#if error}
    <p class="error" role="alert">{error}</p>
  {/if}
  <p class="status small" role="status">{done}</p>
  {#snippet footer()}
    <span class="spacer"></span>
    <button class="primary" onclick={onclose}>{t('system.action.close')}</button>
  {/snippet}
</Modal>

<style>
  .intro {
    margin: 0 0 10px;
    font-size: 12px;
  }

  .columns {
    display: grid;
    grid-template-columns: 200px 1fr;
    gap: 12px;
    min-height: 380px;
  }

  .pane {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }

  h3 {
    margin: 0;
    font-size: 13px;
    font-weight: 600;
  }

  .list {
    max-height: 220px;
    padding: 2px 0;
    overflow: auto;
    border: 1px solid var(--color-border);
    border-radius: 2px;
  }

  .item {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 4px 8px;
    color: var(--color-text);
    font-size: 13px;
    cursor: pointer;
  }

  .item:hover {
    background: var(--color-hover);
  }

  .item.selected {
    background: var(--color-selected);
  }

  .item .name {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .actions,
  .filters {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .actions input {
    flex: 1;
    min-width: 0;
  }

  .filters input[type='search'] {
    flex: 1;
  }

  .confirm {
    padding: 6px 8px;
    border: 1px solid var(--color-border);
    border-radius: 2px;
  }

  .confirm p {
    margin: 0 0 6px;
  }

  label {
    color: var(--color-text-muted);
    font-size: 12px;
  }

  label.check {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: var(--color-text);
    white-space: nowrap;
    cursor: pointer;
  }

  input[type='text'],
  input[type='search'] {
    padding: 4px 6px;
    border: 1px solid var(--color-border-strong);
    border-bottom-color: var(--color-border-accessible);
    border-radius: 2px;
    background: var(--color-pane);
    color: var(--color-text);
    font: inherit;
    font-size: 13px;
  }

  input:focus-visible,
  button:focus-visible {
    outline: 2px solid var(--color-brand);
  }

  input[aria-invalid='true'] {
    border-color: var(--color-danger);
  }

  .grid-scroll {
    max-height: 380px;
    overflow: auto;
    border: 1px solid var(--color-border);
    border-radius: 2px;
  }

  .grid {
    width: 100%;
    border-collapse: collapse;
    font-size: 13px;
  }

  .grid thead th {
    position: sticky;
    top: 0;
    z-index: 1;
    padding: 4px 6px;
    border-bottom: 1px solid var(--color-border);
    background: var(--color-pane);
    font-size: 12px;
    font-weight: 600;
    text-align: left;
  }

  .grid td,
  .grid th[scope='row'] {
    padding: 2px 6px;
    border-bottom: 1px solid var(--color-border);
    vertical-align: middle;
  }

  .grid td input {
    box-sizing: border-box;
    width: 100%;
  }

  .object {
    max-width: 240px;
    font-weight: 400;
    text-align: left;
  }

  .object.member {
    padding-left: 18px;
  }

  .object .kind {
    display: block;
  }

  .object .name {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .hidden-item .name {
    color: var(--color-text-muted);
  }

  .small {
    font-size: 12px;
  }

  .muted {
    color: var(--color-text-muted);
  }

  .empty {
    margin: 6px 8px;
  }

  .error {
    margin: 8px 0 0;
    color: var(--color-danger);
  }

  .status {
    min-height: 16px;
    margin: 8px 0 0;
    color: var(--color-text-muted);
  }

  .spacer {
    flex: 1;
  }
</style>
