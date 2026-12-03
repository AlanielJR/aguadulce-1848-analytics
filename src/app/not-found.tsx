import Link from "next/link";

export default function NotFound() {
  return (
    <div className="card mx-auto my-20 max-w-lg p-10 text-center">
      <p className="font-display text-7xl font-extrabold text-gold-gradient">404</p>
      <p className="mt-2 font-display text-2xl font-bold uppercase">Fuera de juego</p>
      <p className="mt-2 text-sm text-ink-2">Esta página o partido no existe.</p>
      <Link href="/" className="mt-6 inline-block rounded-xl bg-gold px-5 py-2.5 font-semibold text-navy-950">
        Volver al inicio
      </Link>
    </div>
  );
}
