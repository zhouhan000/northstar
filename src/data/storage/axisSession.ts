type AxisStorage = Pick<Storage, 'getItem' | 'setItem'>;

export function createAxisAnimationClaim(readStorage: () => AxisStorage) {
  let claimed = false;
  return () => {
    if (claimed) return false;
    claimed = true;
    try {
      const storage = readStorage();
      const key = 'northstar:axis-played';
      if (storage.getItem(key)) return false;
      storage.setItem(key, '1');
    } catch {
      // Blocked browser storage still permits one animation per document.
    }
    return true;
  };
}

export const claimAxisAnimation = createAxisAnimationClaim(
  () => window.sessionStorage,
);
