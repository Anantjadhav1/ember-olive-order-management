import type { Config } from '@react-router/dev/config';

export default {
  appDirectory: 'app',
  // Server-side rendering is on for every route. Public pages (landing, menu, dish pages)
  // fetch their data in server loaders; authenticated pages render a skeleton on the
  // server and load their data in the browser via `clientLoader` + TanStack Query.
  ssr: true,
} satisfies Config;
