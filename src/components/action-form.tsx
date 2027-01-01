"use client";
import { startTransition, useActionState } from "react";
import type { FormState } from "@/actions";

type Props = {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  children?: React.ReactNode;
  submit?: string;
  hidden?: Record<string, string>;
  confirm?: string;
  tone?: "primary" | "plain" | "danger";
  className?: string;
};
/** Hata olunca yazılanları korur; sonucu formun altında duyurur. */
export function ActionForm({ action, children, submit, hidden = {}, confirm, tone = "primary", className }: Props) {
  const [state, dispatch, pending] = useActionState(action, {});
  return (
    <form
      className={className ?? "form"}
      onSubmit={(event) => {
        event.preventDefault();
        if (confirm && !window.confirm(confirm)) return;
        const button = (event.nativeEvent as SubmitEvent).submitter;
        const form = new FormData(event.currentTarget, button);
        startTransition(() => dispatch(form));
      }}
    >
      {Object.entries(hidden).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      <fieldset disabled={pending} className="bare">
        {children}
        {submit && <button className={`button ${tone}`} type="submit">{pending ? "Bekle…" : submit}</button>}
      </fieldset>
      <p role="status" className={state.error ? "message error" : "message"} hidden={!state.error && !state.ok}>{state.error ?? state.ok}</p>
    </form>
  );
}
