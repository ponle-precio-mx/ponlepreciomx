import { db } from "./index.js";
import { categories } from "./schema.js";

// Slugs stay in English (used in URLs) — only names & icons change
const seedCategories = [
  { name: "Electrónica",     slug: "electronics",  icon: "📱", hasLimit: false, freeLimit: null },
  { name: "Muebles",         slug: "furniture",    icon: "🛋️", hasLimit: false, freeLimit: null },
  { name: "Ropa",            slug: "clothing",     icon: "👗", hasLimit: false, freeLimit: null },
  { name: "Vehículos",       slug: "vehicles",     icon: "🚗", hasLimit: true,  freeLimit: 0    },
  { name: "Bienes Raíces",   slug: "real-estate",  icon: "🏠", hasLimit: true,  freeLimit: 0    },
  { name: "Deportes",        slug: "sports",       icon: "⚽", hasLimit: false, freeLimit: null },
  { name: "Juguetes",        slug: "toys",         icon: "🧸", hasLimit: false, freeLimit: null },
  { name: "Libros",          slug: "books",        icon: "📚", hasLimit: false, freeLimit: null },
  { name: "Herramientas",    slug: "tools",        icon: "🔧", hasLimit: false, freeLimit: null },
  { name: "Otros",           slug: "other",        icon: "📦", hasLimit: false, freeLimit: null },
];

async function seed() {
  console.log("🌱 Actualizando categorías al español...");
  for (const cat of seedCategories) {
    await db
      .insert(categories)
      .values(cat)
      .onConflictDoUpdate({
        target: categories.slug,
        set: { name: cat.name, icon: cat.icon, hasLimit: cat.hasLimit, freeLimit: cat.freeLimit },
      });
  }
  console.log("✅ ¡Categorías actualizadas!");
  process.exit(0);
}

seed().catch((e) => { console.error(e); process.exit(1); });
