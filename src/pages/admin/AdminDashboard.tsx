import { Link } from "react-router-dom";
import { useAdminData, toPayments } from "@/lib/useAdminData";

const AdminDashboard = () => {
  const { registrations, events, status } = useAdminData();
  if (status !== "ready") return <p>{status === "loading" ? "Loading…" : "Could not load the dashboard. Refresh to try again."}</p>;
  const payments = toPayments(registrations);
  const stats = [
    ["Events", events.length],
    ["Registered players", registrations.length],
    ["Verified revenue", `KSh ${payments.filter((p) => p.payment_verified).reduce((s, p) => s + p.total, 0).toLocaleString()}`],
    ["Payments to verify", payments.filter((p) => !p.payment_verified).length],
  ];

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold text-foreground">Dashboard</h1>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map(([label, value]) => (
          <div key={label} className="bg-card rounded-lg p-4 border border-border">
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="text-2xl font-bold text-foreground">{value}</p>
          </div>
        ))}
      </div>
      <Link to="/admin/registrations" className="text-sm text-primary underline">View and export registrations</Link>
      <h2 className="font-semibold text-foreground">Latest registrations</h2>
      {!registrations.length && <p className="text-sm text-muted-foreground">No registrations yet.</p>}
      <ul className="text-sm space-y-1">
        {registrations.slice(-8).reverse().map((r) => (
          <li key={r.id}>{r.player_name}, {r.club_school}, {events.find((e) => e.id === r.event_id)?.title}</li>
        ))}
      </ul>
    </div>
  );
};

export default AdminDashboard;
