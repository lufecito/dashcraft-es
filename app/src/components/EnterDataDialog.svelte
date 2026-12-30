<script lang="ts">
  import { tick } from 'svelte'
  import Modal from './Modal.svelte'
  import Menu from './shell/Menu.svelte'
  import type { MenuItem } from '../lib/shell'
  import type { EnterDataTypeParam } from '../lib/ops.gen'
  import { t, type MessageKey } from '../lib/i18n'
  import {
    TYPE_OPTIONS,
    addColumn,
    addRow,
    columnType,
    deleteColumn,
    deleteRow,
    enterDataParams,
    gridProblem,
    moveFrom,
    parseClipboard,
    paste,
    promoteHeaders,
    renameColumn,
    setCell,
    setColumnType,
    type EnterDataGrid,
    type Move,
  } from '../lib/enterData'

  // Home → Enter data (Create Table) and the Data pane's Edit data: a grid to type or paste a small
  // table into, each column's type detected from its values (or chosen), and Load, which creates
  // the table (`model.enterData`) or replaces its content (`model.enterData.update`) as one undo
  // step. Click a cell to edit; Tab / Shift+Tab / Enter / arrows move; `*` adds a row or column;
  // double-click a column header to rename it; right-click for Delete row / Delete column; paste
  // tab-separated text (Excel) into a cell to fill the grid from there.
  let {
    title,
    initialName,
    nameEditable,
    initial,
    taken,
    load,
    onclose,
  }: {
    title: string
    initialName: string
    /** A new table's name can be chosen; an edited table keeps its name. */
    nameEditable: boolean
    initial: EnterDataGrid
    /** Names of the model's other tables and queries. */
    taken: string[]
    /** Loads the grid; resolves an error message, or `null` once it is done. */
    load: (name: string, content: ReturnType<typeof enterDataParams>) => Promise<string | null>
    onclose: () => void
  } = $props()

  // svelte-ignore state_referenced_locally
  let grid = $state.raw<EnterDataGrid>(initial)
  // svelte-ignore state_referenced_locally
  let name = $state(initialName)
  let renaming = $state<number | null>(null)
  let error = $state<string | null>(null)
  let busy = $state(false)
  let menu = $state<{ items: MenuItem[]; x: number; y: number } | null>(null)
  let body = $state<HTMLDivElement | null>(null)

  const TYPE_KEYS: Record<EnterDataTypeParam, MessageKey> = {
    text: 'dialogs.type.text',
    wholeNumber: 'dialogs.type.wholeNumber',
    decimalNumber: 'dialogs.type.decimalNumber',
    fixedDecimalNumber: 'dialogs.type.fixedDecimalNumber',
    percentage: 'dialogs.type.percentage',
    dateTime: 'dialogs.type.dateTime',
    date: 'dialogs.type.date',
    time: 'dialogs.type.time',
    trueFalse: 'dialogs.type.trueFalse',
  }
  const typeLabel = (type: EnterDataTypeParam) => t(TYPE_KEYS[type])

  async function focusCell(row: number, column: number) {
    await tick()
    const input = body?.querySelector<HTMLInputElement>(`input[data-row="${row}"][data-col="${column}"]`)
    input?.focus()
    input?.select()
  }

  function edit(next: EnterDataGrid) {
    grid = next
    error = null
  }

  function keydown(event: KeyboardEvent, row: number, column: number) {
    const moves: Record<string, Move> = { Tab: event.shiftKey ? 'previous' : 'next', Enter: 'down', ArrowDown: 'down', ArrowUp: 'up' }
    const move = moves[event.key]
    if (!move || event.ctrlKey || event.metaKey || event.altKey) return
    event.preventDefault()
    const to = moveFrom(grid, row, column, move)
    if (to.addRow) {
      // Arrow down stops at the last row; Tab and Enter go on to a new one, as the `*` row does.
      if (event.key === 'ArrowDown') return
      edit(addRow(grid))
    }
    void focusCell(to.row, to.column)
  }

  function onpaste(event: ClipboardEvent, row: number, column: number) {
    const text = event.clipboardData?.getData('text/plain') ?? ''
    if (!/[\t\r\n]/.test(text)) return
    event.preventDefault()
    const cells = parseClipboard(text)
    if (cells.length === 0) return
    edit(paste(grid, row, column, cells))
    void focusCell(row, column)
  }

  function newColumn() {
    edit(addColumn(grid))
    void focusCell(0, grid.columns.length - 1)
  }

  function newRow() {
    edit(addRow(grid))
    void focusCell(grid.rows.length - 1, 0)
  }

  async function startRename(column: number) {
    renaming = column
    await tick()
    const input = body?.querySelector<HTMLInputElement>('input.header-name')
    input?.focus()
    input?.select()
  }

  function finishRename(column: number, value: string | null) {
    if (renaming !== column) return
    renaming = null
    if (value !== null && value.trim() !== '') edit(renameColumn(grid, column, value.trim()))
  }

  function openMenu(event: MouseEvent, row: number | null, column: number | null) {
    event.preventDefault()
    const items: MenuItem[] = []
    if (column !== null) {
      const label = grid.columns[column]?.name ?? ''
      items.push({ label: t('dialogs.enterData.renameColumn', { column: label }), onclick: () => void startRename(column) })
      items.push({
        label: t('dialogs.enterData.deleteColumn', { column: label }),
        enabled: grid.columns.length > 1,
        title: grid.columns.length > 1 ? undefined : t('dialogs.enterData.needColumn'),
        onclick: () => edit(deleteColumn(grid, column)),
      })
    }
    if (row !== null) items.push({ label: t('dialogs.enterData.deleteRow', { row: row + 1 }), onclick: () => edit(deleteRow(grid, row)) })
    menu = { items, x: event.clientX, y: event.clientY }
  }

  function chooseType(column: number, value: string) {
    edit(setColumnType(grid, column, value === '' ? null : (value as EnterDataTypeParam)))
  }

  async function submit() {
    if (busy) return
    const problem = gridProblem(name, grid, nameEditable ? taken : [])
    if (problem) {
      error = problem
      return
    }
    busy = true
    error = null
    const failed = await load(name.trim(), enterDataParams(grid))
    busy = false
    if (failed) error = failed
    else onclose()
  }
</script>

<Modal {title} width={820} {onclose}>
  <div class="content" bind:this={body}>
    <div class="scroller">
      <table aria-label={t('dialogs.enterData.tableLabel')}>
        <thead>
          <tr>
            <th class="corner" scope="col"><span class="sr-only">{t('dialogs.enterData.row')}</span></th>
            {#each grid.columns as column, ci (ci)}
              <th scope="col" class="column" oncontextmenu={(e) => openMenu(e, null, ci)}>
                {#if renaming === ci}
                  <input
                    class="header-name"
                    aria-label={t('dialogs.enterData.columnName')}
                    value={column.name}
                    onkeydown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        finishRename(ci, e.currentTarget.value)
                        void focusCell(0, ci)
                      } else if (e.key === 'Escape') {
                        e.preventDefault()
                        e.stopPropagation()
                        finishRename(ci, null)
                      }
                    }}
                    onblur={(e) => finishRename(ci, e.currentTarget.value)}
                  />
                {:else}
                  <button class="header" title={t('dialogs.enterData.headerTitle')} ondblclick={() => void startRename(ci)} onkeydown={(e) => e.key === 'F2' && void startRename(ci)}>{column.name}</button>
                {/if}
                <select aria-label={t('dialogs.enterData.dataTypeOf', { column: column.name })} value={column.type ?? ''} onchange={(e) => chooseType(ci, e.currentTarget.value)}>
                  <option value="">{t('dialogs.enterData.autoType', { type: typeLabel(columnType(grid, ci)) })}</option>
                  {#each TYPE_OPTIONS as o (o.value)}<option value={o.value}>{typeLabel(o.value)}</option>{/each}
                </select>
              </th>
            {/each}
            <th class="add" scope="col"><button title={t('dialogs.enterData.addColumn')} aria-label={t('dialogs.enterData.addColumn')} onclick={newColumn}>*</button></th>
          </tr>
        </thead>
        <tbody>
          {#each grid.rows as row, ri (ri)}
            <tr>
              <th scope="row" class="number" oncontextmenu={(e) => openMenu(e, ri, null)}>{ri + 1}</th>
              {#each row as cell, ci (ci)}
                <td oncontextmenu={(e) => openMenu(e, ri, ci)}>
                  <input
                    data-row={ri}
                    data-col={ci}
                    aria-label={t('dialogs.enterData.cellLabel', { row: ri + 1, column: grid.columns[ci]?.name ?? '' })}
                    value={cell}
                    oninput={(e) => edit(setCell(grid, ri, ci, e.currentTarget.value))}
                    onkeydown={(e) => keydown(e, ri, ci)}
                    onpaste={(e) => onpaste(e, ri, ci)}
                  />
                </td>
              {/each}
              <td class="filler"></td>
            </tr>
          {/each}
          <tr>
            <th scope="row" class="number"><button title={t('dialogs.enterData.addRow')} aria-label={t('dialogs.enterData.addRow')} onclick={newRow}>*</button></th>
            <td class="filler" colspan={grid.columns.length + 1}></td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="name">
      <label for="enter-data-name">{t('dialogs.enterData.name')}</label>
      <input id="enter-data-name" bind:value={name} disabled={!nameEditable} title={nameEditable ? undefined : t('dialogs.enterData.renameInDataPane')} />
      <span class="spacer"></span>
      <button class="secondary" title={t('dialogs.enterData.useFirstRow')} onclick={() => edit(promoteHeaders(grid))}>{t('dialogs.enterData.useFirstRow')}</button>
    </div>
    {#if error}<p class="error" role="alert">{error}</p>{/if}
  </div>
  {#snippet footer()}
    <button class="primary" onclick={() => void submit()} aria-disabled={busy}>{busy ? t('dialogs.enterData.loading') : t('dialogs.enterData.load')}</button>
    <button onclick={onclose}>{t('dialogs.enterData.cancel')}</button>
  {/snippet}
</Modal>

{#if menu}
  <Menu items={menu.items} x={menu.x} y={menu.y} label={t('dialogs.enterData.gridMenu')} onclose={() => (menu = null)} />
{/if}

<style>
  .content {
    display: flex;
    flex-direction: column;
    gap: 10px;
    font-size: 13px;
  }

  .scroller {
    max-height: 50vh;
    overflow: auto;
    border: 1px solid var(--color-border);
  }

  table {
    border-collapse: collapse;
    font-size: 12px;
  }

  th,
  td {
    padding: 0;
    border: 1px solid var(--color-border);
  }

  thead th {
    position: sticky;
    top: 0;
    z-index: 1;
    background: var(--color-chrome);
  }

  th.column {
    min-width: 120px;
    text-align: left;
  }

  th.column select {
    width: 100%;
    height: 22px;
    border: none;
    border-top: 1px solid var(--color-border);
    background: transparent;
    color: var(--color-text-muted);
    font: inherit;
  }

  button.header {
    display: block;
    width: 100%;
    height: 24px;
    padding: 0 6px;
    border: none;
    background: transparent;
    color: var(--color-text);
    font: inherit;
    font-weight: 600;
    text-align: left;
    cursor: default;
  }

  input.header-name {
    width: 100%;
    height: 24px;
    box-sizing: border-box;
    padding: 0 6px;
    border: none;
    font: inherit;
    font-weight: 600;
  }

  th.corner,
  th.number {
    width: 36px;
    min-width: 36px;
    background: var(--color-chrome);
    color: var(--color-text-muted);
    font-weight: 400;
    text-align: center;
  }

  th.add {
    width: 36px;
  }

  th.add button,
  th.number button {
    width: 100%;
    height: 24px;
    border: none;
    background: transparent;
    color: var(--color-text-muted);
    font: inherit;
    font-size: 14px;
    cursor: pointer;
  }

  th.add button:hover,
  th.number button:hover {
    background: var(--color-hover);
  }

  td input {
    display: block;
    width: 100%;
    min-width: 120px;
    height: 24px;
    box-sizing: border-box;
    padding: 0 6px;
    border: none;
    background: transparent;
    color: var(--color-text);
    font: inherit;
  }

  td.filler {
    min-width: 36px;
    border: none;
  }

  input:focus-visible,
  select:focus-visible,
  button:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: -2px;
  }

  .name {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .name input {
    width: 260px;
    height: 26px;
    padding: 0 6px;
    border: 1px solid var(--color-border-strong);
    border-bottom-color: var(--color-border-accessible);
    border-radius: 2px;
    background: var(--color-pane);
    color: var(--color-text);
    font: inherit;
  }

  .name input:disabled {
    color: var(--color-text-muted);
  }

  .spacer {
    flex: 1;
  }

  button.secondary {
    height: 26px;
    padding: 0 12px;
    border: 1px solid var(--color-border-strong);
    border-radius: 2px;
    background: var(--color-pane);
    cursor: pointer;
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
    clip-path: inset(50%);
    white-space: nowrap;
  }
</style>
