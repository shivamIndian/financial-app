import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { ExtractedStatementTransactionDto } from '@nemo/shared';

const EXPENSE_KEYWORD_MAP: Array<[RegExp, string, boolean]> = [
  [/\b(rent|lease|apartments?|landlord|mortgage|nobroker)\b/i, 'RENT', true],
  [/\b(trader joe|whole foods|walmart|kroger|aldi|safeway|costco|grocery|supermarket|market|dmart|bigbasket|blinkit|zepto|instamart|more retail|reliance fresh|dairy|provi|foods)\b/i, 'GROCERIES', false],
  [/\b(uber|lyft|ola|rapido|metro|transit|irctc|rail|shell|chevron|exxon|indian oil|hpcl|bpcl|petrol|fuel|filling|gas station|parking|airline|indigo|air india|train|fastag)\b/i, 'TRANSPORTATION', false],
  [/\b(electric|water|gas bill|internet|comcast|verizon|at&t|t-mobile|jio|airtel|vodafone|bsnl|act fibernet|bescom|tata power|adani electricity|utility|utilities|fiber|broadband|recharge)\b/i, 'UTILITIES', true],
  [/\b(netflix|spotify|hulu|disney\+|hotstar|prime video|apple\.com\/bill|icloud|adobe|figma|chatgpt|openai|patreon|youtube premium|subscription|google ind)\b/i, 'SUBSCRIPTIONS', true],
  [/\b(starbucks|coffee|cafe|restaurant|chipotle|mcdonald|doordash|ubereats|grubhub|swiggy|zomato|ramen|bistro|pizza|dining|kfc|domino|chai|sandw|bho|hotel|dhaba)\b/i, 'DINING', false],
  [/\b(pharmacy|cvs|walgreens|apollo|pharmeasy|1mg|medplus|clinic|hospital|dental|medical|medi|health|doctor|diagnostic)\b/i, 'HEALTHCARE', false],
  [/\b(amazon|flipkart|myntra|ajio|nykaa|target|uniqlo|apple store|nike|best buy|ikea|zara|mall|shopping|croma|gift|kids|smart poin)\b/i, 'SHOPPING', false],
  [/\b(cinema|movie|theater|pvr|inox|bookmyshow|concert|ticketmaster|steam|playstation|xbox|amc|entertainment)\b/i, 'ENTERTAINMENT', false],
  [/\b(loan|student loan|credit card payment|billpay|cred|emi|repayment|bajaj finserv)\b/i, 'DEBT_REPAYMENT', true],
];

const INCOME_KEYWORD_MAP: Array<[RegExp, string]> = [
  [/\b(payroll|salary|direct deposit|ach credit|gusto|adp|paycheck|wages|sal\s|neft.*sal|imps.*sal)\b/i, 'SALARY'],
  [/\b(freelance|upwork|fiverr|stripe payout|razorpay|consulting|invoice payment)\b/i, 'FREELANCE'],
  [/\b(dividend|interest|yield|vanguard|fidelity|schwab|zerodha|groww|int\.pd)\b/i, 'INVESTMENTS'],
  [/\b(bonus|reimbursement|refund|cashback)\b/i, 'BONUS'],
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

const DATE_PATTERN =
  '(\\d{4}[-/.]\\d{1,2}[-/.]\\d{1,2}|\\d{1,2}[-/.]\\d{1,2}[-/.]\\d{2,4}|\\d{1,2}[-\\s][A-Za-z]{3}[-\\s]\\d{2,4}|[A-Za-z]{3}\\s+\\d{1,2},?\\s+\\d{4})';

const FOOTER_HEADER_IGNORE =
  /^(s\s*no\.?|transaction\s*date|cheque\s*number|transaction\s*remarks|withdrawal|deposit|balance|opening\s+balance|closing\s+balance|total\s+|never\s+share\s+your\s+otp|www\.|dial\s+your\s+bank|please\s+call\s+from|this\s+is\s+a\s+system\s+generated|legends\s+for\s+transactions|sincer|team\s+icici|statement\s+of\s+transactions|your\s+base\s+branch|--\s*\d+\s+of\s+\d+\s*--|\d{1,3})$/i;

@Injectable()
export class StatementParserService {
  normalizeDate(rawDate: string): string | null {
    const cleaned = rawDate.trim();

    // YYYY-MM-DD or YYYY.MM.DD
    const isoMatch = cleaned.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
    if (isoMatch) {
      const [, y, m, d] = isoMatch;
      return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
    }

    // DD.MM.YYYY, DD-MM-YYYY, DD/MM/YYYY, or MM/DD/YYYY
    const sepMatch = cleaned.match(/^(\d{1,2})([-/.])(\d{1,2})\2(\d{2,4})$/);
    if (sepMatch) {
      const first = Number(sepMatch[1]);
      const sep = sepMatch[2];
      const second = Number(sepMatch[3]);
      let year = sepMatch[4];
      if (year.length === 2) year = `20${year}`;

      // Dots (18.11.2026) and dashes (18-11-2026) default to DD/MM when ambiguous; slashes check >12
      const preferDayFirst = sep === '.' || sep === '-';
      let month: number;
      let day: number;
      if (first > 12) {
        day = first;
        month = second;
      } else if (second > 12) {
        month = first;
        day = second;
      } else if (preferDayFirst) {
        day = first;
        month = second;
      } else {
        month = first;
        day = second;
      }

      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      }
    }

    // DD MMM YYYY, DD-MMM-YYYY, or DD-MMM-YY (common in Indian bank PDFs)
    const textDateMatch = cleaned.match(/^(\d{1,2})[-\s]([A-Za-z]{3})[-\s](\d{2,4})$/);
    if (textDateMatch) {
      const day = textDateMatch[1].padStart(2, '0');
      const mon = MONTH_MAP[textDateMatch[2].toLowerCase()];
      const year = textDateMatch[3].length === 2 ? `20${textDateMatch[3]}` : textDateMatch[3];
      if (mon) return `${year}-${mon}-${day}`;
    }

    // MMM DD, YYYY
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

  private parseAmountNumber(token: string): number {
    const numMatch = token.match(/[\d,]+\.\d{2}/);
    if (!numMatch) return 0;
    const n = Number(numMatch[0].replace(/,/g, ''));
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
  }

  private combineMultiLineBlocks(rawLines: string[]): {
    blocks: Array<{ text: string; sectionHint: 'INCOME' | 'EXPENSE' | null }>;
    openingBalance: number | null;
  } {
    const startRegex = new RegExp(`^(?:\\d{1,4}[.)]?\\s+)?${DATE_PATTERN}(?:\\s+|$)`, 'i');
    const trailingAmountRegex = /[\d,]+\.\d{2}\)?(?:\s*(?:CR|DR|CREDIT|DEBIT))?$/i;

    const blocks: Array<{ text: string; sectionHint: 'INCOME' | 'EXPENSE' | null }> = [];
    let current = '';
    let currentHint: 'INCOME' | 'EXPENSE' | null = null;
    let sectionHint: 'INCOME' | 'EXPENSE' | null = null;
    let openingBalance: number | null = null;

    for (const raw of rawLines) {
      const line = raw.replace(/\s+/g, ' ').trim();
      if (!line) continue;

      if (/^(opening|beginning|previous|brought)\s+(balance|forward)\b/i.test(line)) {
        const balMatch = line.match(/([\d,]+\.\d{2})/);
        if (balMatch && openingBalance === null) {
          openingBalance = this.parseAmountNumber(balMatch[1]);
        }
        continue;
      }

      if (/^(closing|ending|carried)\s+(balance|forward)\b/i.test(line)) {
        continue;
      }

      if (FOOTER_HEADER_IGNORE.test(line)) continue;

      // Exact section headers (e.g. Chase, Bank of America, Credit Card statements — ignore table column labels like "Deposit Amount (INR)")
      if (/^(deposits?|deposits?\s+and\s+(other\s+)?credits?|credits?\s+and\s+deposits?|payments?\s+and\s+credits?)$/i.test(line)) {
        sectionHint = 'INCOME';
        continue;
      }
      if (/^(withdrawals?|withdrawals?\s+and\s+(other\s+)?debits?|atm\s*&?\s*debit(\s+card)?(\s+withdrawals?)?|electronic\s+withdrawals?|purchases?\s*&?\s*adjustments?|debits?\s+and\s+withdrawals?)$/i.test(line)) {
        sectionHint = 'EXPENSE';
        continue;
      }

      if (startRegex.test(line)) {
        if (current) blocks.push({ text: current, sectionHint: currentHint });
        current = line;
        currentHint = sectionHint;
        if (trailingAmountRegex.test(line) && line.length >= 16) {
          blocks.push({ text: current, sectionHint: currentHint });
          current = '';
        }
      } else if (current) {
        current = `${current} ${line}`;
        if (trailingAmountRegex.test(line)) {
          blocks.push({ text: current, sectionHint: currentHint });
          current = '';
        }
      }
    }

    if (current) blocks.push({ text: current, sectionHint: currentHint });
    return { blocks, openingBalance };
  }

  parseText(rawText: string): ExtractedStatementTransactionDto[] {
    const rawLines = rawText.split(/\r?\n/);
    const { blocks, openingBalance } = this.combineMultiLineBlocks(rawLines);

    const leadDateRegex = new RegExp(
      `^(?:\\d{1,4}[.)]?\\s+)?${DATE_PATTERN}(?:\\s+${DATE_PATTERN})?\\s+(.+)$`,
      'i',
    );

    const amountTokenRegex =
      /([+-]?\s*(?:INR|USD|EUR|GBP|Rs\.?|\$)?\s*\(?[\d,]+\.\d{2}\)?(?:\s*(?:CR|DR|CREDIT|DEBIT))?)/gi;

    interface IntermediateRow {
      date: string;
      description: string;
      amount: number;
      runningBalance: number | null;
      inferredType: 'INCOME' | 'EXPENSE' | null;
    }

    const intermediate: IntermediateRow[] = [];

    for (const block of blocks) {
      const line = block.text;
      if (line.length < 10) continue;
      if (/^total\s+(debits|credits|balance|withdrawal|deposit)/i.test(line)) continue;

      const leadMatch = line.match(leadDateRegex);
      if (!leadMatch) continue;

      const rawDate = leadMatch[1];
      const remainder = leadMatch[3];
      const isoDate = this.normalizeDate(rawDate);
      if (!isoDate || !remainder) continue;

      const amountMatches = [...remainder.matchAll(amountTokenRegex)];
      if (amountMatches.length === 0) continue;

      let chosenToken = amountMatches[amountMatches.length - 1][0];
      let chosenIndex = amountMatches[amountMatches.length - 1].index ?? remainder.length;
      let runningBalance: number | null = null;
      let inferredType: 'INCOME' | 'EXPENSE' | null = null;

      if (amountMatches.length >= 3) {
        const tail3 = amountMatches.slice(-3);
        const wAmt = this.parseAmountNumber(tail3[0][0]);
        const dAmt = this.parseAmountNumber(tail3[1][0]);
        const balAmt = this.parseAmountNumber(tail3[2][0]);
        if (wAmt > 0 && dAmt === 0) {
          chosenToken = tail3[0][0];
          chosenIndex = tail3[0].index ?? chosenIndex;
          runningBalance = balAmt;
          inferredType = 'EXPENSE';
        } else if (dAmt > 0 && wAmt === 0) {
          chosenToken = tail3[1][0];
          chosenIndex = tail3[1].index ?? chosenIndex;
          runningBalance = balAmt;
          inferredType = 'INCOME';
        } else {
          chosenToken = tail3[1][0];
          chosenIndex = tail3[1].index ?? chosenIndex;
          runningBalance = balAmt;
        }
      } else if (amountMatches.length === 2) {
        const firstTail = amountMatches[0];
        const secondTail = amountMatches[1];
        const firstEnd = (firstTail.index ?? 0) + firstTail[0].length;
        const secondStart = secondTail.index ?? 0;
        if (secondStart - firstEnd <= 20) {
          chosenToken = firstTail[0];
          chosenIndex = firstTail.index ?? chosenIndex;
          runningBalance = this.parseAmountNumber(secondTail[0]);
        }
      }

      const amount = this.parseAmountNumber(chosenToken);
      if (!Number.isFinite(amount) || amount <= 0) continue;

      const rawDesc = remainder.slice(0, chosenIndex);
      const amtUpper = chosenToken.toUpperCase();
      const descUpper = rawDesc.toUpperCase();

      const isExplicitCredit =
        inferredType === 'INCOME' ||
        /\b(CR|CREDIT)\b/.test(amtUpper) ||
        /^\+/.test(amtUpper.trim()) ||
        /\b(CR|CREDIT|BY\s+TRANSFER|DEPOSIT|PAYROLL|SALARY|DIRECT DEPOSIT|ACH CREDIT|REFUND|DIVIDEND|PAYOUT|CASHBACK)\b/i.test(
          descUpper,
        );

      const isExplicitDebit =
        inferredType === 'EXPENSE' ||
        /\b(DR|DEBIT)\b/.test(amtUpper) ||
        /^-/.test(amtUpper.trim()) ||
        /\([\d,]+\.\d{2}\)/.test(amtUpper);

      const resolvedExplicitType: 'INCOME' | 'EXPENSE' | null =
        inferredType ??
        (isExplicitCredit && !isExplicitDebit
          ? 'INCOME'
          : isExplicitDebit && !isExplicitCredit
            ? 'EXPENSE'
            : block.sectionHint);

      const description = rawDesc
        .replace(/\b(CR|DR|CREDIT|DEBIT)\b/gi, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 150);

      if (!description || description.length < 2) continue;

      intermediate.push({
        date: isoDate,
        description,
        amount,
        runningBalance,
        inferredType: resolvedExplicitType,
      });
    }

    // Refine INCOME vs EXPENSE using Running Balance delta (including Opening Balance for Row 0)
    return intermediate.map((row, idx) => {
      let type: 'INCOME' | 'EXPENSE' = row.inferredType ?? 'EXPENSE';

      const prevBal = idx > 0 ? intermediate[idx - 1].runningBalance : openingBalance;
      if (row.runningBalance !== null && prevBal !== null) {
        if (Math.abs(prevBal + row.amount - row.runningBalance) <= 0.1) {
          type = 'INCOME';
        } else if (Math.abs(prevBal - row.amount - row.runningBalance) <= 0.1) {
          type = 'EXPENSE';
        }
      }

      const { category, confidence } = this.categorizeTransaction(row.description, type);

      return {
        tempId: randomUUID(),
        date: row.date,
        description: row.description,
        amount: row.amount,
        type,
        category,
        confidence,
        selected: true,
      };
    });
  }
}
