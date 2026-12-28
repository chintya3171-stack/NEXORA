import Link from 'next/link';
import type { ReactNode } from 'react';
export function AuthShell({ title, children }: { title: string; children: ReactNode }) {
  return <main className="container min-h-[75vh] py-16"><div className="glass mx-auto max-w-md rounded-3xl p-7 md:p-9"><Link href="/" className="eyebrow">NEXORA</Link><h1 className="mt-5 text-2xl font-bold">{title}</h1>{children}</div></main>;
}
export function AuthInput({ name, label, type = 'text', autoComplete }: { name: string; label: string; type?: string; autoComplete?: string }) {
  return <label className="mt-5 block text-sm"><span className="mb-2 block">{label}</span><input className="w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-white outline-none focus:border-[#10a879]" name={name} type={type} autoComplete={autoComplete} required /></label>;
}
