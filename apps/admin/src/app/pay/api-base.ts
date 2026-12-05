import { apiBaseUrl } from '@exam-prep/config';

/**
 * The payer's browser calls the API directly, so use its public address.
 * API_PUBLIC_URL is needed only when API_INTERNAL_URL is a private address.
 */
export function publicApiBase() {
  return process.env.API_PUBLIC_URL
    ? apiBaseUrl(process.env.API_PUBLIC_URL, 'API_PUBLIC_URL')
    : apiBaseUrl(process.env.API_INTERNAL_URL, 'API_INTERNAL_URL');
}
