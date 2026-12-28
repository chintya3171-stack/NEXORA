import { describe,it,expect } from 'vitest';
import { parseTransactionsCSV } from '../lib/csv/parse';

describe('CSV statement parser',()=>{
  it('reads English debit/credit bank exports',()=>{
    const rows=parseTransactionsCSV('Date,Description,Debit,Credit,Balance\n2026-12-01,STARBUCKS,25.50,,1000\n2026-12-02,Salary,,5000,6000');
    expect(rows[0].kind).toBe('expense'); expect(rows[0].amountHalalas).toBe(2550); expect(rows[1].kind).toBe('income');
  });
  it('reads Arabic columns and Arabic-Indic digits',()=>{
    const rows=parseTransactionsCSV('التاريخ,البيان,مدين,دائن\n٢٧/١٢/٢٠٢٦,مطعم,٣٥٫٥٠,\n٢٨/١٢/٢٠٢٦,راتب,,٤٠٠٠');
    expect(rows[0].date).toBe('2026-12-27'); expect(rows[0].amountHalalas).toBe(3550); expect(rows[1].kind).toBe('income');
  });
  it('parses European decimal and thousands separators',()=>{
    const rows=parseTransactionsCSV('Date,Merchant,Amount\n2026-12-01,SHOP,"1.234,56"');
    expect(rows[0].amountHalalas).toBe(123456);
  });
  it('marks repeated expenses as duplicates',()=>{
    const rows=parseTransactionsCSV('Date,Merchant,Amount\n2026-12-01,STORE,10.00\n2026-12-01,STORE,10.00');
    expect(rows[1].duplicate).toBe(true); expect(rows[1].included).toBe(true);
  });
  it('rejects missing dates and malformed amounts',()=>{
    expect(()=>parseTransactionsCSV('Date,Description,Amount\n,SHOP,10')).toThrow('تاريخ غير صالح');
    expect(()=>parseTransactionsCSV('Date,Description,Amount\n2026-12-01,SHOP,abc')).toThrow('مبلغ مفقود أو غير صالح');
  });
  it('recognizes refunds and transfers',()=>{
    const rows=parseTransactionsCSV('Date,Description,Amount\n2026-12-01,Refund STORE,10\n2026-12-02,Internal Transfer,20');
    expect(rows[0].kind).toBe('refund'); expect(rows[1].kind).toBe('transfer');
  });
});
