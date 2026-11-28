const noop = () => {};

const DISABLED_HAPTICS = Object.freeze({
  tick: noop,
  done: noop,
  enabled: false,
  setEnabled: noop,
  toggle: noop,
});

export function setGlobalHapticsEnabled(_enabled: boolean) {}

export function getGlobalHapticsEnabled() {
  return false;
}

/**
 * Silent haptics hook for v1.0.0 MVP.
 * Disables hardware vibration motors to eliminate harsh motor buzzing on budget Android devices.
 * Returns a referentially stable singleton so effects/callbacks never re-run on renders.
 */
export function useHaptics(_initialEnabled?: boolean) {
  return DISABLED_HAPTICS;
}
