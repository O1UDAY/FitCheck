/** The page colour of each look, for the parts a phone draws itself. The same values are --bg in globals.css, and a test compares them. */
export const BACKS: Record<string, string> = { gallery: "#eae9e4", atelier: "#e9e8df", cyber: "#0b0c0f", board: "#dccfb9", closet: "#24170f", street: "#ffffff" };
export const backOf = (t?: string | null) => BACKS[t ?? ""] ?? BACKS.gallery;
