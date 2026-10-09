import { data } from 'react-router';

export function meta() {
  return [{ title: 'Page not found · EMBER & OLIVE' }];
}

/** Any unknown URL returns a real 404, rendered by the root error boundary. */
export function loader() {
  throw data(null, { status: 404, statusText: 'Not Found' });
}

export default function NotFound() {
  return null;
}
