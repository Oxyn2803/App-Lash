"use client";
import { useState } from "react";
import { MessageCircle, Copy } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTrigger } from "@/components/ui/dialog";
import { formatBRL } from "@/lib/money";
import { whatsappLink } from "@/lib/utils";

export function ReturnMessage({ clientName, phone, days, template, technique, suggestedPrice }: {
  clientName: string; phone: string | null; days: number; template: string;
  technique?: string; suggestedPrice?: string | null;
}) {
  const build = () => template
    .replaceAll("{nome}", clientName.split(" ")[0] || clientName)
    .replaceAll("{dias}", String(days))
    .replaceAll("{tecnica}", technique ?? "")
    .replaceAll("{valor}", suggestedPrice ? formatBRL(suggestedPrice) : "");
  const [message, setMessage] = useState(build);
  const link = whatsappLink(phone, message);
  return (
    <Dialog onOpenChange={(open) => { if (open) setMessage(build()); }}>
      <DialogTrigger asChild>
        <button className="btn btn-sm btn-outline"><MessageCircle size={15} /> WhatsApp</button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader title="Mensagem de retorno" description="Edite antes de abrir a conversa. Nada é enviado automaticamente." />
        <label className="label" htmlFor="return-message">Mensagem</label>
        <textarea id="return-message" className="field" value={message} onChange={(e) => setMessage(e.target.value)} rows={5} />
        <p className="mt-2 text-xs text-[var(--muted)]">Variáveis: {"{nome}"}, {"{dias}"}, {"{tecnica}"} e {"{valor}"}.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {link ? (
            <a href={link} target="_blank" rel="noopener noreferrer" className="btn btn-primary flex-1">
              <MessageCircle size={16} /> Abrir conversa
            </a>
          ) : <span className="badge badge-warning">WhatsApp não cadastrado</span>}
          <button className="btn btn-outline" onClick={async () => {
            try { await navigator.clipboard.writeText(message); toast.success("Mensagem copiada."); }
            catch { toast.error("Não foi possível copiar."); }
          }}><Copy size={16} /> Copiar</button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
