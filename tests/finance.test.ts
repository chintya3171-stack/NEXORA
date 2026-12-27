import {describe,it,expect} from 'vitest';
import {calculateBudget,eligibleSpending,toHalalas,remainingDays,type Transaction} from '../lib/finance/engine';
describe('NEXORA finance engine',()=>{
 it('matches the required 100 SAR daily example',()=>{const r=calculateBudget({incomeHalalas:600000,fixedHalalas:200000,savingsHalalas:100000,spentHalalas:150000,daysRemaining:15});expect(r.availableHalalas).toBe(300000);expect(r.remainingHalalas).toBe(150000);expect(r.dailyLimitHalalas).toBe(10000);});
 it('does not show a positive daily limit for a deficit',()=>{const r=calculateBudget({incomeHalalas:10000,fixedHalalas:10000,savingsHalalas:0,spentHalalas:1,daysRemaining:4});expect(r.deficit).toBe(true);expect(r.dailyLimitHalalas).toBeNull();});
 it('does not divide by zero after period end',()=>{const r=calculateBudget({incomeHalalas:10000,fixedHalalas:0,savingsHalalas:0,spentHalalas:0,daysRemaining:0});expect(r.expired).toBe(true);expect(r.dailyLimitHalalas).toBeNull();});
 it('uses integer halalas',()=>expect(toHalalas('10.25')).toBe(1025));
 it('subtracts refunds and excludes transfers and card payments',()=>{const tx:Transaction[]=[{id:'1',date:'2026-01-01',merchant:'A',amountHalalas:1000,kind:'expense',category:'أخرى'},{id:'2',date:'2026-01-02',merchant:'Refund',amountHalalas:200,kind:'refund',category:'أخرى'},{id:'3',date:'2026-01-03',merchant:'Transfer',amountHalalas:500,kind:'transfer',category:'أخرى'},{id:'4',date:'2026-01-04',merchant:'Card',amountHalalas:500,kind:'card_payment',category:'أخرى'}];expect(eligibleSpending(tx)).toBe(800);});
 it('counts the end date and today inclusively',()=>{expect(remainingDays(new Date('2026-12-27T00:00:00'),new Date('2026-12-27T12:00:00'))).toBe(1);});
});
