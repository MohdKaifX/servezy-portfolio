import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";

const outputSize = 512;
const clamp = (value: number) => Math.min(1, Math.max(0, value));

export default function ProfilePhotoCrop({ file, onCancel, onApply }: {
  file: File;
  onCancel: () => void;
  onApply: (file: File) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; left: number; top: number } | null>(null);
  const [image, setImage] = useState<HTMLImageElement>();
  const [zoom, setZoom] = useState(1);
  const [position, setPosition] = useState({ x: .5, y: .5 });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const active = useRef(false);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    active.current = true;
    return () => { active.current = false; element?.close(); };
  }, []);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    const source = new Image();
    source.onload = () => setImage(source);
    source.onerror = () => setError("Could not open this image. Choose another photo.");
    source.src = url;
    return () => {
      source.onload = null;
      source.onerror = null;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  const size = image ? Math.min(image.naturalWidth, image.naturalHeight) / zoom : 0;
  const moveX = image ? image.naturalWidth - size : 0;
  const moveY = image ? image.naturalHeight - size : 0;

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context || !image || size <= 0) return;
    context.fillStyle = "white";
    context.fillRect(0, 0, outputSize, outputSize);
    context.drawImage(image, position.x * moveX, position.y * moveY, size, size, 0, 0, outputSize, outputSize);
  }, [image, moveX, moveY, position, size]);

  function startDrag(event: PointerEvent<HTMLCanvasElement>) {
    if (!image || saving || !event.isPrimary || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, left: position.x, top: position.y };
  }

  function moveDrag(event: PointerEvent<HTMLCanvasElement>) {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    const width = event.currentTarget.getBoundingClientRect().width;
    const factor = size / width;
    setPosition({
      x: moveX > 0 ? clamp(start.left - (event.clientX - start.x) * factor / moveX) : .5,
      y: moveY > 0 ? clamp(start.top - (event.clientY - start.y) * factor / moveY) : .5,
    });
  }

  function applyCrop() {
    if (!canvas.current || !image || saving) return;
    setSaving(true);
    canvas.current.toBlob((blob) => {
      if (!active.current) return;
      setSaving(false);
      if (!blob) { setError("Could not crop the photo. Try again."); return; }
      onApply(new File([blob], "profile-photo.jpg", { type: blob.type }));
    }, "image/jpeg", .9);
  }

  return <dialog ref={dialog} className="profile-crop-dialog" aria-labelledby="profile-crop-heading" onCancel={onCancel}>
    <h2 id="profile-crop-heading">Crop profile photo</h2>
    <p>Drag the photo or use the controls to frame it.</p>
    <canvas className="profile-crop-preview" aria-label="Photo crop preview" role="img"
      width={outputSize} height={outputSize} ref={canvas}
      onPointerDown={startDrag} onPointerMove={moveDrag} onLostPointerCapture={() => { drag.current = null; }} />
    {!image && !error && <p role="status">Opening photo…</p>}
    {error && <p role="alert" className="profile-feedback">{error}</p>}
    {image && <div className="profile-crop-controls">
      <label>Zoom <input type="range" min="1" max="4" step=".01" value={zoom} disabled={saving}
        onChange={(event) => setZoom(Number(event.target.value))} /></label>
      {moveX > 0 && <label>Horizontal <input type="range" min="0" max="1" step=".01" value={position.x} disabled={saving}
        onChange={(event) => setPosition({ ...position, x: Number(event.target.value) })} /></label>}
      {moveY > 0 && <label>Vertical <input type="range" min="0" max="1" step=".01" value={position.y} disabled={saving}
        onChange={(event) => setPosition({ ...position, y: Number(event.target.value) })} /></label>}
    </div>}
    <div className="profile-actions">
      <button type="button" className="profile-button" onClick={onCancel}>Cancel</button>
      <button type="button" className="profile-button profile-button-primary" disabled={!image || saving} onClick={applyCrop}>
        {saving ? "Cropping…" : "Apply Crop"}
      </button>
    </div>
  </dialog>;
}
