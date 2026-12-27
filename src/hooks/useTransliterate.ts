import { useState, useEffect } from 'react';

export function useTransliterate(text: string, lang: string): string {
  const [translated, setTranslated] = useState(text);

  useEffect(() => {
    if (lang !== 'bn' || !text) {
      setTranslated(text);
      return;
    }
    
    let isMounted = true;

    const doTransliterate = async () => {
      try {
        const words = text.split(' ');
        const translatedWords = await Promise.all(words.map(async word => {
            if (!word.trim()) return word;
            const res = await fetch(`https://inputtools.google.com/request?text=${encodeURIComponent(word)}&itc=bn-t-i0-und&num=1`);
            const data = await res.json();
            if (data[0] === 'SUCCESS' && data[1] && data[1][0] && data[1][0][1]) {
                return data[1][0][1][0];
            }
            return word;
        }));
        
        if (isMounted) {
            setTranslated(translatedWords.join(' '));
        }
      } catch (e) {
        if (isMounted) {
            setTranslated(text);
        }
      }
    };
    
    // Simple debounce to avoid spamming the API when typing
    const timeout = setTimeout(() => {
        doTransliterate();
    }, 500);

    return () => {
        isMounted = false;
        clearTimeout(timeout);
    };
  }, [text, lang]);

  return translated;
}
