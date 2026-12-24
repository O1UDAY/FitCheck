import { notFound } from "next/navigation";
import Lab from "./lab";
/** A bench for making the catalogue pictures (tools/body/catalogue.mjs). It does not exist on the published site. */
export default function Page() { if (process.env.NODE_ENV === "production") notFound(); return <Lab />; }
