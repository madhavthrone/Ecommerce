import { existsSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { PrismaClient } from "@prisma/client";

if (existsSync(".env.local")) {
  process.loadEnvFile(".env.local");
}

if (existsSync(".env")) {
  process.loadEnvFile(".env");
}

const catalogCategories = [
  {
    name: "Malas & Bead Necklaces",
    slug: "malas-bead-necklaces",
    description: "Beaded strands and necklaces for a considered everyday collection.",
    image: "1-300x300.webp",
  },
  {
    name: "Wrist Beads",
    slug: "wrist-beads",
    description: "Bead loops and wristwear in a range of tones and styles.",
    image: "3-5-300x300.webp",
  },
  {
    name: "Earrings",
    slug: "earrings",
    description: "Small statement pieces with engraved and floral motifs.",
    image: "46-300x300.webp",
  },
  {
    name: "Wall Hangings",
    slug: "wall-hangings",
    description: "Decorative plaques and hanging pieces for home display.",
    image: "1-2-300x300.webp",
  },
  {
    name: "Devotional Decor",
    slug: "devotional-decor",
    description: "Decorative figures and framed pieces for a home altar or display.",
    image: "109-300x300.webp",
  },
];

const catalogProducts = [
  {
    name: "Light-Tone Bead Mala",
    sku: "DEMO-MALA-001",
    description:
      "A strand of light-tone round beads with a tassel. Sample price and stock; verify materials and measurements before sale.",
    pricePaise: 109900,
    stock: 12,
    categorySlug: "malas-bead-necklaces",
    images: ["1-300x300.webp", "17-1-300x300.webp"],
  },
  {
    name: "Ivory Bead Strand",
    sku: "DEMO-MALA-002",
    description:
      "A simple strand of pale rounded beads, shown arranged on a textured surface. Sample listing for catalog visualization.",
    pricePaise: 89900,
    stock: 8,
    categorySlug: "malas-bead-necklaces",
    images: ["1-1-300x300.webp", "8-4-300x300.webp"],
  },
  {
    name: "Long Bead Mala",
    sku: "DEMO-MALA-003",
    description:
      "A long, light-colored beaded strand shown gathered in hand. Confirm length and material before offering.",
    pricePaise: 129900,
    stock: 10,
    categorySlug: "malas-bead-necklaces",
    images: ["17-1-300x300.webp"],
  },
  {
    name: "Natural-Tone Round Bead Mala",
    sku: "DEMO-MALA-004",
    description:
      "A loop of natural-tone round beads with a colored tassel. Sample price and inventory for storefront preview.",
    pricePaise: 99900,
    stock: 14,
    categorySlug: "malas-bead-necklaces",
    images: ["58-300x300.webp"],
  },
  {
    name: "Cream Bead Necklace",
    sku: "DEMO-MALA-005",
    description:
      "A pale beaded loop shown in hand. Verify its exact composition, dimensions, and included accessories before sale.",
    pricePaise: 74900,
    stock: 9,
    categorySlug: "malas-bead-necklaces",
    images: ["8-4-300x300.webp"],
  },
  {
    name: "Bead Necklace with Pendant",
    sku: "DEMO-MALA-006",
    description:
      "A light-colored bead strand with a central decorative pendant, shown against a green background.",
    pricePaise: 84900,
    stock: 7,
    categorySlug: "malas-bead-necklaces",
    images: ["6-300x300.webp", "4-1-300x300.webp"],
  },
  {
    name: "Dark Bead Pendant Necklace",
    sku: "DEMO-MALA-007",
    description:
      "A dark beaded loop with a square decorative pendant. Sample listing; verify materials and sizing before sale.",
    pricePaise: 99900,
    stock: 6,
    categorySlug: "malas-bead-necklaces",
    images: ["3-6-300x300.webp", "1-6-300x300.webp"],
  },
  {
    name: "Round Bead Wrist Loop",
    sku: "DEMO-WRIST-001",
    description:
      "A dark round-bead loop shown around a wrist. Sample stock and price for catalog visualization.",
    pricePaise: 59900,
    stock: 16,
    categorySlug: "wrist-beads",
    images: ["3-5-300x300.webp", "2-7-300x300.webp"],
  },
  {
    name: "Beaded Wrist Loop with Tassel",
    sku: "DEMO-WRIST-002",
    description:
      "A light-colored beaded loop with a small tassel, shown in hand. Confirm fit and materials before sale.",
    pricePaise: 54900,
    stock: 11,
    categorySlug: "wrist-beads",
    images: ["4-1-300x300.webp"],
  },
  {
    name: "Floral Motif Stud Earrings",
    sku: "DEMO-EAR-001",
    description:
      "A pair of floral motif studs photographed from two angles. Sample listing; verify dimensions and materials.",
    pricePaise: 44900,
    stock: 18,
    categorySlug: "earrings",
    images: ["46-300x300.webp", "47-300x300.webp"],
  },
  {
    name: "Round Engraved Stud Earrings",
    sku: "DEMO-EAR-002",
    description:
      "Round stud earrings with a visible engraved motif. Sample price and stock for storefront preview.",
    pricePaise: 39900,
    stock: 13,
    categorySlug: "earrings",
    images: ["44-300x300.webp", "28-300x300.webp"],
  },
  {
    name: "Mantra Panel Wall Hanging",
    sku: "DEMO-WALL-001",
    description:
      "A vertical hanging display with several colored text panels. Check the lettering and dimensions before sale.",
    pricePaise: 69900,
    stock: 5,
    categorySlug: "wall-hangings",
    images: ["1-2-300x300.webp", "9-300x300.webp"],
  },
  {
    name: "Round Radha Decorative Plaque",
    sku: "DEMO-WALL-002",
    description:
      "A round plaque with a colorful Radha-themed illustration. Image includes a 9-inch size marking.",
    pricePaise: 79900,
    stock: 6,
    categorySlug: "wall-hangings",
    images: ["33-300x300.webp", "613VbE4IeRL._SL1080_-300x300.webp"],
  },
  {
    name: "Three-Panel Decorative Wall Hanging",
    sku: "DEMO-WALL-003",
    description:
      "A horizontal wall piece displaying three colorful face motifs. Sample details; confirm construction and size.",
    pricePaise: 49900,
    stock: 7,
    categorySlug: "wall-hangings",
    images: ["cow-dung-wall-hangings-300x300.webp", "49-300x300.webp"],
  },
  {
    name: "Krishna Round Wall Plaque",
    sku: "DEMO-WALL-004",
    description:
      "A round plaque with a Krishna title and lotus motif. Sample listing; verify dimensions and finish before sale.",
    pricePaise: 59900,
    stock: 9,
    categorySlug: "wall-hangings",
    images: ["51GT6F7MBJL._SL1080_-300x300.webp", "61EWhvcU12L._SX679_-300x300.webp"],
  },
  {
    name: "Paired Decorative Figurines",
    sku: "DEMO-DECOR-001",
    description:
      "Two colorful standing figurines photographed together. Sample price and inventory for catalog visualization.",
    pricePaise: 119900,
    stock: 4,
    categorySlug: "devotional-decor",
    images: ["109-300x300.webp"],
  },
  {
    name: "Colorful Standing Figure",
    sku: "DEMO-DECOR-002",
    description:
      "A small colorful standing figure shown against a plain background. Verify size and included accessories before sale.",
    pricePaise: 89900,
    stock: 5,
    categorySlug: "devotional-decor",
    images: ["82-300x300.webp"],
  },
  {
    name: "Framed Devotional Portrait",
    sku: "DEMO-DECOR-003",
    description:
      "A framed devotional portrait photographed on a shelf. Sample listing; confirm frame size and finish before sale.",
    pricePaise: 69900,
    stock: 8,
    categorySlug: "devotional-decor",
    images: ["5-300x300.webp", "4-300x300.webp"],
  },
];

const categories = [
  {
    name: "Japa Malas",
    slug: "japa-malas",
    description: "Illustrative japa mala catalogue entries.",
    image: catalogCategories[0].image,
  },
];
const products = catalogProducts
  .filter(
    (product) =>
      product.categorySlug === catalogCategories[0].slug &&
      /\bmala\b/i.test(product.name),
  )
  .map((product) => ({ ...product, categorySlug: "japa-malas" }));

const scriptArgs = process.argv.slice(2);
if (scriptArgs[0] === "--") {
  scriptArgs.shift();
}
const args = new Set(scriptArgs);
if ([...args].some((arg) => arg !== "--apply")) {
  console.error("Usage: pnpm db:seed-catalog [-- --apply]");
  process.exitCode = 1;
} else if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is required.");
  process.exitCode = 1;
} else {
  const missingImages = [
    ...categories.map((category) => category.image),
    ...products.flatMap((product) => product.images),
  ].filter(
    (image) =>
      !existsSync(path.join(process.cwd(), "public", "uploads", image)),
  );

  if (missingImages.length > 0) {
    console.error(`Missing upload image(s): ${missingImages.join(", ")}`);
    process.exitCode = 1;
  } else {
    const prisma = new PrismaClient();

    try {
      const [existingCategories, existingProducts] = await Promise.all([
        prisma.category.count(),
        prisma.product.count(),
      ]);
      const dryRun = !args.has("--apply");
      console.info(
        `${dryRun ? "Dry run" : "Applying"}: replace ${existingProducts} product(s) and ${existingCategories} categor${existingCategories === 1 ? "y" : "ies"} with ${products.length} products in ${categories.length} categories.`,
      );
      console.info(
        "Sample prices and stock are illustrative. Product references in historical orders are detached while their snapshots remain; wishlist entries for deleted products are removed.",
      );

      if (!dryRun) {
        const databaseHost = new URL(process.env.DATABASE_URL).hostname;
        if (!["localhost", "127.0.0.1", "::1"].includes(databaseHost)) {
          throw new Error(
            "Refusing to replace catalog data in a non-local database.",
          );
        }

        await prisma.$transaction(async (transaction) => {
          await transaction.product.deleteMany();
          await transaction.category.deleteMany();

          const categoryIds = new Map();
          for (const category of categories) {
            const created = await transaction.category.create({
              data: {
                name: category.name,
                slug: category.slug,
                description: category.description,
                imageUrl: `/uploads/${category.image}`,
                isActive: true,
              },
              select: { id: true },
            });
            categoryIds.set(category.slug, created.id);
          }

          for (const product of products) {
            await transaction.product.create({
              data: {
                name: product.name,
                slug: product.name
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, "-")
                  .replace(/^-|-$/g, ""),
                sku: product.sku,
                description: product.description,
                pricePaise: product.pricePaise,
                stock: product.stock,
                isActive: true,
                featured: true,
                categoryId: categoryIds.get(product.categorySlug),
                images: {
                  create: product.images.map((image, position) => ({
                    url: `/uploads/${image}`,
                    altText: product.name,
                    position,
                  })),
                },
              },
            });
          }
        });

        console.info(
          `Catalog seeded: ${categories.length} categories and ${products.length} products.`,
        );
      } else {
        console.info("No database records changed. Pass -- --apply to replace them.");
      }
    } finally {
      await prisma.$disconnect();
    }
  }
}
