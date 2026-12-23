import { useEffect, useLayoutEffect, useRef } from "react";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Text that is typed straight on to the page and grows with what is in it. */
export function PaperText({
  value,
  label,
  className = "",
  placeholder,
  field,
  paragraphs = false,
  onChange,
  onFocus,
  onEnter,
  onEmptyBackspace,
}: {
  value: string;
  label: string;
  className?: string;
  placeholder?: string;
  /** Marks the box of one line, so that it can be found and focused. */
  field?: string;
  /** Keeps line breaks, for text of more than one paragraph. */
  paragraphs?: boolean;
  onChange: (value: string) => void;
  onFocus?: () => void;
  onEnter?: () => void;
  onEmptyBackspace?: () => void;
}) {
  const box = useRef<HTMLTextAreaElement>(null);
  useIsoLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => {
      el.style.height = "0";
      el.style.height = `${el.scrollHeight}px`;
    };
    fit();
    if (typeof ResizeObserver === "undefined") return;
    let width = el.clientWidth;
    const watch = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      fit();
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, [value]);
  return (
    <textarea
      ref={box}
      rows={1}
      className={`paper-text ${className}`}
      aria-label={label}
      placeholder={placeholder}
      data-line={field}
      value={value}
      onChange={(e) => onChange(paragraphs ? e.target.value : e.target.value.replace(/\n+/g, " "))}
      onFocus={onFocus}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return;
        if (e.key === "Enter" && !paragraphs) {
          e.preventDefault();
          onEnter?.();
        } else if (e.key === "Backspace" && !value && onEmptyBackspace) {
          e.preventDefault();
          onEmptyBackspace();
        }
      }}
    />
  );
}
