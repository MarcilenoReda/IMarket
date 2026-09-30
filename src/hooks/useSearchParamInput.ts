import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useDebounce } from './useDebounce';

/**
 * A text input bound to a URL query param with debouncing: typing updates the
 * input instantly and the URL (and therefore the API query) after a pause.
 * Resets `page` whenever the search term changes.
 */
export function useSearchParamInput(key = 'q', delay = 350) {
  const [params, setParams] = useSearchParams();
  const urlValue = params.get(key) ?? '';
  const [value, setValue] = useState(urlValue);
  const debounced = useDebounce(value.trim(), delay);

  // URL changed elsewhere (back button, "clear filters") → reflect it in the input.
  const [synced, setSynced] = useState(urlValue);
  if (urlValue !== synced) {
    setSynced(urlValue);
    if (urlValue !== value.trim()) setValue(urlValue);
  }

  useEffect(() => {
    setParams(
      (prev) => {
        if ((prev.get(key) ?? '') === debounced) return prev;
        const next = new URLSearchParams(prev);
        if (debounced) next.set(key, debounced);
        else next.delete(key);
        next.delete('page');
        return next;
      },
      { replace: true },
    );
  }, [debounced, key, setParams]);

  return [value, setValue] as const;
}
