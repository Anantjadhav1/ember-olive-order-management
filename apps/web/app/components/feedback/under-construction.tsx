import { Link } from 'react-router';
import { Button } from '~/components/ui/button';

/** Temporary page shown for routes whose feature lands in a later build phase. */
export function UnderConstruction({ title, phase }: { title: string; phase: string }) {
  return (
    <section className="container-page py-section">
      <p className="eyebrow text-ember-600">Arriving in {phase}</p>
      <h1 className="mt-4 font-display text-display-lg">{title}</h1>
      <p className="mt-5 max-w-xl text-lg text-charcoal-700">
        This screen is part of the routing structure and is implemented in a later build phase.
      </p>
      <Button asChild variant="outline" size="lg" className="mt-8">
        <Link to="/">Back home</Link>
      </Button>
    </section>
  );
}
