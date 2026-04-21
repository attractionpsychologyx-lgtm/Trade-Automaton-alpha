import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AdminLayout } from "@/components/layout/admin-layout";
import { adminApi, type Faq, type FaqInput } from "@/lib/admin-fetch";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Plus, HelpCircle, Trash2, Edit3, X, CheckCircle2 } from "lucide-react";

const empty: FaqInput = {
  category: "",
  question: "",
  answer: "",
  isPublished: true,
  sortOrder: 0,
};

function FaqModal({ editing, onClose }: { editing: Faq | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState<FaqInput>(editing ? {
    category: editing.category ?? "",
    question: editing.question,
    answer: editing.answer,
    isPublished: editing.isPublished,
    sortOrder: editing.sortOrder,
  } : empty);

  const save = useMutation({
    mutationFn: async () => {
      if (!form.question || !form.answer) throw new Error("Question and answer required");
      const payload: FaqInput = { ...form, category: form.category || null };
      return editing ? adminApi.updateFaq(editing.id, payload) : adminApi.createFaq(payload);
    },
    onSuccess: () => {
      toast.success(editing ? "Updated" : "Created");
      qc.invalidateQueries({ queryKey: ["admin-faqs"] });
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="bg-card border border-border rounded-lg w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <h3 className="font-semibold text-foreground flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-primary" />
            {editing ? "Edit FAQ" : "New FAQ"}
          </h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted-foreground block mb-1.5">Category</label>
              <input value={form.category ?? ""} onChange={e => setForm({ ...form, category: e.target.value })} placeholder="Getting Started" className="w-full text-sm bg-background border border-input rounded px-3 py-2 text-foreground focus:outline-none focus:ring-1 focus:ring-primary" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground block mb-1.5">Sort Order</label>
              <input type="number" value={form.sortOrder ?? 0} onChange={e => setForm({ ...form, sortOrder: Number(e.target.value) })} className="w-full text-sm bg-background border border-input rounded px-3 py-2 text-foreground focus:outline-none focus:ring-1 focus:ring-primary" />
            </div>
          </div>
          <div>
            <label className="text-xs text-muted-foreground block mb-1.5">Question *</label>
            <input value={form.question} onChange={e => setForm({ ...form, question: e.target.value })} className="w-full text-sm bg-background border border-input rounded px-3 py-2 text-foreground focus:outline-none focus:ring-1 focus:ring-primary" />
          </div>
          <div>
            <label className="text-xs text-muted-foreground block mb-1.5">Answer *</label>
            <textarea value={form.answer} onChange={e => setForm({ ...form, answer: e.target.value })} rows={6} className="w-full text-sm bg-background border border-input rounded px-3 py-2 text-foreground focus:outline-none focus:ring-1 focus:ring-primary" />
          </div>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={!!form.isPublished} onChange={e => setForm({ ...form, isPublished: e.target.checked })} className="rounded" />
            <span className="text-foreground">Published (visible on /faq)</span>
          </label>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-border">
          <button onClick={onClose} className="text-xs px-3 py-1.5 rounded bg-muted hover:bg-muted/80 text-foreground">Cancel</button>
          <button onClick={() => save.mutate()} disabled={save.isPending} className="text-xs px-4 py-1.5 rounded bg-primary hover:bg-primary/90 text-primary-foreground disabled:opacity-50">
            {save.isPending ? "Saving..." : editing ? "Update" : "Create"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminFaqsPage() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Faq | null>(null);
  const [showModal, setShowModal] = useState(false);

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["admin-faqs"],
    queryFn: adminApi.getFaqs,
  });

  const del = useMutation({
    mutationFn: (id: number) => adminApi.deleteFaq(id),
    onSuccess: () => { toast.success("Deleted"); qc.invalidateQueries({ queryKey: ["admin-faqs"] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  const togglePublish = useMutation({
    mutationFn: ({ id, isPublished }: { id: number; isPublished: boolean }) => adminApi.updateFaq(id, { isPublished }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-faqs"] }),
  });

  return (
    <AdminLayout>
      <div className="p-6 max-w-4xl">
        <div className="mb-6 flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-xl font-semibold text-foreground flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-primary" /> FAQs
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">Frequently asked questions shown at /faq</p>
          </div>
          <button onClick={() => { setEditing(null); setShowModal(true); }} className="text-xs px-4 py-2 rounded bg-primary hover:bg-primary/90 text-primary-foreground font-medium flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5" /> New FAQ
          </button>
        </div>

        {isLoading ? (
          <div className="space-y-2">{[1,2,3].map(i => <div key={i} className="h-16 bg-card border border-border rounded animate-pulse" />)}</div>
        ) : items.length === 0 ? (
          <div className="border border-dashed border-border rounded-lg p-12 text-center">
            <HelpCircle className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">No FAQs yet.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {items.map(f => (
              <div key={f.id} className="bg-card border border-border rounded-lg p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    {f.category && <p className="text-[10px] uppercase tracking-wider text-primary mb-1">{f.category}</p>}
                    <p className="font-medium text-foreground">{f.question}</p>
                    <p className="text-sm text-muted-foreground mt-1 whitespace-pre-line">{f.answer}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => togglePublish.mutate({ id: f.id, isPublished: !f.isPublished })}
                      className={cn("inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full border font-medium",
                        f.isPublished ? "bg-green-500/10 text-green-400 border-green-500/30" : "bg-muted/40 text-muted-foreground border-border")}
                    >
                      {f.isPublished ? <><CheckCircle2 className="w-3 h-3" />Live</> : "Draft"}
                    </button>
                    <button onClick={() => { setEditing(f); setShowModal(true); }} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground"><Edit3 className="w-3.5 h-3.5" /></button>
                    <button onClick={() => { if (confirm(`Delete this FAQ?`)) del.mutate(f.id); }} className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showModal && <FaqModal editing={editing} onClose={() => { setShowModal(false); setEditing(null); }} />}
    </AdminLayout>
  );
}
