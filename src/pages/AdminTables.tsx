import { useEffect, useState } from "react";
import QRCode from "qrcode";

export default function AdminTables() {
  const url = new URL("/menu?counter=1", import.meta.env.VITE_TABLE_QR_ORIGIN || window.location.origin);
  const link = url.href;
  const [image, setImage] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    void QRCode.toDataURL(link, { width: 480, margin: 4 }).then((data) => {
      if (active) setImage(data);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [link]);

  return <section className="table-admin counter-qr-admin">
    <header className="table-admin-heading"><h2>Counter QR</h2></header>
    <aside className="table-qr" aria-label="Restaurant counter QR">
      <h3>Servezy</h3>
      {image && <img src={image} alt="Scan to order from Servezy" width="220" height="220" />}
      {failed && <p role="alert">Could not generate the QR. Reload to try again.</p>}
      <p className="table-qr-caption">Scan to order. Collect at the counter.</p>
      <div className="staff-toolbar table-qr-actions">
        {image && <><a className="staff-button" href={image} download="servezy-counter-qr.png">Download QR</a>
          <button type="button" onClick={() => window.print()}>Print QR</button></>}
        <a className="table-qr-preview-link" href={link} target="_blank" rel="noreferrer">Preview Menu <span aria-hidden="true">↗</span></a>
      </div>
    </aside>
  </section>;
}
