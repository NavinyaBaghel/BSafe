# BSafe — 3-Minute Demo Script

Follow this order to demonstrate all three Track 04 features (Suspicious Content Checker, Cyber Fraud Reporting & Status Tracking, and Cybersecurity Awareness) plus the Review Triage Board.

---

## 1. Sign In as Citizen (`0:00 – 0:20`)
- Open BSafe (`http://localhost:3000`).
- Click **1. Standard User** (`user@demo.com` / `user123`).
- Point out the dismissible **How BSafe works** strip (`1. Check → 2. Report → 3. Learn`) and seeded citizen dashboard.

## 2. Suspicious Content Checker (`0:20 – 1:15`)
Open **Checker** from the sidebar and paste these exact inputs:

1. **Phishing URL** (`URL` mode):
   ```text
   http://sbi-kyc-update.xyz/login
   ```
   - Shows **High Risk**, triggered URL rules (`url-brand-impersonation`, `url-no-https`, `url-suspicious-tld`, `url-hyphen-stuffed`, `url-suspicious-keywords`), and highlighted spans.
2. **SBI KYC SMS** (`Message` mode):
   ```text
   Dear Customer, URGENT!! Your SBI PAN KYC expired today. Update immediately within 24 hours or account will be blocked. Click http://sbi-kyc-update.xyz/verify and install AnyDesk.
   ```
   - Shows combined text + embedded URL rules (`100/100 High`).
3. **Lottery Advance-Fee Message** (`Message` mode):
   ```text
   You won Rs 25 lakh lottery. Pay processing fee via UPI to claim.
   ```
   - Shows `text-prize-lottery-job` (`+22`) + `text-advance-fee` (`+30`) = `52/100 Medium`.
4. **Legitimate Bank OTP Message** (`Message` mode):
   ```text
   Your OTP is 482913. Do not share it with anyone.
   ```
   - Shows `0/100 Low` (false-positive guard on `"Do not share"`) with the caveat that rule checks cannot guarantee legitimacy.

## 3. Report Fraud & Request Review (`1:15 – 1:50`)
- On a flagged result, click **Report this as fraud** (or **I think this result is wrong: request review** for a false positive).
- Submit the prefilled form and open **My Reports** to show the frozen `automated` snapshot alongside **Manual review** (`Not reviewed yet`).

## 4. Reviewer Triage & Triage Board (`1:50 – 2:35`)
- Click **Logout** and sign in as **2. Fraud Reviewer** (`reviewer@demo.com` / `review123`).
- Open **Reports Dashboard** to show all 12+ seeded reports across `Submitted`, `Under Review`, `Resolved`, and `Rejected`.
- Open **Triage Board** (`Review Triage Board`) to show:
  - **Overall Threat Indicator** (`Calm` / `Elevated` / `Critical`) and expandable **How is this calculated?**.
  - **Suspicious & Unresolved** vs. **Reviewed & Cleared** panels.
  - Classify `RPT-2026-1010` (the real `jio.com` bill) as **Legitimate** with a reason (min 10 chars) and watch the card animate from **Suspicious & Unresolved** to **Reviewed & Cleared** while keeping its original `Automated:` chip intact.

## 5. Awareness, Simulations, Quizzes & Progress (`2:35 – 3:00`)
- Open **Learn** → try a module and **Spot the Scam** interactive simulation.
- Open **Quizzes** → complete a 5-question quiz (passing threshold `60%`).
- Open **Progress** → show module completion, quiz score chart, and unlocked badges.
