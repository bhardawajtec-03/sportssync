/**
 * Backend API Adapter for Facet
 * Configure API_BASE_URL to connect your backend server.
 */
export const API_BASE_URL = window.FACET_API_URL || '';

async function request(method, path, body = null) {
  if (!API_BASE_URL) {
    return {
      success: false,
      data: null,
      error: 'Backend not connected. Set window.FACET_API_URL or API_BASE_URL in api.js.',
    };
  }
  try {
    const res = await fetch(`${API_BASE_URL.replace(/\/$/, '')}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      return { success: false, data: null, error: json?.error || res.statusText };
    }
    return { success: true, data: json, error: null };
  } catch (err) {
    return { success: false, data: null, error: err.message || 'Network error' };
  }
}

export const signIn = (email, password) => request('POST', '/auth/login', { email, password });
export const fetchMaterials = () => request('GET', '/materials');
export const fetchPricing = () => request('GET', '/pricing');
export const createStudioSession = () => request('POST', '/studio/sessions');
