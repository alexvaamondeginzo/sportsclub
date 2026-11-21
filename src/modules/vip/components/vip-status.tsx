"use client";

import { useState, useTransition } from "react";
import { setVipLeadStatus } from "../actions";

export const VIP_STATUS = { new: "Nueva", contacted: "Contactado", won: "Cliente", lost: "Descartado" } as const;

/** Changing the status saves at once. */
export function VipStatus({ id, status, label }: { id: string; status: string; label: string }) {
  const [value, setValue] = useState(status);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="grid gap-1">
      <select
        aria-label={`Estado de ${label}`}
        value={value}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.value;
          const prev = value;
          setValue(next);
          setError(null);
          start(async () => {
            const res = await setVipLeadStatus(id, next);
            if (!res.ok) {
              setValue(prev);
              setError(res.error);
            }
          });
        }}
        className="field h-10 bg-transparent text-sm"
      >
        {Object.entries(VIP_STATUS).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
      {error ? (
        <span role="alert" className="text-xs text-destructive">
          {error}
        </span>
      ) : null}
    </span>
  );
}
