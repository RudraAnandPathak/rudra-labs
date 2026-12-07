import { SOURCE_REGISTRY } from '../content';

export interface ResolvedSource { label: string; publisher: string; url?: string; type: 'primary' | 'secondary' | 'tertiary' | 'heritage'; note?: string; isSearch?: boolean }

/** Turn a source shorthand into a citation. Never invents a URL beyond documented URL patterns. */
export function resolveSource(key: string): ResolvedSource {
  const i = key.indexOf(':');
  const kind = key.slice(0, i), val = key.slice(i + 1);
  switch (kind) {
    case 'wp': return { label: val.replace(/_/g, ' '), publisher: 'Wikipedia (English)', url: `https://en.wikipedia.org/wiki/${encodeURIComponent(val).replace(/%2C/g, ',')}`, type: 'tertiary', note: 'Community encyclopedia — check its cited references.' };
    case 'brit': return { label: `“${val}”`, publisher: 'Encyclopaedia Britannica (search)', url: `https://www.britannica.com/search?query=${encodeURIComponent(val)}`, type: 'tertiary', isSearch: true };
    case 'whe': return { label: `“${val}”`, publisher: 'World History Encyclopedia (search)', url: `https://www.worldhistory.org/search/?q=${encodeURIComponent(val)}`, type: 'tertiary', isSearch: true };
    case 'unesco': return { label: `World Heritage List entry ${val}`, publisher: 'UNESCO World Heritage Centre', url: `https://whc.unesco.org/en/list/${val}`, type: 'heritage' };
    case 'src': {
      const r = SOURCE_REGISTRY[val];
      if (!r) return { label: key, publisher: 'Unknown source (missing from registry)', type: 'secondary' };
      return { label: r.title, publisher: r.publisher, url: r.url, type: r.type, note: r.note };
    }
    default: return { label: key, publisher: 'Unrecognised source key', type: 'secondary' };
  }
}
