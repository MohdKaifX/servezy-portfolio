import { useEffect, useState } from "react";
import QRCode from "qrcode";

export default function AdminTables() {
  const url = new URL("/menu?counter=1", import.meta.env.VITE_TABLE_QR_ORIGIN || window.location.origin);
  const link = url.href;
  const [image, setImage] = useState("");
  const [notice, setNotice] = useState("");
  async function copyMenu() {
    try {
      await navigator.clipboard.writeText(link);
      setNotice("Guest menu link copied");
    } catch { setNotice(link); }
  }
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    void QRCode.toDataURL(link, { width: 480, margin: 4 }).then((data) => {
      if (active) setImage(data);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [link]);

  return <section className="table-admin counter-qr-admin">
    <div className="counter-qr-controls">
      <header className="table-admin-heading">
        <h1>Counter QR</h1>
        <p>Customers scan this code to browse the menu and place a pickup order.</p>
      </header>
      <div className="staff-toolbar table-qr-actions">
        <a className="table-qr-preview-link staff-button" href={link} target="_blank" rel="noreferrer">Preview menu <span aria-hidden="true">↗</span></a>
        <button type="button" onClick={copyMenu}>Copy menu link</button>
        <span role="status" style={{ overflowWrap: "anywhere" }}>{notice}</span>
        {image && <><a className="staff-button" href={image} download="servezy-counter-qr.png">Download QR</a>
          <button type="button" onClick={() => window.print()}>Print QR</button></>}
      </div>
    </div>
    <div className="counter-qr-stage">
    <aside className="table-qr" aria-label="Restaurant counter QR">
      <h3>Servezy<span>.</span></h3>
      {image && <img src={image} alt="Scan to order from Servezy" width="220" height="220" />}
      {failed && <p role="alert">Could not generate the QR. Reload to try again.</p>}
      {!image && !failed && <p role="status">Generating QR…</p>}
      <p className="table-qr-caption">Scan to order</p>
    </aside>
    </div>
  </section>;
}
