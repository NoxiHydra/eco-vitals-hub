import { Camera, Check, Loader2, Trash2 } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AVATAR_ACCEPT } from "@/lib/auth/profile";
import { useAuth } from "@/lib/auth/provider";
import {
  isUsernameOnlyEmail,
  normalizeUsername,
  USERNAME_RULE,
  validateUsername,
} from "@/lib/auth/username";
import { AvatarBadge } from "../AvatarBadge";

function guardComposing(event: KeyboardEvent<HTMLFormElement>) {
  // Enter during CJK IME composition confirms the candidate; never submit then.
  if (event.key === "Enter" && (event.nativeEvent.isComposing || event.keyCode === 229)) {
    event.preventDefault();
  }
}

export function ProfileSection() {
  const { user, profile, updateProfile, uploadAvatar, removeAvatar } = useAuth();

  const [displayName, setDisplayName] = useState(profile?.displayName ?? "");
  const [username, setUsername] = useState(profile?.username ?? "");
  const [savingName, setSavingName] = useState(false);
  const [savingUsername, setSavingUsername] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const savedName = profile?.displayName ?? "";
  const savedUsername = profile?.username ?? "";

  useEffect(() => {
    setDisplayName(savedName);
  }, [savedName]);

  useEffect(() => {
    setUsername(savedUsername);
  }, [savedUsername]);

  const fallbackName = savedName || savedUsername || user?.email || "Your account";
  const usernameOnly = isUsernameOnlyEmail(user?.email);
  const usernameProblem = username ? validateUsername(username) : null;

  async function handleAvatarFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setAvatarBusy(true);
    const result = await uploadAvatar(file);
    setAvatarBusy(false);
    if (result.ok) toast.success("Profile photo updated.");
    else toast.error(result.message ?? "We couldn't upload that photo. Try again.");
  }

  async function handleRemoveAvatar() {
    setAvatarBusy(true);
    const result = await removeAvatar();
    setAvatarBusy(false);
    if (result.ok) toast.success("Profile photo removed.");
    else toast.error(result.message ?? "We couldn't remove that photo. Try again.");
  }

  async function handleSaveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingName) return;
    setSavingName(true);
    setNameError(null);
    const result = await updateProfile({ displayName: displayName.trim() || null });
    setSavingName(false);
    if (result.ok) toast.success("Display name updated.");
    else setNameError(result.message ?? "We couldn't save that change. Try again.");
  }

  async function handleSaveUsername(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingUsername) return;
    const normalized = normalizeUsername(username);
    const invalid = validateUsername(normalized);
    if (invalid) {
      setUsernameError(invalid);
      return;
    }
    setSavingUsername(true);
    setUsernameError(null);
    const result = await updateProfile({ username: normalized });
    setSavingUsername(false);
    if (result.ok) toast.success("Username updated.");
    else setUsernameError(result.message ?? "We couldn't save that username. Try again.");
  }

  return (
    <div className="flex flex-col gap-7">
      <section aria-labelledby="profile-photo-heading">
        <h3 id="profile-photo-heading" className="text-sm font-semibold">
          Profile photo
        </h3>
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <div className="relative">
            <AvatarBadge src={profile?.avatarUrl} name={fallbackName} size="lg" />
            {avatarBusy && (
              <span className="absolute inset-0 grid place-items-center rounded-full bg-background/60">
                <Loader2 className="size-5 animate-spin text-primary" aria-hidden />
              </span>
            )}
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={avatarBusy}
                onClick={() => fileInputRef.current?.click()}
              >
                <Camera className="size-4" aria-hidden />
                {profile?.avatarUrl ? "Change photo" : "Upload photo"}
              </Button>
              {profile?.avatarUrl && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={avatarBusy}
                  onClick={() => void handleRemoveAvatar()}
                >
                  <Trash2 className="size-4" aria-hidden />
                  Remove
                </Button>
              )}
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              JPG, PNG, WebP, GIF or AVIF, up to 2 MB. Your photo is visible only to you.
            </p>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept={AVATAR_ACCEPT}
            className="sr-only"
            tabIndex={-1}
            aria-label="Upload profile photo"
            onChange={(event) => void handleAvatarFile(event)}
          />
        </div>
      </section>

      <form onSubmit={handleSaveName} onKeyDown={guardComposing} noValidate>
        <h3 className="text-sm font-semibold">Display name</h3>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          The name Aurollis greets you with.
        </p>
        <div className="mt-3 flex flex-col gap-2">
          <Label htmlFor="account-display-name" className="sr-only">
            Display name
          </Label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              id="account-display-name"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              placeholder="How should we address you?"
              autoComplete="name"
              maxLength={80}
              className="h-11 rounded-xl bg-background/50"
            />
            <Button
              type="submit"
              size="lg"
              variant="outline"
              className="sm:w-auto"
              disabled={
                savingName ||
                displayName.trim() === savedName ||
                (displayName.trim() === "" && savedName === "")
              }
            >
              {savingName && <Loader2 className="size-4 animate-spin" aria-hidden />}
              Save
            </Button>
          </div>
          {nameError && (
            <p role="alert" className="text-xs leading-relaxed text-destructive">
              {nameError}
            </p>
          )}
        </div>
      </form>

      <form onSubmit={handleSaveUsername} onKeyDown={guardComposing} noValidate>
        <h3 className="text-sm font-semibold">Username</h3>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Your username is unique — once you claim it, nobody else can use it. You can sign in with
          your username and password.
        </p>
        <div className="mt-3 flex flex-col gap-2">
          <Label htmlFor="account-username" className="sr-only">
            Username
          </Label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative min-w-0 flex-1">
              <span
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground"
                aria-hidden
              >
                @
              </span>
              <Input
                id="account-username"
                value={username}
                onChange={(event) =>
                  setUsername(
                    event.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9_]/g, "")
                      .slice(0, 20),
                  )
                }
                placeholder="yourname"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                maxLength={20}
                aria-invalid={Boolean(usernameProblem)}
                aria-describedby="account-username-help"
                className="h-11 rounded-xl bg-background/50 pl-8 font-medium"
              />
            </div>
            <Button
              type="submit"
              size="lg"
              variant="outline"
              disabled={
                savingUsername ||
                normalizeUsername(username) === savedUsername ||
                Boolean(usernameProblem)
              }
            >
              {savingUsername && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {savedUsername ? "Save" : "Claim username"}
            </Button>
          </div>
          <p
            id="account-username-help"
            className={
              usernameProblem
                ? "text-xs leading-relaxed text-destructive"
                : "flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground"
            }
          >
            {usernameProblem ? (
              usernameProblem
            ) : (
              <>
                <Check className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
                <span>{USERNAME_RULE}</span>
              </>
            )}
          </p>
          {usernameError && (
            <p role="alert" className="text-xs leading-relaxed text-destructive">
              {usernameError}
            </p>
          )}
        </div>
      </form>

      <div>
        <h3 className="text-sm font-semibold">Email</h3>
        <p className="mt-2 rounded-xl border border-border bg-card/40 px-3.5 py-3 text-sm">
          {usernameOnly ? (
            <span className="text-muted-foreground">
              No email connected — you sign in with{" "}
              <span className="font-medium text-foreground">
                @{savedUsername || "your username"}
              </span>{" "}
              and your password.
            </span>
          ) : (
            <span className="break-all font-medium">{user?.email}</span>
          )}
        </p>
      </div>
    </div>
  );
}
