# Australian Privacy Principles (APPs) & Tag Governance Checklist

**Regulatory Framework:** Australian Privacy Act 1988 (Cth), 13 Australian Privacy Principles (APPs), Notifiable Data Breaches (NDB) scheme, OAIC privacy guidance, and ACSC Essential Eight baseline alignment  
**Maintained by:** [TAVARDT Australia](https://ag.tavardt.com/au/)

---

## Mandatory Technical & Legal Controls

* **APP 1 & APP 5 (Openness & Collection Notice):** Provide clear notice of personal information and identifier collection before executing marketing or analytics pixels.
* **APP 3 & APP 6 (Lawful Collection & Use):** Enforce `denied` defaults for `ad_storage`, `ad_user_data`, `ad_personalization`, and `analytics_storage` prior to affirmative user consent.
* **APP 7 (Direct Marketing Opt-Out):** Provide an immediate, frictionless opt-out mechanism (`tavardtResetConsent()`) for remarketing and targeted advertising signals.
* **APP 8 (Cross-Border Disclosure):** Document overseas telemetry transfers (e.g., Google/Meta endpoints) and enable `ads_data_redaction` when consent is withheld.

---

## Online Diagnostic Tools

Validate your tag governance using TAVARDT diagnostics:

* [Consent Mode v2 & Privacy Act 1988 (APPs) Validator](https://tools.tavardt.com/au/consent-mode-v2-checker/)
* [TAVARDT Australia Diagnostic Portal](https://tools.tavardt.com/au/)

---

## Specialized Advisory

For tag governance, Privacy Act 1988 (OAIC) alignment, and ACSC security hardening in Australia, contact **[TAVARDT Australia](https://ag.tavardt.com/au/contact/)**.
