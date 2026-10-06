import Link from "next/link";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-16">
      <main className="max-w-2xl text-center">
        <h1 className="text-5xl font-bold tracking-tight mb-4">Jay Watch</h1>
        <p className="text-xl text-zinc-600 dark:text-zinc-400 mb-8">
          Find artists, service providers and experts near you.
        </p>
        <div className="flex gap-4 justify-center">
          <Link
            href="/register"
            className="rounded bg-black text-white px-6 py-3 font-medium hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
          >
            Get started
          </Link>
          <Link
            href="/login"
            className="rounded border border-zinc-300 dark:border-zinc-700 px-6 py-3 font-medium hover:bg-zinc-100 dark:hover:bg-zinc-900"
          >
            Log in
          </Link>
        </div>
      </main>
    </div>
  );
}