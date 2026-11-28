let lastNavigationAtMs = 0;

/**
 * Prevents rapid double-taps from pushing duplicate routes or starting
 * overlapping audio sessions while a transition animation is in flight.
 */
export function canNavigate(cooldownMs = 650): boolean {
  const now = Date.now();
  if (now >= lastNavigationAtMs && now - lastNavigationAtMs < cooldownMs) {
    return false;
  }
  lastNavigationAtMs = now;
  return true;
}
