import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  ADMIN_PASSWORD_MIN_LENGTH,
  buildChangeAdminPasswordPayload,
  buildUpdateAdminProfilePayload,
  formatAdminAccountDate,
  hasProfileChanges,
  isEmailChanging,
  requestChangeAdminPassword,
  requestGetAdminProfile,
  requestUpdateAdminProfile,
  validateAdminPasswordForm,
  validateAdminProfileForm,
} from "./adminSettingsHelpers.ts";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("Stage 7.9C Frontend Admin Account Settings", () => {
  it("validates admin profile form (non-whitespace min 2 chars, email, unchanged guard) and requires currentPassword only when changing email", () => {
    // Missing or fewer than 2 non-whitespace characters
    const shortNameErrors = validateAdminProfileForm({
      currentName: "Shoply Administrator",
      currentEmail: "admin@shoply.com",
      name: " A   ",
      email: "admin@shoply.com",
      currentPassword: "",
    });
    assert.ok(shortNameErrors.name?.includes("at least 2 non-whitespace characters"));

    // Unchanged profile cannot be submitted
    assert.equal(
      hasProfileChanges(
        "Shoply Administrator",
        "admin@shoply.com",
        " Shoply Administrator ",
        "ADMIN@SHOPLY.COM"
      ),
      false
    );
    const noChangeErrors = validateAdminProfileForm({
      currentName: "Shoply Administrator",
      currentEmail: "admin@shoply.com",
      name: " Shoply Administrator ",
      email: "ADMIN@SHOPLY.COM",
      currentPassword: "",
    });
    assert.ok(noChangeErrors.form?.includes("No changes detected"));

    // Invalid email
    const badEmailErrors = validateAdminProfileForm({
      currentName: "Shoply Administrator",
      currentEmail: "admin@shoply.com",
      name: "Shoply Administrator",
      email: "not-an-email",
      currentPassword: "secret",
    });
    assert.ok(badEmailErrors.email?.includes("valid email"));

    // Name-only change does NOT require currentPassword
    const nameOnlyErrors = validateAdminProfileForm({
      currentName: "Shoply Administrator",
      currentEmail: "admin@shoply.com",
      name: "Shoply Lead Admin",
      email: "ADMIN@SHOPLY.COM ",
      currentPassword: "",
    });
    assert.deepEqual(nameOnlyErrors, {});
    assert.equal(isEmailChanging("admin@shoply.com", "ADMIN@SHOPLY.COM "), false);

    // Changing email WITHOUT currentPassword fails
    const emailNoPwErrors = validateAdminProfileForm({
      currentName: "Shoply Administrator",
      currentEmail: "admin@shoply.com",
      name: "Shoply Administrator",
      email: "new.admin@shoply.com",
      currentPassword: "",
    });
    assert.ok(emailNoPwErrors.currentPassword?.includes("Current password is required"));

    // Changing email WITH currentPassword passes
    const emailWithPwErrors = validateAdminProfileForm({
      currentName: "Shoply Administrator",
      currentEmail: "admin@shoply.com",
      name: "Shoply Administrator",
      email: " New.Admin@Shoply.com ",
      currentPassword: "CurrentPassword123!",
    });
    assert.deepEqual(emailWithPwErrors, {});
  });

  it("validates minimum password length and password confirmation mismatch", () => {
    const shortPwErrors = validateAdminPasswordForm({
      currentPassword: "OldPassword123!",
      newPassword: "short",
      confirmPassword: "short",
    });
    assert.ok(
      shortPwErrors.newPassword?.includes(`${ADMIN_PASSWORD_MIN_LENGTH} characters`)
    );

    const mismatchErrors = validateAdminPasswordForm({
      currentPassword: "OldPassword123!",
      newPassword: "ValidPassword123!",
      confirmPassword: "DifferentPassword123!",
    });
    assert.ok(mismatchErrors.confirmPassword?.includes("do not match"));

    const validErrors = validateAdminPasswordForm({
      currentPassword: "OldPassword123!",
      newPassword: "ValidPassword123!",
      confirmPassword: "ValidPassword123!",
    });
    assert.deepEqual(validErrors, {});
  });

  it("integrates GET /admin/profile and PATCH /admin/profile for name & email updates without role or userId", async () => {
    const capturedCalls = [];
    const mockProfile = {
      id: 81,
      name: "Shoply Administrator",
      email: "admin@shoply.com",
      role: "ADMIN",
      createdAt: "2026-11-20T10:00:00.000Z",
      updatedAt: "2026-11-20T10:00:00.000Z",
    };

    globalThis.fetch = async (url, init) => {
      capturedCalls.push({ url, init });
      if (init?.method === "GET") {
        return new Response(JSON.stringify(mockProfile), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(
        JSON.stringify({
          ...mockProfile,
          name: "Updated Admin",
          email: "updated@shoply.com",
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }
      );
    };

    const fetched = await requestGetAdminProfile("http://localhost:3000", "jwt-admin-token");
    assert.equal(fetched.email, "admin@shoply.com");
    assert.equal(fetched.role, "ADMIN");
    assert.equal(capturedCalls[0].url, "http://localhost:3000/admin/profile");
    assert.equal(capturedCalls[0].init.headers.Authorization, "Bearer jwt-admin-token");

    // Name-only payload builder omits email and currentPassword
    const nameOnlyPayload = buildUpdateAdminProfilePayload({
      currentName: "Shoply Administrator",
      currentEmail: "admin@shoply.com",
      name: "  Updated Admin  ",
      email: "admin@shoply.com",
      currentPassword: "",
    });
    assert.deepEqual(nameOnlyPayload, { name: "Updated Admin" });

    // Email + name payload includes normalized email + currentPassword, never role/userId
    const emailPayload = buildUpdateAdminProfilePayload({
      currentName: "Shoply Administrator",
      currentEmail: "admin@shoply.com",
      name: "Updated Admin",
      email: "  UPDATED@SHOPLY.COM ",
      currentPassword: "CurrentPassword123!",
    });
    assert.deepEqual(emailPayload, {
      name: "Updated Admin",
      email: "updated@shoply.com",
      currentPassword: "CurrentPassword123!",
    });

    const updated = await requestUpdateAdminProfile(
      "http://localhost:3000",
      "jwt-admin-token",
      {
        ...emailPayload,
        // Even if extra fields existed via unsafe cast, sanitizer strips them
        ...({ role: "SUPERADMIN", userId: 999 }),
      }
    );
    assert.equal(updated.name, "Updated Admin");
    assert.equal(updated.email, "updated@shoply.com");

    const sentBody = JSON.parse(capturedCalls[1].init.body);
    assert.equal(capturedCalls[1].url, "http://localhost:3000/admin/profile");
    assert.equal(capturedCalls[1].init.method, "PATCH");
    assert.deepEqual(sentBody, {
      name: "Updated Admin",
      email: "updated@shoply.com",
      currentPassword: "CurrentPassword123!",
    });
    assert.equal("role" in sentBody, false);
    assert.equal("userId" in sentBody, false);
  });

  it("integrates PATCH /admin/profile/password and surfaces API validation and conflict errors cleanly", async () => {
    const capturedCalls = [];
    globalThis.fetch = async (url, init) => {
      capturedCalls.push({ url, init });
      const parsedBody = JSON.parse(init?.body || "{}");
      if (parsedBody.currentPassword === "wrong") {
        return new Response(
          JSON.stringify({
            statusCode: 400,
            message: "Current password is incorrect",
          }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      }
      if (parsedBody.currentPassword === "conflict-check") {
        return new Response(
          JSON.stringify({
            statusCode: 409,
            message: ["Email address is already in use by another account"],
          }),
          { status: 409, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(
        JSON.stringify({
          success: true,
          message: "Administrator password updated successfully",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };

    const pwPayload = buildChangeAdminPasswordPayload({
      currentPassword: "CurrentPassword123!",
      newPassword: "NewSecurePassword123!",
      confirmPassword: "NewSecurePassword123!",
    });

    const successResult = await requestChangeAdminPassword(
      "http://localhost:3000",
      "jwt-admin-token",
      pwPayload
    );
    assert.equal(successResult.success, true);
    assert.equal(
      successResult.message,
      "Administrator password updated successfully"
    );
    assert.equal(
      capturedCalls[0].url,
      "http://localhost:3000/admin/profile/password"
    );
    assert.equal(capturedCalls[0].init.method, "PATCH");

    await assert.rejects(
      () =>
        requestChangeAdminPassword("http://localhost:3000", "jwt-admin-token", {
          currentPassword: "wrong",
          newPassword: "NewSecurePassword123!",
          confirmPassword: "NewSecurePassword123!",
        }),
      (err) => err.status === 400 && err.message === "Current password is incorrect"
    );

    await assert.rejects(
      () =>
        requestUpdateAdminProfile("http://localhost:3000", "jwt-admin-token", {
          email: "dup@shoply.com",
          currentPassword: "conflict-check",
        }),
      (err) =>
        err.status === 409 &&
        err.message === "Email address is already in use by another account"
    );
  });

  it("enables Settings navigation in AdminSidebar linking to /admin/settings", () => {
    const sidebarPath = path.join(
      process.cwd(),
      "components",
      "admin",
      "AdminSidebar.tsx"
    );
    const sidebarSource = fs.readFileSync(sidebarPath, "utf8");

    assert.ok(
      sidebarSource.includes('name: "Settings"') &&
        sidebarSource.includes('href: "/admin/settings"') &&
        !sidebarSource.includes('href: "#",\n    icon: Settings,\n    isReady: false'),
      "AdminSidebar must enable Settings linking to /admin/settings"
    );
  });

  it("renders read-only default profile view, Edit Profile mode, Cancel reset, AuthContext refreshProfile sync, and unprefilled password controls in app/admin/settings/page.tsx", () => {
    const settingsPagePath = path.join(
      process.cwd(),
      "app",
      "admin",
      "settings",
      "page.tsx"
    );
    const pageSource = fs.readFileSync(settingsPagePath, "utf8");
    const normalizedPageSource = pageSource.replace(/\s+/g, " ");

    // 1. Default view is read-only (isEditingProfile starts false; editable fields hidden until Edit Profile clicked)
    assert.ok(
      normalizedPageSource.includes("useState<boolean>(false)") &&
        normalizedPageSource.includes("{!isEditingProfile && (") &&
        normalizedPageSource.includes("Edit Profile") &&
        normalizedPageSource.includes("{isEditingProfile && (") &&
        normalizedPageSource.includes("{emailChanged && (") &&
        normalizedPageSource.includes("Save Changes") &&
        normalizedPageSource.includes("Cancel"),
      "Settings page must start in read-only mode, switch to Edit Profile mode on click, show current password only on email change, and expose Save Changes + Cancel"
    );

    // 2. Profile rendering + read-only role + formatted date
    assert.ok(
      normalizedPageSource.includes("getAdminProfile") &&
        normalizedPageSource.includes("profile.name") &&
        normalizedPageSource.includes("profile.email") &&
        normalizedPageSource.includes("profile.role") &&
        normalizedPageSource.includes("Role (Read-Only)") &&
        normalizedPageSource.includes("formatAdminAccountDate(profile.createdAt)"),
      "Settings page must render name, email, read-only role, and account creation date"
    );
    assert.notEqual(formatAdminAccountDate("2026-11-20T10:00:00.000Z"), "—");

    // 3. Cancel restores loaded profile values, clears password & errors, and exits edit mode without API call
    const cancelStart = normalizedPageSource.indexOf(
      "function handleCancelEditMode()"
    );
    const cancelEnd = normalizedPageSource.indexOf(
      "async function handleProfileSubmit"
    );
    assert.ok(
      cancelStart !== -1 && cancelEnd > cancelStart,
      "handleCancelEditMode handler must exist"
    );
    const cancelBody = normalizedPageSource.slice(cancelStart, cancelEnd);
    assert.ok(
      cancelBody.includes("setNameInput(profile.name)") &&
        cancelBody.includes("setEmailInput(profile.email)") &&
        cancelBody.includes('setProfileCurrentPassword("")') &&
        cancelBody.includes("setProfileFieldErrors({})") &&
        cancelBody.includes("setProfileSubmitError(null)") &&
        cancelBody.includes("setIsEditingProfile(false)") &&
        !cancelBody.includes("updateAdminProfile"),
      "Cancel handler must reset inputs & errors from latest profile and exit edit mode without calling updateAdminProfile"
    );

    // 4. Successful save updates profile, returns to read-only mode, and calls AuthContext refreshProfile()
    assert.ok(
      normalizedPageSource.includes("updateAdminProfile") &&
        normalizedPageSource.includes("setIsEditingProfile(false); setProfileSuccessMsg(\"Administrator profile updated successfully.\"); await refreshProfile()"),
      "Successful profile update must return to read-only mode, display success feedback, and call refreshProfile()"
    );

    // 5. Password fields start empty, configure autocomplete safely, clear on success, show/hide controls, and never store or log passwords
    assert.ok(
      normalizedPageSource.includes('const [profileCurrentPassword, setProfileCurrentPassword] = useState<string>("")') &&
        normalizedPageSource.includes('const [currentPassword, setCurrentPassword] = useState<string>("")') &&
        normalizedPageSource.includes('const [newPassword, setNewPassword] = useState<string>("")') &&
        normalizedPageSource.includes('const [confirmPassword, setConfirmPassword] = useState<string>("")') &&
        normalizedPageSource.includes('autoComplete="off"') &&
        normalizedPageSource.includes('autoComplete="new-password"') &&
        normalizedPageSource.includes("changeAdminPassword") &&
        normalizedPageSource.includes("disabled={isChangingPassword}") &&
        normalizedPageSource.includes('setCurrentPassword("")') &&
        normalizedPageSource.includes('setNewPassword("")') &&
        normalizedPageSource.includes('setConfirmPassword("")') &&
        normalizedPageSource.includes("EyeOff") &&
        normalizedPageSource.includes(
          "Existing JWT sessions remain valid until they expire"
        ) &&
        !normalizedPageSource.includes("localStorage") &&
        !normalizedPageSource.includes("sessionStorage") &&
        !normalizedPageSource.includes("console.log"),
      "Settings page must keep password fields empty/unpersisted/unlogged, configure safe autocomplete, support show/hide toggles, clear inputs, and display JWT notice"
    );

    // Service wiring check in adminService.ts
    const adminServicePath = path.join(
      process.cwd(),
      "services",
      "adminService.ts"
    );
    const serviceSource = fs.readFileSync(adminServicePath, "utf8");
    assert.ok(
      serviceSource.includes("export async function getAdminProfile") &&
        serviceSource.includes("export async function updateAdminProfile") &&
        serviceSource.includes("export async function changeAdminPassword"),
      "adminService.ts must export getAdminProfile, updateAdminProfile, and changeAdminPassword"
    );
  });
});
