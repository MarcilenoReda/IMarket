import { useEffect } from 'react';

interface Meta {
  title: string;
  description?: string;
  image?: string | null;
  /** Private pages (account, dashboards, checkout) must not be indexed. */
  noIndex?: boolean;
}

const SITE = 'MarketHub';
const DEFAULT_DESCRIPTION =
  'MarketHub is a local marketplace to discover pre-loved and new products from sellers near you.';

function setMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

/** Per-route document metadata for the SPA. */
export function usePageMeta({ title, description, image, noIndex }: Meta) {
  useEffect(() => {
    const full = title ? `${title} · ${SITE}` : `${SITE} — Buy and sell locally`;
    document.title = full;
    const desc = description ?? DEFAULT_DESCRIPTION;
    setMeta('name', 'description', desc);
    setMeta('property', 'og:title', full);
    setMeta('property', 'og:description', desc);
    setMeta('property', 'og:url', window.location.href);
    if (image) setMeta('property', 'og:image', new URL(image, window.location.origin).href);
    setMeta('name', 'robots', noIndex ? 'noindex, nofollow' : 'index, follow');
  }, [title, description, image, noIndex]);
}
