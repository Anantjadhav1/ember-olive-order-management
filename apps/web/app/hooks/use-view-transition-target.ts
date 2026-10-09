import { useLocation, useNavigation, useViewTransitionState } from 'react-router';

/**
 * True while a view transition is navigating TO `path`.
 *
 * React Router's `useViewTransitionState` is also true for the page being left, which
 * would give two elements the same `view-transition-name` (the browser then aborts the
 * transition). The destination is the pending navigation's location while the old page
 * is captured, and the current location once the new page has rendered.
 */
export function useViewTransitionTarget(path: string): boolean {
  const transitioning = useViewTransitionState(path);
  const navigation = useNavigation();
  const location = useLocation();
  const destination = navigation.location ?? location;
  return transitioning && destination.pathname === path;
}
