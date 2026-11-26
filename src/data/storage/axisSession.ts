let claimed = false;

export function claimAxisAnimation(): boolean {
  if (claimed) return false;
  claimed = true;
  try {
    const key = 'northstar:axis-played';
    if (window.sessionStorage.getItem(key)) return false;
    window.sessionStorage.setItem(key, '1');
  } catch {
    // A blocked browser storage backend still permits one animation per document.
  }
  return true;
}
