import { ReportCategory } from '../rules/types';
import { LEARNING_MODULES, LearningModule } from '../../content/modules';

export const REPORT_CATEGORIES: ReportCategory[] = [
  'UPI Fraud',
  'Banking Scam',
  'Phishing',
  'Fake Job/Lottery',
  'Social Media Scam',
  'Other',
];

export const CATEGORY_TO_MODULE_ID: Record<ReportCategory, string> = {
  Phishing: 'mod-phishing-links',
  'UPI Fraud': 'mod-upi-scams',
  'Banking Scam': 'mod-fake-kyc',
  'Fake Job/Lottery': 'mod-social-engineering',
  'Social Media Scam': 'mod-social-engineering',
  Other: 'mod-passwords-otp',
};

export function getModuleForCategory(category: ReportCategory): LearningModule {
  const moduleId = CATEGORY_TO_MODULE_ID[category] ?? 'mod-phishing-links';
  return (
    LEARNING_MODULES.find((m) => m.id === moduleId) ?? LEARNING_MODULES[0]
  );
}

export function getModuleById(moduleId: string): LearningModule {
  return (
    LEARNING_MODULES.find((m) => m.id === moduleId) ?? LEARNING_MODULES[0]
  );
}
