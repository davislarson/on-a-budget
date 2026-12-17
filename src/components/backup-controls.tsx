"use client";

import { useActionState } from "react";
import { initialActionState } from "@/lib/action-state";
import { backUpNow } from "@/lib/actions";

export function BackUpNowButton() {
  const [state, formAction, pending] = useActionState(backUpNow, initialActionState);
  return (
    <form action={formAction} className="flex flex-wrap items-center gap-3">
      <button className="btn btn-secondary" type="submit" disabled={pending}>
        {pending ? "Saving…" : "Back up now"}
      </button>
      {state.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
      {state.message && (
        <p role="status" className="text-sm text-ok">
          {state.message}
        </p>
      )}
    </form>
  );
}
