import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { ExtractedStatementTransactionDto } from '@nemo/shared';

const EXPENSE_KEYWORD_MAP: Array<[RegExp, string, boolean]> = [
  [/\b(rent|lease|apartments?|landlord|mortgage)\b/i, 'RENT', true],
  [/\b(trader joe|whole foods|walmart|kroger|aldi|safeway|costco|grocery|supermarket|market)\b/i, 'GROCERIES', false],
  [/\b(uber|lyft|metro|transit|shell|chevron|exxon|gas station|parking|airline|train)\b/i, 'TRANSPORTATION', false],
  [/\b(electric|water|gas bill|internet|comcast|verizon|at&t|t-mobile|utility|utilities|fiber)\b/i, 'UTILITIES', true],
  [/\b(netflix|spotify|hulu|disney\+|apple\.com\/bill|icloud|adobe|figma|chatgpt|openai|patreon|subscription)\b/i, 'SUBSCRIPTIONS', true],
  [/\b(starbucks|coffee|cafe|restaurant|chipotle|mcdonald|doordash|ubereats|grubhub|ramen|bistro|pizza|dining)\b/i, 'DINING', false],
  [/\b(pharmacy|cvs|walgreens|clinic|hospital|dental|medical|health|doctor)\b/i, 'HEALTHCARE', false],
  [/\b(amazon|target|uniqlo|apple store|nike|best buy|ikea|zara|mall|shopping)\b/i, 'SHOPPING', false],
  [/\b(cinema|movie|theater|concert|ticketmaster|steam|playstation|xbox|amc|entertainment)\b/i, 'ENTERTAINMENT', false],
  [/\b(loan|student loan|credit card payment|emi|repayment)\b/i, 'DEBT_REPAYMENT', true],
];

const INCOME_KEYWORD_MAP: Array<[RegExp, string]> = [
  [/\b(payroll|salary|direct deposit|ach credit|gusto|adp|paycheck|wages)\b/i, 'SALARY'],
  [/\b(freelance|upwork|fiverr|stripe payout|consulting|invoice payment)\b/i, 'FREELANCE'],
  [/\b(dividend|interest|yield|vanguard|fidelity|schwab)\b/i, 'INVESTMENTS'],
  [/\b(bonus|reimbursement|refund)\b/i, 'BONUS'],
];

const MONTH_MAP: Record<string, string> = {
  jan: '01',
  feb: '02',
  mar: '03',
  apr: '04',
  may: '05',
  jun: '06',
  jul: '07',
  aug: '08',
  sep: '09',
  oct: '10',
  nov: '11',
  dec: '12',
};

@Injectable()
export class StatementParserService {
  normalizeDate(rawDate: string): string | null {
    const cleaned = rawDate.trim();

    // YYYY-MM-DD
    const isoMatch = cleaned.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
    if (isoMatch) {
      const [, y, m, d] = isoMatch;
      return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
    }

    // MM/DD/YYYY or DD/MM/YYYY -> default MM/DD/YYYY when first part <= 12, else DD/MM/YYYY
    const slashMatch = cleaned.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/);
    if (slashMatch) {
      const first = Number(slashMatch[1]);
      const second = Number(slashMatch[2]);
      let year = slashMatch[3];
      if (year.length === 2) year = `20${year}`;
      const month = first > 12 ? second : first;
      const day = first > 12 ? first : second;
      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      }
    }

    // DD MMM YYYY or MMM DD, YYYY
    const textDateMatch = cleaned.match(/^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})$/);
    if (textDateMatch) {
      const day = textDateMatch[1].padStart(2, '0');
      const mon = MONTH_MAP[textDateMatch[2].toLowerCase()];
      const year = textDateMatch[3];
      if (mon) return `${year}-${mon}-${day}`;
    }

    const usTextMatch = cleaned.match(/^([A-Za-z]{3})\s+(\d{1,2}),?\s+(\d{4})$/);
    if (usTextMatch) {
      const mon = MONTH_MAP[usTextMatch[1].toLowerCase()];
      const day = usTextMatch[2].padStart(2, '0');
      const year = usTextMatch[3];
      if (mon) return `${year}-${mon}-${day}`;
    }

    return null;
  }

  categorizeTransaction(
    description: string,
    type: 'INCOME' | 'EXPENSE',
  ): { category: string; confidence: number } {
    if (type === 'INCOME') {
      for (const [pattern, category] of INCOME_KEYWORD_MAP) {
        if (pattern.test(description)) {
          return { category, confidence: 0.9 };
        }
      }
      return { category: 'OTHER', confidence: 0.6 };
    }

    for (const [pattern, category] of EXPENSE_KEYWORD_MAP) {
      if (pattern.test(description)) {
        return { category, confidence: 0.88 };
      }
    }
    return { category: 'OTHER', confidence: 0.55 };
  }

  parseText(rawText: string): ExtractedStatementTransactionDto[] {
    const lines = rawText
      .split(/\r?\n/)
      .map((l) => l.replace(/\s+/g, ' ').trim())
      .filter((l) => l.length >= 10);

    const results: ExtractedStatementTransactionDto[] = [];

    // Matches leading date + middle description + trailing amount (with optional DR/CR or +/-/())
    const lineRegex =
      /^(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{2,4}|\d{1,2}\s+[A-Za-z]{3}\s+\d{4}|[A-Za-z]{3}\s+\d{1,2},?\s+\d{4})\s+(.+?)\s+([+-]?\s*\$?\(?[\d,]+\.\d{2}\)?(?:\s*(?:CR|DR|CREDIT|DEBIT))?)$/i;

    for (const line of lines) {
      // Skip common header/summary lines
      if (/^(opening|closing|beginning|ending)\s+balance/i.test(line)) continue;
      if (/^total\s+(debits|credits|balance)/i.test(line)) continue;

      const match = line.match(lineRegex);
      if (!match) continue;

      const [, rawDate, rawDesc, rawAmtToken] = match;
      const isoDate = this.normalizeDate(rawDate);
      if (!isoDate) continue;

      const amtUpper = rawAmtToken.toUpperCase();
      const isExplicitCredit =
        /\b(CR|CREDIT)\b/.test(amtUpper) ||
        /^\+/.test(amtUpper) ||
        /\b(payroll|salary|direct deposit|ach credit|deposit|refund|dividend|payout)\b/i.test(
          rawDesc,
        );
      const isExplicitDebit =
        /\b(DR|DEBIT)\b/.test(amtUpper) ||
        /^-/.test(amtUpper) ||
        /\([\d,]+\.\d{2}\)/.test(amtUpper);

      const numericMatch = rawAmtToken.match(/[\d,]+\.\d{2}/);
      if (!numericMatch) continue;

      const amount = Number(numericMatch[0].replace(/,/g, ''));
      if (!Number.isFinite(amount) || amount <= 0) continue;

      const type: 'INCOME' | 'EXPENSE' =
        isExplicitCredit && !isExplicitDebit ? 'INCOME' : 'EXPENSE';

      // Strip control characters and untrusted instruction-like noise safely
      const description = rawDesc
        .replace(/\b(CR|DR|CREDIT|DEBIT)\b/gi, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 150);

      if (!description) continue;

      const { category, confidence } = this.categorizeTransaction(description, type);

      results.push({
        tempId: randomUUID(),
        date: isoDate,
        description,
        amount: Math.round(amount * 100) / 100,
        type,
        category,
        confidence,
        selected: true,
      });
    }

    return results;
  }
}
