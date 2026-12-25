"use client";

import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  Layers,
  Plus,
  Search,
  RotateCw,
  Edit2,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  X,
  Package,
} from "lucide-react";
import {
  getAdminCategories,
  createAdminCategory,
  updateAdminCategory,
  deleteAdminCategory,
  AdminProductCategory,
  CreateAdminCategoryInput,
  UpdateAdminCategoryInput,
} from "@/services/adminService";

export default function AdminCategoriesPage() {
  const { token } = useAuth();

  // Categories Table State
  const [categories, setCategories] = useState<AdminProductCategory[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [tableError, setTableError] = useState<string | null>(null);

  // Search Filter
  const [searchInput, setSearchInput] = useState<string>("");
  const [appliedSearch, setAppliedSearch] = useState<string>("");

  // Toast Notification
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Modal State: Add / Edit Category
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingCategory, setEditingCategory] =
    useState<AdminProductCategory | null>(null);
  const [formData, setFormData] = useState<{
    name: string;
    description: string;
  }>({
    name: "",
    description: "",
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [formServerError, setFormServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Delete Confirmation State
  const [deletingCategory, setDeletingCategory] =
    useState<AdminProductCategory | null>(null);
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

  // Fetch Categories List
  const fetchCategories = useCallback(async () => {
    setIsLoading(true);
    setTableError(null);
    try {
      const data = await getAdminCategories(
        appliedSearch || undefined,
        token || undefined
      );
      setCategories(data);
    } catch (err: unknown) {
      setTableError(
        err instanceof Error
          ? err.message
          : "Failed to load categories catalog"
      );
    } finally {
      setIsLoading(false);
    }
  }, [appliedSearch, token]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        void fetchCategories();
      }
    });
    return () => {
      active = false;
    };
  }, [fetchCategories]);

  // Handle Search Submission
  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAppliedSearch(searchInput.trim());
  }

  // Handle Search Clear
  function handleClearSearch() {
    setSearchInput("");
    setAppliedSearch("");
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
    setEditingCategory(null);
    setFormData({
      name: "",
      description: "",
    });
    setFormErrors({});
    setFormServerError(null);
    setIsModalOpen(true);
  }

  // Open Modal for Edit
  function openEditModal(cat: AdminProductCategory) {
    setEditingCategory(cat);
    setFormData({
      name: cat.name,
      description: cat.description || "",
    });
    setFormErrors({});
    setFormServerError(null);
    setIsModalOpen(true);
  }

  // Validate Form
  function validateForm(): boolean {
    const errors: Record<string, string> = {};
    if (!formData.name.trim()) {
      errors.name = "Category name is required.";
    } else if (formData.name.trim().length < 2) {
      errors.name = "Category name must be at least 2 characters.";
    } else if (formData.name.trim().length > 100) {
      errors.name = "Category name cannot exceed 100 characters.";
    }

    if (formData.description.trim().length > 500) {
      errors.description = "Description cannot exceed 500 characters.";
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  }

  // Handle Form Submission (Add or Edit)
  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormServerError(null);

    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingCategory) {
        // Update category
        const payload: UpdateAdminCategoryInput = {
          name: formData.name.trim(),
          description: formData.description.trim() || null,
        };
        const updated = await updateAdminCategory(
          editingCategory.id,
          payload,
          token || undefined
        );
        showToast(
          "success",
          `Category "${updated.name}" updated successfully.`
        );
      } else {
        // Create category
        const payload: CreateAdminCategoryInput = {
          name: formData.name.trim(),
          description: formData.description.trim() || null,
        };
        const created = await createAdminCategory(
          payload,
          token || undefined
        );
        showToast(
          "success",
          `Category "${created.name}" created successfully.`
        );
      }

      setIsModalOpen(false);
      fetchCategories();
    } catch (err: unknown) {
      setFormServerError(
        err instanceof Error ? err.message : "Failed to save category."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  // Open Delete Confirmation
  function openDeleteDialog(cat: AdminProductCategory) {
    setDeletingCategory(cat);
    setDeleteError(null);
  }

  // Confirm Delete
  async function handleConfirmDelete() {
    if (!deletingCategory) return;
    setIsDeleting(true);
    setDeleteError(null);

    try {
      await deleteAdminCategory(deletingCategory.id, token || undefined);
      showToast(
        "success",
        `Category "${deletingCategory.name}" (#${deletingCategory.id}) was successfully deleted.`
      );
      setDeletingCategory(null);
      fetchCategories();
    } catch (err: unknown) {
      // HTTP 409 Conflict (e.g. products assigned) or other error
      setDeleteError(
        err instanceof Error
          ? err.message
          : "Could not delete category due to database integrity constraints."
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
              Category Management
            </h1>
            <span className="rounded-full bg-violet-500/20 px-3 py-0.5 text-xs font-semibold text-violet-400 border border-violet-500/30">
              {categories.length}{" "}
              {categories.length === 1 ? "Category" : "Categories"}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Create, view, update and manage product categories across your store
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => fetchCategories()}
            disabled={isLoading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-2.5 text-sm font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition disabled:opacity-50"
            title="Refresh categories list"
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
            <span>Add Category</span>
          </button>
        </div>
      </div>

      {/* Search Toolbar */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5 shadow-sm">
        <form
          onSubmit={handleSearchSubmit}
          className="flex items-center gap-3 max-w-xl"
        >
          <div className="relative flex-1">
            <Search
              size={18}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
            />
            <input
              type="text"
              placeholder="Search categories by name..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950/60 pl-10 pr-10 py-2.5 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
            />
            {searchInput && (
              <button
                type="button"
                onClick={handleClearSearch}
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
          {appliedSearch && (
            <button
              type="button"
              onClick={handleClearSearch}
              className="rounded-xl border border-slate-700/80 bg-slate-800/60 px-3 py-2.5 text-xs font-semibold text-slate-400 hover:bg-slate-800 hover:text-white transition shrink-0"
            >
              Clear
            </button>
          )}
        </form>
      </div>

      {/* Main Categories Table / State Views */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 backdrop-blur-sm overflow-hidden shadow-sm">
        {/* Error Banner */}
        {tableError && (
          <div className="p-6">
            <div className="rounded-xl border border-rose-500/30 bg-rose-950/30 p-4 text-rose-300 flex items-start gap-3">
              <AlertTriangle
                size={20}
                className="shrink-0 text-rose-400 mt-0.5"
              />
              <div className="flex-1">
                <p className="font-semibold">Unable to fetch categories</p>
                <p className="text-xs text-rose-300/80 mt-1">{tableError}</p>
                <button
                  type="button"
                  onClick={() => fetchCategories()}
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
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-12 rounded bg-slate-800" />
                    <div className="space-y-2">
                      <div className="h-4 w-40 rounded bg-slate-800" />
                      <div className="h-3 w-64 rounded bg-slate-800/60" />
                    </div>
                  </div>
                  <div className="h-4 w-20 rounded bg-slate-800" />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Categories Table Content */}
        {!isLoading && !tableError && categories.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/80 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="px-5 py-3.5 w-20">ID</th>
                  <th className="px-5 py-3.5">Category Name</th>
                  <th className="px-5 py-3.5">Description</th>
                  <th className="px-5 py-3.5">Associated Products</th>
                  <th className="px-5 py-3.5">Created Date</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-sm">
                {categories.map((cat) => {
                  const productCount = cat._count?.products ?? 0;
                  return (
                    <tr
                      key={cat.id}
                      className="hover:bg-slate-800/40 transition group"
                    >
                      {/* ID Badge */}
                      <td className="px-5 py-3.5">
                        <span className="rounded bg-slate-800/90 px-2 py-1 text-xs font-mono text-violet-400 font-semibold border border-slate-700/60">
                          #{cat.id}
                        </span>
                      </td>

                      {/* Category Name */}
                      <td className="px-5 py-3.5 font-semibold text-white">
                        <div className="flex items-center gap-2">
                          <Layers size={16} className="text-violet-400" />
                          <span>{cat.name}</span>
                        </div>
                      </td>

                      {/* Description */}
                      <td className="px-5 py-3.5 text-xs text-slate-400 max-w-sm">
                        {cat.description ? (
                          <span className="line-clamp-2">
                            {cat.description}
                          </span>
                        ) : (
                          <span className="italic text-slate-500">
                            No description provided
                          </span>
                        )}
                      </td>

                      {/* Number of Associated Products */}
                      <td className="px-5 py-3.5">
                        {productCount > 0 ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/10 px-3 py-1 text-xs font-semibold text-blue-400 border border-blue-500/30">
                            <Package size={13} />
                            {productCount}{" "}
                            {productCount === 1 ? "Product" : "Products"}
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-400 border border-slate-700/60">
                            0 Products (Unused)
                          </span>
                        )}
                      </td>

                      {/* Created Date */}
                      <td className="px-5 py-3.5 text-xs text-slate-400">
                        {formatDate(cat.createdAt)}
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(cat)}
                            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition"
                            title="Edit category"
                          >
                            <Edit2 size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => openDeleteDialog(cat)}
                            className="rounded-lg p-2 text-rose-400/80 hover:bg-rose-950/40 hover:text-rose-300 transition"
                            title="Delete category"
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
        {!isLoading && !tableError && categories.length === 0 && (
          <div className="flex flex-col items-center justify-center p-12 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-800/80 text-slate-500 mb-4 border border-slate-700/60">
              <Layers size={28} />
            </div>
            <h3 className="text-lg font-bold text-white">
              No categories found
            </h3>
            <p className="mt-1 text-sm text-slate-400 max-w-sm">
              {appliedSearch
                ? `No categories match the search term "${appliedSearch}". Try clearing your search.`
                : "No categories currently exist. Click 'Add Category' to create your first product category."}
            </p>
            <div className="mt-5 flex gap-3">
              {appliedSearch ? (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-700 transition"
                >
                  Clear Search
                </button>
              ) : (
                <button
                  type="button"
                  onClick={openAddModal}
                  className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-violet-600/30 hover:bg-violet-500 transition"
                >
                  Add Category
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* ADD / EDIT CATEGORY MODAL */}
      {/* ========================================================================= */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 sm:p-7 shadow-2xl my-8">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-xl font-bold text-white">
                  {editingCategory
                    ? `Edit Category (#${editingCategory.id})`
                    : "Add New Category"}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {editingCategory
                    ? "Update category name and description in PostgreSQL"
                    : "Create a new product category in PostgreSQL"}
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
                <AlertTriangle
                  size={18}
                  className="shrink-0 mt-0.5 text-rose-400"
                />
                <div>
                  <p className="font-semibold text-xs uppercase tracking-wider text-rose-400">
                    Operation Failed
                  </p>
                  <p className="text-xs mt-0.5">{formServerError}</p>
                </div>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleFormSubmit} className="mt-5 space-y-4">
              {/* Category Name */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                  Category Name <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Smart Home & Automation"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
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

              {/* Description */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                  Description <span className="text-slate-500 text-[11px] font-normal">(Optional)</span>
                </label>
                <textarea
                  rows={3}
                  placeholder="Brief overview of items belonging to this category..."
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500 resize-none"
                />
                {formErrors.description && (
                  <p className="text-xs text-rose-400 mt-1">
                    {formErrors.description}
                  </p>
                )}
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
                      ? "Saving Category..."
                      : editingCategory
                      ? "Update Category"
                      : "Create Category"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* DELETE CATEGORY CONFIRMATION DIALOG */}
      {/* ========================================================================= */}
      {deletingCategory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-center gap-3 text-rose-400">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-rose-500/10 border border-rose-500/20">
                <AlertTriangle size={24} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">
                  Delete Category
                </h3>
                <p className="text-xs text-slate-400">
                  Permanent removal from database
                </p>
              </div>
            </div>

            <div className="mt-4 text-sm text-slate-300">
              <p>
                Are you sure you want to permanently delete category{" "}
                <span className="font-bold text-white">
                  &ldquo;{deletingCategory.name}&rdquo;
                </span>{" "}
                (ID: <span className="font-mono text-violet-400">#{deletingCategory.id}</span>)?
              </p>
              {deletingCategory._count?.products ? (
                <div className="mt-2.5 rounded-lg border border-amber-500/30 bg-amber-950/20 p-2.5 text-xs text-amber-300">
                  Notice: This category has{" "}
                  <span className="font-bold">
                    {deletingCategory._count.products} assigned product(s)
                  </span>
                  . Deletion will be rejected by the database integrity rules.
                </div>
              ) : (
                <p className="mt-2 text-xs text-slate-400">
                  This category has no assigned products and can be safely deleted.
                </p>
              )}
            </div>

            {/* Error Message from Backend (e.g. 409 Conflict) */}
            {deleteError && (
              <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-950/30 p-3.5 text-amber-200 text-xs">
                <div className="flex items-start gap-2">
                  <AlertCircle
                    size={16}
                    className="shrink-0 text-amber-400 mt-0.5"
                  />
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
                onClick={() => setDeletingCategory(null)}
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
                  <span>{isDeleting ? "Deleting..." : "Delete Category"}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
