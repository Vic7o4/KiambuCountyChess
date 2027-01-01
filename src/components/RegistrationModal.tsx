import { useState } from "react";
import { X, Download, FileSpreadsheet, CheckCircle, Smartphone, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ChessEvent } from "@/data/mockData";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getAgeGroup } from "@/lib/utils";
import {
  findDuplicateParticipantIndexes,
  type ParticipantDraft,
} from "@/lib/registrations";
import { createRegistrationTemplate, parseRegistrationSpreadsheet } from "@/lib/spreadsheets";

interface RegistrationModalProps {
  event: ChessEvent;
  onClose: () => void;
}

type PlayerType = "individual" | "group";
type PaymentMethod = "mpesa" | "cash" | "paypal" | "bank_transfer";

const RegistrationModal = ({ event, onClose }: RegistrationModalProps) => {
  const [playerType, setPlayerType] = useState<PlayerType | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedAmount, setSubmittedAmount] = useState(0);
  const [submissionMessage, setSubmissionMessage] = useState("");

  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [clubSchool, setClubSchool] = useState("");
  const [email, setEmail] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("mpesa");
  const [paymentCode, setPaymentCode] = useState("");
  const [mpesaPhone, setMpesaPhone] = useState("");
  const [mpesaPromptSent, setMpesaPromptSent] = useState(false);

  const ageGroup = age && !Number.isNaN(Number(age)) ? getAgeGroup(Number(age)) : "";

  const [sheetPlayers, setSheetPlayers] = useState<ParticipantDraft[]>([]);
  const [typed, setTyped] = useState<{ name: string; age: string }[]>([]);
  const [playerCount, setPlayerCount] = useState("");
  const [groupEmail, setGroupEmail] = useState("");
  const [groupClubSchool, setGroupClubSchool] = useState("");
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);

  const validAge = (value: string) => Number.isInteger(Number(value)) && Number(value) >= 1 && Number(value) <= 120;
  const typedPlayers: ParticipantDraft[] = typed
    .filter((p) => p.name.trim() && validAge(p.age))
    .map((p) => ({ name: p.name.trim(), age: Number(p.age), email: groupEmail.trim(), clubSchool: groupClubSchool.trim() }));
  const groupPlayers = [...sheetPlayers, ...typedPlayers];

  const resizeTyped = (count: number) => {
    const n = Math.max(0, Math.min(500, Math.floor(count) || 0));
    setPlayerCount(n ? String(n) : "");
    setTyped((rows) => Array.from({ length: n }, (_, i) => rows[i] ?? { name: "", age: "" }));
  };
  const updateTyped = (index: number, field: "name" | "age", value: string) =>
    setTyped(typed.map((p, i) => (i === index ? { ...p, [field]: value } : p)));

  const groupDuplicates = findDuplicateParticipantIndexes(groupPlayers);
  const uniqueGroupPlayers = groupPlayers.filter((_, index) => !groupDuplicates.has(index));
  const totalAmount = playerType === "individual"
    ? event.entryFee
    : event.entryFee * uniqueGroupPlayers.length;

  const downloadTemplate = async () => {
    try {
      const content = createRegistrationTemplate();
      const blob = new Blob([content], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "event-registration-template.xlsx";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      console.error("Could not create registration template:", error);
      toast.error("Could not create the Excel template. Please try again.");
    }
  };

  const handleSpreadsheetUpload = async (file?: File) => {
    setSheetPlayers([]);
    setImportErrors([]);
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      setImportErrors(["Please upload an Excel workbook (.xlsx)."]);
      return;
    }

    setImporting(true);
    try {
      const parsed = parseRegistrationSpreadsheet(await file.arrayBuffer(), groupClubSchool);
      setSheetPlayers(parsed.participants);
      setImportErrors(parsed.errors);
    } catch (error) {
      console.error("Excel registration import failed:", error);
      setImportErrors([error instanceof Error ? error.message : "Could not read the Excel workbook."]);
    } finally {
      setImporting(false);
    }
  };

  const [mpesaLoading, setMpesaLoading] = useState(false);

  const handleMpesaPrompt = async () => {
    if (!mpesaPhone || mpesaPhone.length < 10) {
      toast.error("Please enter a valid phone number");
      return;
    }
    setMpesaLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('mpesa-stk-push', {
        body: {
          phone: mpesaPhone,
          amount: totalAmount,
          accountReference: `KCCA-${event.title.substring(0, 10)}`,
        },
      });

      if (error) throw error;

      if (data?.success) {
        setMpesaPromptSent(true);
        toast.success(data.message || `STK Push sent to ${mpesaPhone}. Enter your M-PESA PIN on your phone.`);
      } else {
        toast.error(data?.error || "Failed to send M-PESA prompt. Try the manual option.");
      }
    } catch (err: unknown) {
      console.error("M-Pesa STK error:", err);
      toast.error("Failed to send M-PESA prompt. Please try the manual payment option.");
    } finally {
      setMpesaLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!playerType) return;
    let players: ParticipantDraft[];

    if (playerType === "individual") {
      if (!name || !age || !clubSchool || !email) {
        toast.error("Please fill in all required fields");
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        toast.error("Please enter a valid email address");
        return;
      }
      if (!Number.isInteger(Number(age)) || Number(age) < 1 || Number(age) > 120) {
        toast.error("Please enter a valid age between 1 and 120");
        return;
      }
      if (paymentMethod === "mpesa" && !paymentCode) {
        toast.error("Please enter your MPESA transaction code");
        return;
      }
      if (paymentMethod === "paypal" && !paymentCode) {
        toast.error("Please enter your PayPal transaction ID");
        return;
      }
      if (paymentMethod === "bank_transfer" && !paymentCode) {
        toast.error("Please enter your bank transfer reference");
        return;
      }
      players = [{ name: name.trim(), email: email.trim(), age: Number(age), clubSchool: clubSchool.trim() }];
    } else {
      if (importErrors.length) {
        toast.error("Please correct the spreadsheet errors before submitting");
        return;
      }
      if (typed.length && (!groupClubSchool.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(groupEmail.trim()))) {
        toast.error("Enter the club or school name and a valid contact email");
        return;
      }
      if (typedPlayers.length !== typed.length) {
        toast.error("Fill in the name and age for every player, or remove the empty rows");
        return;
      }
      if (!uniqueGroupPlayers.length) {
        toast.error("Enter your players or upload a spreadsheet");
        return;
      }
      if (groupPlayers.length > 500) {
        toast.error("A single group registration is limited to 500 players");
        return;
      }
      if (paymentMethod !== "cash" && !paymentCode) {
        toast.error("Please enter the payment reference");
        return;
      }
      players = uniqueGroupPlayers;
    }

    setSubmitting(true);
    try {
      const { data, error } = await supabase.rpc("submit_event_registrations", {
        p_event_id: event.id,
        p_registration_type: playerType,
        p_group_id: playerType === "group" ? crypto.randomUUID() : null,
        p_payment_method: paymentMethod,
        p_payment_code: paymentCode.trim() || null,
        p_players: players.map((player) => ({
          name: player.name,
          email: player.email,
          age: player.age,
          club_school: player.clubSchool,
        })),
      });
      if (error) throw error;

      const result = data?.[0];
      if (!result) throw new Error("The registration service returned no result.");

      const skippedDuplicates = result.skipped_duplicates + (playerType === "group" ? groupDuplicates.size : 0);
      setSubmittedAmount(result.inserted_count * event.entryFee);
      setSubmissionMessage(
        skippedDuplicates
          ? `${skippedDuplicates} duplicate ${skippedDuplicates === 1 ? "record was" : "records were"} skipped.`
          : "Your registration has been recorded.",
      );
      setSubmitted(true);
      if (result.inserted_count) {
        toast.success(`${result.inserted_count} participant${result.inserted_count === 1 ? "" : "s"} registered.`);
      } else {
        toast.info("All participants were already registered for this event.");
      }
    } catch (error) {
      console.error("Registration submission failed:", error);
      toast.error(error instanceof Error ? error.message : "Registration could not be submitted. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/50 backdrop-blur-sm p-4">
        <div className="bg-card rounded-xl shadow-2xl max-w-md w-full p-8 text-center">
          <CheckCircle className="h-16 w-16 text-accent mx-auto mb-4" />
          <h2 className="font-display text-2xl font-bold text-foreground mb-2">Registration Successful!</h2>
          <p className="text-muted-foreground mb-2">
            Thank you for registering for <span className="font-semibold">{event.title}</span>.
          </p>
          <p className="text-sm text-muted-foreground mb-6">
                {submissionMessage}
          </p>
          <p className="text-foreground font-semibold mb-6">
            Recorded total: KSh {submittedAmount.toLocaleString()}
          </p>
          <Button onClick={onClose} className="btn-primary w-full">Close</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/50 backdrop-blur-sm p-4">
      <div className="bg-card rounded-xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
        <div className="bg-primary text-primary-foreground px-6 py-4 rounded-t-xl flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold">Event Registration</h2>
            <p className="text-primary-foreground/70 text-sm">{event.title}</p>
          </div>
          <button onClick={onClose} className="text-primary-foreground/70 hover:text-primary-foreground">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {!playerType ? (
            <div className="space-y-4">
              <div>
                <p className="font-display text-2xl font-bold text-foreground">Claim your board</p>
                <p className="text-sm text-muted-foreground">
                  {event.date} · {event.venue} · <span className="font-semibold text-foreground">KSh {event.entryFee.toLocaleString()} per player</span>
                </p>
              </div>
              {([
                ["individual", "♘", "Individual player registration", "One player: you or your child"],
                ["group", "♖", "Group registration", "Schools and clubs: type names or upload Excel"],
              ] as const).map(([type, piece, title, text]) => (
                <button key={type} type="button" onClick={() => setPlayerType(type)}
                  className="group flex w-full items-center gap-4 rounded-xl border-2 border-border p-4 text-left transition-all hover:border-secondary hover:shadow-lg focus-visible:border-secondary">
                  <span className="text-4xl text-secondary" aria-hidden>{piece + "\uFE0E"}</span>
                  <span className="flex-1">
                    <span className="block font-bold text-foreground">{title}</span>
                    <span className="block text-sm text-muted-foreground">{text}</span>
                  </span>
                  <span className="text-xl text-secondary group-hover:translate-x-1 transition-transform" aria-hidden>→</span>
                </button>
              ))}
              <p className="text-xs text-center text-muted-foreground">M-PESA is accepted, with other payment options in the form.</p>
            </div>
          ) : (
            <>
              <Button variant="link" className="h-auto p-0 text-sm" onClick={() => setPlayerType(null)}>
                ← Choose a different registration type
              </Button>

              {playerType === "individual" && (
                <>
                  <div className="grid gap-4">
                    <div>
                      <Label htmlFor="name">Full Name *</Label>
                      <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter your full name" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label htmlFor="age">Age *</Label>
                        <Input id="age" type="number" min="1" max="120" value={age} onChange={(e) => setAge(e.target.value)} placeholder="Age" />
                        {age && !Number.isNaN(Number(age)) && (
                          <div className="mt-1 text-xs text-muted-foreground">
                            Age group: <span className="font-semibold text-foreground">{ageGroup}</span>
                          </div>
                        )}
                      </div>
                      <div>
                        <Label htmlFor="club">Club / School *</Label>
                        <Input id="club" value={clubSchool} onChange={(e) => setClubSchool(e.target.value)} placeholder="Club or School" />
                      </div>
                    </div>
                    <div>
                      <Label htmlFor="email">Email *</Label>
                      <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="your@email.com" />
                    </div>
                  </div>

                  <PaymentSection
                    paymentMethod={paymentMethod}
                    setPaymentMethod={setPaymentMethod}
                    paymentCode={paymentCode}
                    setPaymentCode={setPaymentCode}
                    amount={event.entryFee}
                    mpesaPhone={mpesaPhone}
                    setMpesaPhone={setMpesaPhone}
                    mpesaPromptSent={mpesaPromptSent}
                    onSendMpesaPrompt={handleMpesaPrompt}
                    mpesaLoading={mpesaLoading}
                  />

                  <div className="bg-muted rounded-lg p-3 text-sm">
                    <span className="text-muted-foreground">Total Amount: </span>
                    <span className="font-bold text-foreground">KSh {event.entryFee.toLocaleString()}</span>
                  </div>
                  <Button onClick={handleSubmit} disabled={submitting} className="btn-accent w-full">
                    {submitting ? "Submitting..." : "Submit Registration"}
                  </Button>
                </>
              )}

              {playerType === "group" && (
                <>
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" variant="outline" size="sm" onClick={downloadTemplate}>
                        <Download className="h-4 w-4 mr-2" /> Download Excel template
                      </Button>
                    </div>
                    <div>
                      <Label htmlFor="groupClub">Club / School name</Label>
                      <Input
                        id="groupClub"
                        value={groupClubSchool}
                        onChange={(e) => setGroupClubSchool(e.target.value)}
                        placeholder="Enter club or school name"
                      />
                    </div>
                    <div>
                      <Label htmlFor="groupEmail">Contact email</Label>
                      <Input id="groupEmail" type="email" value={groupEmail} onChange={(e) => setGroupEmail(e.target.value)} placeholder="contact@school.ac.ke" />
                    </div>
                    <div>
                      <Label htmlFor="numPlayers">Number of players to type in</Label>
                      <Input id="numPlayers" type="number" min="1" max="500" value={playerCount} onChange={(e) => resizeTyped(Number(e.target.value))} placeholder="Number of players" />
                    </div>
                    {typed.length > 0 && (
                      <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                        {typed.map((player, index) => (
                          <div key={index} className="flex gap-2 items-end">
                            <div className="flex-1">
                              <Label className="text-xs">Player {index + 1} name</Label>
                              <Input value={player.name} onChange={(e) => updateTyped(index, "name", e.target.value)} placeholder="Full name" />
                            </div>
                            <div className="w-20">
                              <Label className="text-xs">Age</Label>
                              <Input type="number" value={player.age} onChange={(e) => updateTyped(index, "age", e.target.value)} placeholder="Age" />
                            </div>
                            <button
                              type="button"
                              aria-label={`Remove player ${index + 1}`}
                              className="mb-2 text-destructive"
                              onClick={() => { setTyped(typed.filter((_, i) => i !== index)); setPlayerCount(String(typed.length - 1)); }}
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    <Button type="button" variant="outline" size="sm" onClick={() => resizeTyped(typed.length + 1)}>Add player</Button>
                    <div>
                      <Label htmlFor="spreadsheet">Or upload an Excel workbook (.xlsx)</Label>
                      <div className="mt-1 flex items-center gap-2 rounded-md border border-input p-2">
                        <FileSpreadsheet className="h-5 w-5 shrink-0 text-accent" />
                        <Input
                          id="spreadsheet"
                          type="file"
                          accept=".xlsx"
                          disabled={importing}
                          className="border-0 p-0 shadow-none file:mr-3 file:rounded file:border-0 file:bg-muted file:px-3 file:py-1 file:text-sm"
                          onChange={(e) => void handleSpreadsheetUpload(e.target.files?.[0])}
                        />
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Required columns: Name, Email, Age. Club/School can be a column or entered above. Rows are numbered in spreadsheet order.
                      </p>
                    </div>
                  </div>

                  {importing && <p className="text-sm text-muted-foreground">Reading spreadsheet...</p>}
                  {importErrors.length > 0 && (
                    <div role="alert" className="max-h-32 overflow-y-auto rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                      <p className="font-semibold">Fix these spreadsheet issues and upload it again:</p>
                      {importErrors.map((error) => <p key={error}>{error}</p>)}
                    </div>
                  )}
                  {groupPlayers.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-semibold text-foreground">
                          {uniqueGroupPlayers.length} unique players of {groupPlayers.length}
                        </span>
                        {groupDuplicates.size > 0 && (
                          <span className="text-amber-700">{groupDuplicates.size} duplicate rows will be skipped</span>
                        )}
                      </div>
                      <div className="max-h-48 overflow-auto rounded-md border border-border">
                        <table className="w-full text-xs">
                          <thead className="sticky top-0 bg-muted">
                            <tr>
                              <th className="px-2 py-2 text-left">#</th>
                              <th className="px-2 py-2 text-left">Name</th>
                              <th className="px-2 py-2 text-left">Email</th>
                              <th className="px-2 py-2 text-left">Age</th>
                              <th className="px-2 py-2 text-left">Club/School</th>
                              <th className="px-2 py-2 text-left">Check</th>
                            </tr>
                          </thead>
                          <tbody>
                            {groupPlayers.map((player, index) => (
                              <tr key={`${player.email}-${index}`} className="border-t border-border">
                                <td className="px-2 py-2">{index + 1}</td>
                                <td className="px-2 py-2">{player.name}</td>
                                <td className="px-2 py-2">{player.email}</td>
                                <td className="px-2 py-2">{player.age} ({getAgeGroup(player.age)})</td>
                                <td className="px-2 py-2">{player.clubSchool}</td>
                                <td className="px-2 py-2">{groupDuplicates.has(index) ? "Duplicate" : "Ready"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  <PaymentSection
                    paymentMethod={paymentMethod}
                    setPaymentMethod={setPaymentMethod}
                    paymentCode={paymentCode}
                    setPaymentCode={setPaymentCode}
                    amount={totalAmount}
                    mpesaPhone={mpesaPhone}
                    setMpesaPhone={setMpesaPhone}
                    mpesaPromptSent={mpesaPromptSent}
                    onSendMpesaPrompt={handleMpesaPrompt}
                    mpesaLoading={mpesaLoading}
                  />
                  <div className="bg-muted rounded-lg p-3 text-sm space-y-1">
                    <div><span className="text-muted-foreground">Unique players: </span><span className="font-semibold text-foreground">{uniqueGroupPlayers.length}</span></div>
                    <div><span className="text-muted-foreground">Fee per player: </span><span className="font-semibold text-foreground">KSh {event.entryFee.toLocaleString()}</span></div>
                    <div><span className="text-muted-foreground">Total Amount: </span><span className="font-bold text-foreground text-lg">KSh {totalAmount.toLocaleString()}</span></div>
                  </div>
                  <Button
                    onClick={handleSubmit}
                    disabled={submitting || importing || importErrors.length > 0 || !uniqueGroupPlayers.length}
                    className="btn-accent w-full"
                  >
                    {submitting ? "Submitting..." : "Submit Group Registration"}
                  </Button>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

function PaymentSection({
  paymentMethod,
  setPaymentMethod,
  paymentCode,
  setPaymentCode,
  amount,
  mpesaPhone,
  setMpesaPhone,
  mpesaPromptSent,
  onSendMpesaPrompt,
  mpesaLoading = false,
}: {
  paymentMethod: PaymentMethod;
  setPaymentMethod: (m: PaymentMethod) => void;
  paymentCode: string;
  setPaymentCode: (c: string) => void;
  amount: number;
  mpesaPhone: string;
  setMpesaPhone: (p: string) => void;
  mpesaPromptSent: boolean;
  onSendMpesaPrompt: () => void;
  mpesaLoading?: boolean;
}) {
  return (
    <div className="space-y-3">
      <Label className="font-semibold">Payment Method</Label>
      <Select value={paymentMethod} onValueChange={(v) => setPaymentMethod(v as PaymentMethod)}>
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="mpesa">MPESA</SelectItem>
          <SelectItem value="cash">Cash</SelectItem>
          <SelectItem value="paypal">PayPal</SelectItem>
          <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
        </SelectContent>
      </Select>

      {paymentMethod === "mpesa" && (
        <div className="bg-accent/10 border border-accent/30 rounded-lg p-4 space-y-3">
          <div className="flex items-center gap-2 text-accent">
            <Smartphone className="h-5 w-5" />
            <p className="text-sm font-semibold">M-PESA Payment</p>
          </div>

          {/* STK Push Section */}
          <div className="bg-card border border-border rounded-lg p-3 space-y-2">
            <p className="text-xs font-medium text-foreground">Option 1: Receive payment prompt on your phone</p>
            <div className="flex gap-2">
              <Input
                value={mpesaPhone}
                onChange={(e) => setMpesaPhone(e.target.value)}
                placeholder="e.g., 0712345678 or 0112345678"
                className="flex-1"
              />
              <Button
                type="button"
                onClick={onSendMpesaPrompt}
                disabled={mpesaPromptSent || mpesaLoading}
                className="btn-accent text-xs px-3 py-1 h-auto"
                size="sm"
              >
                {mpesaLoading ? "Sending..." : mpesaPromptSent ? "Prompt Sent ✓" : "Send Prompt"}
              </Button>
            </div>
            {mpesaPromptSent && (
              <p className="text-xs text-accent font-medium animate-pulse">
                ⏳ Check your phone for the M-PESA PIN prompt...
              </p>
            )}
          </div>

          {/* Manual Instructions */}
          <div className="border-t border-accent/20 pt-3">
            <p className="text-xs font-medium text-foreground mb-1">Option 2: Pay manually</p>
            <ol className="text-xs text-muted-foreground space-y-0.5 list-decimal ml-4">
              <li>Go to M-PESA → "Lipa na M-PESA" → "Pay Bill"</li>
              <li>Business Number: <span className="font-bold text-foreground">4167473</span></li>
              <li>Account Number: <span className="font-bold text-foreground">KCCA</span></li>
              <li>Amount: <span className="font-bold text-foreground">KSh {amount.toLocaleString()}</span></li>
            </ol>
          </div>

          <div className="pt-1">
            <Label htmlFor="mpesaCode" className="text-sm">M-PESA Transaction Code *</Label>
            <Input
              id="mpesaCode"
              value={paymentCode}
              onChange={(e) => setPaymentCode(e.target.value.toUpperCase())}
              placeholder="e.g., SJK2L4M5N6"
              className="mt-1"
            />
          </div>
        </div>
      )}

      {paymentMethod === "paypal" && (
        <div>
          <Label htmlFor="paypalTx">PayPal Transaction ID *</Label>
          <Input
            id="paypalTx"
            value={paymentCode}
            onChange={(e) => setPaymentCode(e.target.value)}
            placeholder="Enter your PayPal transaction ID"
          />
        </div>
      )}

      {paymentMethod === "bank_transfer" && (
        <div className="space-y-2">
          <div className="bg-muted rounded-lg p-3 text-sm">
            <p className="font-medium text-foreground mb-1">Bank Details:</p>
            <p className="text-muted-foreground">Bank: Equity Bank</p>
            <p className="text-muted-foreground">Account: 0123456789</p>
            <p className="text-muted-foreground">Name: Kiambu County Chess Association</p>
          </div>
          <div>
            <Label htmlFor="bankRef">Bank Transfer Reference *</Label>
            <Input
              id="bankRef"
              value={paymentCode}
              onChange={(e) => setPaymentCode(e.target.value)}
              placeholder="Enter your bank transfer reference"
            />
          </div>
        </div>
      )}

      {paymentMethod === "cash" && (
        <div className="bg-muted rounded-lg p-3">
          <p className="text-sm text-muted-foreground">
            Cash payments will be verified physically at the event venue. Please arrive early to complete your payment.
          </p>
        </div>
      )}
    </div>
  );
}

export default RegistrationModal;
