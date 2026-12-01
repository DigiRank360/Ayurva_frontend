const MLM_PORTAL_URL = import.meta.env.DEV
    ? 'http://localhost:5174'
    : (import.meta.env.VITE_MLM_PANEL_URL || '');

const AFFILIATE_PORTAL_URL = import.meta.env.DEV
    ? (import.meta.env.VITE_AFFILIATE_URL || 'http://localhost:5002')
    : (import.meta.env.VITE_AFFILIATE_URL || '');

export function getMlmPortalUrl({ register = false, referralCode = '' } = {}) {
    if (!MLM_PORTAL_URL) return null;

    const portalUrl = new URL(MLM_PORTAL_URL, window.location.origin);
    if (register) portalUrl.searchParams.set('register', 'true');
    if (referralCode) portalUrl.searchParams.set('ref', referralCode);
    return portalUrl.toString();
}

export function getAffiliatePortalUrl() {
    return AFFILIATE_PORTAL_URL || null;
}
