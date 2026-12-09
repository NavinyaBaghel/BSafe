import { analyzeContent } from '../lib/rules/scorer';
import { AutomatedSnapshot, FraudReport } from '../lib/data/types';

function freezeAutomatedAtSeed(
  content: string,
  analyzedAt: string
): AutomatedSnapshot {
  const res = analyzeContent({ inputType: 'message', content });
  return {
    score: res.score,
    level: res.level,
    triggered: res.triggered.map((r) => ({
      ruleId: r.ruleId,
      name: r.name,
      weight: r.weight,
      explain: r.explain,
    })),
    analyzedContent: content,
    analyzedAt,
    source: 'checker',
  };
}

const RAW_SEED_REPORTS: Array<Omit<FraudReport, 'automated'>> = [
  // Seed A: Main demo item — real jio.com bill overdue, user requested review, NOT yet reviewed
  {
    id: 'RPT-2026-1010',
    userId: 'demo-user',
    reporterName: 'Aarav Sharma',
    reporterEmail: 'user@demo.com',
    category: 'Phishing',
    title: 'Jio postpaid bill overdue SMS flagged by automated checker',
    description:
      'Received an overdue bill reminder SMS from Jio. The automated checker flagged urgency and payment keywords, so I am requesting human review.',
    incidentDate: '2026-12-09',
    amountLost: 0,
    suspiciousContent:
      'Dear Customer, your mobile bill of Rs.599 is overdue. Pay within 24 hours to avoid disconnection of services: https://www.jio.com/pay',
    reviewRequest: {
      reason: 'this is my real bill from the real jio.com',
      requestedBy: 'Aarav Sharma',
      requestedAt: '2026-12-09T08:05:00.000Z',
    },
    reviewHistory: [],
    status: 'Submitted',
    createdAt: '2026-12-09T08:00:00.000Z',
    notes: [],
  },
  // Seed B: Legitimate HDFC branch KYC notice — already reviewed Legitimate (in JARVIS, override badge)
  {
    id: 'RPT-2026-1011',
    userId: 'demo-user',
    reporterName: 'Aarav Sharma',
    reporterEmail: 'user@demo.com',
    category: 'Banking Scam',
    title: 'HDFC Bank branch KYC reminder SMS',
    description:
      'Automated rules flagged urgency and KYC keywords, but the message directs to visit a physical HDFC Bank branch with no link or OTP request.',
    incidentDate: '2026-12-08',
    amountLost: 0,
    suspiciousContent:
      'Dear Customer, your KYC update is due. Please update your KYC immediately by visiting your nearest HDFC Bank branch with ID proof, else your account may be restricted. - HDFC Bank',
    reviewRequest: {
      reason: 'It only asks to visit the physical bank branch and includes no link.',
      requestedBy: 'Aarav Sharma',
      requestedAt: '2026-12-08T10:15:00.000Z',
    },
    manualReview: {
      verdict: 'Legitimate',
      reason:
        'Directs the customer to visit an official HDFC Bank branch in person with no external URL, phone number, or credential/OTP request.',
      reviewerId: 'demo-reviewer',
      reviewerName: 'Priya Nair',
      reviewedAt: '2026-12-08T12:00:00.000Z',
    },
    reviewHistory: [
      {
        verdict: 'Legitimate',
        reason:
          'Directs the customer to visit an official HDFC Bank branch in person with no external URL, phone number, or credential/OTP request.',
        reviewerId: 'demo-reviewer',
        reviewerName: 'Priya Nair',
        reviewedAt: '2026-12-08T12:00:00.000Z',
      },
    ],
    status: 'Resolved',
    createdAt: '2026-12-08T10:10:00.000Z',
    notes: [],
  },
  // Seed C: SBI card blocked advisory — reviewed Inconclusive (stays in ULTRON)
  {
    id: 'RPT-2026-1012',
    userId: 'demo-user',
    reporterName: 'Aarav Sharma',
    reporterEmail: 'user@demo.com',
    category: 'Banking Scam',
    title: 'SBI card blocked SMS advising to call number on back of card',
    description:
      'Message warns of suspicious activity and says never share OTP or PIN, but automated rules still flagged urgency and credential keywords.',
    incidentDate: '2026-12-08',
    amountLost: 0,
    suspiciousContent:
      'Dear Customer, your SBI card is blocked for suspicious activity. Call the number on the back of your card immediately. Never share your OTP or PIN.',
    manualReview: {
      verdict: 'Inconclusive',
      reason:
        'reads like a genuine warning but the sender cannot be verified from text alone',
      reviewerId: 'demo-reviewer',
      reviewerName: 'Priya Nair',
      reviewedAt: '2026-12-08T15:30:00.000Z',
    },
    reviewHistory: [
      {
        verdict: 'Inconclusive',
        reason:
          'reads like a genuine warning but the sender cannot be verified from text alone',
        reviewerId: 'demo-reviewer',
        reviewerName: 'Priya Nair',
        reviewedAt: '2026-12-08T15:30:00.000Z',
      },
    ],
    status: 'Under Review',
    createdAt: '2026-12-08T14:20:00.000Z',
    notes: [],
  },
  {
    id: 'RPT-2026-1001',
    userId: 'demo-user',
    reporterName: 'Aarav Sharma',
    reporterEmail: 'user@demo.com',
    category: 'UPI Fraud',
    title: 'Fake OLX buyer sent ₹12,000 UPI collect request claiming advance payment',
    description:
      'Listed a study desk on OLX. A buyer claiming to be posted at a nearby cantonment sent a PhonePe collect request of ₹12,000 and insisted I enter my UPI PIN to receive the advance. I declined and blocked the number.',
    incidentDate: '2026-12-06',
    amountLost: 0,
    suspiciousContent:
      'Sir I sent Rs 12000 PhonePe request. Click Pay and enter UPI PIN to receive money immediately.',
    reviewHistory: [],
    status: 'Under Review',
    createdAt: '2026-12-06T10:25:00.000Z',
    notes: [
      {
        id: 'note-1001-1',
        reviewerId: 'demo-reviewer',
        reviewerName: 'Priya Nair',
        note: 'Logged UPI handle and phone number pattern into active OLX collect-request cluster. Good job declining the PIN prompt.',
        statusChange: 'Under Review',
        createdAt: '2026-12-06T14:10:00.000Z',
      },
    ],
  },
  // Seed D: Existing genuine scam seed (fake SBI KYC .xyz message) — reviewed Suspicious, agreeing with automated result
  {
    id: 'RPT-2026-1002',
    userId: 'demo-user',
    reporterName: 'Aarav Sharma',
    reporterEmail: 'user@demo.com',
    category: 'Banking Scam',
    title: 'Fake SBI PAN KYC expiry SMS linking to .xyz phishing domain',
    description:
      'Received an SMS from a 10-digit mobile number claiming my SBI account would be blocked within 24 hours unless I updated PAN KYC via an HTTP .xyz website.',
    incidentDate: '2026-12-04',
    amountLost: 0,
    suspiciousContent:
      'Dear Customer, Your SBI account will be blocked today. Update PAN KYC immediately: http://sbi-kyc-update-in.xyz/login',
    manualReview: {
      verdict: 'Suspicious',
      reason:
        'Confirmed SBI brand impersonation on an unencrypted .xyz credential-harvesting domain.',
      reviewerId: 'demo-reviewer',
      reviewerName: 'Priya Nair',
      reviewedAt: '2026-12-05T09:30:00.000Z',
    },
    reviewHistory: [
      {
        verdict: 'Suspicious',
        reason:
          'Confirmed SBI brand impersonation on an unencrypted .xyz credential-harvesting domain.',
        reviewerId: 'demo-reviewer',
        reviewerName: 'Priya Nair',
        reviewedAt: '2026-12-05T09:30:00.000Z',
      },
    ],
    status: 'Resolved',
    createdAt: '2026-12-04T08:40:00.000Z',
    notes: [
      {
        id: 'note-1002-1',
        reviewerId: 'demo-reviewer',
        reviewerName: 'Priya Nair',
        note: 'Domain sbi-kyc-update-in.xyz confirmed as credential harvester targeting SBI netbanking logins.',
        statusChange: 'Under Review',
        createdAt: '2026-12-04T11:15:00.000Z',
      },
      {
        id: 'note-1002-2',
        reviewerId: 'demo-reviewer',
        reviewerName: 'Priya Nair',
        note: 'Added domain indicator to blocklist and shared advisory template for Indian KYC SMS campaigns.',
        statusChange: 'Resolved',
        createdAt: '2026-12-05T09:30:00.000Z',
      },
    ],
  },
  {
    id: 'RPT-2026-1003',
    userId: 'demo-user',
    reporterName: 'Aarav Sharma',
    reporterEmail: 'user@demo.com',
    category: 'Phishing',
    title: 'Fake India Post redelivery link asking for ₹15 card verification',
    description:
      'SMS claimed my registered speed post parcel could not be delivered and asked for address confirmation plus a ₹15 fee on a .click domain.',
    incidentDate: '2026-12-08',
    amountLost: 0,
    suspiciousContent:
      'IndiaPost: Parcel held due to invalid address. Update within 12 hrs: https://indiapost-parcel-help.click/track',
    reviewHistory: [],
    status: 'Submitted',
    createdAt: '2026-12-08T07:15:00.000Z',
    notes: [],
  },
  {
    id: 'RPT-2026-1004',
    userId: 'citizen-meera',
    reporterName: 'Meera Krishnan',
    reporterEmail: 'meera.k@example.in',
    category: 'Fake Job/Lottery',
    title: 'WhatsApp YouTube video liking part-time job turned into prepaid task trap',
    description:
      'Contacted on WhatsApp for a work-from-home part-time job paying ₹50 per YouTube like. Received ₹250 on day 1, then moved to Telegram where they demanded ₹18,000 for "VIP merchant tasks" to unlock earnings.',
    incidentDate: '2026-12-07',
    amountLost: 18000,
    suspiciousContent:
      'Earn Rs. 5,000 daily liking YouTube videos! Join our Telegram HR group and complete prepaid tasks.',
    reviewHistory: [],
    status: 'Submitted',
    createdAt: '2026-12-07T16:45:00.000Z',
    notes: [],
  },
  {
    id: 'RPT-2026-1005',
    userId: 'citizen-rohit',
    reporterName: 'Rohit Verma',
    reporterEmail: 'rohit.verma@example.in',
    category: 'Social Media Scam',
    title: 'Fake Customs & CBI "digital arrest" video call over seized courier',
    description:
      'Automated IVR claimed a FedEx parcel in my name to Taiwan contained illegal passports. Transferred to a WhatsApp video call with someone in a police uniform threatening arrest unless I transferred ₹95,000 for "RBI audit verification".',
    incidentDate: '2026-12-07',
    amountLost: 0,
    suspiciousContent:
      'FINAL NOTICE: FedEx parcel seized by Customs Department. Arrest warrant issued—stay on video call for digital arrest verification.',
    reviewHistory: [],
    status: 'Under Review',
    createdAt: '2026-12-07T11:20:00.000Z',
    notes: [
      {
        id: 'note-1005-1',
        reviewerId: 'demo-reviewer',
        reviewerName: 'Priya Nair',
        note: 'Escalated WhatsApp caller details for pattern tracking. Advised reporter to also submit call log on Chakshu portal.',
        statusChange: 'Under Review',
        createdAt: '2026-12-07T15:00:00.000Z',
      },
    ],
  },
  {
    id: 'RPT-2026-1006',
    userId: 'citizen-ananya',
    reporterName: 'Ananya Deshmukh',
    reporterEmail: 'ananya.d@example.in',
    category: 'Banking Scam',
    title: 'Electricity disconnection SMS asking to install AnyDesk for ₹10 bill update',
    description:
      'Received text threatening power cut at 9:30 PM tonight. When I called the number, the caller instructed me to download AnyDesk and pay ₹10 via UPI so the bill would sync.',
    incidentDate: '2026-12-05',
    amountLost: 24500,
    suspiciousContent:
      'Dear Consumer, electricity will be disconnected tonight at 9:30 PM. Call officer immediately and install AnyDesk.',
    reviewHistory: [],
    status: 'Under Review',
    createdAt: '2026-12-05T20:10:00.000Z',
    notes: [
      {
        id: 'note-1006-1',
        reviewerId: 'demo-reviewer',
        reviewerName: 'Priya Nair',
        note: 'Confirmed victim called 1930 and filed formal NCRP complaint with UTR reference. Documenting AnyDesk social engineering script.',
        statusChange: 'Under Review',
        createdAt: '2026-12-06T09:05:00.000Z',
      },
    ],
  },
  {
    id: 'RPT-2026-1007',
    userId: 'citizen-karthik',
    reporterName: 'Karthik Reddy',
    reporterEmail: 'karthik.r@example.in',
    category: 'Phishing',
    title: 'Spoofed HDFC reward points email sent from Gmail account',
    description:
      'Email claimed 8,900 HDFC credit card reward points were expiring within 2 hours and linked to a lookalike domain asking for card CVV and OTP.',
    incidentDate: '2026-12-03',
    amountLost: 0,
    suspiciousContent:
      'Sender: hdfc.card.rewards@gmail.com | Redeem expiring reward points at https://hdfc-rewards-claim.top/verify',
    reviewHistory: [],
    status: 'Resolved',
    createdAt: '2026-12-03T13:30:00.000Z',
    notes: [
      {
        id: 'note-1007-1',
        reviewerId: 'demo-reviewer',
        reviewerName: 'Priya Nair',
        note: 'Verified free Gmail impersonation + .top phishing page. Marked resolved and added to phishing awareness examples.',
        statusChange: 'Resolved',
        createdAt: '2026-12-04T10:00:00.000Z',
      },
    ],
  },
  {
    id: 'RPT-2026-1008',
    userId: 'citizen-sneha',
    reporterName: 'Sneha Joshi',
    reporterEmail: 'sneha.j@example.in',
    category: 'UPI Fraud',
    title: 'Fake FASTag KYC blacklist SMS with bit.ly redirect',
    description:
      'Text message claimed my NHAI FASTag would be blacklisted before midnight and linked to a bit.ly URL redirecting to a fake Paytm FASTag recharge form.',
    incidentDate: '2026-12-08',
    amountLost: 4200,
    suspiciousContent:
      'URGENT: Your FASTag KYC is incomplete and will be blacklisted today. Complete now: https://bit.ly/fastag-kyc-in',
    reviewHistory: [],
    status: 'Submitted',
    createdAt: '2026-12-08T09:50:00.000Z',
    notes: [],
  },
  {
    id: 'RPT-2026-1009',
    userId: 'citizen-vikas',
    reporterName: 'Vikas Malhotra',
    reporterEmail: 'vikas.m@example.in',
    category: 'Other',
    title: 'Legitimate HDFC Bank debit alert mistakenly flagged',
    description:
      'Received an SMS from AX-HDFCBK about a ₹650 supermarket UPI transaction I later remembered making at the local store.',
    incidentDate: '2026-12-02',
    amountLost: 0,
    suspiciousContent:
      'INR 650.00 debited from HDFC Bank A/c XX9102 via UPI at FreshMart.',
    reviewHistory: [],
    status: 'Rejected',
    createdAt: '2026-12-02T18:20:00.000Z',
    notes: [
      {
        id: 'note-1009-1',
        reviewerId: 'demo-reviewer',
        reviewerName: 'Priya Nair',
        note: 'Verified as legitimate transactional SMS from registered sender AX-HDFCBK with no phishing indicators. Closed as non-fraud.',
        statusChange: 'Rejected',
        createdAt: '2026-12-03T09:15:00.000Z',
      },
    ],
  },
];

export const SEED_REPORTS: FraudReport[] = RAW_SEED_REPORTS.map((r) => ({
  ...r,
  automated: r.suspiciousContent
    ? freezeAutomatedAtSeed(r.suspiciousContent, r.createdAt)
    : undefined,
}));
