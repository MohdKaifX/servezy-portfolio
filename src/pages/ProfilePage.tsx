import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { useBackend } from "../context/BackendContext";
import { getProfile, profileChangedEvent, profilePhotoBucket } from "../services/profiles";
import { supabase } from "../services/supabase";
import ProfilePhotoCrop from "./ProfilePhotoCrop";
import "./ProfilePage.css";

const profilePhotoTypes: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif",
};

function ProfileForm({ userId, email, phone }: { userId: string; email?: string; phone?: string }) {
  const [saved, setSaved] = useState<{ name: string; avatarPath: string | null }>();
  const [name, setName] = useState("");
  const [photoToCrop, setPhotoToCrop] = useState<File>();
  const [photoFile, setPhotoFile] = useState<File>();
  const [photoPreview, setPhotoPreview] = useState("");
  const [removePhoto, setRemovePhoto] = useState(false);
  const [signedPhoto, setSignedPhoto] = useState<{ path: string; url: string }>();
  const [failedPhotoUrl, setFailedPhotoUrl] = useState("");
  const stagedPhoto = useRef<{ file: File; path: string } | undefined>(undefined);
  const avatarPath = saved?.avatarPath;
  const avatarUrl = removePhoto ? "" : photoPreview || (signedPhoto?.path === avatarPath ? signedPhoto?.url : undefined) || "";
  const initials = name.trim().split(/\s+/).slice(0, 2).map((word) => word.charAt(0).toUpperCase()).join("") || "?";
  const unchanged = saved?.name === name.trim() && !photoFile && !removePhoto;
  const [attempt, setAttempt] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [saveFailed, setSaveFailed] = useState(false);
  const pending = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const data = await getProfile(userId, controller.signal);
        if (!controller.signal.aborted) {
          const values = { name: data?.display_name ?? "", avatarPath: data?.avatar_path ?? null };
          setSaved(values);
          setName(values.name);
        }
      } catch {
        if (!controller.signal.aborted) setLoadError(true);
      }
    }
    void load();
    return () => controller.abort();
  }, [userId, attempt]);

  useEffect(() => {
    if (!avatarPath) return;
    let active = true;
    async function signPhoto() {
      const { data, error } = await supabase.storage.from(profilePhotoBucket).createSignedUrl(avatarPath as string, 3600);
      if (active && !error && data) setSignedPhoto({ path: avatarPath as string, url: data.signedUrl });
    }
    void signPhoto().catch(() => {});
    const timer = window.setInterval(() => { void signPhoto().catch(() => {}); }, 50 * 60_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [avatarPath]);

  useEffect(() => () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
  }, [photoPreview]);

  function selectPhoto(file: File) {
    if (!profilePhotoTypes[file.type] || file.size === 0 || file.size > 5 * 1024 * 1024) {
      setSaveFailed(true);
      setMessage("Choose a JPG, PNG, WebP or AVIF photo up to 5 MB.");
      return;
    }
    setPhotoToCrop(file);
    setMessage("");
  }

  function useCroppedPhoto(file: File) {
    setPhotoToCrop(undefined);
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
    setRemovePhoto(false);
    setMessage("");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = name.trim();
    if (!value || value.length > 100 || unchanged || pending.current) return;
    pending.current = true;
    setBusy(true);
    setMessage("");
    setSaveFailed(false);
    try {
      const storage = supabase.storage.from(profilePhotoBucket);
      let nextAvatar = removePhoto ? null : avatarPath ?? null;
      if (photoFile) {
        if (stagedPhoto.current?.file !== photoFile) {
          const photoPath = userId + "/" + crypto.randomUUID() + "." + profilePhotoTypes[photoFile.type];
          const { error: uploadError } = await storage.upload(photoPath, photoFile, { contentType: photoFile.type, upsert: false });
          if (uploadError) throw uploadError;
          stagedPhoto.current = { file: photoFile, path: photoPath };
        }
        nextAvatar = stagedPhoto.current.path;
      }
      const avatarPatch = photoFile || removePhoto ? { avatar_path: nextAvatar } : {};
      const { error } = await supabase.from("profiles").upsert({
        id: userId, display_name: value, ...avatarPatch,
      });
      if (error) throw error;
      setName(value);

      setSaved({ name: value, avatarPath: nextAvatar });
      setPhotoFile(undefined);
      setPhotoPreview("");
      setRemovePhoto(false);
      stagedPhoto.current = undefined;
      setMessage("Profile saved.");
      window.dispatchEvent(new Event(profileChangedEvent));
      if (avatarPath && avatarPath !== nextAvatar) {
        void storage.remove([avatarPath]).then(({ error: cleanupError }) => {
          if (cleanupError) {
            setSaveFailed(true);
            setMessage("Profile saved, but the previous photo could not be removed.");
          }
        }).catch(() => {
          setSaveFailed(true);
          setMessage("Profile saved, but the previous photo could not be removed.");
        });
      }
    } catch {
      setSaveFailed(true);
      setMessage("Could not save your profile. Try again.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  if (loadError) return <section className="profile-panel profile-empty">
    <p role="alert">Could not load your profile.</p>
    <button type="button" className="profile-button" onClick={() => {
      setLoadError(false);
      setAttempt((value) => value + 1);
    }}>Try Again</button>
  </section>;
  if (!saved) return <p className="profile-panel" role="status">Loading profile…</p>;

  function discardChanges() {
    if (!saved) return;
    setName(saved.name);

    setPhotoFile(undefined);
    setPhotoPreview("");
    setRemovePhoto(false);
    setMessage("");
  }

  return <>
    {photoToCrop && <ProfilePhotoCrop file={photoToCrop} onCancel={() => setPhotoToCrop(undefined)} onApply={useCroppedPhoto} />}
    <form className="profile-form" onSubmit={save}>
    <section className="profile-panel profile-photo-panel" aria-labelledby="profile-photo-heading">
      <div className="profile-avatar">
        {avatarUrl && failedPhotoUrl !== avatarUrl ? <img src={avatarUrl} alt="Profile photo" onError={() => setFailedPhotoUrl(avatarUrl)} /> : <span aria-hidden="true">{initials}</span>}
      </div>
      <div className="profile-photo-content">
        <h2 id="profile-photo-heading">Profile photo</h2>
        <div className="profile-photo-buttons">
          <label className="profile-button profile-photo-picker">
            {avatarPath && !removePhoto ? "Change Photo" : "Choose Photo"}
            <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={busy}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) selectPhoto(file);
              }} />
          </label>
          {(photoFile || (avatarPath && !removePhoto)) && <button type="button" className="profile-button" disabled={busy} onClick={() => {
            if (photoFile) {
              setPhotoFile(undefined);
              setPhotoPreview("");
            } else {
              setRemovePhoto(true);
            }
            setMessage("");
          }}>{photoFile ? "Discard Selected Photo" : "Remove Photo"}</button>}
        </div>
        {photoFile && <p className="profile-photo-filename">Crop applied. Save Profile to upload.</p>}
        {removePhoto && <p className="profile-photo-filename">Save Profile to remove your photo.</p>}
      </div>
    </section>
      <section className="profile-panel profile-details-panel" aria-labelledby="profile-personal-heading">
        <h2 id="profile-personal-heading">Personal details</h2>
        <div className="profile-field">
          <label htmlFor="profile-name">Display name</label>
          <input id="profile-name" autoComplete="name" required maxLength={100} disabled={busy}
            placeholder="Enter your display name" value={name} onChange={(event) => {
              setName(event.target.value);
              setMessage("");
            }} />
        </div>
        {email && <div className="profile-field">
          <label htmlFor="profile-email">Sign-in email</label>
          <input id="profile-email" type="email" autoComplete="email" value={email} readOnly />
        </div>}
        {phone && <div className="profile-field">
          <label htmlFor="profile-phone">Sign-in phone</label>
          <input id="profile-phone" type="tel" autoComplete="tel" value={phone.startsWith("+") ? phone : "+" + phone} readOnly />
        </div>}
      </section>
    {message && <p className="profile-feedback" role={saveFailed ? "alert" : "status"}>{message}</p>}
    <div className="profile-actions">
      {!unchanged && <button type="button" className="profile-button" disabled={busy} onClick={discardChanges}>
        Discard Changes
      </button>}
      <button className="profile-button profile-button-primary" disabled={busy || !name.trim() || unchanged}>
        {busy ? "Saving…" : "Save Profile"}
      </button>
    </div>
    </form>
  </>;
}

export default function ProfilePage() {
  const { session } = useBackend();
  return <main className="profile-page"><div className="profile-shell">
    <header className="profile-header">
      {session && <Link className="profile-back-link" to="/login"><span aria-hidden="true">←</span> Back to Account</Link>}
      <h1>My Profile</h1>
    </header>
    {session === undefined ? <p className="profile-panel" role="status">Checking your session…</p> :
      session ? <>
        <ProfileForm key={session.user.id} userId={session.user.id} email={session.user.email} phone={session.user.phone} />
        <section className="profile-panel profile-orders-shortcut" aria-labelledby="profile-orders-heading">
          <div><h2 id="profile-orders-heading">My Orders</h2><p>Track current orders and reopen your bills.</p></div>
          <Link className="profile-button" to="/orders">View My Orders <span aria-hidden="true"> →</span></Link>
        </section>
      </> :
      <section className="profile-panel profile-empty">
        <p>Sign in to manage your profile.</p>
        <Link className="profile-button profile-button-primary" to="/login">Sign In</Link>
      </section>}
  </div></main>;
}
