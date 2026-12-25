"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import {
  Settings,
  User as UserIcon,
  Mail,
  Shield,
  Calendar,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  RotateCw,
  KeyRound,
  Info,
  LogOut,
  Save,
  Pencil,
  X,
} from "lucide-react";
import AdminStoreSettingsSection from "@/components/admin/AdminStoreSettingsSection";
import {
  getAdminProfile,
  updateAdminProfile,
  changeAdminPassword,
  AdminProfile,
} from "@/services/adminService";
import {
  buildChangeAdminPasswordPayload,
  buildUpdateAdminProfilePayload,
  formatAdminAccountDate,
  hasProfileChanges,
  isEmailChanging,
  validateAdminPasswordForm,
  validateAdminProfileForm,
} from "@/services/adminSettingsHelpers";

interface PasswordInputFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  showPassword: boolean;
  onToggleShow: () => void;
  placeholder?: string;
  autoComplete?: string;
  disabled?: boolean;
  error?: string;
  hint?: string;
  badgeText?: string;
}

function PasswordInputField({
  id,
  label,
  value,
  onChange,
  showPassword,
  onToggleShow,
  placeholder = "••••••••••••",
  autoComplete = "current-password",
  disabled = false,
  error,
  hint,
  badgeText,
}: PasswordInputFieldProps) {
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
        >
          {label}
        </label>
        {badgeText && (
          <span className="rounded-md bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
            {badgeText}
          </span>
        )}
      </div>

      <div className="relative mt-2">
        <Lock
          size={16}
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
        />
        <input
          id={id}
          name={id}
          type={showPassword ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`h-11 w-full rounded-xl border bg-slate-950 pl-10 pr-11 text-sm text-white placeholder-slate-500 outline-none transition disabled:cursor-not-allowed disabled:opacity-60 ${
            error
              ? "border-red-500/70 focus:border-red-500 focus:ring-2 focus:ring-red-500/20"
              : "border-slate-700 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
          }`}
        />
        <button
          type="button"
          onClick={onToggleShow}
          disabled={disabled}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 transition hover:text-slate-300 disabled:opacity-50"
          aria-label={showPassword ? `Hide ${label}` : `Show ${label}`}
        >
          {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>

      {error ? (
        <p className="mt-1.5 text-xs text-red-400">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 text-[11px] text-slate-400">{hint}</p>
      ) : null}
    </div>
  );
}

export default function AdminSettingsPage() {
  const router = useRouter();
  const { token, refreshProfile, logout } = useAuth();

  // Initial Profile Fetch State
  const [profile, setProfile] = useState<AdminProfile | null>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState<boolean>(true);
  const [profileLoadError, setProfileLoadError] = useState<string | null>(null);

  // Edit Profile Mode & Form State
  const [isEditingProfile, setIsEditingProfile] = useState<boolean>(false);
  const [nameInput, setNameInput] = useState<string>("");
  const [emailInput, setEmailInput] = useState<string>("");
  const [profileCurrentPassword, setProfileCurrentPassword] =
    useState<string>("");
  const [showProfileCurrentPassword, setShowProfileCurrentPassword] =
    useState<boolean>(false);
  const [profileFieldErrors, setProfileFieldErrors] = useState<
    Record<string, string>
  >({});
  const [profileSubmitError, setProfileSubmitError] = useState<string | null>(
    null
  );
  const [profileSuccessMsg, setProfileSuccessMsg] = useState<string | null>(
    null
  );
  const [isUpdatingProfile, setIsUpdatingProfile] = useState<boolean>(false);

  // Change Password Form State
  const [currentPassword, setCurrentPassword] = useState<string>("");
  const [newPassword, setNewPassword] = useState<string>("");
  const [confirmPassword, setConfirmPassword] = useState<string>("");
  const [showCurrentPassword, setShowCurrentPassword] =
    useState<boolean>(false);
  const [showNewPassword, setShowNewPassword] = useState<boolean>(false);
  const [showConfirmPassword, setShowConfirmPassword] =
    useState<boolean>(false);
  const [passwordFieldErrors, setPasswordFieldErrors] = useState<
    Record<string, string>
  >({});
  const [passwordSubmitError, setPasswordSubmitError] = useState<string | null>(
    null
  );
  const [passwordSuccessMsg, setPasswordSuccessMsg] = useState<string | null>(
    null
  );
  const [isChangingPassword, setIsChangingPassword] = useState<boolean>(false);

  const loadAdminProfile = useCallback(async () => {
    setIsLoadingProfile(true);
    setProfileLoadError(null);
    try {
      const data = await getAdminProfile(token || undefined);
      setProfile(data);
      setNameInput(data.name);
      setEmailInput(data.email);
      setProfileCurrentPassword("");
      setShowProfileCurrentPassword(false);
      setProfileFieldErrors({});
      setProfileSubmitError(null);
      setIsEditingProfile(false);
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : "Failed to load administrator profile.";
      setProfileLoadError(msg);
    } finally {
      setIsLoadingProfile(false);
    }
  }, [token]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        void loadAdminProfile();
      }
    });
    return () => {
      active = false;
    };
  }, [loadAdminProfile]);

  const emailChanged = profile
    ? isEmailChanging(profile.email, emailInput)
    : false;
  const profileDirty = profile
    ? hasProfileChanges(profile.name, profile.email, nameInput, emailInput)
    : false;

  function handleEnterEditMode() {
    if (!profile) return;
    setNameInput(profile.name);
    setEmailInput(profile.email);
    setProfileCurrentPassword("");
    setShowProfileCurrentPassword(false);
    setProfileFieldErrors({});
    setProfileSubmitError(null);
    setProfileSuccessMsg(null);
    setIsEditingProfile(true);
  }

  function handleCancelEditMode() {
    if (profile) {
      setNameInput(profile.name);
      setEmailInput(profile.email);
    }
    setProfileCurrentPassword("");
    setShowProfileCurrentPassword(false);
    setProfileFieldErrors({});
    setProfileSubmitError(null);
    setIsEditingProfile(false);
  }

  async function handleProfileSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile || isUpdatingProfile) return;

    setProfileSubmitError(null);
    setProfileSuccessMsg(null);

    const validationInput = {
      currentName: profile.name,
      currentEmail: profile.email,
      name: nameInput,
      email: emailInput,
      currentPassword: profileCurrentPassword,
    };

    const errors = validateAdminProfileForm(validationInput);
    setProfileFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      if (errors.form) {
        setProfileSubmitError(errors.form);
      }
      return;
    }

    const payload = buildUpdateAdminProfilePayload(validationInput);
    setIsUpdatingProfile(true);
    try {
      const updated = await updateAdminProfile(payload, token || undefined);
      setProfile(updated);
      setNameInput(updated.name);
      setEmailInput(updated.email);
      setProfileCurrentPassword("");
      setShowProfileCurrentPassword(false);
      setProfileFieldErrors({});
      setIsEditingProfile(false);
      setProfileSuccessMsg("Administrator profile updated successfully.");
      await refreshProfile();
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to update administrator profile.";
      setProfileSubmitError(msg);
    } finally {
      setIsUpdatingProfile(false);
    }
  }

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isChangingPassword) return;

    setPasswordSubmitError(null);
    setPasswordSuccessMsg(null);

    const validationInput = {
      currentPassword,
      newPassword,
      confirmPassword,
    };

    const errors = validateAdminPasswordForm(validationInput);
    setPasswordFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    const payload = buildChangeAdminPasswordPayload(validationInput);
    setIsChangingPassword(true);
    try {
      const result = await changeAdminPassword(payload, token || undefined);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setShowCurrentPassword(false);
      setShowNewPassword(false);
      setShowConfirmPassword(false);
      setPasswordFieldErrors({});
      setPasswordSuccessMsg(
        result.message || "Administrator password updated successfully."
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to update administrator password.";
      setPasswordSubmitError(msg);
    } finally {
      setIsChangingPassword(false);
    }
  }

  function handleSignOutToReauthenticate() {
    logout();
    router.push("/admin/login");
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/15 text-violet-400 border border-violet-500/25">
              <Settings size={18} />
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Admin Account Settings
            </h1>
          </div>
          <p className="mt-1.5 text-sm text-slate-400">
            Manage your administrator profile details and account password.
          </p>
        </div>

        <button
          type="button"
          onClick={loadAdminProfile}
          disabled={isLoadingProfile}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RotateCw
            size={14}
            className={isLoadingProfile ? "animate-spin" : ""}
          />
          <span>Refresh Profile</span>
        </button>
      </div>

      {/* Loading Skeleton */}
      {isLoadingProfile && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {[0, 1].map((card) => (
            <div
              key={card}
              className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-4 animate-pulse"
            >
              <div className="h-5 w-40 rounded bg-slate-800" />
              <div className="h-4 w-64 rounded bg-slate-800/80" />
              <div className="space-y-3 pt-2">
                <div className="h-11 w-full rounded-xl bg-slate-800/70" />
                <div className="h-11 w-full rounded-xl bg-slate-800/70" />
                <div className="h-11 w-full rounded-xl bg-slate-800/70" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Initial Load Error */}
      {!isLoadingProfile && profileLoadError && (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertCircle
                size={20}
                className="shrink-0 text-red-400 mt-0.5"
              />
              <div>
                <h2 className="text-sm font-semibold text-red-200">
                  Unable to Load Administrator Profile
                </h2>
                <p className="mt-1 text-xs text-slate-300">
                  {profileLoadError}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={loadAdminProfile}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-red-500/30 bg-red-500/20 px-4 py-2 text-xs font-semibold text-red-200 transition hover:bg-red-500/30"
            >
              <RotateCw size={14} />
              <span>Retry</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Two-Section Layout */}
      {!isLoadingProfile && !profileLoadError && profile && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-start">
          {/* Section A: Admin Profile */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-5">
              <div>
                <h2 className="text-base font-bold text-white">
                  Admin Profile
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  {isEditingProfile
                    ? "Update your administrator display name or login email address."
                    : "Review your administrator account details below."}
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-violet-300">
                <Shield size={12} />
                {profile.role}
              </span>
            </div>

            {/* Profile Success Banner */}
            {profileSuccessMsg && (
              <div
                role="status"
                className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-200"
              >
                <CheckCircle2
                  size={17}
                  className="shrink-0 text-emerald-400 mt-0.5"
                />
                <span>{profileSuccessMsg}</span>
              </div>
            )}

            {/* Profile Error Banner */}
            {profileSubmitError && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-200"
              >
                <AlertCircle
                  size={17}
                  className="shrink-0 text-red-400 mt-0.5"
                />
                <span>{profileSubmitError}</span>
              </div>
            )}

            {/* Default Read-Only Profile View */}
            {!isEditingProfile && (
              <div className="mt-5 space-y-5">
                <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-800/80 bg-slate-950/70 p-4 sm:grid-cols-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Current Name
                    </p>
                    <p className="mt-1 truncate text-sm font-semibold text-white">
                      {profile.name}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Current Email
                    </p>
                    <p className="mt-1 truncate text-sm font-medium text-slate-200">
                      {profile.email}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Role (Read-Only)
                    </p>
                    <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-violet-300">
                      <Shield size={13} />
                      <span>{profile.role}</span>
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Account Created
                    </p>
                    <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-slate-300">
                      <Calendar size={13} className="text-slate-500" />
                      <span>{formatAdminAccountDate(profile.createdAt)}</span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleEnterEditMode}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 transition hover:bg-violet-500 sm:w-auto sm:px-5"
                >
                  <Pencil size={15} />
                  <span>Edit Profile</span>
                </button>
              </div>
            )}

            {/* Explicit Edit Profile Mode */}
            {isEditingProfile && (
              <form
                onSubmit={handleProfileSubmit}
                autoComplete="off"
                className="mt-5 space-y-4"
              >
                {/* Name */}
                <div>
                  <label
                    htmlFor="admin-profile-name"
                    className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
                  >
                    Name
                  </label>
                  <div className="relative mt-2">
                    <UserIcon
                      size={16}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                    />
                    <input
                      id="admin-profile-name"
                      name="admin-profile-display-name"
                      type="text"
                      autoComplete="off"
                      value={nameInput}
                      disabled={isUpdatingProfile}
                      onChange={(e) => {
                        setNameInput(e.target.value);
                        if (profileFieldErrors.name || profileSubmitError) {
                          setProfileFieldErrors((prev) => ({
                            ...prev,
                            name: "",
                            form: "",
                          }));
                          setProfileSubmitError(null);
                        }
                      }}
                      placeholder="Administrator name"
                      className={`h-11 w-full rounded-xl border bg-slate-950 pl-10 pr-4 text-sm text-white placeholder-slate-500 outline-none transition disabled:cursor-not-allowed disabled:opacity-60 ${
                        profileFieldErrors.name
                          ? "border-red-500/70 focus:border-red-500 focus:ring-2 focus:ring-red-500/20"
                          : "border-slate-700 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
                      }`}
                    />
                  </div>
                  {profileFieldErrors.name && (
                    <p className="mt-1.5 text-xs text-red-400">
                      {profileFieldErrors.name}
                    </p>
                  )}
                </div>

                {/* Email */}
                <div>
                  <label
                    htmlFor="admin-profile-email"
                    className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
                  >
                    Email
                  </label>
                  <div className="relative mt-2">
                    <Mail
                      size={16}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                    />
                    <input
                      id="admin-profile-email"
                      name="admin-profile-login-email"
                      type="email"
                      autoComplete="off"
                      value={emailInput}
                      disabled={isUpdatingProfile}
                      onChange={(e) => {
                        const nextEmail = e.target.value;
                        setEmailInput(nextEmail);
                        if (!isEmailChanging(profile.email, nextEmail)) {
                          setProfileCurrentPassword("");
                          setShowProfileCurrentPassword(false);
                        }
                        if (
                          profileFieldErrors.email ||
                          profileFieldErrors.currentPassword ||
                          profileSubmitError
                        ) {
                          setProfileFieldErrors((prev) => ({
                            ...prev,
                            email: "",
                            currentPassword: "",
                            form: "",
                          }));
                          setProfileSubmitError(null);
                        }
                      }}
                      placeholder="admin@shoply.com"
                      className={`h-11 w-full rounded-xl border bg-slate-950 pl-10 pr-4 text-sm text-white placeholder-slate-500 outline-none transition disabled:cursor-not-allowed disabled:opacity-60 ${
                        profileFieldErrors.email
                          ? "border-red-500/70 focus:border-red-500 focus:ring-2 focus:ring-red-500/20"
                          : "border-slate-700 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
                      }`}
                    />
                  </div>
                  {profileFieldErrors.email && (
                    <p className="mt-1.5 text-xs text-red-400">
                      {profileFieldErrors.email}
                    </p>
                  )}
                </div>

                {/* Current Password (Rendered Only When Email Is Changed) */}
                {emailChanged && (
                  <PasswordInputField
                    id="admin-profile-current-password"
                    label="Current Password"
                    value={profileCurrentPassword}
                    onChange={(val) => {
                      setProfileCurrentPassword(val);
                      if (
                        profileFieldErrors.currentPassword ||
                        profileSubmitError
                      ) {
                        setProfileFieldErrors((prev) => ({
                          ...prev,
                          currentPassword: "",
                        }));
                        setProfileSubmitError(null);
                      }
                    }}
                    showPassword={showProfileCurrentPassword}
                    onToggleShow={() =>
                      setShowProfileCurrentPassword((prev) => !prev)
                    }
                    autoComplete="off"
                    disabled={isUpdatingProfile}
                    error={profileFieldErrors.currentPassword}
                    badgeText="Required for email change"
                    hint="Enter your current password to confirm changing your login email."
                  />
                )}

                <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:items-center sm:justify-end">
                  <button
                    type="button"
                    onClick={handleCancelEditMode}
                    disabled={isUpdatingProfile}
                    className="flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 text-sm font-semibold text-slate-200 transition hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <X size={15} />
                    <span>Cancel</span>
                  </button>

                  <button
                    type="submit"
                    disabled={isUpdatingProfile || !profileDirty}
                    className="flex h-11 items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isUpdatingProfile ? (
                      <>
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        <span>Saving Changes...</span>
                      </>
                    ) : (
                      <>
                        <Save size={15} />
                        <span>Save Changes</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </section>

          {/* Section B: Change Password */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-5">
              <div>
                <h2 className="text-base font-bold text-white">
                  Change Password
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Choose a strong password with at least 8 characters to keep
                  your administrator account secure.
                </p>
              </div>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-300">
                <KeyRound size={15} />
              </span>
            </div>

            {/* Password Success Banner + JWT Session Re-login Notice */}
            {passwordSuccessMsg && (
              <div
                role="status"
                className="mt-5 space-y-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs"
              >
                <div className="flex items-start gap-2.5 text-emerald-200">
                  <CheckCircle2
                    size={17}
                    className="shrink-0 text-emerald-400 mt-0.5"
                  />
                  <div>
                    <p className="font-semibold text-emerald-200">
                      {passwordSuccessMsg}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/25 bg-amber-500/10 p-3 text-amber-200">
                  <Info size={15} className="shrink-0 text-amber-400 mt-0.5" />
                  <div className="space-y-2">
                    <p className="leading-relaxed">
                      Security notice: We recommend signing in again with your
                      new password. Existing JWT sessions remain valid until
                      they expire because the current backend does not
                      automatically revoke active tokens.
                    </p>
                    <button
                      type="button"
                      onClick={handleSignOutToReauthenticate}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/20 px-3 py-1.5 text-[11px] font-semibold text-amber-100 transition hover:bg-amber-500/30"
                    >
                      <LogOut size={13} />
                      <span>Sign Out &amp; Sign In Again</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Password Error Banner */}
            {passwordSubmitError && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-200"
              >
                <AlertCircle
                  size={17}
                  className="shrink-0 text-red-400 mt-0.5"
                />
                <span>{passwordSubmitError}</span>
              </div>
            )}

            <form
              onSubmit={handlePasswordSubmit}
              autoComplete="off"
              className="mt-5 space-y-4"
            >
              <PasswordInputField
                id="admin-change-current-password"
                label="Current Password"
                value={currentPassword}
                onChange={(val) => {
                  setCurrentPassword(val);
                  if (passwordFieldErrors.currentPassword || passwordSubmitError) {
                    setPasswordFieldErrors((prev) => ({
                      ...prev,
                      currentPassword: "",
                    }));
                    setPasswordSubmitError(null);
                  }
                  setPasswordSuccessMsg(null);
                }}
                showPassword={showCurrentPassword}
                onToggleShow={() => setShowCurrentPassword((prev) => !prev)}
                autoComplete="off"
                disabled={isChangingPassword}
                error={passwordFieldErrors.currentPassword}
              />

              <PasswordInputField
                id="admin-change-new-password"
                label="New Password"
                value={newPassword}
                onChange={(val) => {
                  setNewPassword(val);
                  if (passwordFieldErrors.newPassword || passwordSubmitError) {
                    setPasswordFieldErrors((prev) => ({
                      ...prev,
                      newPassword: "",
                    }));
                    setPasswordSubmitError(null);
                  }
                  setPasswordSuccessMsg(null);
                }}
                showPassword={showNewPassword}
                onToggleShow={() => setShowNewPassword((prev) => !prev)}
                autoComplete="new-password"
                disabled={isChangingPassword}
                error={passwordFieldErrors.newPassword}
                hint="Minimum 8 characters required."
              />

              <PasswordInputField
                id="admin-change-confirm-password"
                label="Confirm New Password"
                value={confirmPassword}
                onChange={(val) => {
                  setConfirmPassword(val);
                  if (
                    passwordFieldErrors.confirmPassword ||
                    passwordSubmitError
                  ) {
                    setPasswordFieldErrors((prev) => ({
                      ...prev,
                      confirmPassword: "",
                    }));
                    setPasswordSubmitError(null);
                  }
                  setPasswordSuccessMsg(null);
                }}
                showPassword={showConfirmPassword}
                onToggleShow={() => setShowConfirmPassword((prev) => !prev)}
                autoComplete="new-password"
                disabled={isChangingPassword}
                error={passwordFieldErrors.confirmPassword}
              />

              <button
                type="submit"
                disabled={isChangingPassword}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-800 border border-slate-700 px-4 text-sm font-semibold text-white transition hover:bg-violet-600 hover:border-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isChangingPassword ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    <span>Updating Password...</span>
                  </>
                ) : (
                  <>
                    <KeyRound size={16} />
                    <span>Update Password</span>
                  </>
                )}
              </button>
            </form>
          </section>
        </div>
      )}

      {/* Store & Delivery Configuration Section (Stage 7.9E) */}
      <AdminStoreSettingsSection />
    </div>
  );
}
