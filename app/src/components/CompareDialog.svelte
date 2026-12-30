<script lang="ts">
  import Modal from './Modal.svelte'
  import type { DocumentDiff, FileChange, ObjectDiff } from '../lib/backend'
  import { plural } from '../lib/format'
  import { t, tCount } from '../lib/i18n'
  import { diffLines } from '../lib/lineDiff'

  // Compare (M8.2, M8.3): the document compared object by object (`doc.diff`: "before" is the other
  // side, "after" this window, unsaved edits included) with its files on disk or, from File >
  // Compare, another file or folder (`against`). With the disk after another program changed the
  // files, it also lists them: Reload takes the disk's version; Keep mine keeps this one (Save then
  // asks before overwriting the files).
  let {
    fileName,
    against = null,
    changes,
    diff,
    error,
    onreload,
    onkeep,
    onclose,
  }: {
    fileName: string
    /** The other file or folder's name; `null`: the document's own files on disk. */
    against?: string | null
    /** Files another program changed on disk (shown when not empty). */
    changes: FileChange[]
    /** `null` while the comparison runs. */
    diff: DocumentDiff | null
    error: string | null
    /** Reload from disk / Keep mine; `null` hides the button (no external change to resolve). */
    onreload: (() => void) | null
    onkeep: (() => void) | null
    onclose: () => void
  } = $props()

  const FILE_CHANGE = { added: t('compare.file.added'), modified: t('compare.file.modified'), removed: t('compare.file.removed') } as const
  // `added`: only in this window; `removed`: only on the other side.
  const other = $derived(against === null ? t('compare.other.onDisk') : t('compare.other.in', { name: against }))
  const OTHER = $derived(against === null ? t('compare.other.titleOnDisk') : t('compare.other.titleIn', { name: against }))
  const OBJECT_CHANGE = $derived({ added: t('compare.change.added'), removed: t('compare.change.removed', { other }), changed: t('compare.change.changed') } as const)
  const MAX_VALUE = 4000
  const legendId = $props.id()
  let announcement = $state('')

  const KIND_LABEL: Record<ObjectDiff['kind'], string> = {
    model: t('compare.kind.model'),
    database: t('compare.kind.database'),
    table: t('compare.kind.table'),
    column: t('compare.kind.column'),
    measure: t('compare.kind.measure'),
    partition: t('compare.kind.partition'),
    hierarchy: t('compare.kind.hierarchy'),
    calculationItem: t('compare.kind.calculationItem'),
    relationship: t('compare.kind.relationship'),
    expression: t('compare.kind.expression'),
    queryGroup: t('compare.kind.queryGroup'),
    role: t('compare.kind.role'),
    culture: t('compare.kind.culture'),
    perspective: t('compare.kind.perspective'),
    report: t('compare.kind.report'),
    reportMeasure: t('compare.kind.reportMeasure'),
    page: t('compare.kind.page'),
    visual: t('compare.kind.visual'),
  }

  function show(value: unknown): string {
    if (value === undefined) return '—'
    const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2)
    return text.length > MAX_VALUE ? `${text.slice(0, MAX_VALUE)}…` : text
  }

  function origin(o: ObjectDiff['before']): string {
    if (!o) return ''
    return o.line != null ? `${o.path}:${o.line}` : o.path
  }

  const summary = $derived(
    diff
      ? diff.identical
        ? t('compare.summary.same', { other })
        : [
            diff.changed > 0 ? tCount('compare.summary.differentOne', 'compare.summary.differentOther', diff.changed) : '',
            diff.removed > 0 ? t('compare.summary.onlyOther', { count: diff.removed, other }) : '',
            diff.added > 0 ? t('compare.summary.onlyHere', { count: diff.added }) : '',
          ]
            .filter((s) => s)
            .join(', ')
      : '',
  )

  $effect(() => {
    const message = summary
    if (!message) return
    // Let the dialog take focus and the live region mount before announcing the result.
    const timer = setTimeout(() => (announcement = message), 500)
    return () => clearTimeout(timer)
  })
</script>

<Modal title={against === null ? t('compare.title.disk', { file: fileName }) : t('compare.title.with', { file: fileName, against })} width={820} {onclose}>
  {#if changes.length > 0}
    <section aria-labelledby="compare-files">
      <h3 id="compare-files">{t('compare.filesChanged', { files: plural(changes.length, 'archivo') })}</h3>
      <ul class="files">
        {#each changes as c (c.path)}
          <li><span class="badge {c.change}">{FILE_CHANGE[c.change]}</span> <code>{c.path}</code></li>
        {/each}
      </ul>
    </section>
  {/if}
  <section aria-labelledby="compare-objects">
    <h3 id="compare-objects">{t('compare.objects')}</h3>
    <span class="visually-hidden" role="status">{announcement}</span>
    {#if error}
      <p class="error" role="alert">{t('compare.failed', { error })}</p>
    {:else if !diff}
      <p>{t('compare.comparing')}</p>
    {:else}
      <p>{summary}</p>
      {#if diff.objects.length > 0}
        {#if diff.objects.some((o) => o.snippet)}
          <p class="legend" id={legendId}>
            <span><code aria-hidden="true">-</code><span class="visually-hidden">{t('compare.minus')}</span> {t('compare.onlyOther', { other })}</span>
            <span><code aria-hidden="true">+</code><span class="visually-hidden">{t('compare.plus')}</span> {t('compare.onlyHere')}</span>
          </p>
        {/if}
        <ul class="objects" aria-label={t('compare.objectsDiffer')}>
          {#each diff.objects as o, i (`${o.kind}:${o.path}:${i}`)}
            <li>
              <details open={diff.objects.length <= 5}>
                <summary>
                  <span class="badge {o.change}">{OBJECT_CHANGE[o.change]}</span>
                  <span class="kind">{KIND_LABEL[o.kind]}</span>
                  <strong>{o.path}</strong>
                </summary>
                {#if o.before || o.after}
                  <p class="origins">
                    {#if o.before}{OTHER}: <code>{origin(o.before)}</code>{/if}
                    {#if o.before && o.after}; {/if}
                    {#if o.after}{t('compare.origin.here')} <code>{origin(o.after)}</code>{/if}
                  </p>
                {/if}
                {#if o.snippet}
                  {@const lines = diffLines(o.snippet.before ?? '', o.snippet.after ?? '')}
                  <div class="snippet" role="textbox" aria-readonly="true" aria-multiline="true" aria-label={t('compare.snippetLabel', { language: o.snippet.language === 'tmdl' ? 'TMDL' : 'JSON', path: o.path })} aria-describedby={legendId} tabindex="0">
                    {#each lines as l, k (k)}
                      <div class="line {l.kind}"><span class="mark">{l.kind === 'removed' ? '-' : l.kind === 'added' ? '+' : ' '}</span>{l.text}</div>
                    {/each}
                  </div>
                {/if}
                {#if o.properties.length > 0}
                  <table>
                    <thead>
                      <tr><th scope="col">{t('compare.property')}</th><th scope="col">{OTHER}</th><th scope="col">{t('compare.here')}</th></tr>
                    </thead>
                    <tbody>
                      {#each o.properties as p (p.name)}
                        <tr>
                          <th scope="row">{p.name}</th>
                          <td><pre>{show(p.before)}</pre></td>
                          <td><pre>{show(p.after)}</pre></td>
                        </tr>
                      {/each}
                    </tbody>
                  </table>
                {/if}
              </details>
            </li>
          {/each}
        </ul>
      {/if}
    {/if}
  </section>
  {#snippet footer()}
    {#if onreload}
      <button class="primary" onclick={onreload} title={t('compare.reloadTitle')}>{t('compare.reload')}</button>
    {/if}
    {#if onkeep}
      <button onclick={onkeep} title={t('compare.keepTitle')}>{t('compare.keep')}</button>
    {/if}
    <button class={onreload ? '' : 'primary'} onclick={onclose}>{t('system.action.close')}</button>
  {/snippet}
</Modal>

<style>
  section + section {
    margin-top: 12px;
  }

  h3 {
    margin: 0 0 6px;
    font-size: 13px;
    font-weight: 600;
  }

  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .legend {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    column-gap: 12px;
    margin: 0 0 8px;
    color: var(--color-text-muted);
    font-size: 12px;
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .files {
    max-height: 120px;
    overflow: auto;
    font-size: 12px;
  }

  .files li + li {
    margin-top: 2px;
  }

  .objects {
    display: flex;
    flex-direction: column;
    gap: 6px;
    max-height: min(420px, calc(100vh - 360px));
    overflow: auto;
  }

  .objects li {
    padding: 6px 8px;
    border: 1px solid var(--color-border);
    border-radius: 4px;
  }

  summary {
    display: flex;
    align-items: center;
    gap: 8px;
    cursor: pointer;
  }

  .kind {
    color: var(--color-text-muted);
    font-size: 12px;
  }

  .badge {
    flex: none;
    padding: 0 6px;
    border: 1px solid var(--color-border);
    border-radius: 3px;
    font-size: 11px;
  }

  .origins {
    margin: 6px 0 0;
    color: var(--color-text-muted);
    font-size: 12px;
  }

  table {
    width: 100%;
    margin-top: 6px;
    border-collapse: collapse;
    table-layout: fixed;
    font-size: 12px;
  }

  th,
  td {
    padding: 3px 6px;
    border: 1px solid var(--color-border);
    text-align: left;
    vertical-align: top;
  }

  thead th:first-child,
  tbody th {
    width: 140px;
  }

  pre {
    max-height: 160px;
    margin: 0;
    overflow: auto;
    font-size: 12px;
    white-space: pre-wrap;
    word-break: break-word;
  }

  .error {
    color: var(--color-danger);
  }

  .snippet {
    max-height: 240px;
    margin-top: 6px;
    padding: 4px 0;
    overflow: auto;
    border: 1px solid var(--color-border);
    background: var(--color-code-bg);
    font-family: var(--font-mono, Consolas, 'Courier New', monospace);
    font-size: 12px;
    tab-size: 4;
  }

  .line {
    padding: 0 6px;
    white-space: pre;
  }

  .mark {
    display: inline-block;
    width: 1.5ch;
    color: var(--color-text-muted);
  }

  .line.removed {
    background: var(--color-danger-bg);
  }

  .line.added {
    background: var(--color-brand-soft);
  }
</style>
