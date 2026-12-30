<script lang="ts">
  import Icon from '../Icon.svelte'
  import FormatPane from './FormatPane.svelte'
  import { activeCoverage, coverageKey, uncoveredCards, type FormatCoverage } from '../../lib/formatPane'
  import * as backend from '../../lib/backend'
  import type { FormatCardDto, PageDto, VisualDto, VisualFormatDto } from '../../lib/bindings'
  import { buildWellRows, nextVisualPlacement, rovingGridIndex } from '../../lib/canvasEdit'
  import { fieldTooltip } from '../../lib/model'
  import { ops, type OpsOutcome, type VisualWellOut } from '../../lib/ops'
  import { NOT_AVAILABLE } from '../../lib/shell'
  import { t } from '../../lib/i18n'
  import { GALLERY, galleryEntry, galleryLabel, visualKind } from '../../lib/visuals'

  const wellCache = new Map<string, VisualWellOut[]>()

  export interface SelectedModelField {
    label: string
    ref: string
    isMeasure: boolean
  }

  // Visualizations pane: "Build visual" edits visual types and field wells through `report.visual.*`;
  // "Format visual" shows its formatting objects (Visual / General); with no visual selected, page settings.
  let {
    visual,
    page,
    canEdit = false,
    docId = null,
    reportName = null,
    selectedField = null,
    onselectfield,
    onedited,
    onstatus,
  }: {
    visual: VisualDto | null
    page: PageDto | null
    canEdit?: boolean
    docId?: string | null
    reportName?: string | null
    selectedField?: SelectedModelField | null
    /** A field chip was clicked: select the model object (by `Table[Field]`). */
    onselectfield?: (table: string | null, field: string | null) => void
    onedited?: (opts?: { selectVisual?: string }) => Promise<void> | void
    onstatus?: (message: string, isError?: boolean) => void
  } = $props()

  let tab = $state<'build' | 'format'>('build')
  let formatTab = $state<'visual' | 'general'>('visual')
  let format = $state.raw<VisualFormatDto | null>(null)
  let formatError = $state<string | null>(null)
  let search = $state('')
  let openCards = $state<Record<string, boolean>>({})
  let seq = 0

  let wellSpecs = $state.raw<VisualWellOut[]>([])
  let wellsLoading = $state(false)
  let editError = $state<string | null>(null)
  let busy = $state(false)
  let insertMode = $state(false)
  let wellSeq = 0
  let galleryEl = $state<HTMLDivElement | null>(null)
  let galleryFocus = $state(0)

  const entry = $derived(visual ? galleryEntry(visual.visualType) : null)
  const kind = $derived(visual ? visualKind(visual.visualType) : null)
  const wellRows = $derived(visual ? buildWellRows(visual.fields, wellSpecs) : [])

  $effect(() => {
    const idx = entry ? GALLERY.indexOf(entry) : -1
    if (idx >= 0) galleryFocus = idx
  })

  function galleryKey(event: KeyboardEvent, index: number) {
    const next = rovingGridIndex(event.key, index, GALLERY.length, 6)
    if (next == null) return
    event.preventDefault()
    galleryFocus = next
    galleryEl?.querySelector<HTMLElement>(`[data-tile="${next}"]`)?.focus()
  }

  $effect(() => {
    const vType = visual?.visualType ?? null
    const mine = ++wellSeq
    editError = null
    if (!visual) insertMode = false
    if (!vType || !backend.hasBackend) {
      wellSpecs = []
      wellsLoading = false
      return
    }
    const cached = wellCache.get(vType)
    if (cached) {
      wellSpecs = cached
      wellsLoading = false
      return
    }
    wellsLoading = true
    void ops.reportVisualWells({ visualType: vType }).then((r) => {
      if (mine !== wellSeq) return
      wellsLoading = false
      if (r.ok) {
        wellCache.set(vType, r.value.wells)
        wellSpecs = r.value.wells
      } else {
        wellSpecs = []
      }
    })
  })

  async function runOp<T>(fn: () => Promise<OpsOutcome<T>>, label: string, selectFrom?: (v: T) => string | undefined) {
    if (!canEdit || !docId || busy) return
    busy = true
    editError = null
    try {
      const r = await fn()
      if (!r.ok) {
        editError = r.error
        onstatus?.(r.error, true)
        return
      }
      onstatus?.(label, false)
      await onedited?.(selectFrom ? { selectVisual: selectFrom(r.value) } : undefined)
    } finally {
      busy = false
    }
  }

  function clickGalleryType(visualType: string, label: string) {
    if (!canEdit || !docId || !page) return
    if (visual && !insertMode && !visual.isGroup) {
      void runOp(
        () => ops.reportVisualChangeType({ docId, report: reportName ?? undefined, page: page.name, visual: visual.name, visualType }),
        t('panes.viz.changed', { label }),
      )
    } else {
      const rect = nextVisualPlacement({ width: page.width, height: page.height, count: page.visuals.length })
      insertMode = false
      void runOp(
        () => ops.reportVisualAdd({ docId, report: reportName ?? undefined, page: page.name, visualType, ...rect }),
        t('panes.viz.added', { label }),
        (out) => out.visual,
      )
    }
  }

  function deleteSelected() {
    if (!visual || !page || !docId) return
    void runOp(
      () => ops.reportVisualDelete({ docId, report: reportName ?? undefined, page: page.name, visual: visual.name }),
      t('panes.viz.deleted'),
    )
  }

  function bindSelected(role: string, displayName: string) {
    if (!visual || !page || !docId || !selectedField) return
    void runOp(
      () =>
        ops.reportVisualAddField({
          docId,
          report: reportName ?? undefined,
          page: page.name,
          visual: visual.name,
          role,
          field: selectedField.ref,
        }),
      t('panes.viz.addedField', { field: selectedField.label, role: displayName }),
    )
  }

  function removeBound(role: string, index: number, label: string) {
    if (!visual || !page || !docId) return
    void runOp(
      () => ops.reportVisualRemoveField({ docId, report: reportName ?? undefined, page: page.name, visual: visual.name, role, index }),
      t('panes.viz.removed', { label }),
    )
  }

  function moveBound(role: string, index: number, delta: -1 | 1, label: string) {
    if (!visual || !page || !docId) return
    void runOp(
      () =>
        ops.reportVisualMoveField({
          docId,
          report: reportName ?? undefined,
          page: page.name,
          visual: visual.name,
          role,
          index,
          toIndex: index + delta,
        }),
      t('panes.viz.moved', { label }),
    )
  }

  // What the editable catalog covers, for the visual it was loaded for (`null`: no catalog).
  let loadedCoverage = $state.raw<FormatCoverage | null>(null)
  const formatMounted = $derived(!!docId && !!page && !!visual && !visual.isGroup)
  const catalogCoverage = $derived(
    activeCoverage(loadedCoverage, page && visual ? coverageKey(page.name, visual.name) : null, formatMounted),
  )

  $effect(() => {
    const id = visual?.id ?? null
    const wanted = tab === 'format'
    if (id == null || !wanted) return
    const mine = ++seq
    formatError = null
    void backend.visualFormat(id).then((r) => {
      if (mine !== seq) return
      if (r.ok) format = r.value
      else {
        format = null
        formatError = r.error
      }
    })
  })

  const q = $derived(search.trim().toLowerCase())
  function cards(list: FormatCardDto[]): FormatCardDto[] {
    if (!q) return list
    return list
      .map((c) => ({
        ...c,
        entries: c.entries
          .map((e) => ({ ...e, properties: e.properties.filter((p) => c.label.toLowerCase().includes(q) || p.label.toLowerCase().includes(q)) }))
          .filter((e) => e.properties.length > 0),
      }))
      .filter((c) => c.entries.length > 0)
  }
  const shownCards = $derived(
    format ? uncoveredCards(cards(formatTab === 'visual' ? format.visual : format.general), catalogCoverage) : [],
  )
</script>

<div class="viz">
  <div class="tabs" role="tablist" aria-label={t('panes.viz.tabsLabel')}>
    <span class="tabs-label">{tab === 'build' ? t('panes.viz.buildVisual') : t('panes.viz.formatVisual')}</span>
    <span class="icons">
      <button role="tab" aria-selected={tab === 'build'} class:active={tab === 'build'} onclick={() => (tab = 'build')} title={t('panes.viz.buildVisual')} aria-label={t('panes.viz.buildVisual')}>
        <Icon name="build" size={24} />
      </button>
      <button role="tab" aria-selected={tab === 'format'} class:active={tab === 'format'} onclick={() => (tab = 'format')} title={t('panes.viz.formatVisual')} aria-label={t('panes.viz.formatVisual')}>
        <Icon name="format" size={24} />
      </button>
      <button role="tab" aria-selected="false" disabled title={`${t('panes.viz.analytics')} — ${NOT_AVAILABLE}`} aria-label={t('panes.viz.analytics')}>
        <Icon name="analytics" size={24} />
      </button>
    </span>
  </div>

  {#if tab === 'build'}
    {#if canEdit && page}
      <div class="build-mode">
        {#if visual && !visual.isGroup}
          <button
            class="mode-btn"
            class:active={insertMode}
            onclick={() => (insertMode = !insertMode)}
            title={insertMode ? t('panes.viz.insertHintTitle') : t('panes.viz.insertHint')}
          >
            <Icon name="add" size={13} />
            <span>{insertMode ? t('panes.viz.addingNew') : t('panes.viz.newVisual')}</span>
          </button>
          <button class="mode-btn danger" disabled={busy} onclick={deleteSelected} title={t('panes.viz.deleteTitle')} aria-label={t('panes.viz.deleteLabel')}>
            <Icon name="close" size={13} />
            <span>{t('panes.delete')}</span>
          </button>
        {:else}
          <span class="mode-hint">{t('panes.viz.addHint', { page: page.displayName })}</span>
        {/if}
      </div>
    {/if}
    <div class="gallery" role={canEdit && page ? 'toolbar' : 'list'} aria-label={t('panes.viz.visualTypes')} bind:this={galleryEl}>
      {#each GALLERY as g, i (g.types[0])}
        {@const label = galleryLabel(g)}
        {#if canEdit && page}
          <button
            data-tile={i}
            tabindex={i === galleryFocus ? 0 : -1}
            class="tile"
            class:current={!insertMode && entry === g}
            disabled={busy}
            aria-label={t(visual && !insertMode && !visual.isGroup ? 'panes.viz.switchTo' : 'panes.viz.add', { label })}
            aria-pressed={!insertMode && entry === g}
            title={
              visual && !insertMode && !visual.isGroup
                ? entry === g
                  ? t('panes.viz.selectedVisual', { label })
                  : t('panes.viz.switchVisual', { label })
                : t('panes.viz.add', { label })
            }
            onfocus={() => (galleryFocus = i)}
            onkeydown={(e) => galleryKey(e, i)}
            onclick={() => clickGalleryType(g.types[0], label)}
          >
            <Icon name={g.icon} size={20} />
          </button>
        {:else}
          <span role="listitem" class="tile" class:current={entry === g} title={entry === g ? t('panes.viz.selectedVisual', { label }) : t('panes.viz.needsLocalModel', { label })}>
            <Icon name={g.icon} size={20} />
          </span>
        {/if}
      {/each}
      <span class="tile" aria-hidden={canEdit && page ? true : undefined} role={canEdit && page ? undefined : 'listitem'} title={t('panes.viz.moreVisuals', { reason: NOT_AVAILABLE })}><Icon name="more" size={20} /></span>
    </div>
    {#if visual && !entry && kind}
      <p class="other"><Icon name={kind.icon} size={16} /> <span>{kind.label}{kind.label !== visual.visualType ? ` (${visual.visualType})` : t('panes.viz.customOrElement')}</span></p>
    {/if}

    <div class="wells">
      {#if editError}
        <p class="error" role="alert">{editError}</p>
      {/if}
      {#if !visual}
        <p class="hint">{canEdit ? t('panes.viz.selectVisualEdit') : t('panes.viz.selectVisualRead')}</p>
      {:else if visual.isGroup}
        <p class="hint">{t('panes.viz.groupNoFields')}</p>
      {:else if wellsLoading && wellRows.length === 0}
        <p class="hint">{t('panes.viz.loadingWells')}</p>
      {:else if wellRows.length === 0}
        <p class="hint">{t('panes.viz.noFields')}</p>
      {:else}
        {#each wellRows as w (w.role)}
          <div class="well-head">
            <h4>{w.displayName}</h4>
            {#if canEdit}
              {@const blocked = !selectedField || (selectedField.isMeasure && !w.acceptsMeasures)}
              <button
                class="bind-btn"
                disabled={busy || blocked}
                title={!selectedField
                  ? t('panes.viz.selectFieldFirst')
                  : selectedField.isMeasure && !w.acceptsMeasures
                    ? t('panes.viz.onlyAcceptsColumns', { well: w.displayName })
                    : t('panes.viz.bindTo', { field: selectedField.label, well: w.displayName })}
                onclick={() => bindSelected(w.role, w.displayName)}
              >
                + {selectedField ? selectedField.label : t('panes.viz.bindField')}
              </button>
            {/if}
          </div>
          <div class="well" class:empty={w.items.length === 0}>
            {#if w.items.length === 0}
              <span class="well-empty">{w.acceptsMeasures ? t('panes.viz.columnsOrMeasures') : t('panes.viz.columnsOnly')}</span>
            {:else}
              {#each w.items as item (item.roleIndex)}
                <div class="chip-row">
                  <button class="chip" class:measure={item.dto.kind === 'measure'} title={fieldTooltip(item.dto)} onclick={() => onselectfield?.(item.dto.table, item.dto.field)}>
                    <span class="chip-name" class:renamed={item.dto.renamed}>{item.dto.displayName}</span>
                    {#if item.dto.aggregation}<span class="agg">{item.dto.aggregation}</span>{/if}
                  </button>
                  {#if canEdit}
                    {#if w.items.length > 1}
                      <button
                        class="chip-act"
                        disabled={busy || item.roleIndex === 0}
                        aria-label={t('panes.viz.moveUpLabel', { name: item.dto.displayName })}
                        title={t('panes.moveUp')}
                        onclick={() => moveBound(w.role, item.roleIndex, -1, item.dto.displayName)}
                      >↑</button>
                      <button
                        class="chip-act"
                        disabled={busy || item.roleIndex === w.items.length - 1}
                        aria-label={t('panes.viz.moveDownLabel', { name: item.dto.displayName })}
                        title={t('panes.moveDown')}
                        onclick={() => moveBound(w.role, item.roleIndex, 1, item.dto.displayName)}
                      >↓</button>
                    {/if}
                    <button
                      class="chip-act remove"
                      disabled={busy}
                      aria-label={t('panes.viz.removeFieldLabel', { name: item.dto.displayName, well: w.displayName })}
                      title={t('panes.viz.removeField')}
                      onclick={() => removeBound(w.role, item.roleIndex, item.dto.displayName)}
                    >
                      <Icon name="close" size={11} />
                    </button>
                  {/if}
                </div>
              {/each}
            {/if}
          </div>
        {/each}
      {/if}
      <h4 class="drill">{t('report.drill.through')}</h4>
      <div class="toggle-row" title={NOT_AVAILABLE}><span>{t('panes.viz.crossReport')}</span><span class="toggle">{t('panes.viz.off')}</span></div>
      <div class="toggle-row" title={NOT_AVAILABLE}><span>{t('panes.viz.keepAllFilters')}</span><span class="toggle on">{t('panes.viz.on')}</span></div>
      <div class="drop" title={NOT_AVAILABLE}>{t('panes.viz.addDrillFields')}</div>
    </div>
  {:else}
    <div class="format">
      <div class="search">
        <Icon name="search" size={14} />
        <input type="search" placeholder={t('panes.search')} bind:value={search} aria-label={t('panes.viz.searchFormat')} />
      </div>
      {#if !visual}
        {#if page}
          <h4 class="page-head">{t('panes.viz.formatPage')}</h4>
          <dl class="props">
            <dt>{t('panes.viz.pageName')}</dt><dd>{page.displayName}</dd>
            <dt>{t('panes.viz.canvasSize')}</dt><dd>{Math.round(page.width)} × {Math.round(page.height)}</dd>
            <dt>{t('panes.viz.pageView')}</dt><dd>{page.displayOption}</dd>
            <dt>{t('panes.hidden')}</dt><dd>{page.hidden ? t('panes.viz.yes') : 'No'}</dd>
            <dt>{t('panes.viz.visuals')}</dt><dd>{page.visuals.length}</dd>
          </dl>
        {:else}
          <p class="hint">{t('panes.viz.selectVisual')}</p>
        {/if}
      {:else}
        <div class="subtabs" role="tablist">
          <button role="tab" aria-selected={formatTab === 'visual'} class:active={formatTab === 'visual'} onclick={() => (formatTab = 'visual')}>{t('panes.viz.tabVisual')}</button>
          <button role="tab" aria-selected={formatTab === 'general'} class:active={formatTab === 'general'} onclick={() => (formatTab = 'general')}>{t('panes.viz.tabGeneral')}</button>
        </div>
        {#if docId && page && !visual.isGroup}
          <FormatPane
            {docId}
            {reportName}
            pageName={page.name}
            visualName={visual.name}
            refreshKey={visual}
            tab={formatTab}
            {search}
            {canEdit}
            onsupported={(coverage) => (loadedCoverage = coverage)}
            onedited={() => onedited?.()}
            {onstatus}
          />
          {#if catalogCoverage && shownCards.length > 0}
            <h4 class="other-head">{t('panes.viz.otherFormatting')}</h4>
          {/if}
        {/if}
        {#if formatError}
          <p class="error">{formatError}</p>
        {:else if !format}
          <p class="hint">{t('panes.loading')}</p>
        {:else}
          {#if formatTab === 'general'}
            <details class="card" open>
              <summary>{t('panes.viz.properties')}</summary>
              <dl class="props">
                {#each format.layout as p (p.label)}
                  <dt>{p.label}</dt><dd>{p.value}</dd>
                {/each}
              </dl>
            </details>
          {/if}
          {#each shownCards as c (c.name)}
            <details class="card" open={q !== '' || openCards[c.name]} ontoggle={(e) => (openCards[c.name] = (e.currentTarget as HTMLDetailsElement).open)}>
              <summary title={c.name}>{c.label}</summary>
              {#each c.entries as e, i (i)}
                {#if e.selector}<div class="selector" title={t('panes.viz.appliesTo')}>{e.selector}</div>{/if}
                <dl class="props">
                  {#each e.properties as p, j (j)}
                    <dt title={p.tooltip ?? ''}>{p.label}</dt>
                    <dd>
                      {#if /^#[0-9A-Fa-f]{6}$/.test(p.value.replace(/^'|'$/g, ''))}<span class="swatch" style:background={p.value.replace(/^'|'$/g, '')}></span>{/if}
                      {p.value}
                    </dd>
                  {/each}
                </dl>
              {/each}
            </details>
          {:else}
            {#if !catalogCoverage}
              <p class="hint">{q ? t('panes.format.noMatching') : formatTab === 'visual' ? t('panes.viz.noVisualFormat') : t('panes.viz.noGeneralFormat')}</p>
            {/if}
          {/each}
        {/if}
      {/if}
    </div>
  {/if}
</div>

<style>
  .viz {
    padding: 0 0 16px;
  }

  .tabs {
    padding: 0 12px;
    border-bottom: 1px solid var(--color-border);
  }

  .tabs-label {
    display: block;
    font-size: 13px;
    font-weight: 600;
  }

  .icons {
    display: flex;
    gap: 8px;
    padding: 4px 0 0;
  }

  .icons button {
    position: relative;
    display: grid;
    place-items: center;
    width: 40px;
    height: 36px;
    border: none;
    border-radius: 4px;
    background: transparent;
    color: var(--color-text);
    cursor: pointer;
  }

  .icons button:hover:not(:disabled) {
    background: var(--color-hover);
  }

  .icons button.active {
    background: var(--color-selected);
  }

  .icons button.active::after {
    content: '';
    position: absolute;
    right: 8px;
    bottom: -1px;
    left: 8px;
    height: 3px;
    border-radius: 2px;
    background: var(--color-brand);
  }

  .icons button:disabled {
    color: var(--color-text-disabled);
    cursor: default;
  }

  .gallery {
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    gap: 2px;
    padding: 8px 10px;
    border-bottom: 1px solid var(--color-border);
  }

  .build-mode {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    padding: 6px 10px 0;
  }

  .mode-hint {
    color: var(--color-text-muted);
    font-size: 11px;
  }

  .mode-btn {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 7px;
    border: 1px solid var(--color-border);
    border-radius: 3px;
    background: var(--color-chrome);
    color: var(--color-text);
    font-size: 11px;
    cursor: pointer;
    transition: border-color 150ms ease-out, background-color 150ms ease-out;
  }

  .mode-btn:hover:not(:disabled) {
    border-color: var(--color-brand);
  }

  .mode-btn.active {
    background: var(--color-brand-soft);
    border-color: var(--color-brand);
    color: var(--color-brand);
  }

  .mode-btn.danger:hover:not(:disabled) {
    border-color: var(--color-danger);
    color: var(--color-danger);
  }

  .mode-btn:disabled {
    opacity: 0.5;
    cursor: default;
  }

  .tile {
    display: grid;
    place-items: center;
    height: 30px;
    border: none;
    border-radius: 3px;
    background: transparent;
    color: var(--color-text-muted);
    cursor: pointer;
    transition: background-color 150ms ease-out, color 150ms ease-out;
  }

  span.tile {
    cursor: default;
  }

  button.tile:hover:not(:disabled) {
    background: var(--color-hover);
    color: var(--color-text);
  }

  .tile.current {
    background: var(--color-brand-soft);
    box-shadow: inset 0 0 0 1px var(--color-brand);
    color: var(--color-brand);
  }

  .well-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    margin: 10px 0 4px;
  }

  .well-head h4 {
    margin: 0;
  }

  .bind-btn {
    max-width: 120px;
    overflow: hidden;
    padding: 1px 6px;
    border: 1px solid var(--color-border-strong);
    border-radius: 3px;
    background: transparent;
    color: var(--color-text);
    font-size: 11px;
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: pointer;
  }

  .bind-btn:hover:not(:disabled) {
    border-color: var(--color-brand);
    color: var(--color-brand);
  }

  .bind-btn:disabled {
    color: var(--color-text-disabled);
    cursor: default;
  }

  .well.empty {
    border-style: dashed;
  }

  .well-empty {
    padding: 3px 6px;
    color: var(--color-text-subtle);
    font-size: 11px;
  }

  .chip-row {
    display: flex;
    align-items: center;
    gap: 2px;
  }

  .chip-row .chip {
    flex: 1;
    min-width: 0;
  }

  .chip-act {
    display: grid;
    flex: none;
    place-items: center;
    width: 20px;
    height: 22px;
    padding: 0;
    border: 1px solid transparent;
    border-radius: 3px;
    background: transparent;
    color: var(--color-text-muted);
    font-size: 11px;
    cursor: pointer;
  }

  .chip-act:hover:not(:disabled) {
    border-color: var(--color-border-strong);
    background: var(--color-hover);
    color: var(--color-text);
  }

  .chip-act.remove:hover:not(:disabled) {
    color: var(--color-danger);
  }

  .chip-act:disabled {
    opacity: 0.35;
    cursor: default;
  }

  .other {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 6px 12px 0;
    color: var(--color-text-muted);
    font-size: 12px;
  }

  .wells {
    padding: 4px 12px;
  }

  h4 {
    margin: 10px 0 4px;
    font-size: 12px;
    font-weight: 600;
  }

  .well {
    display: flex;
    flex-direction: column;
    gap: 3px;
    padding: 4px;
    border: 1px solid var(--color-border);
    border-radius: 4px;
  }

  .chip {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 3px 8px;
    border: 1px solid var(--color-border);
    border-radius: 3px;
    background: var(--color-chrome);
    font-size: 12px;
    text-align: left;
    cursor: pointer;
  }

  .chip:hover {
    border-color: var(--color-brand);
  }

  .chip.measure {
    border-left: 3px solid var(--color-accent);
  }

  .chip-name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .renamed {
    text-decoration: underline dotted var(--color-text-subtle);
  }

  .agg {
    color: var(--color-text-subtle);
    font-size: 11px;
  }

  .drill {
    margin-top: 16px;
  }

  .toggle-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 3px 0;
    color: var(--color-text-muted);
    font-size: 12px;
  }

  .toggle {
    padding: 0 8px;
    border: 1px solid var(--color-border-strong);
    border-radius: 9px;
    color: var(--color-text-subtle);
    font-size: 11px;
  }

  .toggle.on {
    border-color: var(--color-text-subtle);
    background: var(--color-text-subtle);
    color: #fff;
  }

  .drop {
    margin-top: 4px;
    padding: 7px 10px;
    border: 1px dashed var(--color-border-strong);
    border-radius: 4px;
    color: var(--color-text-subtle);
    font-size: 12px;
  }

  .hint {
    margin: 10px 0;
    color: var(--color-text-subtle);
    font-size: 12px;
    font-style: italic;
  }

  .format {
    padding: 8px 12px;
  }

  .search {
    display: flex;
    align-items: center;
    gap: 6px;
    height: 28px;
    padding: 0 8px;
    border: 1px solid var(--color-border-strong);
    border-radius: 4px;
    color: var(--color-text-muted);
  }

  .search:focus-within {
    outline: 2px solid var(--color-focus, var(--color-brand));
    outline-offset: 1px;
  }

  .search input {
    flex: 1;
    min-width: 0;
    border: none;
    outline: none;
    background: transparent;
  }

  .subtabs {
    display: flex;
    gap: 4px;
    margin: 8px 0 4px;
  }

  .subtabs button {
    position: relative;
    padding: 4px 10px;
    border: none;
    background: transparent;
    cursor: pointer;
  }

  .subtabs button.active {
    font-weight: 600;
  }

  .subtabs button.active::after {
    content: '';
    position: absolute;
    right: 8px;
    bottom: 0;
    left: 8px;
    height: 2px;
    background: var(--color-brand);
  }

  .card {
    border-bottom: 1px solid var(--color-border);
  }

  summary {
    padding: 8px 2px;
    font-weight: 600;
    cursor: pointer;
  }

  .selector {
    margin: 2px 0 2px 8px;
    color: var(--color-text-muted);
    font-size: 11px;
    font-style: italic;
    overflow-wrap: anywhere;
  }

  .props {
    display: grid;
    grid-template-columns: minmax(70px, max-content) 1fr;
    gap: 4px 10px;
    margin: 0;
    padding: 2px 4px 10px 8px;
    font-size: 12px;
  }

  dt {
    color: var(--color-text-muted);
  }

  dd {
    display: flex;
    align-items: center;
    gap: 4px;
    margin: 0;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .swatch {
    flex: none;
    width: 12px;
    height: 12px;
    border: 1px solid var(--color-border-strong);
    border-radius: 2px;
  }

  .page-head {
    margin-top: 12px;
  }

  .other-head {
    margin: 14px 0 2px;
    color: var(--color-text-muted);
    font-size: 12px;
  }

  .error {
    color: var(--color-danger);
    font-size: 12px;
  }
</style>
