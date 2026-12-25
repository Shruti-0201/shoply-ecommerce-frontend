import CategoryCard from "./CategoryCard";
import { categories } from "@/data/categories";

export default function Categories() {
  return (
    <section className="bg-gray-50 px-6 pb-14">
      <div className="mx-auto max-w-7xl">

        <div className="mb-7">
          <p className="text-sm font-semibold uppercase tracking-wider text-violet-600">
            Explore
          </p>

          <h2 className="mt-1 text-2xl font-bold tracking-tight text-gray-900 md:text-3xl">
            Shop by category
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
          {categories.map((category) => (
            <CategoryCard
              key={category.name}
              name={category.name}
              icon={category.icon}
              description={category.description}
            />
          ))}
        </div>
      </div>
    </section>
  );
}