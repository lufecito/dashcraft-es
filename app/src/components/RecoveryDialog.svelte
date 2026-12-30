<script lang="ts">
  import Modal from './Modal.svelte'
  import type { RecoveryJournal } from '../lib/backend'
  import { baseName, formatTimestamp } from '../lib/format'
  import { t, tCount } from '../lib/i18n'

  // Document recovery: unsaved edits left by a session that ended without saving (DashCraft
  // stopped unexpectedly), as Power BI Desktop offers after a crash. Restore reopens the file
  // with the edits (still unsaved); Open saved opens the file as saved and, like Decide later,
  // keeps the edits to ask again next start; Discard deletes them.
  let {
    journals,
    pending,
    onrestore,
    onopensaved,
    ondiscard,
    onclose,
  }: {
    journals: RecoveryJournal[]
    /** The journal being restored or discarded. */
    pending: string | null
    onrestore: (id: string) => void
    onopensaved: (id: string) => void
    ondiscard: (id: string) => void
    onclose: () => void
  } = $props()

  const fileName = (path: string | null | undefined) => (path ? baseName(path) : t('system.recovery.unknownFile'))

  function blocker(j: RecoveryJournal): string | null {
    if (j.problem) return j.problem
    if (!j.sourceExists) return t('system.recovery.fileGone')
    return null
  }
</script>

<Modal title={t('system.recovery.title')} width={620} {onclose}>
  <p>{t('system.recovery.intro')}</p>
  <ul class="journals" aria-label={t('system.recovery.listLabel')}>
    {#each journals as j (j.recoveryId)}
      {@const problem = blocker(j)}
      {@const updated = formatTimestamp(j.updated)}
      <li>
        <div class="info">
          <strong>{fileName(j.path)}</strong>
          <span class="path" title={j.path ?? ''}>{j.path ?? ''}</span>
          <span class="meta">
            {tCount('system.recovery.unsavedEditOne', 'system.recovery.unsavedEditOther', j.edits)}{#if j.lastEdit}{t('system.recovery.last', { edit: j.lastEdit })}{/if}{#if updated}; {updated}{/if}
          </span>
          {#if problem}<span class="problem" role="note">⚠ {problem}</span>{/if}
        </div>
        <div class="actions">
          <button class="primary" disabled={problem !== null || pending !== null} onclick={() => onrestore(j.recoveryId)} aria-label={t('system.recovery.restoreLabel', { file: fileName(j.path) })}>{t('system.recovery.restore')}</button>
          <button disabled={!j.path || !j.sourceExists || pending !== null} onclick={() => onopensaved(j.recoveryId)} aria-label={t('system.recovery.openSavedLabel', { file: fileName(j.path) })} title={t('system.recovery.openSavedTitle')}>{t('system.recovery.openSaved')}</button>
          <button disabled={pending !== null} onclick={() => ondiscard(j.recoveryId)} aria-label={t('system.recovery.discardLabel', { file: fileName(j.path) })}>{t('system.recovery.discard')}</button>
        </div>
      </li>
    {/each}
  </ul>
  {#snippet footer()}
    <button onclick={onclose} disabled={pending !== null}>{t('system.recovery.later')}</button>
  {/snippet}
</Modal>

<style>
  .journals {
    display: flex;
    flex-direction: column;
    gap: 8px;
    max-height: min(360px, calc(100vh - 260px));
    margin: 8px 0 0;
    padding: 0;
    overflow: auto;
    list-style: none;
  }

  li {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 10px;
    border: 1px solid var(--color-border);
    border-radius: 4px;
  }

  .info {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    gap: 2px;
  }

  .path {
    overflow: hidden;
    color: var(--color-text-muted);
    font-size: 12px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .meta {
    font-size: 12px;
  }

  .problem {
    color: var(--color-danger);
    font-size: 12px;
  }

  .actions {
    display: flex;
    flex: none;
    gap: 6px;
  }
</style>
