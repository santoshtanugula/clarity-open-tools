import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

export function PageHeading({
  title,
  description,
  eyebrow,
}: {
  title: string;
  description: string;
  eyebrow: string;
}) {
  return (
    <header className="page-heading">
      <Link to="/" className="back-link">
        <ArrowLeft size={15} /> All tools
      </Link>
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      <p className="page-description">{description}</p>
    </header>
  );
}
export function SampleNotice({ children }: { children?: React.ReactNode }) {
  return (
    <div className="sample-notice">
      <span className="sample-badge">SAMPLE ONLY</span>
      <p>
        {children ??
          "This is a layout preview. The results below are examples, not an assessment of your input."}
      </p>
    </div>
  );
}
