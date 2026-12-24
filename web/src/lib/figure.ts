import marks from "./sample-points.json";
import { slotOf, type Item, type Slot } from "./items";
type Box = [number, number, number, number];
/** The studio form lives in a 1000 by 2000 space. These numbers match the renders in tools/garments. */
export const FRAME: Box = [150, 40, 700, 1740], FORM_BOX: Box = [215, 50, 570, 1720];
export const POINTS: Record<string, [number, number]> = { lShoulder: [362, 372], rShoulder: [638, 372], lElbow: [336, 600], rElbow: [664, 600], lWrist: [304, 800], rWrist: [696, 800], lHip: [402, 810], rHip: [598, 810], lKnee: [440, 1200], rKnee: [560, 1200], lAnkle: [450, 1650], rAnkle: [550, 1650] };
export const SAMPLE_BOX: Record<string, Box> = { coat: [240, 280, 520, 980], leather: [245, 280, 510, 590], blazer: [245, 280, 510, 640], hoodie: [235, 215, 530, 675], knit: [240, 290, 520, 600], shirt: [245, 285, 510, 640], tee: [275, 300, 450, 590], teeblack: [275, 300, 450, 590], jeans: [325, 770, 350, 940], trousers: [330, 770, 340, 940], cargo: [310, 770, 380, 940], sneakers: [385, 1600, 230, 175], boots: [385, 1600, 230, 175], loafers: [385, 1600, 230, 175], scarf: [395, 270, 210, 560], beanie: [394, 14, 212, 152], sunglasses: [425, 125, 150, 60], watch: [675, 772, 38, 76], bag: [196, 884, 180, 196] };
const SLOT_BOX: Record<Slot, Box> = { base: [265, 300, 470, 590], shirt: [245, 285, 510, 640], mid: [240, 285, 520, 620], outer: [240, 280, 520, 720], bottom: [325, 770, 350, 940], shoes: [385, 1600, 230, 175], head: [410, 40, 180, 130], eyes: [425, 125, 150, 60], neck: [415, 290, 170, 420], wrist: [675, 772, 38, 76], hand: [196, 884, 180, 196], waist: [390, 775, 220, 40], gloves: [255, 800, 90, 110], jewellery: [440, 300, 120, 150], umbrella: [690, 880, 90, 520], basic: [400, 780, 200, 150] };
export const boxOf = (i: Item): Box => (i.sample_key && SAMPLE_BOX[i.sample_key]) || (i.subcategory === "Shorts" ? [325, 770, 350, 430] : i.subcategory === "Coat" ? [240, 280, 520, 980] : SLOT_BOX[slotOf(i)]);
export const Z: Record<Slot, number> = { shoes: 10, bottom: 20, wrist: 28, base: 30, jewellery: 34, waist: 36, shirt: 40, mid: 50, outer: 60, neck: 65, gloves: 66, head: 70, eyes: 72, hand: 75, umbrella: 76, basic: 5 };
/** Joints on the sample pictures, written by tools/body/catalogue.mjs as fractions of each picture. */
export const MARKS = marks as unknown as Record<string, Record<string, [number, number]>>;
/** Shoes have a second picture from the front, and tops one without the inside of the back, for use when worn. */
export const WORN: Record<string, string> = { coat: "coat_front", leather: "leather_front", blazer: "blazer_front", hoodie: "hoodie_front", shirt: "shirt_front", knit: "knit_front", sneakers: "sneakers_front", boots: "boots_front", loafers: "loafers_front" };
export const wornImage = (i: Item, img: string) => (i.sample_key && WORN[i.sample_key] ? `/garments/${WORN[i.sample_key]}.webp` : img);
export const inFrame = (b: Box) => ({ left: `${((b[0] - FRAME[0]) / FRAME[2]) * 100}%`, top: `${((b[1] - FRAME[1]) / FRAME[3]) * 100}%`, width: `${(b[2] / FRAME[2]) * 100}%`, height: `${(b[3] / FRAME[3]) * 100}%` });
