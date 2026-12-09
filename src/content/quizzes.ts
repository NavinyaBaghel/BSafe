export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface ModuleQuiz {
  moduleId: string;
  title: string;
  passPercent: number;
  questions: QuizQuestion[];
}

export const MODULE_QUIZZES: ModuleQuiz[] = [
  {
    moduleId: 'mod-phishing-links',
    title: 'Spotting Phishing Links Quiz',
    passPercent: 60,
    questions: [
      {
        id: 'q-pl-1',
        question: 'In the URL "https://onlinesbi.secure-login.kyc-update.xyz/home", which part is the actual domain that owns the site?',
        options: [
          'onlinesbi.com',
          'kyc-update.xyz',
          'secure-login.onlinesbi',
          'onlinesbi.secure-login',
        ],
        correctIndex: 1,
        explanation:
          'The true domain is always the final two labels before the first single slash ("kyc-update.xyz"). Everything before it is just a subdomain controlled by the attacker.',
      },
      {
        id: 'q-pl-2',
        question: 'What does the browser actually do if you click "https://hdfcbank.com@verify-now.top/login"?',
        options: [
          'It opens hdfcbank.com and emails verify-now.top',
          'It blocks the URL automatically in all browsers',
          'It treats "hdfcbank.com" as user info before "@" and loads verify-now.top',
          'It verifies both domains using HTTPS',
        ],
        correctIndex: 2,
        explanation:
          'In URL syntax, text before "@" is treated as username credentials while the real host comes after "@", making this a classic redirect disguise.',
      },
      {
        id: 'q-pl-3',
        question: 'A link starts with "https://" and shows a padlock icon. What does that guarantee?',
        options: [
          'The website is verified by RBI and trustworthy',
          'Only that traffic between your browser and that server is encrypted',
          'The site cannot steal passwords or OTPs',
          'The domain has existed for more than 5 years',
        ],
        correctIndex: 1,
        explanation:
          'HTTPS encrypts the connection, but scammers obtain free SSL certificates for fake phishing sites every day. Always inspect the actual domain name.',
      },
      {
        id: 'q-pl-4',
        question: 'Why is a domain starting with "xn--" (punycode) a warning sign in a banking link?',
        options: [
          'It indicates a slow mobile network',
          'It is an official Indian government prefix',
          'It encodes non-ASCII characters often used to spoof trusted brand spellings',
          'It means the page is an archived PDF',
        ],
        correctIndex: 2,
        explanation:
          'Punycode encodes internationalized domain names, which attackers abuse in homograph attacks using lookalike Cyrillic or Greek letters.',
      },
      {
        id: 'q-pl-5',
        question: 'You get an SMS from a courier saying your address is incomplete with a "bit.ly/parcel-in" link. What is the best action?',
        options: [
          'Click the link and pay the ₹5 redelivery fee',
          'Forward the link to friends to see if it opens',
          'Ignore the link and track your order directly inside the shopping app or official courier website',
          'Reply with your full home address and PIN code',
        ],
        correctIndex: 2,
        explanation:
          'URL shorteners hide fake courier sites designed to harvest card details under the pretext of tiny ₹5–₹25 redelivery fees. Always check orders directly in the official app.',
      },
    ],
  },
  {
    moduleId: 'mod-upi-scams',
    title: 'UPI & Payment Scams Quiz',
    passPercent: 60,
    questions: [
      {
        id: 'q-upi-1',
        question: 'When do you need to enter your UPI PIN during a legitimate transaction?',
        options: [
          'When receiving a cashback or refund',
          'When accepting money from an OLX buyer',
          'ONLY when sending/debiting money or checking your own balance inside your app',
          'Whenever someone sends you a QR code on WhatsApp',
        ],
        correctIndex: 2,
        explanation:
          'Receiving money over UPI never requires entering a PIN or scanning a QR code. Entering a PIN authorizes money leaving your account.',
      },
      {
        id: 'q-upi-2',
        question: 'A buyer on a classifieds site sends a QR code saying "Scan this and enter PIN to receive ₹10,000 advance." What happens if you do?',
        options: [
          '₹10,000 is credited to your bank immediately',
          '₹10,000 is debited from your bank account to the scammer',
          'UPI holds the funds in escrow until delivery',
          'Your bank requests a KYC video call first',
        ],
        correctIndex: 1,
        explanation:
          'Scanning a merchant/payment QR and entering your UPI PIN always sends money out of your account—it can never credit money into it.',
      },
      {
        id: 'q-upi-3',
        question: 'A customer shows you a screenshot of a completed UPI payment and you receive an SMS from a 10-digit number saying "Rs 2,000 credited." What should you do?',
        options: [
          'Hand over the item immediately because an SMS arrived',
          'Check your actual bank or UPI app transaction history and balance directly',
          'Ask them to send the screenshot on WhatsApp too',
          'Share your UPI ID again so it refreshes',
        ],
        correctIndex: 1,
        explanation:
          'Fake payment screenshots and spoofed SMS texts from personal numbers are trivial to fake. Always confirm credit inside your official bank or UPI app.',
      },
      {
        id: 'q-upi-4',
        question: 'Where should you find customer support if a UPI payment fails and money was deducted?',
        options: [
          'The first phone number that appears in a quick web search',
          'A helpline number posted in social media comments',
          'The Help / Dispute section inside the official UPI app or your bank app',
          'A random agent who calls you after you tweet your issue',
        ],
        correctIndex: 2,
        explanation:
          'Fraudsters plant fake helpline numbers in search listings and social media replies. Always raise disputes inside your official UPI or banking app.',
      },
      {
        id: 'q-upi-5',
        question: 'If you lose money to UPI fraud in India, what is the national helpline number and official reporting portal?',
        options: [
          'Call 100 and email your ISP',
          'Call 1930 and file a complaint at cybercrime.gov.in',
          'Call 1800-000-000 and wait 14 days',
          'Delete your UPI app and reinstall it',
        ],
        correctIndex: 1,
        explanation:
          'Calling 1930 immediately and reporting on cybercrime.gov.in with transaction UTR details gives authorities the best chance to freeze stolen funds across bank rails.',
      },
    ],
  },
  {
    moduleId: 'mod-fake-kyc',
    title: 'Fake KYC & Bank Calls/SMS Quiz',
    passPercent: 60,
    questions: [
      {
        id: 'q-kyc-1',
        question: 'A caller claiming to be from your bank asks you to install "AnyDesk" or "QuickSupport" to complete KYC verification. What should you do?',
        options: [
          'Install it only for 5 minutes while they verify',
          'Install it if they know the last 4 digits of your phone number',
          'Refuse immediately and hang up—banks never ask for remote screen-sharing apps',
          'Share the 9-digit AnyDesk code but hide your PIN',
        ],
        correctIndex: 2,
        explanation:
          'Screen-sharing apps let fraudsters see your OTP notifications and control your banking session. Legitimate banks never request remote access.',
      },
      {
        id: 'q-kyc-2',
        question: 'You receive an email from "hdfc.kyc.department@gmail.com" warning your PAN KYC expires tonight. What is the clearest giveaway?',
        options: [
          'The email uses formal English',
          'A major bank would never send official KYC notices from a free @gmail.com address',
          'It mentions PAN card',
          'It arrived on a weekday',
        ],
        correctIndex: 1,
        explanation:
          'Official bank emails come from verified corporate domains (such as @hdfcbank.com), never from free public email providers like Gmail or Yahoo.',
      },
      {
        id: 'q-kyc-3',
        question: 'An SMS from "+91 98110XXXXX" says your electricity will be disconnected at 9:30 PM tonight because last month’s bill was not updated. How should you verify?',
        options: [
          'Call the mobile number listed in the SMS immediately',
          'Pay ₹10 through the link in the SMS to test the connection',
          'Check your bill status in your official utility app or consumer portal directly',
          'Send a photo of your electricity meter on WhatsApp',
        ],
        correctIndex: 2,
        explanation:
          'Utility providers never threaten same-night disconnection from a personal 10-digit mobile number. Check your official electricity board app or website.',
      },
      {
        id: 'q-kyc-4',
        question: 'Someone sends a file named "Bank_KYC_Update.apk" on WhatsApp. Why is opening it dangerous?',
        options: [
          'APK files only work on laptops',
          'Malicious Android APK files can silently read your SMS OTPs and steal banking logins',
          'It will only change your wallpaper',
          'WhatsApp automatically scans and approves all banking APKs',
        ],
        correctIndex: 1,
        explanation:
          'Sideloaded APK files bypass app-store checks and frequently contain SMS-stealing spyware targeting Indian banking apps.',
      },
      {
        id: 'q-kyc-5',
        question: 'What is the most reliable way to verify an urgent phone call claiming to be from your bank?',
        options: [
          'Trust the caller ID name shown on your phone screen',
          'Ask the caller to repeat your name and city',
          'Hang up and call the official customer care number printed on the back of your bank card',
          'Stay on the line while they transfer you to a "senior manager"',
        ],
        correctIndex: 2,
        explanation:
          'Caller ID can be spoofed, and personal details like your name or city are often leaked. Hanging up and dialing the official number on your card puts you back in control.',
      },
    ],
  },
  {
    moduleId: 'mod-social-engineering',
    title: 'Social Engineering & Urgency Tricks Quiz',
    passPercent: 60,
    questions: [
      {
        id: 'q-se-1',
        question: 'Someone on a video call wearing a police uniform tells you that you are under "digital arrest" over a seized courier parcel and must transfer money for RBI verification. What is true?',
        options: [
          'You must comply immediately to avoid jail',
          'Indian law enforcement never conducts "digital arrests" or asks citizens to transfer money for verification—this is a scam',
          'You should stay on the video call for 24 hours until cleared',
          'Only pay half the requested verification deposit',
        ],
        correctIndex: 1,
        explanation:
          '"Digital arrest" does not exist under Indian law. Real police and investigative agencies never interrogate via WhatsApp/Skype video or demand money transfers.',
      },
      {
        id: 'q-se-2',
        question: 'A WhatsApp message offers ₹5,000/day for liking YouTube videos and pays you ₹150 on your first task. What usually happens next?',
        options: [
          'You receive a permanent job offer letter',
          'They ask you to deposit money into "prepaid VIP tasks" and trap larger sums',
          'YouTube sends an official partner badge',
          'Nothing—it is a standard marketing internship',
        ],
        correctIndex: 1,
        explanation:
          'Task scams intentionally pay a tiny initial sum (₹150–₹500) to build trust before luring victims into losing lakhs in fake prepaid crypto/merchant tasks.',
      },
      {
        id: 'q-se-3',
        question: 'Why do scam messages insist on "within 2 hours", "final notice", or "do not tell anyone"?',
        options: [
          'Because bank servers automatically delete accounts every 2 hours',
          'To induce panic and isolate you so you act before verifying with official sources or family',
          'It is required by telecom regulations',
          'To save SMS character length',
        ],
        correctIndex: 1,
        explanation:
          'Time pressure and secrecy are deliberate psychological levers designed to override critical thinking.',
      },
      {
        id: 'q-se-4',
        question: 'You get a WhatsApp message from an unknown number using your uncle’s photo asking for an urgent ₹25,000 UPI transfer for a hospital bill. What should you do first?',
        options: [
          'Transfer immediately because it is an emergency',
          'Voice-call your uncle on his original saved phone number to confirm',
          'Ask the unknown number to send a selfie',
          'Send ₹5,000 first to test the account',
        ],
        correctIndex: 1,
        explanation:
          'Profile photos are easy to copy onto a new number. Always verify through a direct voice call on the person’s known saved number.',
      },
      {
        id: 'q-se-5',
        question: 'An email announces you won ₹25,00,000 in a lucky draw you never entered, and asks for ₹4,999 in "processing tax" to release the prize. What is this?',
        options: [
          'A standard income tax TDS rule',
          'An advance-fee lottery scam—legitimate prizes never require upfront transfer fees',
          'A genuine promotional giveaway',
          'A bank cashback scheme',
        ],
        correctIndex: 1,
        explanation:
          'You cannot win a lottery you never entered, and real prize payouts deduct applicable taxes from the winnings—never via upfront UPI/bank transfers.',
      },
    ],
  },
  {
    moduleId: 'mod-passwords-otp',
    title: 'Safe Password & OTP Habits Quiz',
    passPercent: 60,
    questions: [
      {
        id: 'q-po-1',
        question: 'A caller says ₹18,000 was wrongly charged to your credit card and asks for the 6-digit OTP just sent to your phone "so they can cancel the transaction." What is really happening?',
        options: [
          'The OTP reverses the pending charge',
          'The OTP authorizes the scammer’s fraudulent purchase or login right now',
          'Credit card cancellations always require sharing OTP over voice',
          'The bank automatically refunds twice the amount',
        ],
        correctIndex: 1,
        explanation:
          'OTPs authorize actions—they are never needed by a bank agent to cancel or refund a payment. Always read the full text of every OTP SMS.',
      },
      {
        id: 'q-po-2',
        question: 'Which password habit provides the strongest protection against account takeovers?',
        options: [
          'Using your birthdate + bank name across all websites so you never forget',
          'Changing only the final number (e.g., Pass123 to Pass124) each year',
          'Using a unique 14+ character passphrase for each critical account, stored in a trusted password manager',
          'Writing all passwords in a WhatsApp chat with yourself',
        ],
        correctIndex: 2,
        explanation:
          'Unique long passphrases stop credential stuffing—so a breach on one minor website never compromises your email or bank.',
      },
      {
        id: 'q-po-3',
        question: 'A "delivery agent" asks you to dial *21*9876543210# on your phone so your parcel PIN can be verified. What does that code actually do?',
        options: [
          'Confirms your delivery slot with the warehouse',
          'Enables unconditional call forwarding of your incoming calls and voice OTPs to the scammer',
          'Checks your SIM 5G signal strength',
          'Blocks spam calls automatically',
        ],
        correctIndex: 1,
        explanation:
          '*21*<number># forwards all incoming calls to the specified number, allowing attackers to intercept voice OTPs and WhatsApp verification calls.',
      },
      {
        id: 'q-po-4',
        question: 'How does enabling Two-Step Verification (6-digit PIN) in WhatsApp protect you?',
        options: [
          'It hides your blue ticks',
          'Even if someone tricks you into revealing your SMS registration code, they cannot register your number without your separate PIN',
          'It automatically blocks all unknown callers',
          'It backs up chats to SMS',
        ],
        correctIndex: 1,
        explanation:
          'WhatsApp Two-Step Verification adds an independent 6-digit PIN required whenever your phone number is registered on a new device.',
      },
      {
        id: 'q-po-5',
        question: 'Which card setting inside your banking app reduces potential damage if card details are ever compromised?',
        options: [
          'Enabling maximum international and contactless limits at all times',
          'Lowering daily domestic transaction limits and keeping international/unused channels toggled off until needed',
          'Disabling SMS and email transaction alerts',
          'Saving your CVV in your phone notes',
        ],
        correctIndex: 1,
        explanation:
          'Limiting daily spend caps and keeping unused channels (like international online spends) disabled dramatically reduces exposure if a card is skimmed or phished.',
      },
    ],
  },
];
