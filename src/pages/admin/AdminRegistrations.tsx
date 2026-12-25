import { useEffect, useMemo, useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { getAgeGroup } from "@/lib/utils";
import { exportRegistrationRows, uniqueRegistrationRows } from "@/lib/spreadsheets";
import { toast } from "sonner";

type RegistrationRecord = {
  id: string;
  event_id: string;
  registration_type: string;
  group_id: string | null;
  player_name: string;
  email: string;
  age: number;
  club_school: string;
  payment_method: string;
  payment_code: string | null;
  payment_verified: boolean;
  total_amount: number;
  created_at: string;
};

type EventRecord = {
  id: string;
  title: string;
};

const AdminRegistrations = () => {
  const [registrations, setRegistrations] = useState<RegistrationRecord[]>([]);
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const loadRegistrations = async () => {
    setLoading(true);
    try {
      const registrations: RegistrationRecord[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await supabase
          .from("registrations")
          .select("*")
          .order("created_at", { ascending: false })
          .order("id", { ascending: true })
          .range(from, from + 999);
        if (error) throw error;
        registrations.push(...(data ?? []));
        if (!data || data.length < 1000) break;
      }

      const { data: eventData, error: eventError } = await supabase.from("events").select("id, title");
      if (eventError) throw eventError;
      setRegistrations(registrations);
      setEvents(eventData ?? []);
    } catch (error) {
      console.error("Could not load event registrations:", error);
      toast.error("Could not load registrations. Please refresh and try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadRegistrations();
  }, []);

  const eventTitles = useMemo(() => new Map(events.map((event) => [event.id, event.title])), [events]);
  const { unique: uniqueRegistrations, duplicateIds } = useMemo(
    () => uniqueRegistrationRows(registrations),
    [registrations],
  );

  const exportRegistrations = async () => {
    if (!uniqueRegistrations.length) {
      toast.error("There are no registrations to export.");
      return;
    }

    setExporting(true);
    try {
      const rows: unknown[][] = [
        [
          "Player Number", "Event", "Player Name", "Email", "Age", "Age Group",
          "Club/School", "Registration Type", "Payment Method", "Payment Reference",
          "Payment Verified", "Amount (KSh)", "Registered At",
        ],
        ...uniqueRegistrations.map((registration, index) => [
          index + 1,
          eventTitles.get(registration.event_id) ?? "Unknown event",
          registration.player_name,
          registration.email,
          registration.age,
          getAgeGroup(registration.age),
          registration.club_school,
          registration.registration_type,
          registration.payment_method.replace(/_/g, " "),
          registration.payment_code ?? "",
          registration.payment_verified ? "Yes" : "No",
          Number(registration.total_amount),
          registration.created_at,
        ]),
      ];
      const content = exportRegistrationRows(rows);
      const blob = new Blob([content], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `event-registrations-${new Date().toISOString().slice(0, 10)}.xlsx`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success(`Exported ${uniqueRegistrations.length} unique registrations.`);
    } catch (error) {
      console.error("Could not export registrations:", error);
      toast.error("Could not export registrations. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  const groupsOrder = ["Under 8", "Under 10", "Under 12", "Under 14", "Under 16", "Under 18", "Other"];
  const grouped = uniqueRegistrations.reduce<Record<string, RegistrationRecord[]>>((result, registration) => {
    const ageGroup = getAgeGroup(registration.age);
    (result[ageGroup] ??= []).push(registration);
    return result;
  }, {});

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">Registrations</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {uniqueRegistrations.length} unique participants
            {duplicateIds.length > 0 && ` · ${duplicateIds.length} duplicate records excluded`}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => void loadRegistrations()} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
          <Button onClick={() => void exportRegistrations()} disabled={loading || exporting || !uniqueRegistrations.length}>
            <Download className="mr-2 h-4 w-4" /> {exporting ? "Exporting..." : "Export all to Excel"}
          </Button>
        </div>
      </div>

      {loading ? (
        <p className="py-12 text-center text-muted-foreground">Loading registrations...</p>
      ) : uniqueRegistrations.length === 0 ? (
        <div className="rounded-lg border border-border bg-card p-8 text-center text-muted-foreground">
          No registrations have been submitted yet.
        </div>
      ) : (
        <div className="space-y-6">
          {groupsOrder.map((group) => {
            const rows = grouped[group] ?? [];
            if (!rows.length) return null;
            return (
              <section key={group}>
                <h2 className="mb-2 font-display text-lg font-semibold text-foreground">{group} ({rows.length})</h2>
                <div className="overflow-x-auto rounded-lg border border-border bg-card shadow-sm">
                  <table className="w-full min-w-[980px] text-sm">
                    <thead className="bg-muted">
                      <tr>
                        {["Player", "Email", "Age", "Event", "Club/School", "Type", "Amount", "Payment", "Status"].map((heading) => (
                          <th key={heading} className="px-4 py-3 text-left font-semibold text-foreground">{heading}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((registration) => (
                        <tr key={registration.id} className="border-t border-border">
                          <td className="px-4 py-3 font-medium text-foreground">{registration.player_name}</td>
                          <td className="px-4 py-3 text-muted-foreground">{registration.email}</td>
                          <td className="px-4 py-3 text-muted-foreground">{registration.age}</td>
                          <td className="px-4 py-3 text-muted-foreground">{eventTitles.get(registration.event_id) ?? "—"}</td>
                          <td className="px-4 py-3 text-muted-foreground">{registration.club_school}</td>
                          <td className="px-4 py-3 capitalize text-muted-foreground">{registration.registration_type}</td>
                          <td className="px-4 py-3 font-semibold text-foreground">KSh {Number(registration.total_amount).toLocaleString()}</td>
                          <td className="px-4 py-3 text-xs uppercase text-muted-foreground">{registration.payment_method.replace(/_/g, " ")}</td>
                          <td className="px-4 py-3">
                            <span className={`rounded-full px-2 py-0.5 text-xs ${
                              registration.payment_verified ? "bg-accent/10 text-accent" : "bg-destructive/10 text-destructive"
                            }`}>
                              {registration.payment_verified ? "Verified" : "Pending"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default AdminRegistrations;
