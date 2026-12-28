import { describe, expect, it } from "vitest";
import type { ShowDataset } from "../src/domain/schema";
import { arcImage, episodeImage } from "../src/logic/images";

const op = {
  show: { id: "one-piece" },
  arcs: [{ id: "sky", image: null }],
  episodes: [
    { id: "op:153", showId: "one-piece", number: 153, arcId: "sky", image: null },
    { id: "op:154", showId: "one-piece", number: 154, arcId: "sky", image: null }, // relleno: sin equivalente
  ],
} as unknown as ShowDataset;
const pace = {
  show: { id: "one-pace" },
  arcs: [{ id: "p-sky", image: "https://x.test/arc.jpg" }],
  episodes: [{ id: "p:1", number: 1, arcId: "p-sky", image: "https://x.test/ep.jpg", equivalent: { showId: "one-piece", episodes: [153] } }],
} as unknown as ShowDataset;

describe("imágenes", () => {
  it("One Piece toma la captura de su equivalente en One Pace, o el fondo del arco", () => {
    expect(episodeImage(op.episodes[0]!, op, pace)).toBe("https://x.test/ep.jpg");
    expect(episodeImage(op.episodes[1]!, op, pace)).toBe("https://x.test/arc.jpg");
    expect(arcImage(op.arcs[0]!, op, pace)).toBe("https://x.test/arc.jpg");
  });
  it("sin serie enlazada no hay imagen", () => {
    expect(episodeImage(op.episodes[0]!, op, null)).toBeNull();
  });
});
