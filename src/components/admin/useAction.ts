"use client";

import { useState } from "react";
import { messageOf } from "./api";

/** Pending and error state around one save. run() resolves to whether it worked. */
export function useAction() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run(work: () => Promise<unknown>) {
    setPending(true);
    setError(null);
    try {
      await work();
      return true;
    } catch (e) {
      setError(messageOf(e));
      return false;
    } finally {
      setPending(false);
    }
  }
  return { pending, error, run };
}
