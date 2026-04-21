import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AdminLayout } from "@/components/layout/admin-layout";
import { adminApi, type BlogPost, type BlogPostInput } from "@/lib/admin-fetch";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Plus, FileText, Trash2, Edit3, X, CheckCircle2 } from "lucide-react";

const empty: BlogPostInput = {
  slug: "",
  title: "",
  excerpt: "",
  content: "",
  coverImageUrl: "",
  authorName: "",
  isPublished: false,
};

function slugify(s: string): string {
  return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function PostModal({ editing, onClose }: { editing: BlogPost | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState<BlogPostInput>(editing ? {
    slug: editing.slug,
    title: editing.title,
    excerpt: editing.excerpt ?? "",
    content: editing.content,
    coverImageUrl: editing.coverImageUrl ?? "",
    authorName: editing.authorName ?? "",
    isPublished: editing.isPublished,
  } : empty);

  const save = useMutation({
    mutationFn: async () => {
      const payload: BlogPostInput = {
        ...form,
        slug: form.slug || slugify(form.title),
        excerpt: form.excerpt || null,
        coverImageUrl: form.coverImageUrl || null,
        authorName: form.authorName || null,
      };
      if (!payload.title || !payload.content) throw new Error("Title and content required");
      return editing ? adminApi.updateBlogPost(editing.id, payload) : adminApi.createBlogPost(payload);
    },
    onSuccess: () => {
      toast.success(editing ? "Post updated" : "Post created");
      qc.invalidateQueries({ queryKey: ["admin-blog"] });
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="bg-card border border-border rounded-lg w-full max-w-3xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <h3 className="font-semibold text-foreground flex items-center gap-2">
            <FileText className="w-4 h-4 text-primary" />
            {editing ? "Edit Post" : "New Blog Post"}
          </h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <label className="text-xs text-muted-foreground block mb-1.5">Title *</label>
            <input
              value={form.title}
              onChange={e => setForm({ ...form, title: e.target.value, slug: form.slug || slugify(e.target.value) })}
              placeholder="How automated trading works"
              className="w-full text-sm bg-background border border-input rounded px-3 py-2 text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted-foreground block mb-1.5">Slug *</label>
              <input
                value={form.slug}
                onChange={e => setForm({ ...form, slug: slugify(e.target.value) })}
                placeholder="how-automated-trading-works"
                className="w-full text-sm bg-background border border-input rounded px-3 py-2 text-foreground font-mono focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground block mb-1.5">Author</label>
              <input
                value={form.authorName ?? ""}
                onChange={e => setForm({ ...form, authorName: e.target.value })}
                placeholder="ALPHARAPID Team"
                className="w-full text-sm bg-background border border-input rounded px-3 py-2 text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>
          <div>
            <label className="text-xs text-muted-foreground block mb-1.5">Cover Image URL</label>
            <input
              value={form.coverImageUrl ?? ""}
              onChange={e => setForm({ ...form, coverImageUrl: e.target.value })}
              placeholder="https://..."
              className="w-full text-sm bg-background border border-input rounded px-3 py-2 text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <div>
            <label className="text-xs text-muted-foreground block mb-1.5">Excerpt</label>
            <textarea
              value={form.excerpt ?? ""}
              onChange={e => setForm({ ...form, excerpt: e.target.value })}
              rows={2}
              placeholder="Short teaser shown on the blog index"
              className="w-full text-sm bg-background border border-input rounded px-3 py-2 text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <div>
            <label className="text-xs text-muted-foreground block mb-1.5">Content (Markdown / HTML) *</label>
            <textarea
              value={form.content}
              onChange={e => setForm({ ...form, content: e.target.value })}
              rows={14}
              className="w-full text-sm bg-background border border-input rounded px-3 py-2 text-foreground font-mono focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={!!form.isPublished}
              onChange={e => setForm({ ...form, isPublished: e.target.checked })}
              className="rounded"
            />
            <span className="text-foreground">Published (visible on public blog)</span>
          </label>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-border">
          <button onClick={onClose} className="text-xs px-3 py-1.5 rounded bg-muted hover:bg-muted/80 text-foreground">Cancel</button>
          <button
            onClick={() => save.mutate()}
            disabled={save.isPending || !form.title || !form.content}
            className="text-xs px-4 py-1.5 rounded bg-primary hover:bg-primary/90 text-primary-foreground disabled:opacity-50"
          >
            {save.isPending ? "Saving..." : editing ? "Update Post" : "Create Post"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminBlogPage() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<BlogPost | null>(null);
  const [showModal, setShowModal] = useState(false);

  const { data: posts = [], isLoading } = useQuery({
    queryKey: ["admin-blog"],
    queryFn: adminApi.getBlogPosts,
  });

  const del = useMutation({
    mutationFn: (id: number) => adminApi.deleteBlogPost(id),
    onSuccess: () => { toast.success("Deleted"); qc.invalidateQueries({ queryKey: ["admin-blog"] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  const togglePublish = useMutation({
    mutationFn: ({ id, isPublished }: { id: number; isPublished: boolean }) => adminApi.updateBlogPost(id, { isPublished }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-blog"] }),
  });

  return (
    <AdminLayout>
      <div className="p-6 max-w-6xl">
        <div className="mb-6 flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-xl font-semibold text-foreground flex items-center gap-2">
              <FileText className="w-5 h-5 text-primary" /> Blog Posts
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">Write articles published at /blog</p>
          </div>
          <button
            onClick={() => { setEditing(null); setShowModal(true); }}
            className="text-xs px-4 py-2 rounded bg-primary hover:bg-primary/90 text-primary-foreground font-medium flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> New Post
          </button>
        </div>

        {isLoading ? (
          <div className="space-y-2">{[1,2,3].map(i => <div key={i} className="h-16 bg-card border border-border rounded animate-pulse" />)}</div>
        ) : posts.length === 0 ? (
          <div className="border border-dashed border-border rounded-lg p-12 text-center">
            <FileText className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">No blog posts yet.</p>
          </div>
        ) : (
          <div className="bg-card border border-border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/30 border-b border-border">
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Title</th>
                  <th className="px-4 py-3 font-medium">Slug</th>
                  <th className="px-4 py-3 font-medium">Author</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {posts.map(p => (
                  <tr key={p.id} className="hover:bg-muted/20">
                    <td className="px-4 py-3 text-foreground">{p.title}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground font-mono">{p.slug}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{p.authorName ?? "—"}</td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => togglePublish.mutate({ id: p.id, isPublished: !p.isPublished })}
                        className={cn("inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full border font-medium",
                          p.isPublished ? "bg-green-500/10 text-green-400 border-green-500/30" : "bg-muted/40 text-muted-foreground border-border")}
                      >
                        {p.isPublished ? <><CheckCircle2 className="w-3 h-3" />Published</> : "Draft"}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => { setEditing(p); setShowModal(true); }} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground"><Edit3 className="w-3.5 h-3.5" /></button>
                        <button onClick={() => { if (confirm(`Delete "${p.title}"?`)) del.mutate(p.id); }} className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && <PostModal editing={editing} onClose={() => { setShowModal(false); setEditing(null); }} />}
    </AdminLayout>
  );
}
