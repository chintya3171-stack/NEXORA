export type Category = 'التوصيل والمطاعم'|'الاشتراكات'|'التسوق'|'الوقود والمواصلات'|'الفواتير'|'الترفيه'|'الصحة'|'أخرى';
export type TxKind = 'expense'|'income'|'refund'|'transfer'|'card_payment';
export interface Transaction { id:string; date:string; merchant:string; amountHalalas:number; kind:TxKind; category:Category|string; duplicate?:boolean; included?:boolean; }
export interface BudgetInput { incomeHalalas:number; fixedHalalas:number; savingsHalalas:number; spentHalalas:number; daysRemaining:number; }
export interface BudgetResult { availableHalalas:number; remainingHalalas:number; dailyLimitHalalas:number|null; deficit:boolean; expired:boolean; }
export const CATEGORIES: Category[] = ['التوصيل والمطاعم','الاشتراكات','التسوق','الوقود والمواصلات','الفواتير','الترفيه','الصحة','أخرى'];
export function toHalalas(value:number|string):number { const n=typeof value==='string'?Number(value.replace(/,/g,'')):value; if(!Number.isFinite(n)) throw new Error('المبلغ غير صالح'); return Math.round(n*100); }
export function formatSAR(halalas:number):string { return new Intl.NumberFormat('ar-SA',{style:'currency',currency:'SAR',maximumFractionDigits:2}).format(halalas/100); }
export function calculateBudget(input:BudgetInput):BudgetResult {
  for (const [key,value] of Object.entries(input)) if(!Number.isFinite(value)) throw new Error(`قيمة غير صالحة: ${key}`);
  if(input.incomeHalalas<0||input.fixedHalalas<0||input.savingsHalalas<0||input.spentHalalas<0) throw new Error('لا تقبل المبالغ السالبة في الميزانية');
  if(!Number.isInteger(input.daysRemaining)||input.daysRemaining<0) throw new Error('عدد الأيام المتبقية يجب أن يكون صفراً أو عدداً صحيحاً موجباً');
  const availableHalalas=input.incomeHalalas-input.fixedHalalas-input.savingsHalalas;
  const remainingHalalas=availableHalalas-input.spentHalalas;
  const expired=input.daysRemaining===0;
  return {availableHalalas,remainingHalalas,dailyLimitHalalas:expired||remainingHalalas<0?null:Math.floor(remainingHalalas/input.daysRemaining),deficit:remainingHalalas<0,expired};
}
export function eligibleSpending(transactions:Transaction[]):number {
  return transactions.filter(t=>t.included!==false&&!t.duplicate&&t.kind==='expense'&&Number.isInteger(t.amountHalalas)&&t.amountHalalas>0).reduce((sum,t)=>sum+t.amountHalalas,0)
    - transactions.filter(t=>t.included!==false&&!t.duplicate&&t.kind==='refund'&&Number.isInteger(t.amountHalalas)&&t.amountHalalas>0).reduce((sum,t)=>sum+t.amountHalalas,0);
}
export function remainingDays(endDate:Date, now=new Date()):number {
  const end=Date.UTC(endDate.getFullYear(),endDate.getMonth(),endDate.getDate());
  const today=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate());
  if(Number.isNaN(end)||Number.isNaN(today)) throw new Error('تاريخ غير صالح');
  return Math.max(0,Math.floor((end-today)/86400000)+1); // يشمل اليوم الحالي
}
export function classifyMerchant(name:string):Category {
  const n=name.toLowerCase();
  if(/uber|careem|jahez|hunger|toyou|هنقر|جاهز|توصيل|مطعم|mcdonald|starbucks|كافيه/.test(n)) return 'التوصيل والمطاعم';
  if(/netflix|spotify|icloud|subscription|اشتراك|شاهد|انغامي/.test(n)) return 'الاشتراكات';
  if(/amazon|noon|shein|تمارا|تابي|تسوق|جرير/.test(n)) return 'التسوق';
  if(/fuel|petrol|gas|بنزين|محطة|وقود|نقل/.test(n)) return 'الوقود والمواصلات';
  if(/electric|water|stc|mobily|zain|فاتورة|كهرباء|مياه/.test(n)) return 'الفواتير';
  if(/cinema|game|steam|ترفيه|سينما/.test(n)) return 'الترفيه';
  if(/pharmacy|hospital|clinic|صيدلية|مستشفى|عيادة/.test(n)) return 'الصحة';
  return 'أخرى';
}
export function detectPotentialSubscriptions(items:Transaction[]) {
  const expenses=items.filter(t=>t.kind==='expense'&&t.included!==false&&!t.duplicate);
  const groups=new Map<string,Transaction[]>();
  for(const tx of expenses){const key=tx.merchant.trim().toLowerCase();groups.set(key,[...(groups.get(key)||[]),tx]);}
  return [...groups.entries()].flatMap(([merchant,rows])=>{
    if(rows.length<2)return [];
    const sorted=[...rows].sort((a,b)=>a.date.localeCompare(b.date));
    const amounts=sorted.map(x=>x.amountHalalas); const avg=amounts.reduce((a,b)=>a+b,0)/amounts.length;
    const similar=amounts.every(x=>Math.abs(x-avg)<=Math.max(100,avg*.05));
    const gaps=sorted.slice(1).map((x,i)=>(Date.parse(x.date)-Date.parse(sorted[i].date))/86400000);
    const recurring=gaps.some(g=>g>=25&&g<=35)||gaps.some(g=>g>=350&&g<=380);
    return similar&&recurring?[{merchant:sorted[0].merchant,amountHalalas:Math.round(avg),count:rows.length,totalHalalas:amounts.reduce((a,b)=>a+b,0),lastDate:sorted.at(-1)!.date,confirmed:false}]:[];
  });
}

export function potentialDuplicateIds(items:Transaction[]):Set<string> {
  const seen=new Map<string,string>(); const duplicates=new Set<string>();
  for(const tx of items){
    if(tx.kind!=='expense'||tx.included===false) continue;
    const key=[tx.date,tx.merchant.trim().toLowerCase(),tx.amountHalalas].join('|');
    if(seen.has(key)) duplicates.add(tx.id); else seen.set(key,tx.id);
  }
  return duplicates;
}
