import { useState } from "react";

// Search box + filtered rep picker used wherever the Owner assigns reps.
export function RepSearchPicker({ reps, value, onChange, label = "Sales rep" }: { reps: string[]; value: string; onChange: (rep: string) => void; label?: string }) {
  const [query, setQuery] = useState("");
  const matches = reps.filter((rep) => rep.toLowerCase().includes(query.trim().toLowerCase()));
  const search = (next: string) => {
    setQuery(next);
    const found = reps.filter((rep) => rep.toLowerCase().includes(next.trim().toLowerCase()));
    if (!found.includes(value)) onChange(found[0] ?? "");
  };
  return <><label className="rep-search">Search reps<input type="search" value={query} onChange={(event) => search(event.target.value)} placeholder="Type a name" aria-label="Search reps" /></label><label>{label}<select value={matches.includes(value) ? value : ""} disabled={!matches.length} onChange={(event) => onChange(event.target.value)}>{matches.length ? matches.map((rep) => <option key={rep}>{rep}</option>) : <option value="">No reps match</option>}</select></label></>;
}
