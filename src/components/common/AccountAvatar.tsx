import { useState } from "react";
import { useBackend } from "../../context/BackendContext";

export default function AccountAvatar({ className }: { className: string }) {
  const { session, profileBadge } = useBackend();
  const [brokenImage, setBrokenImage] = useState("");
  const image = profileBadge?.image;
  const name = profileBadge?.name || session?.user.email?.split("@")[0] || "Servezy";
  const initials = name.trim().split(/\s+/).slice(0, 2).map((word) => word.charAt(0).toUpperCase()).join("") || "S";
  return <span className={className} aria-hidden="true">{image && image !== brokenImage
    ? <img src={image} alt="" onError={() => setBrokenImage(image)} />
    : initials}</span>;
}
