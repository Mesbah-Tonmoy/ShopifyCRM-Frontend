import { useRoute } from 'vue-router';

/**
 * Read `token` and `email` from an emailed link (?token=…&email=…), then take
 * them out of the address bar so the token does not linger in browser
 * history or leak to another site through the Referer header.
 */
export function useEmailedLink(): { token: string; email: string } {
  const route = useRoute();

  const token = typeof route.query.token === 'string' ? route.query.token : '';
  const email = typeof route.query.email === 'string' ? route.query.email : '';

  if (token) {
    window.history.replaceState(window.history.state, '', route.path);
  }

  return { token, email };
}
