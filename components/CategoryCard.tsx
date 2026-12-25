type CategoryCardProps = {
  name: string;
  icon: string;
  description: string;
};

export default function CategoryCard({
  name,
  icon,
  description,
}: CategoryCardProps) {
  return (
    <button className="group rounded-2xl border border-gray-200 bg-white p-5 text-left transition duration-200 hover:-translate-y-1 hover:border-violet-200 hover:shadow-lg">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-gray-100 text-2xl transition group-hover:bg-violet-100">
        {icon}
      </div>

      <h3 className="font-semibold text-gray-900">
        {name}
      </h3>

      <p className="mt-1 text-sm text-gray-500">
        {description}
      </p>
    </button>
  );
}