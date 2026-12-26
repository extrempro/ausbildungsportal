import { useEffect, useState } from 'react';
import { Icon } from '../icons';

/** Knopf „Nach oben“: erscheint erst, wenn man ein Stück gescrollt hat; während der Führung nicht (`aus`). */
export function NachOben({ aus }: { aus: boolean }) {
  const [weitUnten, setWeitUnten] = useState(false);
  useEffect(() => {
    const pruefe = () => setWeitUnten(window.scrollY > 700);
    pruefe();
    window.addEventListener('scroll', pruefe, { passive: true });
    return () => window.removeEventListener('scroll', pruefe);
  }, []);
  if (!weitUnten || aus) return null;
  return (
    <button
      type="button"
      className="nach-oben nicht-drucken"
      aria-label="Nach oben"
      title="Nach oben"
      onClick={() => {
        window.scrollTo({
          top: 0,
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
            ? 'auto'
            : 'smooth',
        });
        document.getElementById('inhalt')?.focus({ preventScroll: true });
      }}
    >
      <Icon name="oben" groesse={22} />
    </button>
  );
}
