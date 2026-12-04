"use client";

import { useEffect, useRef } from "react";
import { markViewed } from "@/modules/public-links/actions";

export function ViewTracker({ token }: { token: string }) {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    void markViewed(token);
  }, [token]);
  return null;
}
