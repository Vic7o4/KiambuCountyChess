import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAdminData, toPayments } from "@/lib/useAdminData";

const ksh = (n: number) => `KSh ${n.toLocaleString()}`;

const AdminPayments = () => {
  const { registrations, events, status, reload } = useAdminData();
  if (status !== "ready") return <p>{status === "loading" ? "Loading payments…" : "Could not load payments. Refresh to try again."}</p>;
  const payments = toPayments(registrations);
  const total = payments.reduce((s, p) => s + p.total, 0);
  const verified = payments.filter((p) => p.payment_verified).reduce((s, p) => s + p.total, 0);
  const codeUses = (code: string) => payments.filter((p) => p.payment_code?.trim().toUpperCase() === code.trim().toUpperCase()).length;

  const toggle = async (p: any) => {
    const { error } = await supabase.from("registrations")
      .update({ payment_verified: !p.payment_verified })
      .eq(p.group_id ? "group_id" : "id", p.key);
    if (error) return toast.error("Could not update the payment");
    toast.success(p.payment_verified ? "Payment unmarked" : "Payment verified");
    reload();
  };

  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold text-foreground">Payment Management</h1>
      <p>Recorded {ksh(total)}, verified {ksh(verified)}, pending {ksh(total - verified)}</p>
      <div className="bg-card rounded-lg border border-border overflow-x-auto">
        <table className="w-full text-sm whitespace-nowrap">
          <thead className="bg-muted">
            <tr>{["Payer", "Event", "Players", "Method", "Code", "Amount", ""].map((h) => <th key={h} className="text-left px-3 py-2">{h}</th>)}</tr>
          </thead>
          <tbody>
            {payments.map((p) => (
              <tr key={p.key} className="border-t border-border">
                <td className="px-3 py-2">{p.group_id ? `${p.club_school} (group)` : p.player_name}</td>
                <td className="px-3 py-2">{events.find((e) => e.id === p.event_id)?.title}</td>
                <td className="px-3 py-2">{p.players}</td>
                <td className="px-3 py-2">{p.payment_method.replace(/_/g, " ")}</td>
                <td className="px-3 py-2">
                  {p.payment_code ?? "—"}
                  {p.payment_code && codeUses(p.payment_code) > 1 && <span className="ml-2 text-destructive">Code reused</span>}
                </td>
                <td className="px-3 py-2">{ksh(p.total)}</td>
                <td className="px-3 py-2">
                  <Button size="sm" variant="outline" onClick={() => toggle(p)}>{p.payment_verified ? "Unverify" : "Verify"}</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!payments.length && <p className="text-muted-foreground">No payments yet.</p>}
    </div>
  );
};

export default AdminPayments;
