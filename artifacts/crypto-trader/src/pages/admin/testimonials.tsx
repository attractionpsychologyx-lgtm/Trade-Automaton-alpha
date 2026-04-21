import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AdminLayout } from "@/components/layout/admin-layout";
import { adminApi, type Testimonial, type TestimonialInput } from "@/lib/admin-fetch";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Plus, MessageSquareQuote, Trash2, Edit3, X, Star, CheckCircle2 } from "lucide-react";

const empty: TestimonialInput = {
  authorName: "",
  authorTitle: "",
  avatarUrl: "",
  quote: "",
  rating: 5,
  isPublished: true,
  sortOrder: 0,
};

function TestimonialModal({ editing, onClose }: { editing: Testimonial | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState<TestimonialInput>(editing ? {
    authorName: editing.authorName,
    authorTitle: editing.authorTitle ?? "",
    avatarUrl: editing.avatarUrl ?? "",
    quote: editing.quote,
    rating: editing.rating,
    isPublished: editing.isPublished,
    sortOrder: editing.sortOrder,
  } : empty);

  const save = useMutation({
    mutationFn: async () => {
      if (!form.authorName || !form.quote) throw new Error("Name and quote required");
      const payload: TestimonialInput = {
        ...form,
        authorTitle: form.authorTitle || null,
        avatarUrl: form.avatarUrl || null,
      };
      return editing ? adminApi.updateTestimonial(editing.id, payload) : adminApi.createTestimonial(payload);
    },
    onSuccess: () => {
      toast.success(editing ? "Updated" : "Created");
      qc.invalidateQueries({ queryKey: ["admin-testimonials"] });
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="bg-card border border-border rounded-lg w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <h3 className="font-semibold text-foreground flex items-center gap-2">
            <MessageSquareQuote className="w-4 h-4 text-primary" />
            {editing ? "Edit Testimonial" : "New Testimonial"}
          </h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted-foreground block mb-1.5">Author Name *</label>
              <input value={form.authorName} onChange={e => setForm({ ...form, authorName: e.target.value })} className="w-full text-sm bg-background border border-input rounded px-3 py-2 text-foreground focus:outline-none focus:ring-1 focus:ring-primary" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground block mb-1.5">Author Title</label>
              <input value={form.authorTitle ?? ""} onChange={e => setForm({ ...form, authorTitle: e.target.value })} placeholder="Day Trader, Mumbai" className="w-full text-sm bg-background border border-input rounded px-3 py-2 text-foreground focus:outline-none focus:ring-1 focus:ring-primary" />
            </div>
          </div>
          <div>
            <label className="text-xs text-muted-foreground block mb-1.5">Avatar URL</label>
            <input value={form.avatarUrl ?? ""} onChange={e => setForm({ ...form, avatarUrl: e.target.value })} placeholder="https://..." className="w-full text-sm bg-background border border-input rounded px-3 py-2 text-foreground focus:outline-none focus:ring-1 focus:ring-primary" />
          </div>
          <div>
            <label className="text-xs text-muted-foreground block mb-1.5">Quote *</label>
            <textarea value={form.quote} onChange={e => setForm({ ...form, quote: e.target.value })} rows={4} className="w-full text-sm bg-background border border-input rounded px-3 py-2 text-foreground focus:outline-none focus:ring-1 focus:ring-primary" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted-foreground block mb-1.5">Rating (1–5)</label>
              <input type="number" min={1} max={5} value={form.rating ?? 5} onChange={e => setForm({ ...form, rating: Number(e.target.value) })} className="w-full text-sm bg-background border border-input rounded px-3 py-2 text-foreground focus:outline-none focus:ring-1 focus:ring-primary" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground block mb-1.5">Sort Order</label>
              <input type="number" value={form.sortOrder ?? 0} onChange={e => setForm({ ...form, sortOrder: Number(e.target.value) })} className="w-full text-sm bg-background border border-input rounded px-3 py-2 text-foreground focus:outline-none focus:ring-1 focus:ring-primary" />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={!!form.isPublished} onChange={e => setForm({ ...form, isPublished: e.target.checked })} className="rounded" />
            <span className="text-foreground">Published (visible on home page)</span>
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

export default function AdminTestimonialsPage() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Testimonial | null>(null);
  const [showModal, setShowModal] = useState(false);

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["admin-testimonials"],
    queryFn: adminApi.getTestimonials,
  });

  const del = useMutation({
    mutationFn: (id: number) => adminApi.deleteTestimonial(id),
    onSuccess: () => { toast.success("Deleted"); qc.invalidateQueries({ queryKey: ["admin-testimonials"] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  const togglePublish = useMutation({
    mutationFn: ({ id, isPublished }: { id: number; isPublished: boolean }) => adminApi.updateTestimonial(id, { isPublished }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-testimonials"] }),
  });

  return (
    <AdminLayout>
      <div className="p-6 max-w-6xl">
        <div className="mb-6 flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-xl font-semibold text-foreground flex items-center gap-2">
              <MessageSquareQuote className="w-5 h-5 text-primary" /> Testimonials
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">Customer reviews shown on the home page</p>
          </div>
          <button onClick={() => { setEditing(null); setShowModal(true); }} className="text-xs px-4 py-2 rounded bg-primary hover:bg-primary/90 text-primary-foreground font-medium flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5" /> New Testimonial
          </button>
        </div>

        {isLoading ? (
          <div className="space-y-2">{[1,2,3].map(i => <div key={i} className="h-24 bg-card border border-border rounded animate-pulse" />)}</div>
        ) : items.length === 0 ? (
          <div className="border border-dashed border-border rounded-lg p-12 text-center">
            <MessageSquareQuote className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">No testimonials yet.</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-4">
            {items.map(t => (
              <div key={t.id} className="bg-card border border-border rounded-lg p-4">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <p className="font-medium text-foreground">{t.authorName}</p>
                    {t.authorTitle && <p className="text-xs text-muted-foreground">{t.authorTitle}</p>}
                  </div>
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: t.rating }).map((_, i) => <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />)}
                  </div>
                </div>
                <p className="text-sm text-muted-foreground italic mb-3">"{t.quote}"</p>
                <div className="flex items-center justify-between text-xs">
                  <button
                    onClick={() => togglePublish.mutate({ id: t.id, isPublished: !t.isPublished })}
                    className={cn("inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-medium",
                      t.isPublished ? "bg-green-500/10 text-green-400 border-green-500/30" : "bg-muted/40 text-muted-foreground border-border")}
                  >
                    {t.isPublished ? <><CheckCircle2 className="w-3 h-3" />Published</> : "Hidden"}
                  </button>
                  <div className="flex items-center gap-1">
                    <button onClick={() => { setEditing(t); setShowModal(true); }} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground"><Edit3 className="w-3.5 h-3.5" /></button>
                    <button onClick={() => { if (confirm(`Delete testimonial from ${t.authorName}?`)) del.mutate(t.id); }} className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showModal && <TestimonialModal editing={editing} onClose={() => { setShowModal(false); setEditing(null); }} />}
    </AdminLayout>
  );
}
