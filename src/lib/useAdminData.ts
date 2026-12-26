import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export function useAdminData() {
  const [registrations, setRegistrations] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  const reload = useCallback(async () => {
    const all: any[] = [];
    // Supabase returns at most 1000 rows per request
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from("registrations").select("*")
        .order("created_at").order("id").range(from, from + 999);
      if (error) return setStatus("error");
      all.push(...data);
      if (data.length < 1000) break;
    }
    const { data, error } = await supabase.from("events").select("*").order("date");
    if (error) return setStatus("error");
    setRegistrations(all);
    setEvents(data);
    setStatus("ready");
  }, []);

  useEffect(() => { reload(); }, [reload]);
  return { registrations, events, status, reload };
}

/** A group pays once, so its players are combined into one payment. */
export function toPayments(rows: any[]) {
  const map = new Map<string, any>();
  for (const r of rows) {
    const key = r.group_id ?? r.id;
    const p = map.get(key) ?? { ...r, key, players: 0, total: 0 };
    p.players += 1;
    p.total += Number(r.total_amount);
    p.payment_verified = p.payment_verified && r.payment_verified;
    map.set(key, p);
  }
  return [...map.values()];
}
