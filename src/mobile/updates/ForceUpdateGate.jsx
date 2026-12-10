import { useEffect, useState } from 'react';
import { checkPlayForceUpdate } from './forceUpdate.js';
import { ForceUpdateScreen } from './ForceUpdateScreen.jsx';

/**
 * Login and the rest of the app show immediately.
 * The Play update check runs in the background. If an immediate update is
 * required, the update screen replaces the app after Play answers.
 */
export function ForceUpdateGate({ children }) {
  const [needsUpdate, setNeedsUpdate] = useState(false);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const { needsUpdate: required } = await checkPlayForceUpdate();
      if (cancelled) return;
      setNeedsUpdate(required);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (needsUpdate) {
    return <ForceUpdateScreen />;
  }

  return children;
}
