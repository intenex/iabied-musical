/** Old open tabs can request a lazy chunk removed by a new release. */
const recoveryKey = 'observatory:room-load-recovery';
export function claimRoomRecovery(storage: Pick<Storage, 'getItem' | 'setItem'>, buildUrl: string, dataIsDurable = true): boolean {
  // A refresh would discard records held only in memory after a failed save.
  // Do not consume the retry allowance; a later successful save can permit it.
  if (!dataIsDurable) return false;
  try {
    // No time-based expiry: a slow persistent timeout must not reload forever.
    if (storage.getItem(recoveryKey) === buildUrl) return false;
    storage.setItem(recoveryKey, buildUrl);
    return true;
  } catch {
    // Without a durable reload guard, leave the explicit retry button available.
    return false;
  }
}

export function installRoomRecovery(buildUrl: string, canReload: () => boolean = () => true) {
  let recovering = false;
  const onPreloadError = (event: Event) => {
    if (recovering || !navigator.onLine) return;
    let claimed = false;
    try { claimed = claimRoomRecovery(sessionStorage, buildUrl, canReload()); } catch { /* storage can be disabled */ }
    if (!claimed) return;
    recovering = true;
    // Preserve the URL, trail context, and saved notes. Only retry a failed asset
    // load, never an application/rendering exception. A persistent failure goes
    // to the room boundary after this one bounded refresh.
    event.preventDefault();
    location.reload();
  };
  addEventListener('vite:preloadError', onPreloadError);
  return () => removeEventListener('vite:preloadError', onPreloadError);
}
