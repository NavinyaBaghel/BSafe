export interface SimulationSpan {
  id: string;
  text: string;
  isSuspicious: boolean;
  reason?: string;
}

export interface ScamSimulation {
  id: string;
  channel: 'SMS' | 'WhatsApp' | 'Email' | 'UPI Prompt';
  senderLabel: string;
  subject?: string;
  timestamp: string;
  isScam: boolean;
  moduleId: string;
  spans: SimulationSpan[];
  summaryExplanation: string;
}

export const SCAM_SIMULATIONS: ScamSimulation[] = [
  {
    id: 'sim-1',
    channel: 'SMS',
    senderLabel: '+91 98214 77302',
    timestamp: 'Today, 10:14 AM',
    isScam: true,
    moduleId: 'mod-fake-kyc',
    spans: [
      { id: 's1-1', text: 'Dear Customer, ', isSuspicious: true, reason: 'Generic greeting instead of your name or account mask.' },
      { id: 's1-2', text: 'your SBI YONO account ', isSuspicious: false },
      { id: 's1-3', text: 'will be BLOCKED today ', isSuspicious: true, reason: 'Artificial same-day panic threat.' },
      { id: 's1-4', text: 'due to pending PAN KYC. Update immediately at ', isSuspicious: false },
      { id: 's1-5', text: 'http://sbi-pan-kyc.xyz/update', isSuspicious: true, reason: 'Plain HTTP + unofficial .xyz domain impersonating SBI.' },
    ],
    summaryExplanation:
      'Scam SMS: Sent from a personal 10-digit mobile number (not a registered bank header), uses urgent blocking threats, and directs to an unofficial .xyz domain.',
  },
  {
    id: 'sim-2',
    channel: 'SMS',
    senderLabel: 'AX-HDFCBK',
    timestamp: 'Today, 11:02 AM',
    isScam: false,
    moduleId: 'mod-fake-kyc',
    spans: [
      { id: 's2-1', text: 'INR 1,240.00 debited from HDFC Bank A/c XX4821 on 08-12-26 at Metro Grocery via UPI Ref 634218994102. ', isSuspicious: false },
      { id: 's2-2', text: 'Not you? Call 1800 1600 or block via official HDFC Bank MobileBanking app.', isSuspicious: false },
    ],
    summaryExplanation:
      'Looks fine: Comes from a standard bank transactional sender ID (AX-HDFCBK), includes your masked account number and UPI Ref, contains NO clickable link, and directs you to the official app or official toll-free helpline.',
  },
  {
    id: 'sim-3',
    channel: 'WhatsApp',
    senderLabel: 'Vikram (OLX Buyer) · +91 91204 55819',
    timestamp: 'Today, 12:30 PM',
    isScam: true,
    moduleId: 'mod-upi-scams',
    spans: [
      { id: 's3-1', text: 'Sir I am ready to buy your laptop for ₹28,000. I have sent a PhonePe payment request. ', isSuspicious: false },
      { id: 's3-2', text: 'Just click Pay and enter your UPI PIN to receive ₹28,000 ', isSuspicious: true, reason: 'Entering your UPI PIN ALWAYS sends money—never receives it.' },
      { id: 's3-3', text: 'into your account. ', isSuspicious: false },
      { id: 's3-4', text: 'Please do it in 2 minutes, army truck is waiting.', isSuspicious: true, reason: 'Classic OLX urgency + impersonated authority story.' },
    ],
    summaryExplanation:
      'Scam WhatsApp: A classic marketplace UPI Collect Request scam. You never enter a UPI PIN or click Pay to receive money.',
  },
  {
    id: 'sim-4',
    channel: 'Email',
    senderLabel: 'icici.rewards.support@gmail.com',
    subject: 'URGENT: 9,450 Reward Points Expiring Tonight!!',
    timestamp: 'Yesterday, 6:45 PM',
    isScam: true,
    moduleId: 'mod-phishing-links',
    spans: [
      { id: 's4-1', text: 'Dear Valued Customer, your ICICI Credit Card reward points worth ₹4,725 ', isSuspicious: false },
      { id: 's4-2', text: 'EXPIRE WITHIN 2 HOURS!! ', isSuspicious: true, reason: 'ALL CAPS urgency and repeated exclamation marks.' },
      { id: 's4-3', text: 'Redeem instantly at ', isSuspicious: false },
      { id: 's4-4', text: 'https://icici-reward-claim.top/redeem ', isSuspicious: true, reason: 'Unofficial .top domain impersonating ICICI.' },
      { id: 's4-5', text: 'using your card number, CVV, and OTP.', isSuspicious: true, reason: 'Requests CVV and OTP—classic credential theft.' },
    ],
    summaryExplanation:
      'Scam Email: Sent from a free @gmail.com address pretending to be ICICI, links to an unofficial .top domain, and asks for CVV + OTP.',
  },
  {
    id: 'sim-5',
    channel: 'Email',
    senderLabel: 'no-reply@amazon.in',
    subject: 'Your Amazon.in order #402-9182734-1129044 has been delivered',
    timestamp: 'Yesterday, 2:18 PM',
    isScam: false,
    moduleId: 'mod-phishing-links',
    spans: [
      { id: 's5-1', text: 'Hello Aarav, your package containing "USB-C Braided Cable (2m)" was delivered to your reception desk today at 2:15 PM. ', isSuspicious: false },
      { id: 's5-2', text: 'View order details anytime inside the Amazon app under Your Orders. No payment or OTP is required.', isSuspicious: false },
    ],
    summaryExplanation:
      'Looks fine: Sent from the official @amazon.in domain, addresses you with specific order details, asks for no credentials or payment, and directs you to check inside the official app.',
  },
  {
    id: 'sim-6',
    channel: 'WhatsApp',
    senderLabel: 'HR Desk — Part-Time Global Tasks',
    timestamp: 'Yesterday, 9:05 AM',
    isScam: true,
    moduleId: 'mod-social-engineering',
    spans: [
      { id: 's6-1', text: 'Hello! Work from home for 30 mins daily and ', isSuspicious: false },
      { id: 's6-2', text: 'earn Rs. 5,000 daily by liking YouTube videos! ', isSuspicious: true, reason: 'Unrealistic effortless income promise—classic task-scam bait.' },
      { id: 's6-3', text: 'Get ₹150 instantly on Telegram, then unlock VIP tier with ', isSuspicious: false },
      { id: 's6-4', text: 'a small ₹2,000 prepaid registration deposit.', isSuspicious: true, reason: 'Legitimate jobs never ask workers to deposit money to earn.' },
    ],
    summaryExplanation:
      'Scam WhatsApp: Prepaid task/job fraud. Scammers lure victims with small payouts before trapping large "VIP task" deposits.',
  },
  {
    id: 'sim-7',
    channel: 'SMS',
    senderLabel: '+91 84390 11209',
    timestamp: '2 days ago, 7:50 PM',
    isScam: true,
    moduleId: 'mod-fake-kyc',
    spans: [
      { id: 's7-1', text: 'Dear Consumer, your ', isSuspicious: false },
      { id: 's7-2', text: 'electricity power will be disconnected tonight at 9:30 PM ', isSuspicious: true, reason: 'Classic late-evening disconnection panic tactic.' },
      { id: 's7-3', text: 'because your previous month bill was not updated. Call electricity officer 8439011209 immediately and ', isSuspicious: false },
      { id: 's7-4', text: 'install QuickSupport app to verify ₹10 payment.', isSuspicious: true, reason: 'Remote-access app installation lets attackers steal OTPs and drain bank apps.' },
    ],
    summaryExplanation:
      'Scam SMS: Fake electricity disconnection threat from a personal mobile number combined with a remote-access app (QuickSupport) trap.',
  },
  {
    id: 'sim-8',
    channel: 'UPI Prompt',
    senderLabel: 'UPI App Verification Notice',
    timestamp: '3 days ago, 4:10 PM',
    isScam: true,
    moduleId: 'mod-passwords-otp',
    spans: [
      { id: 's8-1', text: 'IndiaPost Alert: Your parcel is held at warehouse due to incomplete address. ', isSuspicious: false },
      { id: 's8-2', text: 'Update address within 12 hours at https://indiapost-track-in.click/pay ', isSuspicious: true, reason: 'Unofficial .click domain impersonating India Post (official is indiapost.gov.in).' },
      { id: 's8-3', text: 'and ', isSuspicious: false },
      { id: 's8-4', text: 'enter debit card number, CVV, and OTP for ₹15 redelivery fee.', isSuspicious: true, reason: 'Small-fee pretext designed to steal full card credentials and OTP.' },
    ],
    summaryExplanation:
      'Scam Courier Alert: Uses a fake .click domain impersonating India Post and a tiny ₹15 fee pretext to harvest card details and authorize a high-value debit via OTP.',
  },
];
