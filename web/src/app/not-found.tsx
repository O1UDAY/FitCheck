import Link from "next/link";
export default function NotFound() { return <main className="page grid gap-4 justify-items-start"><h1>Nothing hangs here</h1><p>That page does not exist, or it belongs to someone else.</p><Link className="btn" href="/">Go home</Link></main>; }
