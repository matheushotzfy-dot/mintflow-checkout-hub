import { AtSign, Building2, Check, ClipboardPaste, Fingerprint, Key, Shuffle, Smartphone, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

export interface WithdrawPixKey {
  id: string;
  key_type: string;
  key_value?: string | null;
  key_value_masked?: string | null;
}

interface WithdrawDestinationPickerProps {
  pixKeys: WithdrawPixKey[];
  /** id de uma chave salva, "copy_paste" para um código avulso, ou "" quando nada foi escolhido */
  pickedKey: string;
  onPickKey: (value: string) => void;
  copyPasteCode: string;
  onCopyPasteChange: (value: string) => void;
}

const KEY_META: Record<string, { label: string; icon: LucideIcon }> = {
  cpf: { label: "CPF", icon: Fingerprint },
  cnpj: { label: "CNPJ", icon: Building2 },
  email: { label: "E-mail", icon: AtSign },
  phone: { label: "Telefone", icon: Smartphone },
  telefone: { label: "Telefone", icon: Smartphone },
  random: { label: "Aleatória", icon: Shuffle },
  aleatoria: { label: "Aleatória", icon: Shuffle },
};

export const getPixKeyMeta = (type: string) =>
  KEY_META[type?.toLowerCase?.() ?? ""] ?? { label: type || "Chave", icon: Key };

export const getPixKeyLabel = (pk: WithdrawPixKey) =>
  pk.key_value || pk.key_value_masked || "Chave indisponível";

/** Conferência leve: todo BR Code começa com "000201" e traz o CRC ("6304") perto do fim. */
export const looksLikeBrCode = (code: string) => {
  const c = code.trim();
  return c.length >= 50 && c.startsWith("000201") && c.slice(-8).startsWith("6304");
};

/**
 * Para onde vai o saque: uma das chaves Pix salvas (lista de opções) ou um código Copia e Cola avulso,
 * que vale só para este saque. As duas formas aparecem como opções da mesma lista.
 */
export function WithdrawDestinationPicker({ pixKeys, pickedKey, onPickKey, copyPasteCode, onCopyPasteChange }: WithdrawDestinationPickerProps) {
  const isCopyPaste = pickedKey === "copy_paste";
  const trimmed = copyPasteCode.trim();
  const codeValid = looksLikeBrCode(trimmed);

  const pasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) { toast.error("A área de transferência está vazia"); return; }
      onCopyPasteChange(text.trim());
    } catch {
      toast.error("Não foi possível acessar a área de transferência. Cole manualmente.");
    }
  };

  return (
    <div className="vzf-choices" role="radiogroup" aria-label="Destino do saque">
      {pixKeys.length === 0 && (
        <div className="vzf-note">
          <Key aria-hidden />
          <div className="vzf-note-body">
            <strong>Nenhuma chave Pix cadastrada</strong>
            <p>Cadastre em <Link to="/financeiro/config" className="vzf-link">Dados bancários</Link> ou use um código Copia e Cola abaixo.</p>
          </div>
        </div>
      )}
      {pixKeys.map((pk) => {
        const meta = getPixKeyMeta(pk.key_type);
        const Icon = meta.icon;
        const active = pickedKey === pk.id;
        return (
          <button key={pk.id} type="button" role="radio" aria-checked={active} className="vzf-choice" onClick={() => onPickKey(pk.id)}>
            <span className="vzf-radio" aria-hidden />
            <span className="vzf-glyph" data-tone="pix" aria-hidden><Icon /></span>
            <span className="vzf-row-main">
              <small>Chave {meta.label}</small>
              <b className="vzf-mono">{getPixKeyLabel(pk)}</b>
            </span>
          </button>
        );
      })}
      <button type="button" role="radio" aria-checked={isCopyPaste} className="vzf-choice" onClick={() => onPickKey("copy_paste")}>
        <span className="vzf-radio" aria-hidden />
        <span className="vzf-glyph" aria-hidden><ClipboardPaste /></span>
        <span className="vzf-row-main">
          <small>Código avulso</small>
          <b>Pix Copia e Cola</b>
        </span>
      </button>
      {isCopyPaste && (
        <div className="vzf-paste">
          <textarea
            className="vzf-input vzf-mono"
            value={copyPasteCode}
            onChange={(e) => onCopyPasteChange(e.target.value)}
            aria-label="Código PIX Copia e Cola"
            placeholder="00020126…"
            spellCheck={false}
            rows={4}
            autoFocus
          />
          <div className="vzf-paste-bar">
            <span data-ok={trimmed ? String(codeValid) : undefined}>
              {!trimmed ? "Vale só para este saque. O código não fica salvo." : codeValid
                ? <><Check size={13} strokeWidth={3} aria-hidden style={{ display: "inline", verticalAlign: -2 }} /> Código reconhecido, {trimmed.length} caracteres</>
                : <><X size={13} strokeWidth={3} aria-hidden style={{ display: "inline", verticalAlign: -2 }} /> Código incompleto, {trimmed.length} caracteres</>}
            </span>
            {trimmed
              ? <button type="button" className="vzf-btn" data-size="sm" data-tone="quiet" onClick={() => onCopyPasteChange("")}>Limpar</button>
              : <button type="button" className="vzf-btn" data-size="sm" onClick={() => void pasteFromClipboard()}><ClipboardPaste aria-hidden />Colar</button>}
          </div>
        </div>
      )}
    </div>
  );
}
