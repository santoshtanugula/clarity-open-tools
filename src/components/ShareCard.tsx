import { useEffect, useState } from "react";
import { Download, Share2 } from "lucide-react";
import { cardImage, type ShareFacts } from "@/lib/share-card";

const FILE = "clarity-open-tools.png";

/** A picture of the person's own numbers, to share or save. */
export function ShareCard({ facts }: { facts: ShareFacts }) {
  const [image, setImage] = useState<{ file: File; url: string } | null>(null);
  const [canShare, setCanShare] = useState(false);
  const [status, setStatus] = useState("");
  const key = JSON.stringify(facts);

  useEffect(() => {
    let live = true;
    let url = "";
    setStatus("");
    void cardImage(JSON.parse(key) as ShareFacts).then((blob) => {
      if (!live || !blob) return;
      const file = new File([blob], FILE, { type: "image/png" });
      url = URL.createObjectURL(blob);
      setImage({ file, url });
      setCanShare(Boolean(navigator.canShare?.({ files: [file] })));
    });
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [key]);

  const share = async () => {
    if (!image) return;
    try {
      await navigator.share({ files: [image.file] });
    } catch (error) {
      // Closing the share sheet is not a failure.
      if ((error as Error).name !== "AbortError")
        setStatus("Sharing did not work here. Save the picture instead.");
    }
  };

  return (
    <section className="panel share-panel" aria-labelledby="share-title">
      <h3 id="share-title">Share it</h3>
      <p className="muted">Only these numbers. No name, no CV.</p>
      <div className="share-preview">
        {image && <img src={image.url} alt={facts.alt} width={1080} height={1080} />}
      </div>
      <div className="share-actions">
        {canShare && (
          <button type="button" className="button primary" onClick={() => void share()}>
            <Share2 size={15} aria-hidden="true" /> Share
          </button>
        )}
        <a
          className={`button ${canShare ? "secondary" : "primary"}`}
          href={image?.url}
          download={FILE}
          onClick={() => setStatus("The picture is in your downloads.")}
        >
          <Download size={15} aria-hidden="true" /> Save picture
        </a>
      </div>
      <p aria-live="polite" className="input-hint">
        {status}
      </p>
    </section>
  );
}
