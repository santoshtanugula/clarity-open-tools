import { Briefcase, FileText } from "lucide-react";
import { quoteLabel, type QuestionQuote } from "@/lib/interview/questions";

/** The CV line or job requirement a question is about, word for word. */
export function QuestionQuoteBlock({ quote }: { quote: QuestionQuote }) {
  const Icon = quote.from === "cv" ? FileText : Briefcase;
  return (
    <figure className={`question-quote quote-${quote.from}`}>
      <figcaption>
        <Icon size={13} aria-hidden="true" /> {quoteLabel(quote)}
      </figcaption>
      <blockquote>{quote.text}</blockquote>
    </figure>
  );
}
