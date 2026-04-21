import { MessageCircle } from "lucide-react";

/**
 * Floating WhatsApp support bubble pinned to the bottom-right corner of every
 * page (public + dashboard + admin). Tapping it opens a WhatsApp chat with the
 * support number pre-filled.
 */
export function FloatingSupport() {
  const phone = "919540271903";
  const message = encodeURIComponent("Hi ALPHARAPID team — I need help with");
  return (
    <a
      href={`https://wa.me/${phone}?text=${message}`}
      target="_blank"
      rel="noopener noreferrer"
      title="Chat with us on WhatsApp · +91 95402 71903"
      aria-label="Chat with us on WhatsApp"
      className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-50 group"
    >
      <span className="absolute inset-0 rounded-full bg-green-500/40 animate-ping" aria-hidden />
      <span className="relative flex items-center justify-center w-11 h-11 rounded-full bg-[#25D366] text-white shadow-lg shadow-green-500/40 hover:scale-110 transition-transform">
        <svg viewBox="0 0 32 32" className="w-5.5 h-5.5" style={{ width: 22, height: 22 }} fill="currentColor" aria-hidden>
          <path d="M19.11 17.205c-.372 0-1.088 1.39-1.518 1.39-.063 0-.124-.029-.183-.062-.41-.231-1.616-.736-2.876-2.142-.42-.467-.85-.946-1.05-1.534-.069-.207-.05-.293.105-.448.182-.18.39-.376.566-.6.106-.135.21-.26.31-.408.067-.103.108-.17.129-.207.105-.198.026-.428-.073-.62-.05-.097-.42-1.018-.583-1.418-.156-.392-.31-.343-.428-.347a1.78 1.78 0 0 0-.379-.046c-.118 0-.31.045-.477.224-.166.18-.642.628-.642 1.526 0 .894.659 1.755.755 1.875.094.12 1.293 2.062 3.176 2.812.766.301 1.353.477 1.815.616.762.244 1.456.21 2.005.128.612-.094 1.873-.766 2.139-1.501.265-.737.265-1.366.184-1.501-.083-.135-.305-.218-.677-.397-.372-.18-1.873-.928-2.166-1.034-.296-.107-.51-.16-.722.16-.213.318-.823 1.034-.926 1.146-.103.112-.211.124-.385.045Z" />
          <path d="M27.122 4.85A15.464 15.464 0 0 0 16.045.207C7.522.207.572 7.156.57 15.682a15.41 15.41 0 0 0 2.092 7.752L.43 31.793l8.547-2.245a15.484 15.484 0 0 0 7.066 1.808h.006c8.524 0 15.476-6.95 15.479-15.477a15.45 15.45 0 0 0-4.406-10.83Zm-11.077 23.81h-.005a12.85 12.85 0 0 1-6.55-1.795l-.469-.28-4.86 1.276 1.298-4.74-.305-.487a12.823 12.823 0 0 1-1.965-6.85c.002-7.083 5.766-12.847 12.86-12.847a12.78 12.78 0 0 1 9.094 3.764 12.766 12.766 0 0 1 3.766 9.094c-.003 7.083-5.768 12.866-12.864 12.866Z" />
        </svg>
      </span>
      <span className="absolute right-12 top-1/2 -translate-y-1/2 hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-card border border-border text-[11px] font-medium text-foreground whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity shadow-lg pointer-events-none">
        <MessageCircle className="w-3 h-3 text-[#25D366]" />
        +91 95402 71903
      </span>
    </a>
  );
}
