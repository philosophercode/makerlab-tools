// SCRATCH FIXTURE — do not commit. Used only for dark-mode visual QA.
import type { MakerLabProject } from "../components/catalog-types";

export const mockProjects: MakerLabProject[] = [
  {
    id: "mock-1",
    title: "Parametric Lamp Shade",
    author: "Ada Lovelace",
    body: `# Parametric Lamp Shade

A laser-cut **plywood** lamp shade with a parametric ribbed surface, generated in Grasshopper.

## How I made it
1. Modeled the surface in Rhino + Grasshopper.
2. Unrolled the ribs into flat cut files.
3. Cut on the Trotec Speedy 400, ~25 minutes.

> Tip: kerf compensation matters a lot for the slot joints.

Here's the joint spacing table:

| Rib | Slot width | Notes |
|-----|-----------|-------|
| A   | 3.0mm     | tight |
| B   | 3.2mm     | good  |

Some \`inline code\` and a [link to the repo](https://example.com).

- Bullet one
- Bullet two
`,
    photos: [
      "https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?w=1200",
      "https://images.unsplash.com/photo-1493666438817-866a91353ca9?w=800",
      "https://images.unsplash.com/photo-1524758631624-e2822e304c36?w=800",
    ],
    tools: [
      { id: "tool-trotec-speedy-400", name: "Trotec Speedy 400", slug: "trotec-speedy-400" },
      { id: "tool-form-4", name: "Form 4", slug: "form-4" },
    ],
    link: "https://example.com/project",
    materials: ["Plywood", "PLA"],
    date: "2026-05-20T10:00:00.000Z",
  },
  {
    id: "mock-2",
    title: "No-Photo Concept Build",
    author: "Grace Hopper",
    body: "A quick prototype with no cover photo to test the fallback tile.",
    photos: [],
    tools: [{ id: "tool-form-4", name: "Form 4", slug: "form-4" }],
    link: null,
    materials: [],
    date: "2026-05-18T10:00:00.000Z",
  },
];
