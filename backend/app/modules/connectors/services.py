"""Couche d'intégration SI (20 %) : ponts messageries sortants et interfaces entrantes."""

from __future__ import annotations

from abc import ABC, abstractmethod
from urllib.parse import quote

from app.core.config_runtime import MessagingChannel, RuntimeConfig, UrgencyLevel
from app.modules.connectors.schemas import (
    ContactLink,
    ContextualizedContact,
    InboundConnectorStatus,
)

_CHANNEL_LABELS: dict[MessagingChannel, str] = {
    "copy": "Copy message",
    "mailto": "Send by email",
    "teams": "Open in Teams",
    "slack": "Open in Slack",
    "mattermost": "Open in Mattermost",
    "tchap": "Open in Tchap",
}

_URGENCY_PREFIX: dict[UrgencyLevel, str] = {
    "normal": "",
    "high": "[Priority] ",
    "critical": "[URGENT] ",
}


def build_contextualized_contact(
    runtime_config: RuntimeConfig,
    *,
    target_name: str,
    target_email: str,
    requester_name: str,
    question_text: str,
    urgency_level: UrgencyLevel = "normal",
    proof_labels: list[str] | None = None,
) -> ContextualizedContact:
    """Génère le message pré-contextualisé et les deep links activés dans `runtime.yaml`."""
    first_name = target_name.split()[0] if target_name.strip() else target_name
    prefix = _URGENCY_PREFIX[urgency_level]
    short_q = question_text.strip()
    if len(short_q) > 90:
        short_q = short_q[:87].rstrip() + "..."
    subject = f"{prefix}Introduction: {short_q}"

    lines = [
        f"Hi {first_name},",
        "",
        f"I am reaching out via {runtime_config.organization.name} regarding the following question:",
        f'"{question_text.strip()}"',
    ]
    if proof_labels:
        joined = ", ".join(proof_labels[:3])
        lines.extend(["", f"Your profile was recommended for: {joined}."])
    if urgency_level in ("high", "critical"):
        lines.extend(["", f"Indicated urgency level: {urgency_level.upper()}."])
    lines.extend(
        [
            "",
            "If this falls outside your scope, please feel free to reroute me to the right peer in the app.",
            f"Thanks in advance, {requester_name}",
        ]
    )
    message = "\n".join(lines)

    cfg = runtime_config.connectors.messaging
    links: list[ContactLink] = []
    enc_msg = quote(message)
    enc_subj = quote(subject)
    enc_email = quote(target_email)

    for channel in cfg.enabled_channels:
        label = _CHANNEL_LABELS[channel]
        if channel == "copy":
            links.append(ContactLink(channel=channel, label=label, url=None, is_copy_only=True))
        elif channel == "mailto":
            links.append(
                ContactLink(
                    channel=channel,
                    label=label,
                    url=f"mailto:{target_email}?subject={enc_subj}&body={enc_msg}",
                )
            )
        elif channel == "teams":
            links.append(
                ContactLink(
                    channel=channel,
                    label=label,
                    url=f"https://teams.microsoft.com/l/chat/0/0?users={enc_email}&message={enc_msg}",
                )
            )
        elif channel == "slack":
            links.append(
                ContactLink(
                    channel=channel,
                    label=label,
                    url=f"slack://open?email={enc_email}",
                )
            )
        elif channel == "mattermost":
            base = (cfg.mattermost_base_url or "https://mattermost.internal").rstrip("/")
            user_handle = target_email.split("@", 1)[0]
            links.append(
                ContactLink(
                    channel=channel,
                    label=label,
                    url=f"{base}/messages/@{quote(user_handle)}",
                )
            )
        elif channel == "tchap":
            base = (cfg.tchap_base_url or "https://www.tchap.gouv.fr").rstrip("/")
            links.append(
                ContactLink(
                    channel=channel,
                    label=label,
                    url=f"{base}/#/user/{enc_email}",
                )
            )

    return ContextualizedContact(
        subject=subject,
        message=message,
        default_channel=cfg.default_channel,
        links=links,
    )


class InboundConnectorInterface(ABC):
    """Contrat standardisé pour les connecteurs entrants passifs (Phase 2)."""

    name: str

    @abstractmethod
    async def dry_run_sync(self) -> dict[str, int]:
        """Exécute une synchronisation à blanc (sans appel Internet)."""


def get_inbound_connectors_status(runtime_config: RuntimeConfig) -> list[InboundConnectorStatus]:
    """Expose l'état configuré des connecteurs entrants pour l'écran Admin."""
    inbound = runtime_config.connectors.inbound
    entries = [
        ("ldap_ad", inbound.ldap_ad),
        ("sirh", inbound.sirh),
        ("jira", inbound.jira),
        ("gitlab", inbound.gitlab),
        ("sharepoint", inbound.sharepoint),
    ]
    return [
        InboundConnectorStatus(
            name=name,
            enabled=cfg.enabled,
            schedule_cron=cfg.schedule_cron,
            status="configured_awaiting_adapter" if cfg.enabled else "disabled",
        )
        for name, cfg in entries
    ]
