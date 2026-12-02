import Link from "next/link";

/** Small follow-up link shown under a "limit reached" error. */
export function LimitLink({ href }: { href?: string }) {
  if (!href) return null;
  return (
    <p className="mt-1 text-sm">
      <Link href={href} className="underline">
        {href.startsWith("/account") ? "See Pro" : "See your options"}
      </Link>
    </p>
  );
}
