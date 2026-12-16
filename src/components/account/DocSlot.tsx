import { useRef, useState, type DragEvent } from "react";
import { Camera, CheckCircle2, ExternalLink, FileImage, FileText, Loader2, RefreshCw, UploadCloud } from "lucide-react";
import type { KycStep } from "@/components/kyc/kycSteps";
import { acceptsPdf, isPdfName, kycAccept } from "@/features/kyc/kycFiles";
import { formatDay } from "./accountMeta";
import type { KycDocFile } from "./useAccountData";

/** Celular/tablet: oferece abrir a câmera direto, além de escolher da galeria. */
const touchDevice = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;

/**
 * Um documento da verificação. Vazio: área para soltar ou escolher o arquivo (e, no celular, "Tirar foto").
 * Enviado: prévia (ou o cartão do PDF), data e, enquanto der para trocar, "Trocar arquivo".
 * A prévia vem de link assinado: se não carregar, mostra um ícone.
 */
export function DocSlot({ step, doc, editable, busy, problem, onFile }: {
  step: KycStep; doc: KycDocFile | undefined; editable: boolean; busy: boolean; problem: string | null; onFile: (file: File) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [broken, setBroken] = useState(false);
  const [touch] = useState(touchDevice);
  const Icon = step.icon;
  const pick = () => { if (editable && !busy) input.current?.click(); };
  const shoot = () => { if (editable && !busy) camera.current?.click(); };
  const take = (f: File | undefined) => { if (f && editable && !busy) { setBroken(false); onFile(f); } };
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files?.[0]); };
  const dragOver = (e: DragEvent) => { if (!editable || busy) return; e.preventDefault(); setOver(true); };
  const id = `kyc-${step.type}`;
  const pdf = !!doc && isPdfName(doc.name);
  const formats = acceptsPdf(step.type) ? "Foto ou PDF" : "Foto";

  const state = busy ? "busy" : problem ? "bad" : doc ? "sent" : "empty";

  return (
    <article
      className="vzm-doc"
      data-state={state}
      data-over={over ? "" : undefined}
      aria-labelledby={`${id}-title`}
      onDragOver={dragOver}
      onDragLeave={() => setOver(false)}
      onDrop={drop}
    >
      <input ref={input} id={`${id}-file`} type="file" accept={kycAccept(step.type)} className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; take(f); }} />
      {touch && <input ref={camera} type="file" accept="image/*" capture={step.type === "selfie" ? "user" : "environment"} className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; take(f); }} />}

      {doc ? (
        <div className="vzm-doc-media" data-filled="">
          {pdf ? (
            <span className="vzm-doc-ph"><FileText aria-hidden /><span>PDF</span></span>
          ) : doc.url && !broken ? (
            <img src={doc.url} alt={`Prévia: ${step.label}`} onError={() => setBroken(true)} />
          ) : (
            <span className="vzm-doc-ph"><FileImage aria-hidden /></span>
          )}
          {busy && <span className="vzm-doc-veil" role="status"><Loader2 className="h-5 w-5 animate-spin" aria-label="Enviando" /></span>}
        </div>
      ) : (
        <button type="button" onClick={pick} disabled={!editable || busy} className="vzm-doc-media vzm-doc-drop" aria-describedby={`${id}-hint`} aria-label={`Enviar arquivo: ${step.label}`}>
          {busy ? (
            <span className="vzm-doc-ph" role="status"><Loader2 className="animate-spin" aria-hidden /><span>Enviando…</span></span>
          ) : editable ? (
            <span className="vzm-doc-ph">
              <UploadCloud aria-hidden />
              <span className="vzm-doc-drop-main">{touch ? "Escolher da galeria" : "Escolher arquivo"}</span>
              <span className="vzm-doc-drop-sub">{touch ? `${formats}, até 10 MB` : `${formats}, ou solte aqui`}</span>
            </span>
          ) : (
            <span className="vzm-doc-ph"><Icon aria-hidden /><span>Não enviado</span></span>
          )}
        </button>
      )}

      <div className="vzm-doc-info">
        <div className="vzm-doc-name">
          <h3 id={`${id}-title`}>{step.label}</h3>
          <span className="vzm-doc-state">{doc ? <><CheckCircle2 aria-hidden />Enviado</> : editable ? "Falta enviar" : "Não enviado"}</span>
        </div>
        <p id={`${id}-hint`} className="vzm-doc-hint">{doc ? `Enviado em ${formatDay(doc.sentAt)}${pdf ? " (PDF)" : ""}.` : step.desc}</p>
        {!doc && editable && <p className="vzm-doc-tip">{step.tip}</p>}
        {problem && <p role="alert" className="vzm-error-text">{problem}</p>}
      </div>

      {(doc || (touch && editable)) && (
        <div className="vzm-doc-acts">
          {!doc && touch && editable && (
            <button type="button" onClick={shoot} disabled={busy} className="vp-ghost"><Camera className="h-4 w-4" aria-hidden />{step.type === "selfie" ? "Tirar selfie agora" : "Tirar foto agora"}</button>
          )}
          {doc?.url && <a href={doc.url} target="_blank" rel="noopener noreferrer" className="vzm-text-btn"><ExternalLink className="h-3.5 w-3.5" aria-hidden />Abrir</a>}
          {doc && editable && <button type="button" onClick={pick} disabled={busy} className="vp-ghost"><RefreshCw className="h-3.5 w-3.5" aria-hidden />Trocar arquivo</button>}
          {doc && editable && touch && <button type="button" onClick={shoot} disabled={busy} className="vzm-text-btn"><Camera className="h-3.5 w-3.5" aria-hidden />Tirar outra</button>}
        </div>
      )}
    </article>
  );
}
