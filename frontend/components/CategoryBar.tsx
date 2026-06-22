"use client";
import { useRouter, useSearchParams } from "next/navigation";

interface Category { id: string; name: string; slug: string; icon?: string | null; }

export function CategoryBar({ categories }: { categories: Category[] }) {
  const router = useRouter();
  const params = useSearchParams();
  const active = params.get("category") ?? "";

  const select = (slug: string) => {
    const p = new URLSearchParams(params.toString());
    if (slug) p.set("category", slug); else p.delete("category");
    router.push(`/?${p.toString()}`);
  };

  return (
    <div className="category-bar">
      <div className="category-list container">
        <button id="cat-all" className={`category-pill${!active ? " active" : ""}`} onClick={() => select("")}>
          Todo
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            id={`cat-${c.slug}`}
            className={`category-pill${active === c.slug ? " active" : ""}`}
            onClick={() => select(c.slug)}
          >
            {c.icon && <span style={{ fontSize: "0.9em" }}>{c.icon}</span>}
            {c.name}
          </button>
        ))}
      </div>
    </div>
  );
}
