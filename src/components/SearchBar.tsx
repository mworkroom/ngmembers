import { SearchIcon } from "./Icons";
import { labels } from "../content/labels";

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

export function SearchBar({ value, onChange, placeholder = labels.search.placeholder }: SearchBarProps) {
  return (
    <section className="search-panel">
      <div className="search-wrap">
        <SearchIcon />
        <input
          value={value}
          type="search"
          inputMode="search"
          autoComplete="off"
          placeholder={placeholder}
          aria-label={labels.search.ariaLabel}
          onChange={(event) => onChange(event.target.value)}
        />
        {value ? (
          <button
            type="button"
            className="search-clear-button"
            aria-label={labels.search.clearAriaLabel}
            onClick={() => onChange("")}
          >
            ×
          </button>
        ) : null}
      </div>
    </section>
  );
}
