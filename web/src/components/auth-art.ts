const F = [150, 40, 700, 1740], at = (n: string, b: number[]) => [n, ((b[0] - F[0]) / F[2]) * 100, ((b[1] - F[1]) / F[3]) * 100, (b[2] / F[2]) * 100] as [string, number, number, number];
/** One dressed studio form, built from the same renders as the sample wardrobe. */
export const imageSet = [at("form", [215, 50, 570, 1720]), at("boots_front", [385, 1600, 230, 175]), at("trousers", [330, 770, 340, 940]), at("knit", [240, 290, 520, 600]), at("coat_front", [240, 280, 520, 980]), at("scarf", [395, 270, 210, 560])];
