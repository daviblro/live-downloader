import { useRef, useState } from "react";

/**
 * Text filter for a list. Pages are centred vertically, so the list keeps its
 * unfiltered height while filtering; otherwise the search field would move
 * under the user with every key press.
 */
export function useListFilter() {
  const listRef = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");
  const [minHeight, setMinHeight] = useState<number>();
  const change = (value: string) => {
    setMinHeight((held) => (value ? (held ?? listRef.current?.offsetHeight) : undefined));
    setText(value);
  };
  return {
    text,
    query: text.trim().toLowerCase(),
    change,
    clear: () => change(""),
    listProps: { ref: listRef, style: { minHeight } },
  };
}
