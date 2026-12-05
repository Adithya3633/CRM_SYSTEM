import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Clock3, Plus } from "lucide-react";
import { api } from "../api";
import { LEAD_STAGES } from "../types";
import { formatCurrency } from "../utils";
import PageHeader, { Badge, Btn, EmptyState, FormField, Modal, TextArea } from "../components/UI";

const activityLabels = {
  created: "Lead created",
  stage_changed: "Stage changed",
  assigned: "Assignment updated",
  follow_up: "Follow-up",
};

export default function LeadDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [lead, setLead] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [followUpOpen, setFollowUpOpen] = useState(false);
  const [followUp, setFollowUp] = useState("");
  const [followUpError, setFollowUpError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");
    api.getLead(Number(id))
      .then((result) => { if (active) setLead(result); })
      .catch((error) => { if (active) setLoadError(error instanceof Error ? error.message : "Could not load lead."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  const handleFollowUp = async (event) => {
    event.preventDefault();
    setFollowUpError("");
    setSaving(true);
    try {
      const activity = await api.addLeadFollowUp(Number(id), { details: followUp.trim() });
      setLead((current) => current ? { ...current, activities: [activity, ...(current.activities || [])] } : current);
      setFollowUp("");
      setFollowUpOpen(false);
    } catch (error) {
      setFollowUpError(error instanceof Error ? error.message : "Could not save follow-up.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="text-slate-400">Loading lead...</div>;
  if (loadError) return <EmptyState message={loadError} />;
  if (!lead) return <EmptyState message="Lead not found" />;

  const stage = LEAD_STAGES.find((item) => item.key === lead.stage);

  return (
    <PageHeader
      title={lead.name}
      subtitle={lead.company || "Lead details"}
      action={
        <div className="flex flex-wrap gap-2">
          <Btn variant="secondary" onClick={() => navigate("/leads")}><ArrowLeft size={16} />Back to leads</Btn>
          <Btn onClick={() => { setFollowUpError(""); setFollowUpOpen(true); }}><Plus size={16} />Log follow-up</Btn>
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-1">
          <h2 className="mb-4 font-semibold text-slate-900">Lead information</h2>
          <dl className="space-y-4 text-sm">
            <div><dt className="text-slate-500">Stage</dt><dd className="mt-1"><Badge className={stage?.color || ""}>{stage?.label || lead.stage}</Badge></dd></div>
            <div><dt className="text-slate-500">Value</dt><dd className="mt-1 font-semibold text-brand-700">{formatCurrency(lead.value)}</dd></div>
            <div><dt className="text-slate-500">Email</dt><dd className="mt-1 font-medium">{lead.email || "—"}</dd></div>
            <div><dt className="text-slate-500">Phone</dt><dd className="mt-1 font-medium">{lead.phone || "—"}</dd></div>
            <div><dt className="text-slate-500">Assigned to</dt><dd className="mt-1 font-medium">{lead.assigned_name || "Unassigned"}</dd></div>
            <div><dt className="text-slate-500">Source</dt><dd className="mt-1 font-medium">{lead.source || "—"}</dd></div>
            {lead.notes && <div><dt className="text-slate-500">Notes</dt><dd className="mt-1 whitespace-pre-wrap">{lead.notes}</dd></div>}
          </dl>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-slate-900">Activity timeline</h2>
              <p className="mt-1 text-sm text-slate-500">Changes and follow-ups for this lead</p>
            </div>
            <Clock3 size={19} className="text-slate-400" />
          </div>
          {lead.activities?.length ? (
            <ol className="space-y-5">
              {lead.activities.map((activity) => (
                <li key={activity.id} className="relative border-l border-slate-200 pl-5 last:border-transparent">
                  <span className="absolute -left-[5px] top-1 size-2.5 rounded-full bg-brand-500 ring-4 ring-white" />
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <h3 className="text-sm font-semibold text-slate-800">{activityLabels[activity.action] || activity.action}</h3>
                    <time className="text-xs text-slate-400" dateTime={activity.created_at}>
                      {new Date(activity.created_at).toLocaleString()}
                    </time>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{activity.details}</p>
                  <p className="mt-1 text-xs text-slate-400">By {activity.actor_name || "System"}</p>
                </li>
              ))}
            </ol>
          ) : (
            <EmptyState message="No activity recorded yet" />
          )}
        </section>
      </div>

      <Modal open={followUpOpen} onClose={() => setFollowUpOpen(false)} title="Log a follow-up">
        <form onSubmit={handleFollowUp}>
          {followUpError && <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{followUpError}</p>}
          <FormField label="Follow-up details">
            <TextArea value={followUp} onChange={setFollowUp} rows={4} placeholder="Summarize the call, email, or next step..." />
          </FormField>
          <div className="flex gap-2">
            <Btn type="submit" disabled={saving || !followUp.trim()}>{saving ? "Saving..." : "Save follow-up"}</Btn>
            <Btn variant="secondary" onClick={() => setFollowUpOpen(false)}>Cancel</Btn>
          </div>
        </form>
      </Modal>
    </PageHeader>
  );
}
