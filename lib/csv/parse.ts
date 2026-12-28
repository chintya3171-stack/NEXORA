import Papa from 'papaparse';
import { classifyMerchant, toHalalas, potentialDuplicateIds, type Transaction, type TxKind } from '@/lib/finance/engine';

const aliases = {
  date: ['date','transaction date','value date','posting date','date of transaction','التاريخ','تاريخ العملية','تاريخ القيد','تاريخ الحركة','تاريخ المعاملة'],
  debit: ['debit','withdrawal','withdrawals','مدين','المبلغ المدين','السحب','مدفوعات'],
  credit: ['credit','deposit','deposits','دائن','المبلغ الدائن','الإيداع','ايداع'],
  amount: ['amount','transaction amount','value','المبلغ','قيمة العملية','المبلغ (sar)','amount (sar)'],
  merchant: ['merchant','description','details','narration','transaction details','beneficiary','payee','الوصف','البيان','التفاصيل','الجهة','المتجر','اسم المتجر','اسم الجهة','المستفيد'],
  type: ['type','transaction type','نوع العملية','النوع','مدين/دائن','dr/cr'],
  balance: ['balance','running balance','الرصيد','الرصيد بعد العملية'],
} as const;
const normalize = (value: string) => value.toLowerCase().trim().replace(/[\u064B-\u065F\u0670]/g,'').replace(/[_\-]+/g,' ').replace(/\s+/g,' ');
function get(row: Record<string,string>, keys: readonly string[]) { const entry=Object.entries(row).find(([key])=>keys.includes(normalize(key))); return entry?.[1]?.trim() ?? ''; }
function digits(value: string) { return value.replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))); }
function parseMoney(value: string): number | null {
  let raw=digits(value).replace(/\u066B/g,'.').replace(/\u066C/g,',').replace(/[ ر.سSARر.س]/gi,'').replace(/\s/g,'').trim();
  if(!raw)return null; const negative=/^\(.*\)$/.test(raw)||raw.startsWith('-'); raw=raw.replace(/[()]/g,'').replace(/^[+-]/,'');
  const comma=raw.lastIndexOf(','), dot=raw.lastIndexOf('.');
  if(comma>=0&&dot>=0){if(comma>dot)raw=raw.replace(/\./g,'').replace(',', '.');else raw=raw.replace(/,/g,'');}
  else if(comma>=0){const decimals=raw.length-comma-1;raw=decimals===2?raw.replace(',', '.'):raw.replace(/,/g,'');}
  const n=Number(raw); if(!Number.isFinite(n))return null; return negative?-Math.abs(n):Math.abs(n);
}
function parseDate(value: string): string | null {
  const raw=digits(value).trim(); if(!raw)return null;
  const match=raw.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);
  if(match){const a=Number(match[1]),b=Number(match[2]),year=Number(match[3]);const day=a>12?a:b>12?b:a;const month=a>12?b:b>12?a:b;const d=new Date(Date.UTC(year,month-1,day));if(d.getUTCFullYear()!==year||d.getUTCMonth()!==month-1||d.getUTCDate()!==day)return null;return d.toISOString().slice(0,10);}
  const parsed=new Date(raw);return Number.isNaN(parsed.getTime())?null:parsed.toISOString().slice(0,10);
}
export function parseTransactionsCSV(text: string): Transaction[] {
  const parsed=Papa.parse<Record<string,string>>(text,{header:true,skipEmptyLines:'greedy',transformHeader:(h:string)=>normalize(h.replace(/^\uFEFF/,'')),dynamicTyping:false});
  if(parsed.errors.length)throw new Error(`تعذر قراءة الملف: ${parsed.errors[0].message}`);
  const rows:Transaction[]=parsed.data.map((row:Record<string,string>,i:number)=>{
    const date=parseDate(get(row,aliases.date));
    const merchant=get(row,aliases.merchant)||'عملية غير مسماة';
    const debit=parseMoney(get(row,aliases.debit)); const credit=parseMoney(get(row,aliases.credit)); const amount=parseMoney(get(row,aliases.amount));
    const type=normalize(get(row,aliases.type));
    let raw:number;
    if(debit!==null&&debit!==0)raw=debit;else if(credit!==null&&credit!==0)raw=credit;else if(amount!==null)raw=amount;else throw new Error(`مبلغ مفقود أو غير صالح في الصف ${i+2}`);
    if(!date)throw new Error(`تاريخ غير صالح في الصف ${i+2}`);
    const kind:TxKind=/refund|reversal|استرداد|مرتجع|عكس قيد/i.test(`${merchant} ${type}`)?'refund':/transfer|تحويل داخلي|حوالة بين حساباتي/i.test(`${merchant} ${type}`)?'transfer':/credit card payment|card payment|سداد بطاقة|سداد بطاق/i.test(`${merchant} ${type}`)?'card_payment':(credit!==null&&credit>0)||/credit|دائن|إيداع|ايداع|راتب|salary/.test(type)?'income':'expense';
    const amountHalalas=toHalalas(Math.abs(raw));
    return {id:`csv-${i}-${date}-${amountHalalas}`,date,merchant,amountHalalas,kind,category:classifyMerchant(merchant),included:true};
  });
  const duplicates=potentialDuplicateIds(rows);
  return rows.map(row=>({...row,duplicate:duplicates.has(row.id),included:true}));
}
