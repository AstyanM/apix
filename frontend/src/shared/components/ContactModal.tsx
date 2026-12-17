import { useEffect, useId, useRef, useState } from "react";
import { useClipboard } from "../hooks/useClipboard";
import type { ContextualizedContact, MessagingChannel } from "../types/api";
import { Alert } from "./Alert";
import { Icon } from "./Icon";
import { useToast } from "./ToastProvider";

interface ContactModalProps {
  open: boolean;
  contact: ContextualizedContact | null;
  targetName: string;
  onClose: () => void;
  onConfirmChannel?: (channel: MessagingChannel) => void;
}

const CHANNELS_WITHOUT_PREFILL = new Set<MessagingChannel>(["slack", "mattermost", "tchap"]);

const CHANNEL_DISPLAY_NAME: Record<MessagingChannel, string> = {
  teams: "Teams",
  mailto: "Email",
  slack: "Slack",
  mattermost: "Mattermost",
  tchap: "Tchap",
  copy: "Copy",
};

function buildUrlWithEditedMessage(
  channel: MessagingChannel,
  baseUrl: string | null,
  subject: string,
  editedMessage: string,
): string | null {
  if (!baseUrl) return null;
  try {
    if (channel === "mailto") {
      const addr = baseUrl.replace(/^mailto:/i, "").split("?")[0] ?? "";
      const params = new URLSearchParams({ subject, body: editedMessage });
      return `mailto:${addr}?${params.toString()}`;
    }
    if (channel === "teams") {
      const parsed = new URL(baseUrl);
      parsed.searchParams.set("message", editedMessage);
      return parsed.toString();
    }
    return baseUrl;
  } catch {
    return baseUrl;
  }
}

/**
 * Modale de mise en relation avec sélecteur de canal par onglets, message éditable
 * et flux « Copier et ouvrir » pour les canaux ne supportant pas le pré-remplissage URL (ex. Slack).
 */
export function ContactModal({
  open,
  contact,
  targetName,
  onClose,
  onConfirmChannel,
}: ContactModalProps) {
  const titleId = useId();
  const { copy, copied } = useClipboard();
  const toast = useToast();
  const panelRef = useRef<HTMLDivElement | null>(null);

  const [selectedChannel, setSelectedChannel] = useState<MessagingChannel>(
    contact?.default_channel ?? "copy",
  );
  const [draftMessage, setDraftMessage] = useState(contact?.message ?? "");

  useEffect(() => {
    if (!open || !contact) return;
    setSelectedChannel(
      contact.links.some((l) => l.channel === contact.default_channel)
        ? contact.default_channel
        : (contact.links[0]?.channel ?? "copy"),
    );
    setDraftMessage(contact.message);
  }, [open, contact]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || !contact) return null;

  const activeLink =
    contact.links.find((l) => l.channel === selectedChannel) ?? contact.links[0] ?? null;
  const needsManualPaste =
    activeLink !== null &&
    !activeLink.is_copy_only &&
    CHANNELS_WITHOUT_PREFILL.has(activeLink.channel);

  const targetUrl = activeLink
    ? buildUrlWithEditedMessage(activeLink.channel, activeLink.url, contact.subject, draftMessage)
    : null;

  const handleCopyOnly = async () => {
    await copy(draftMessage);
    onConfirmChannel?.("copy");
    toast.push(`Message copied to clipboard for ${targetName}.`, "ok");
  };

  const handleCopyAndOpen = async () => {
    if (!activeLink || !targetUrl) return;
    await copy(draftMessage);
    onConfirmChannel?.(activeLink.channel);
    toast.push(
      `Message copied: paste it into ${CHANNEL_DISPLAY_NAME[activeLink.channel]} (Ctrl+V).`,
      "ok",
    );
    window.open(targetUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="row-between-top">
          <div className="stack-xs">
            <h2 id={titleId}>Contact {targetName}</h2>
            <small className="muted">Subject: {contact.subject}</small>
          </div>
          <button
            type="button"
            className="btn-icon ghost"
            onClick={onClose}
            aria-label="Close contact dialog"
          >
            <Icon name="x" size={18} />
          </button>
        </div>

        <div className="tabs" role="tablist" aria-label="Messaging channel">
          {contact.links.map((lnk) => (
            <button
              key={lnk.channel}
              type="button"
              role="tab"
              aria-selected={selectedChannel === lnk.channel}
              onClick={() => setSelectedChannel(lnk.channel)}
            >
              {CHANNEL_DISPLAY_NAME[lnk.channel] ?? lnk.channel}
            </button>
          ))}
        </div>

        <label className="field">
          <span>Contextualized message (editable before sending)</span>
          <textarea
            className="contact-message-editor"
            value={draftMessage}
            onChange={(e) => setDraftMessage(e.target.value)}
            rows={6}
          />
        </label>

        {needsManualPaste ? (
          <Alert tone="info">
            {CHANNEL_DISPLAY_NAME[activeLink.channel]} does not support direct URL pre-filling:
            the button below automatically copies your message before opening the app.
          </Alert>
        ) : null}

        <div className="modal-footer">
          <button type="button" onClick={onClose}>
            Close
          </button>
          <button
            type="button"
            className={activeLink?.is_copy_only ? "primary" : undefined}
            onClick={() => void handleCopyOnly()}
          >
            <Icon name={copied ? "check" : "copy"} size={15} />
            <span>{copied ? "Copied ✓" : "Copy message"}</span>
          </button>
          {activeLink && !activeLink.is_copy_only && targetUrl ? (
            needsManualPaste ? (
              <button type="button" className="primary" onClick={() => void handleCopyAndOpen()}>
                <Icon name="external-link" size={15} />
                <span>Copy & open {CHANNEL_DISPLAY_NAME[activeLink.channel]}</span>
              </button>
            ) : (
              <a
                href={targetUrl}
                target={activeLink.channel === "mailto" ? undefined : "_blank"}
                rel="noopener noreferrer"
                className="btn-link primary"
                onClick={() => onConfirmChannel?.(activeLink.channel)}
              >
                <Icon name={activeLink.channel === "mailto" ? "mail" : "external-link"} size={15} />
                <span>Open in {CHANNEL_DISPLAY_NAME[activeLink.channel]}</span>
              </a>
            )
          ) : null}
        </div>
      </div>
    </div>
  );
}
