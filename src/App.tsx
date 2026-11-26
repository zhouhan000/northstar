import { useEffect } from 'react';
import { RouterProvider } from 'react-router-dom';
import type { createAppRouter } from '@/routes';
import type { Store } from '@/store';
import { WorkspaceProvider } from '@/ui/workspace';

export default function App({
  store,
  router,
}: {
  store: Store;
  router: ReturnType<typeof createAppRouter>;
}) {
  useEffect(() => {
    void store.start();
  }, [store]);
  return (
    <WorkspaceProvider store={store}>
      <RouterProvider router={router} />
    </WorkspaceProvider>
  );
}
