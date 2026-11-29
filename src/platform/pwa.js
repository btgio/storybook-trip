// Offline install and safe updates.
//
// This is the only file in the game allowed to touch the network, and all it
// does is ask the browser to re-check this game's own service worker at this
// game's own address. Nothing about the family is ever sent anywhere.
//
// Update rule: a new build downloads in the background and waits. It takes
// over at the next cold start, or right away when canApplyNow() says the
// player is somewhere safe (the title screen). Never during a ride.

export async function initPWA({ onChange, canApplyNow = () => true } = {}) {
  const status = {
    supported: 'serviceWorker' in navigator,
    offlineReady: false,
    updateWaiting: false,
  };
  const emit = () => onChange && onChange({ ...status });

  if (!status.supported) {
    emit();
    return { status, checkNow: async () => {}, applyIfSafe: () => {} };
  }

  // On a first install the new worker claims this page; that is not an
  // update, so only reload when a worker was already in control.
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    location.reload();
  });

  let registration;
  try {
    registration = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
  } catch {
    emit();
    return { status, checkNow: async () => {}, applyIfSafe: () => {} };
  }

  const applyIfSafe = () => {
    status.offlineReady = Boolean(registration.active);
    status.updateWaiting = Boolean(registration.waiting) && Boolean(navigator.serviceWorker.controller);
    emit();
    if (status.updateWaiting && canApplyNow()) {
      registration.waiting.postMessage('activate-now');
    }
  };

  const watch = (worker) => {
    if (worker) worker.addEventListener('statechange', applyIfSafe);
  };
  registration.addEventListener('updatefound', () => watch(registration.installing));
  watch(registration.installing);
  watch(registration.waiting);
  navigator.serviceWorker.ready.then(applyIfSafe);
  applyIfSafe();

  const checkNow = () => registration.update().catch(() => {});
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkNow();
  });

  return { status, checkNow, applyIfSafe };
}
