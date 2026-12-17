# Privacy Policy — EduGame Studio

**Last updated: 17 December 2026**

<!-- NOTE (remove this comment before publishing): replace __CONTACT_EMAIL__ with a real address you
     monitor — Microsoft Store requires a working privacy-policy contact. -->

EduGame Studio ("the App") is a Windows desktop application that helps teachers turn lesson plans and
documents into educational games. It is published by **VANAN** ("we", "us"), who is the data controller for
the information described below.

This policy explains what the App stores on your computer, what leaves your computer when you use its
online features, and the choices you have.

---

## 1. Short version

- **Your lesson files, games and results stay on your computer** unless you choose to use a feature that
  sends content to our server for AI generation.
- **No analytics, no advertising, no tracking.** The App does not contain any analytics or telemetry SDK.
- **We do not sell or share personal information** for marketing or advertising purposes.
- Cloud features (AI generation, credits, purchases) require a free account. Your account is identified by
  the email address of the Google account you sign in with.

---

## 2. Information stored on your device

The App keeps its data in a local SQLite database and local files on your computer:

- lesson documents you import (text extracted from TXT, MD, DOCX, PDF, PPTX files) and their AI analyses;
- games you create, your library, play sessions and results;
- question sets, lesson-building progress, chat history with the in-app assistant, and AI task history;
- settings, including any AI provider API key you choose to enter (encrypted with Windows Data Protection
  API — DPAPI — and never written in plain text);
- sign-in session tokens, if you sign in (encrypted with DPAPI, never kept in browser storage or logs).

This data is not uploaded anywhere by the App. You can delete individual items in the App, and uninstalling
the App (or resetting its data folder) removes these files from your computer.

---

## 3. Information we process when you use online features

### 3.1 Account

Signing in uses **Google Sign-In** through our authentication provider (Supabase Auth). We receive and store:

- your **email address**, **display name**, **profile-picture URL** and a **user identifier** (UUID);
- sign-in tokens on your device (encrypted with DPAPI) and refresh tokens handled by Supabase.

We do not receive your Google password.

### 3.2 Cloud AI generation

When you ask the App to generate questions or a game using our cloud service, the App sends to our gateway:

- the **lesson text** you selected or imported (up to 60,000 characters) and, if present, the source file
  name, subject, grade, question count, game template, and whether you are generating a game or a lesson
  plan;
- a one-way identifier of your account (the UUID above), used to check your monthly quota and to prevent
  double-charging when a request is retried.

Our gateway forwards the content to **Google** (Gemini API) to produce the result. We record **usage
counters** per account and month (number of generations and credits used); we do not keep a separate copy
of the lesson text you submitted.

If you instead configure your own AI provider (for example your own Google Gemini or OpenAI-compatible API
key), requests go **directly from your computer to that provider**, under your own account with them. We
never see those requests or your key.

### 3.3 Local AI

The optional on-device AI model runs entirely on your computer. Nothing is sent over the network.

### 3.4 Purchases and credits

Paid plans are sold through a **payment provider** (VNPAY or PayOS). When you start a purchase we create an
order record containing:

- your account UUID, the plan, the payment provider's transaction reference, the amount in VND, the status
  (pending / paid / expired / failed), the number of months and timestamps.

Payment is completed on the payment provider's own pages. **We do not receive or store card numbers, bank
credentials or wallet passwords.** The payment provider's privacy policy applies to the payment step.

### 3.5 Update check

When you ask the App to check for a new version, it requests the latest release information from **GitHub**
(`api.github.com`). GitHub receives your IP address and request headers as any web request. If you choose to
open the release page, your browser opens GitHub's website. We do not receive data from this check.

---

## 4. Who processes data on our behalf

| Provider | Purpose | Data |
|---|---|---|
| Google (Gemini API, Google Sign-In) | AI generation; sign-in | lesson text sent for generation; sign-in profile (email, name, picture) |
| Supabase | authentication and database hosting | account UUID, email, usage counters, order records |
| Cloudflare | hosting of our API gateway (Workers) | request content while in transit; request logs may include IP address |
| VNPAY / PayOS | payment processing | payment details you enter on their pages; transaction reference returned to us |
| Microsoft | Windows Store distribution, WebView2 runtime | Store and WebView2 telemetry are governed by Microsoft's own privacy policy |
| GitHub | update check, release downloads | IP address and request headers of the check/download |

We do not sell personal information and we do not share it with anyone else except as described above or
when required by law.

---

## 5. Retention and deletion

- **On-device data** stays until you delete it in the App or uninstall the App.
- **Account, usage counters and order records** are kept while your account is active and afterwards only for
  as long as needed for accounting/tax obligations.
- **Deleting your account:** email us at **__CONTACT_EMAIL__** from the address linked to your account. We
  delete your account data (email, usage counters, sign-in record) within **30 days**, except order records
  we must keep for accounting/tax purposes, and reply to confirm.

---

## 6. Security

Data in transit uses HTTPS/TLS. On your device, API keys and sign-in tokens are encrypted with Windows DPAPI.
API secrets for our gateway are kept on the server and are never included in the App. No method of storage or
transmission is completely secure, so we cannot guarantee absolute security.

---

## 7. Children

EduGame Studio is a tool for **teachers**. It is not directed to children, and we do not knowingly collect
personal information from children. Please do not enter students' personal information (names, contacts,
grades tied to identities) into lesson content submitted to the cloud AI features.

---

## 8. Your rights

You may ask us to:

- confirm what personal information we hold about you and give you a copy;
- correct inaccurate information;
- delete your account and personal information (see section 5);
- withdraw consent for cloud features (you can keep using the App offline without an account);
- complain to your competent data-protection authority.

Contact us at **__CONTACT_EMAIL__**. We answer within 30 days.

---

## 9. Changes to this policy

If we change what data we process, we will update this page and change the "Last updated" date. Material
changes will be mentioned in the App's release notes. Continuing to use online features after a change means
you accept the updated policy.

---

## 10. Contact

**VANAN** — developer of EduGame Studio
Email: **__CONTACT_EMAIL__**
