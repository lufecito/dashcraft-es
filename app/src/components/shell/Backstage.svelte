<script module lang="ts">
  export type BackstageSection = 'home' | 'open' | 'export' | 'compare' | 'options' | 'about'
</script>

<script lang="ts">
  import Icon, { type IconName } from '../Icon.svelte'
  import type { BlobMapDto, RecentFileDto } from '../../lib/bindings'
  import { baseName } from '../../lib/format'
  import { modal } from '../../lib/modal'
  import { NOT_AVAILABLE } from '../../lib/shell'
  import { t } from '../../lib/i18n'

  // File menu (backstage), as in Desktop: a left command column and a content page. Save writes
  // the edits into the opened PBIP project and Save as into a new one (`doc.save`, `doc.saveAs`);
  // Export writes new files (PBIP project, PBIT template) through the registry's `convert.*`
  // commands and leaves the document as it is. Compare (not in Desktop) diffs the document, unsaved
  // edits included, with its files on disk or another file or folder (`doc.diff`).
  let {
    section,
    recent,
    blobMap,
    version,
    hasDoc,
    hasBackend,
    onsection,
    onback,
    onopen,
    onopenpath,
    onremoverecent,
    onchooseblobmap,
    onclearblobmap,
    onclosedoc,
    onsave,
    onsaveas,
    canExport = false,
    onexport,
    oncompare = null,
    onoptions,
    aiEnabled = false,
  }: {
    section: BackstageSection
    recent: RecentFileDto[]
    blobMap: BlobMapDto | null
    version: string
    hasDoc: boolean
    hasBackend: boolean
    onsection: (s: BackstageSection) => void
    onback: () => void
    onopen: (kind: 'file' | 'folder') => void
    onopenpath: (path: string) => void
    onremoverecent: (path: string | null) => void
    onchooseblobmap: () => void
    onclearblobmap: () => void
    onclosedoc: () => void
    /** File → Save (Ctrl+S): `null` disables it. */
    onsave?: (() => void) | null
    /** File → Save as (Ctrl+Shift+S): `null` disables it. */
    onsaveas?: (() => void) | null
    /** The open document can be written as PBIP / PBIT (it has a local model). */
    canExport?: boolean
    onexport?: (kind: 'pbip' | 'pbit') => void
    /** File → Compare: with the files on disk or a picked file or folder; `null` without a document. */
    oncompare?: ((against: 'disk' | 'file' | 'folder') => void) | null
    /** Options and settings → Options (the AI page). */
    onoptions?: () => void
    /** The opt-in AI features are on (shown on the Options entry). */
    aiEnabled?: boolean
  } = $props()

  type Nav = { id: string; label: string; icon: IconName; section?: BackstageSection; enabled: boolean; onclick?: () => void; title?: string }

  const nav = $derived<Array<Nav | null>>([
    { id: 'home', label: t('backstage.nav.home'), icon: 'home', section: 'home', enabled: true },
    { id: 'new', label: t('backstage.nav.new'), icon: 'document', enabled: false },
    { id: 'open', label: t('backstage.nav.open'), icon: 'open', section: 'open', enabled: true },
    { id: 'save', label: t('backstage.nav.save'), icon: 'save', enabled: !!onsave, onclick: () => onsave?.(), title: t('backstage.saveTitle') },
    { id: 'saveas', label: t('backstage.nav.saveAs'), icon: 'save', enabled: !!onsaveas, onclick: () => onsaveas?.(), title: t('backstage.saveAsTitle') },
    null,
    { id: 'getdata', label: t('backstage.nav.getData'), icon: 'getData', enabled: false },
    { id: 'import', label: t('backstage.nav.import'), icon: 'importTheme', enabled: false },
    { id: 'export', label: t('backstage.nav.export'), icon: 'export', section: 'export', enabled: true },
    { id: 'compare', label: t('backstage.nav.compare'), icon: 'arrowBoth', section: 'compare', enabled: true },
    { id: 'publish', label: t('backstage.nav.publish'), icon: 'publish', enabled: false },
    null,
    { id: 'options', label: t('backstage.nav.options'), icon: 'settings', section: 'options', enabled: true },
    { id: 'about', label: t('backstage.nav.help'), icon: 'help', section: 'about', enabled: true },
    { id: 'close', label: t('backstage.nav.close'), icon: 'exit', enabled: hasDoc, onclick: onclosedoc },
  ])

  const blobText = $derived(
    blobMap?.path
      ? t('backstage.options.blobActive', {
          file: baseName(blobMap.path),
          env: blobMap.fromEnvironment ? ` (${blobMap.environmentVariable ?? 'DASHCRAFT_BLOB_MAP'})` : '',
        })
      : t('backstage.options.blobChoose'),
  )

  function when(ms: number): string {
    if (!ms) return ''
    const d = new Date(ms)
    return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' })
  }

  function keydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.stopPropagation()
      onback()
    }
  }

  function dirName(path: string): string {
    const i = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'))
    return i > 0 ? path.slice(0, i) : path
  }
</script>

{#snippet recentList(limit: number)}
  {#if recent.length === 0}
    <p class="muted">{t('recent.empty')}</p>
  {:else}
    <ul class="recent" aria-label={t('recent.listLabel')}>
      {#each recent.slice(0, limit) as r (r.path)}
        <li class:missing={!r.exists}>
          <button class="recent-item" disabled={!r.exists || !hasBackend} onclick={() => onopenpath(r.path)} title={r.exists ? r.path : `${r.path}\n${t('recent.notFoundNote')}`}>
            <Icon name={/\.[a-z]+$/i.test(r.fileName) ? 'document' : 'folder'} size={20} />
            <span class="recent-text">
              <span class="name">{r.fileName}</span>
              <span class="path">{dirName(r.path)}</span>
            </span>
            <span class="date">{r.exists ? when(r.openedAtMs) : t('recent.notFound')}</span>
          </button>
          <button class="remove" onclick={() => onremoverecent(r.path)} title={t('recent.remove')} aria-label={t('recent.removeLabel', { fileName: r.fileName })}>
            <Icon name="close" size={12} />
          </button>
        </li>
      {/each}
    </ul>
  {/if}
{/snippet}

<div class="backstage" role="dialog" aria-modal="true" aria-label={t('backstage.fileLabel')} tabindex="-1" use:modal onkeydown={keydown}>
  <nav class="side">
    <button class="back" onclick={onback} title={t('backstage.backTitle')} aria-label={t('backstage.back')}><Icon name="back" size={20} /></button>
    {#each nav as n, i (n?.id ?? `sep-${i}`)}
      {#if n === null}
        <hr />
      {:else}
        <button
          class="nav-item"
          class:active={n.section === section}
          disabled={!n.enabled}
          title={n.enabled ? (n.title ?? n.label) : NOT_AVAILABLE}
          onclick={() => (n.section ? onsection(n.section) : n.onclick?.())}
        >
          <Icon name={n.icon} size={20} />
          <span>{n.label}</span>
        </button>
      {/if}
    {/each}
  </nav>

  <section class="page" aria-label={nav.find((n) => n?.section === section)?.label ?? t('backstage.fileLabel')}>
    {#if section === 'home'}
      <h1>{t('opening.home.title')}</h1>
      <p class="lead muted">{t('opening.home.lead')}</p>
      <div class="tiles">
        <button class="tile" onclick={() => onopen('file')} disabled={!hasBackend} title={t('opening.home.openFileTitle')}>
          <Icon name="open" size={28} />
          <span>{t('opening.home.openFile')}</span>
        </button>
        <button class="tile" onclick={() => onopen('folder')} disabled={!hasBackend} title={t('opening.home.openFolderTitle')}>
          <Icon name="folder" size={28} />
          <span>{t('opening.home.openFolder')}</span>
        </button>
        <button class="tile" disabled title={t('common.notAvailable')}>
          <Icon name="document" size={28} />
          <span>{t('opening.home.blankReport')}</span>
        </button>
      </div>
      <h2>{t('recent.title')}</h2>
      {@render recentList(8)}
    {:else if section === 'open'}
      <h1>{t('opening.open.title')}</h1>
      <div class="open-actions">
        <button class="action" onclick={() => onopen('file')} disabled={!hasBackend}>
          <Icon name="open" size={24} />
          <span><strong>{t('opening.open.browse')}</strong><span class="muted">PBIX, PBIT, PBIP, BIM, TMDL, ABF, VPAX… (Ctrl+O)</span></span>
        </button>
        <button class="action" onclick={() => onopen('folder')} disabled={!hasBackend}>
          <Icon name="folder" size={24} />
          <span><strong>{t('opening.open.folder')}</strong><span class="muted">{t('opening.open.folderHint')}</span></span>
        </button>
      </div>
      <h2>
        {t('recent.title')}
        {#if recent.length > 0}<button class="link" onclick={() => onremoverecent(null)}>{t('opening.open.clearRecent')}</button>{/if}
      </h2>
      {@render recentList(20)}
    {:else if section === 'export'}
      <h1>{t('backstage.export.title')}</h1>
      <p class="muted">{t('backstage.export.leadBefore')} <code>dashcraft</code> {t('backstage.export.leadCommands')} (<code>convert.pbip</code>, <code>convert.pbit</code>) {t('backstage.export.leadAfter')}</p>
      <div class="open-actions">
        <button class="action" disabled={!hasBackend || !canExport} onclick={() => onexport?.('pbip')} title={canExport ? t('backstage.export.chooseFolder') : t('backstage.export.openFirst')}>
          <Icon name="folder" size={24} />
          <span><strong>{t('backstage.export.pbipTitle')}</strong><span class="muted">{t('backstage.export.pbipDetail')}</span></span>
        </button>
        <button class="action" disabled={!hasBackend || !canExport} onclick={() => onexport?.('pbit')} title={canExport ? t('backstage.export.templateTitle') : t('backstage.export.openFirst')}>
          <Icon name="document" size={24} />
          <span><strong>{t('backstage.export.pbitTitle')}</strong><span class="muted">{t('backstage.export.pbitDetail')}</span></span>
        </button>
        <button class="action" disabled title={NOT_AVAILABLE}>
          <Icon name="document" size={24} />
          <span><strong>{t('backstage.export.pdf')}</strong><span class="muted">{NOT_AVAILABLE}</span></span>
        </button>
      </div>
    {:else if section === 'compare'}
      <h1>{t('backstage.nav.compare')}</h1>
      <p class="muted">{t('backstage.compare.leadBefore')} <code>dashcraft</code> {t('backstage.compare.leadCommands')} (<code>doc.diff</code>).</p>
      <div class="open-actions">
        <button class="action" disabled={!hasBackend || !oncompare} onclick={() => oncompare?.('disk')} title={oncompare ? t('backstage.compare.diskTitle') : t('backstage.compare.openFirst')}>
          <Icon name="document" size={24} />
          <span><strong>{t('backstage.compare.disk')}</strong><span class="muted">{t('backstage.compare.diskDetail')}</span></span>
        </button>
        <button class="action" disabled={!hasBackend || !oncompare} onclick={() => oncompare?.('file')} title={oncompare ? t('backstage.compare.fileTitle') : t('backstage.compare.openFirst')}>
          <Icon name="open" size={24} />
          <span><strong>{t('backstage.compare.file')}</strong><span class="muted">PBIX, PBIT, PBIP, BIM, TMDL…</span></span>
        </button>
        <button class="action" disabled={!hasBackend || !oncompare} onclick={() => oncompare?.('folder')} title={oncompare ? t('backstage.compare.folderTitle') : t('backstage.compare.openFirst')}>
          <Icon name="folder" size={24} />
          <span><strong>{t('backstage.compare.folder')}</strong><span class="muted">{t('backstage.compare.folderDetail')}</span></span>
        </button>
      </div>
    {:else if section === 'options'}
      <h1>{t('backstage.nav.options')}</h1>
      <div class="open-actions">
        <button class="action" onclick={onoptions} disabled={!hasBackend || !onoptions}>
          <Icon name="settings" size={24} />
          <span>
            <strong>{t('backstage.options.options')}</strong>
            <span class="muted">{t('backstage.options.aiDetail', { state: aiEnabled ? t('backstage.options.on') : t('backstage.options.off') })}</span>
          </span>
        </button>
        <button class="action" onclick={onchooseblobmap} disabled={!hasBackend}>
          <Icon name="blob" size={24} />
          <span>
            <strong>{t('backstage.options.blobTitle')}</strong>
            <span class="muted">{blobText}</span>
          </span>
        </button>
        {#if blobMap?.path}
          <button class="action" onclick={onclearblobmap}>
            <Icon name="close" size={24} />
            <span><strong>{t('backstage.options.stopBlob')}</strong><span class="muted">{t('backstage.options.stopBlobDetail')}</span></span>
          </button>
        {/if}
      </div>
    {:else}
      <h1>{t('backstage.about.title')}</h1>
      <p><strong>DashCraft {version}</strong> — {t('backstage.about.lead')}</p>
      <h2>{t('backstage.about.noticeHeading')}</h2>
      <p class="muted small">{t('backstage.about.noticeBeforeFile')} <code>NOTICE</code> {t('backstage.about.noticeBeforePath')} <code>licenses/NOTICE</code>{t('backstage.about.noticeBeforeMit')} <code>licenses/LICENSE-MIT</code>{t('backstage.about.noticeBeforeApache')} <code>licenses/LICENSE-APACHE</code>{t('backstage.about.noticeEnd')}</p>
      <h2>{t('backstage.about.thirdPartyHeading')}</h2>
      <ul class="notices">
        <li><strong>Fluent UI System Icons</strong> — {t('backstage.about.iconsLicense')} (<code>src/assets/icons/LICENSE</code>).</li>
        <li><strong>Selawik</strong> {t('backstage.about.selawikLicense')} (<code>src/assets/fonts/OFL.txt</code>).</li>
      </ul>
      <p class="muted small">{t('backstage.about.everyBundled')} <code>licenses/THIRD_PARTY_NOTICES.md</code>.</p>
    {/if}
  </section>
</div>

<style>
  .backstage {
    position: fixed;
    top: var(--titlebar-height);
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 200;
    display: flex;
    background: var(--color-pane);
  }

  .backstage:focus {
    outline: none;
  }

  .side {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 2px;
    width: 220px;
    padding: 8px 8px 16px;
    overflow: auto;
    background: var(--color-chrome);
    border-right: 1px solid var(--color-border);
  }

  .back {
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    margin-bottom: 8px;
    border: none;
    border-radius: 50%;
    background: transparent;
    cursor: pointer;
  }

  .back:hover {
    background: var(--color-hover);
  }

  .nav-item {
    display: flex;
    align-items: center;
    gap: 12px;
    height: 38px;
    padding: 0 12px;
    border: none;
    border-radius: 4px;
    background: transparent;
    font-size: 14px;
    text-align: left;
    cursor: pointer;
  }

  .nav-item:hover:not(:disabled) {
    background: var(--color-hover);
  }

  .nav-item.active {
    background: var(--color-pane);
    box-shadow: inset 3px 0 0 var(--color-brand);
    font-weight: 600;
  }

  .nav-item:disabled {
    color: var(--color-text-disabled);
    cursor: default;
  }

  hr {
    width: 100%;
    margin: 6px 0;
    border: none;
    border-top: 1px solid var(--color-border);
  }

  .page {
    flex: 1;
    min-width: 0;
    padding: 28px 40px;
    overflow: auto;
  }

  h1 {
    margin: 0 0 8px;
    font-size: 28px;
    font-weight: 300;
  }

  h2 {
    display: flex;
    align-items: baseline;
    gap: 16px;
    margin: 28px 0 8px;
    font-size: 16px;
    font-weight: 600;
  }

  .lead {
    margin: 0 0 20px;
    font-size: 14px;
  }

  .tiles {
    display: flex;
    gap: 12px;
  }

  .tile {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 150px;
    height: 104px;
    border: 1px solid var(--color-border);
    border-radius: 6px;
    background: var(--color-pane);
    box-shadow: 0 1px 2px rgb(0 0 0 / 0.08);
    cursor: pointer;
  }

  .tile:hover:not(:disabled) {
    border-color: var(--color-brand);
  }

  .tile:disabled {
    color: var(--color-text-disabled);
    cursor: default;
  }

  .open-actions {
    display: flex;
    flex-direction: column;
    gap: 4px;
    max-width: 640px;
    margin-top: 12px;
  }

  .action {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 10px 14px;
    border: none;
    border-radius: 4px;
    background: transparent;
    text-align: left;
    cursor: pointer;
  }

  .action > span {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .action:hover:not(:disabled) {
    background: var(--color-hover);
  }

  .action:disabled {
    color: var(--color-text-disabled);
    cursor: default;
  }

  .recent {
    max-width: 860px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .recent li {
    display: flex;
    align-items: center;
    border-bottom: 1px solid var(--color-border);
  }

  .recent-item {
    display: flex;
    flex: 1;
    align-items: center;
    gap: 12px;
    min-width: 0;
    padding: 8px 10px;
    border: none;
    background: transparent;
    text-align: left;
    cursor: pointer;
  }

  .recent-item:hover:not(:disabled) {
    background: var(--color-hover);
  }

  .recent-item:disabled {
    cursor: default;
  }

  .missing .recent-item {
    color: var(--color-text-disabled);
  }

  .recent-text {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }

  .name {
    font-weight: 600;
  }

  .path {
    overflow: hidden;
    color: var(--color-text-muted);
    font-size: 12px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .date {
    flex: none;
    color: var(--color-text-muted);
    font-size: 12px;
  }

  .remove {
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    border: none;
    border-radius: 4px;
    background: transparent;
    color: var(--color-text-muted);
    cursor: pointer;
  }

  .remove:hover {
    background: var(--color-hover);
  }

  .link {
    padding: 0;
    border: none;
    background: transparent;
    color: var(--color-brand);
    font-size: 12px;
    font-weight: 400;
    cursor: pointer;
  }

  .notices {
    padding-left: 18px;
    line-height: 1.8;
  }

  .small {
    font-size: 12px;
  }
</style>
