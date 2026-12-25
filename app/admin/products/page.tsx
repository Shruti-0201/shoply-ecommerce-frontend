"use client";

import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/context/AuthContext";
import ProductImage from "@/components/ProductImage";
import {
  Package,
  Plus,
  Search,
  RotateCw,
  Edit2,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  X,
  ChevronLeft,
  ChevronRight,
  Layers,
} from "lucide-react";
import {
  getAdminProducts,
  getCategories,
  createAdminProduct,
  updateAdminProduct,
  deleteAdminProduct,
  AdminProduct,
  AdminProductCategory,
  CreateAdminProductInput,
  UpdateAdminProductInput,
} from "@/services/adminService";

export default function AdminProductsPage() {
  const { token } = useAuth();

  // Products Table State
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(10);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [tableError, setTableError] = useState<string | null>(null);

  // Filter & Search Controls
  const [searchInput, setSearchInput] = useState<string>("");
  const [appliedSearch, setAppliedSearch] = useState<string>("");
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [minPrice, setMinPrice] = useState<string>("");
  const [maxPrice, setMaxPrice] = useState<string>("");
  const [sortBy, setSortBy] = useState<"createdAt" | "price" | "name" | "stock">("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  // Categories for dropdowns
  const [categories, setCategories] = useState<AdminProductCategory[]>([]);

  // Toast Notification State
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Modal States: Add / Edit Product
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingProduct, setEditingProduct] = useState<AdminProduct | null>(null);
  const [modalFormData, setModalFormData] = useState({
    name: "",
    categoryId: "",
    price: "",
    originalPrice: "",
    stock: "0",
    imageUrl: "",
    description: "",
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [formServerError, setFormServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Delete Confirmation State
  const [deletingProduct, setDeletingProduct] = useState<AdminProduct | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Show Toast Helper
  const showToast = useCallback(
    (type: "success" | "error", message: string) => {
      setToast({ type, message });
      const timer = setTimeout(() => {
        setToast(null);
      }, 5000);
      return () => clearTimeout(timer);
    },
    []
  );

  // 1. Fetch Categories
  const fetchCategoriesList = useCallback(async () => {
    try {
      const data = await getCategories();
      setCategories(data);
    } catch (err: unknown) {
      console.warn("Could not load categories list:", err);
    }
  }, []);

  // 2. Fetch Products
  const fetchProductsList = useCallback(async () => {
    setIsLoading(true);
    setTableError(null);
    try {
      const numericCategoryId =
        selectedCategory !== "" ? parseInt(selectedCategory, 10) : undefined;
      const numericMinPrice =
        minPrice.trim() !== "" ? parseFloat(minPrice) : undefined;
      const numericMaxPrice =
        maxPrice.trim() !== "" ? parseFloat(maxPrice) : undefined;

      const data = await getAdminProducts(
        {
          page,
          limit,
          search: appliedSearch,
          categoryId: isNaN(numericCategoryId as number)
            ? undefined
            : numericCategoryId,
          minPrice: isNaN(numericMinPrice as number)
            ? undefined
            : numericMinPrice,
          maxPrice: isNaN(numericMaxPrice as number)
            ? undefined
            : numericMaxPrice,
          sortBy,
          sortOrder,
        },
        token || undefined
      );

      setProducts(data.products || []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 1);
    } catch (err: unknown) {
      setTableError(
        err instanceof Error ? err.message : "Failed to load product catalog"
      );
    } finally {
      setIsLoading(false);
    }
  }, [
    page,
    limit,
    appliedSearch,
    selectedCategory,
    minPrice,
    maxPrice,
    sortBy,
    sortOrder,
    token,
  ]);

  // Initial load
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        void fetchCategoriesList();
      }
    });
    return () => {
      active = false;
    };
  }, [fetchCategoriesList]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        void fetchProductsList();
      }
    });
    return () => {
      active = false;
    };
  }, [fetchProductsList]);

  // Handle Search Submission
  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim());
  }

  // Handle Filter Reset
  function handleResetFilters() {
    setSearchInput("");
    setAppliedSearch("");
    setSelectedCategory("");
    setMinPrice("");
    setMaxPrice("");
    setSortBy("createdAt");
    setSortOrder("desc");
    setPage(1);
  }

  // Format Currency
  function formatINR(amount: number | string | null | undefined): string {
    const numeric =
      typeof amount === "string" ? parseFloat(amount) : amount ?? 0;
    const val = isNaN(numeric) ? 0 : numeric;
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(val);
  }

  // Format Date
  function formatDate(dateStr: string | null | undefined): string {
    if (!dateStr) return "—";
    try {
      return new Date(dateStr).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    } catch {
      return "—";
    }
  }

  // Open Modal for Add
  function openAddModal() {
    setEditingProduct(null);
    setModalFormData({
      name: "",
      categoryId: "",
      price: "",
      originalPrice: "",
      stock: "0",
      imageUrl: "",
      description: "",
    });
    setFormErrors({});
    setFormServerError(null);
    setIsModalOpen(true);
  }

  // Open Modal for Edit
  function openEditModal(prod: AdminProduct) {
    setEditingProduct(prod);
    setModalFormData({
      name: prod.name,
      categoryId:
        prod.categoryId !== null && prod.categoryId !== undefined
          ? String(prod.categoryId)
          : prod.category?.id !== null && prod.category?.id !== undefined
          ? String(prod.category.id)
          : "",
      price: String(prod.price),
      originalPrice:
        prod.originalPrice !== null && prod.originalPrice !== undefined
          ? String(prod.originalPrice)
          : "",
      stock: String(prod.stock),
      imageUrl: prod.imageUrl || "",
      description: prod.description || "",
    });
    setFormErrors({});
    setFormServerError(null);
    setIsModalOpen(true);
  }

  // Validate Modal Form
  function validateForm(): boolean {
    const errors: Record<string, string> = {};

    if (!modalFormData.name.trim()) {
      errors.name = "Product name is required.";
    }

    const priceNum = parseFloat(modalFormData.price);
    if (modalFormData.price.trim() === "" || isNaN(priceNum) || priceNum < 0) {
      errors.price = "A valid selling price (>= 0) is required.";
    }

    if (modalFormData.originalPrice.trim() !== "") {
      const origNum = parseFloat(modalFormData.originalPrice);
      if (isNaN(origNum) || origNum < 0) {
        errors.originalPrice = "Original price must be a valid number >= 0.";
      } else if (!isNaN(priceNum) && origNum < priceNum) {
        errors.originalPrice =
          "Original price (MRP) must be greater than or equal to selling price.";
      }
    }

    const stockNum = parseInt(modalFormData.stock, 10);
    if (
      modalFormData.stock.trim() === "" ||
      isNaN(stockNum) ||
      stockNum < 0 ||
      !Number.isInteger(stockNum)
    ) {
      errors.stock = "Available stock must be a non-negative integer.";
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  }

  // Submit Modal Form (Add or Edit)
  async function handleModalSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormServerError(null);

    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);
    try {
      const priceVal = parseFloat(modalFormData.price);
      const origPriceVal =
        modalFormData.originalPrice.trim() !== ""
          ? parseFloat(modalFormData.originalPrice)
          : null;
      const stockVal = parseInt(modalFormData.stock, 10);
      const catIdVal =
        modalFormData.categoryId.trim() !== ""
          ? parseInt(modalFormData.categoryId, 10)
          : null;
      const descVal =
        modalFormData.description.trim() !== ""
          ? modalFormData.description.trim()
          : null;
      const imgVal =
        modalFormData.imageUrl.trim() !== ""
          ? modalFormData.imageUrl.trim()
          : null;

      if (editingProduct) {
        // Update product
        const payload: UpdateAdminProductInput = {
          name: modalFormData.name.trim(),
          price: priceVal,
          originalPrice: origPriceVal,
          stock: stockVal,
          categoryId: catIdVal,
          description: descVal,
          imageUrl: imgVal,
        };
        const updated = await updateAdminProduct(
          editingProduct.id,
          payload,
          token || undefined
        );
        showToast(
          "success",
          `Product "${updated.name}" updated successfully.`
        );
      } else {
        // Create product
        const payload: CreateAdminProductInput = {
          name: modalFormData.name.trim(),
          price: priceVal,
          originalPrice: origPriceVal,
          stock: stockVal,
          categoryId: catIdVal,
          description: descVal,
          imageUrl: imgVal,
        };
        const created = await createAdminProduct(
          payload,
          token || undefined
        );
        showToast(
          "success",
          `Product "${created.name}" created successfully.`
        );
      }

      setIsModalOpen(false);
      fetchProductsList();
    } catch (err: unknown) {
      setFormServerError(
        err instanceof Error ? err.message : "Failed to save product."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  // Open Delete Confirmation Dialog
  function openDeleteDialog(prod: AdminProduct) {
    setDeletingProduct(prod);
    setDeleteError(null);
  }

  // Confirm Delete
  async function handleConfirmDelete() {
    if (!deletingProduct) return;
    setIsDeleting(true);
    setDeleteError(null);

    try {
      await deleteAdminProduct(deletingProduct.id, token || undefined);
      showToast(
        "success",
        `Product "${deletingProduct.name}" (#${deletingProduct.id}) was successfully deleted.`
      );
      setDeletingProduct(null);
      fetchProductsList();
    } catch (err: unknown) {
      // HTTP 409 Conflict (e.g. referenced in orders/reviews) or other error
      setDeleteError(
        err instanceof Error
          ? err.message
          : "Could not delete product due to database integrity constraints."
      );
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-xl border px-4 py-3 shadow-xl backdrop-blur-md transition-all ${
            toast.type === "success"
              ? "border-emerald-500/40 bg-emerald-950/90 text-emerald-200"
              : "border-rose-500/40 bg-rose-950/90 text-rose-200"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 size={20} className="text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle size={20} className="text-rose-400 shrink-0" />
          )}
          <span className="text-sm font-medium">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="ml-2 rounded-lg p-1 text-slate-400 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Product Catalog Management
            </h1>
            <span className="rounded-full bg-violet-500/20 px-3 py-0.5 text-xs font-semibold text-violet-400 border border-violet-500/30">
              {total} {total === 1 ? "Product" : "Products"}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Create, update, filter and manage products across your store catalog
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => fetchProductsList()}
            disabled={isLoading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-2.5 text-sm font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition disabled:opacity-50"
            title="Refresh product list"
          >
            <RotateCw size={16} className={isLoading ? "animate-spin" : ""} />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-600/30 hover:bg-violet-500 transition"
          >
            <Plus size={18} />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Search by Name */}
          <form
            onSubmit={handleSearchSubmit}
            className="flex-1 flex items-center gap-2"
          >
            <div className="relative flex-1">
              <Search
                size={18}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
              />
              <input
                type="text"
                placeholder="Search products by title or name..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950/60 pl-10 pr-10 py-2.5 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    setAppliedSearch("");
                    setPage(1);
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  <X size={16} />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="rounded-xl bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-700 transition shrink-0"
            >
              Search
            </button>
          </form>

          {/* Controls: Category Filter, Sort, Items per page */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Category Filter */}
            <div className="relative">
              <select
                value={selectedCategory}
                onChange={(e) => {
                  setSelectedCategory(e.target.value);
                  setPage(1);
                }}
                className="rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm font-medium text-slate-200 focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500 cursor-pointer"
              >
                <option value="">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}{" "}
                    {cat._count?.products !== undefined
                      ? `(${cat._count.products})`
                      : ""}
                  </option>
                ))}
              </select>
            </div>

            {/* Price Filter (Min / Max) */}
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                placeholder="Min ₹"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                onBlur={() => setPage(1)}
                className="w-20 rounded-xl border border-slate-700 bg-slate-950/80 px-2.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
              />
              <span className="text-slate-500 text-xs">-</span>
              <input
                type="number"
                placeholder="Max ₹"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                onBlur={() => setPage(1)}
                className="w-20 rounded-xl border border-slate-700 bg-slate-950/80 px-2.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
              />
            </div>

            {/* Sort Dropdown */}
            <select
              value={`${sortBy}:${sortOrder}`}
              onChange={(e) => {
                const [sb, so] = e.target.value.split(":") as [
                  "createdAt" | "price" | "name" | "stock",
                  "asc" | "desc",
                ];
                setSortBy(sb);
                setSortOrder(so);
                setPage(1);
              }}
              className="rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm font-medium text-slate-200 focus:border-violet-500 focus:outline-none cursor-pointer"
            >
              <option value="createdAt:desc">Newest First</option>
              <option value="createdAt:asc">Oldest First</option>
              <option value="price:asc">Price: Low to High</option>
              <option value="price:desc">Price: High to Low</option>
              <option value="name:asc">Name: A to Z</option>
              <option value="stock:asc">Stock: Low to High</option>
            </select>

            {/* Limit Selector */}
            <select
              value={limit}
              onChange={(e) => {
                setLimit(parseInt(e.target.value, 10));
                setPage(1);
              }}
              className="rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2.5 text-sm font-medium text-slate-200 focus:border-violet-500 focus:outline-none cursor-pointer"
            >
              <option value={10}>10 per page</option>
              <option value={25}>25 per page</option>
              <option value={50}>50 per page</option>
            </select>

            {/* Reset Filters Button */}
            {(appliedSearch ||
              selectedCategory ||
              minPrice ||
              maxPrice ||
              sortBy !== "createdAt" ||
              sortOrder !== "desc") && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="rounded-xl border border-slate-700/80 bg-slate-800/60 px-3 py-2.5 text-xs font-semibold text-slate-400 hover:bg-slate-800 hover:text-white transition"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Catalog Table / State Views */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 backdrop-blur-sm overflow-hidden shadow-sm">
        {/* Error Banner */}
        {tableError && (
          <div className="p-6">
            <div className="rounded-xl border border-rose-500/30 bg-rose-950/30 p-4 text-rose-300 flex items-start gap-3">
              <AlertTriangle size={20} className="shrink-0 text-rose-400 mt-0.5" />
              <div className="flex-1">
                <p className="font-semibold">Unable to fetch product catalog</p>
                <p className="text-xs text-rose-300/80 mt-1">{tableError}</p>
                <button
                  type="button"
                  onClick={() => fetchProductsList()}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 transition"
                >
                  <RotateCw size={14} /> Retry
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Loading Skeleton */}
        {isLoading && !tableError && (
          <div className="p-6 space-y-4">
            <div className="h-10 w-full rounded-xl bg-slate-800/50 animate-pulse" />
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <div
                  key={i}
                  className="h-16 w-full rounded-xl bg-slate-800/30 animate-pulse flex items-center justify-between px-4"
                >
                  <div className="flex items-center gap-4">
                    <div className="h-12 w-12 rounded-lg bg-slate-800" />
                    <div className="space-y-2">
                      <div className="h-4 w-48 rounded bg-slate-800" />
                      <div className="h-3 w-24 rounded bg-slate-800/60" />
                    </div>
                  </div>
                  <div className="h-4 w-20 rounded bg-slate-800" />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Table Content */}
        {!isLoading && !tableError && products.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/80 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="px-5 py-3.5">Product</th>
                  <th className="px-4 py-3.5">Category</th>
                  <th className="px-4 py-3.5">Price (INR)</th>
                  <th className="px-4 py-3.5">Stock</th>
                  <th className="px-4 py-3.5">Created</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-sm">
                {products.map((prod) => {
                  const numPrice =
                    typeof prod.price === "string"
                      ? parseFloat(prod.price)
                      : prod.price;
                  const numOrigPrice =
                    prod.originalPrice !== null &&
                    prod.originalPrice !== undefined
                      ? typeof prod.originalPrice === "string"
                        ? parseFloat(prod.originalPrice)
                        : prod.originalPrice
                      : null;
                  const hasDiscount =
                    numOrigPrice !== null && numOrigPrice > numPrice;
                  const discountPct =
                    hasDiscount && numOrigPrice
                      ? Math.round(
                          ((numOrigPrice - numPrice) / numOrigPrice) * 100
                        )
                      : 0;

                  return (
                    <tr
                      key={prod.id}
                      className="hover:bg-slate-800/40 transition group"
                    >
                      {/* Product Name & Thumbnail */}
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3.5">
                          <div className="relative h-12 w-12 shrink-0 rounded-xl overflow-hidden bg-slate-800/80 border border-slate-700/60 flex items-center justify-center">
                            <ProductImage
                              src={prod.imageUrl}
                              alt={prod.name}
                              sizes="48px"
                              className="object-cover"
                            />
                          </div>
                          <div className="min-w-0 max-w-xs sm:max-w-md">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-white truncate block">
                                {prod.name}
                              </span>
                              <span className="rounded bg-slate-800/90 px-1.5 py-0.5 text-[10px] font-mono text-slate-400 shrink-0">
                                #{prod.id}
                              </span>
                            </div>
                            {prod.description && (
                              <p className="text-xs text-slate-400 line-clamp-1 mt-0.5">
                                {prod.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Category */}
                      <td className="px-4 py-3.5">
                        {prod.category?.name ? (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-300 border border-slate-700/60">
                            <Layers size={12} className="text-slate-400" />
                            {prod.category.name}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-500 italic">
                            Uncategorized
                          </span>
                        )}
                      </td>

                      {/* Price & Original Price */}
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col">
                          <span className="font-bold text-white text-base">
                            {formatINR(numPrice)}
                          </span>
                          {hasDiscount && (
                            <div className="flex items-center gap-1.5 text-xs">
                              <span className="line-through text-slate-500">
                                {formatINR(numOrigPrice)}
                              </span>
                              <span className="text-emerald-400 font-semibold text-[11px]">
                                {discountPct}% off
                              </span>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Stock Status Badge */}
                      <td className="px-4 py-3.5">
                        {prod.stock === 0 ? (
                          <span className="inline-flex items-center rounded-full bg-rose-500/10 px-2.5 py-0.5 text-xs font-semibold text-rose-400 border border-rose-500/30">
                            Out of Stock (0)
                          </span>
                        ) : prod.stock <= 10 ? (
                          <span className="inline-flex items-center rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-400 border border-amber-500/30">
                            Low: {prod.stock} left
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-400 border border-emerald-500/30">
                            {prod.stock} in stock
                          </span>
                        )}
                      </td>

                      {/* Created Date */}
                      <td className="px-4 py-3.5 text-xs text-slate-400">
                        {formatDate(prod.createdAt)}
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(prod)}
                            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition"
                            title="Edit product details"
                          >
                            <Edit2 size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => openDeleteDialog(prod)}
                            className="rounded-lg p-2 text-rose-400/80 hover:bg-rose-950/40 hover:text-rose-300 transition"
                            title="Delete product"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Empty State */}
        {!isLoading && !tableError && products.length === 0 && (
          <div className="flex flex-col items-center justify-center p-12 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-800/80 text-slate-500 mb-4 border border-slate-700/60">
              <Package size={28} />
            </div>
            <h3 className="text-lg font-bold text-white">No products found</h3>
            <p className="mt-1 text-sm text-slate-400 max-w-sm">
              {appliedSearch || selectedCategory || minPrice || maxPrice
                ? "No products match your current search or filter criteria. Try clearing some filters."
                : "Your store product catalog is currently empty. Start by adding your first product."}
            </p>
            <div className="mt-5 flex gap-3">
              {appliedSearch || selectedCategory || minPrice || maxPrice ? (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-700 transition"
                >
                  Clear All Filters
                </button>
              ) : (
                <button
                  type="button"
                  onClick={openAddModal}
                  className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-violet-600/30 hover:bg-violet-500 transition"
                >
                  Add Your First Product
                </button>
              )}
            </div>
          </div>
        )}

        {/* Pagination Bar */}
        {!isLoading && !tableError && totalPages > 1 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-800 px-5 py-4 bg-slate-900/40">
            <p className="text-xs text-slate-400">
              Showing{" "}
              <span className="font-semibold text-white">
                {(page - 1) * limit + 1}
              </span>{" "}
              to{" "}
              <span className="font-semibold text-white">
                {Math.min(page * limit, total)}
              </span>{" "}
              of <span className="font-semibold text-white">{total}</span>{" "}
              products
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(p - 1, 1))}
                disabled={page <= 1}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-700 hover:text-white transition disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronLeft size={16} /> Previous
              </button>

              <span className="px-2 text-xs font-semibold text-slate-400">
                Page <span className="text-white">{page}</span> of{" "}
                <span className="text-white">{totalPages}</span>
              </span>

              <button
                type="button"
                onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                disabled={page >= totalPages}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-700 hover:text-white transition disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Next <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* ADD / EDIT PRODUCT MODAL */}
      {/* ========================================================================= */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-2xl rounded-2xl border border-slate-800 bg-slate-900 p-6 sm:p-7 shadow-2xl my-8">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-xl font-bold text-white">
                  {editingProduct
                    ? `Edit Product (#${editingProduct.id})`
                    : "Add New Product"}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {editingProduct
                    ? "Update product pricing, stock, description and details"
                    : "Add a new product to your PostgreSQL database catalog"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition"
              >
                <X size={20} />
              </button>
            </div>

            {/* Server Error Alert in Modal */}
            {formServerError && (
              <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-950/40 p-3.5 text-rose-300 text-sm flex items-start gap-2.5">
                <AlertTriangle size={18} className="shrink-0 mt-0.5 text-rose-400" />
                <div>
                  <p className="font-semibold text-xs uppercase tracking-wider text-rose-400">
                    Operation Failed
                  </p>
                  <p className="text-xs mt-0.5">{formServerError}</p>
                </div>
              </div>
            )}

            {/* Modal Form */}
            <form onSubmit={handleModalSubmit} className="mt-5 space-y-4">
              {/* Product Name */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                  Product Name <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Wireless Ergonomic Mouse"
                  value={modalFormData.name}
                  onChange={(e) =>
                    setModalFormData({ ...modalFormData, name: e.target.value })
                  }
                  className={`w-full rounded-xl border bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-1 ${
                    formErrors.name
                      ? "border-rose-500 focus:ring-rose-500"
                      : "border-slate-700 focus:border-violet-500 focus:ring-violet-500"
                  }`}
                />
                {formErrors.name && (
                  <p className="text-xs text-rose-400 mt-1">
                    {formErrors.name}
                  </p>
                )}
              </div>

              {/* Category & Stock row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Category Selection */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                    Category
                  </label>
                  <select
                    value={modalFormData.categoryId}
                    onChange={(e) =>
                      setModalFormData({
                        ...modalFormData,
                        categoryId: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm font-medium text-white focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500 cursor-pointer"
                  >
                    <option value="">No Category (Uncategorized)</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Available Stock */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                    Stock Quantity <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    placeholder="0"
                    value={modalFormData.stock}
                    onChange={(e) =>
                      setModalFormData({
                        ...modalFormData,
                        stock: e.target.value,
                      })
                    }
                    className={`w-full rounded-xl border bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-1 ${
                      formErrors.stock
                        ? "border-rose-500 focus:ring-rose-500"
                        : "border-slate-700 focus:border-violet-500 focus:ring-violet-500"
                    }`}
                  />
                  {formErrors.stock && (
                    <p className="text-xs text-rose-400 mt-1">
                      {formErrors.stock}
                    </p>
                  )}
                </div>
              </div>

              {/* Selling Price & Original Price (MRP) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Selling Price */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                    Selling Price (INR ₹) <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    placeholder="e.g. 799"
                    value={modalFormData.price}
                    onChange={(e) =>
                      setModalFormData({
                        ...modalFormData,
                        price: e.target.value,
                      })
                    }
                    className={`w-full rounded-xl border bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-1 ${
                      formErrors.price
                        ? "border-rose-500 focus:ring-rose-500"
                        : "border-slate-700 focus:border-violet-500 focus:ring-violet-500"
                    }`}
                  />
                  {formErrors.price && (
                    <p className="text-xs text-rose-400 mt-1">
                      {formErrors.price}
                    </p>
                  )}
                </div>

                {/* Original Price / MRP */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                    Original Price / MRP (INR ₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="e.g. 1299"
                    value={modalFormData.originalPrice}
                    onChange={(e) =>
                      setModalFormData({
                        ...modalFormData,
                        originalPrice: e.target.value,
                      })
                    }
                    className={`w-full rounded-xl border bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-1 ${
                      formErrors.originalPrice
                        ? "border-rose-500 focus:ring-rose-500"
                        : "border-slate-700 focus:border-violet-500 focus:ring-violet-500"
                    }`}
                  />
                  {formErrors.originalPrice && (
                    <p className="text-xs text-rose-400 mt-1">
                      {formErrors.originalPrice}
                    </p>
                  )}
                </div>
              </div>

              {/* Image URL & Preview */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                  Product Image URL
                </label>
                <div className="flex gap-3">
                  <input
                    type="text"
                    placeholder="e.g. /products/electronics/wireless-mouse.jpg"
                    value={modalFormData.imageUrl}
                    onChange={(e) =>
                      setModalFormData({
                        ...modalFormData,
                        imageUrl: e.target.value,
                      })
                    }
                    className="flex-1 rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
                  />
                  {modalFormData.imageUrl.trim() && (
                    <div className="relative h-10 w-10 shrink-0 rounded-lg overflow-hidden bg-slate-800 border border-slate-700 flex items-center justify-center">
                      <ProductImage
                        src={modalFormData.imageUrl.trim()}
                        alt="Preview"
                        sizes="40px"
                        className="object-cover"
                      />
                    </div>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Supports relative paths (e.g. /products/electronics/...) or absolute HTTP/HTTPS URLs.
                </p>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                  Description
                </label>
                <textarea
                  rows={3}
                  placeholder="Detailed product features, specifications, and warranty info..."
                  value={modalFormData.description}
                  onChange={(e) =>
                    setModalFormData({
                      ...modalFormData,
                      description: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500 resize-none"
                />
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isSubmitting}
                  className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-600/30 hover:bg-violet-500 transition disabled:opacity-50"
                >
                  {isSubmitting && (
                    <RotateCw size={16} className="animate-spin" />
                  )}
                  <span>
                    {isSubmitting
                      ? "Saving Product..."
                      : editingProduct
                      ? "Update Product"
                      : "Create Product"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* DELETE PRODUCT CONFIRMATION DIALOG */}
      {/* ========================================================================= */}
      {deletingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-center gap-3 text-rose-400">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-rose-500/10 border border-rose-500/20">
                <AlertTriangle size={24} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">
                  Delete Product
                </h3>
                <p className="text-xs text-slate-400">
                  Permanent removal from database
                </p>
              </div>
            </div>

            <div className="mt-4 text-sm text-slate-300">
              <p>
                Are you sure you want to permanently delete{" "}
                <span className="font-bold text-white">
                  &ldquo;{deletingProduct.name}&rdquo;
                </span>{" "}
                (ID: <span className="font-mono text-violet-400">#{deletingProduct.id}</span>)?
              </p>
              <p className="mt-2 text-xs text-slate-400">
                This action cannot be undone. If this product is referenced in customer orders or customer reviews, deletion will be safely rejected by database integrity checks.
              </p>
            </div>

            {/* Error Message from Backend (e.g. 409 Conflict) */}
            {deleteError && (
              <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-950/30 p-3.5 text-amber-200 text-xs">
                <div className="flex items-start gap-2">
                  <AlertCircle size={16} className="shrink-0 text-amber-400 mt-0.5" />
                  <div>
                    <span className="font-bold block text-amber-300 uppercase tracking-wide text-[10px]">
                      Deletion Blocked by Database
                    </span>
                    <p className="mt-1 leading-relaxed">{deleteError}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeletingProduct(null)}
                disabled={isDeleting}
                className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition"
              >
                {deleteError ? "Close" : "Cancel"}
              </button>

              {!deleteError && (
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={isDeleting}
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-rose-600/30 hover:bg-rose-500 transition disabled:opacity-50"
                >
                  {isDeleting && (
                    <RotateCw size={16} className="animate-spin" />
                  )}
                  <span>{isDeleting ? "Deleting..." : "Delete Product"}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
