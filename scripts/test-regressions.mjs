import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const source = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
function extract(name) {
  const match = source.match(new RegExp(`^(?:async )?function ${name}\\(`, 'm'));
  assert.ok(match, name);
  const end = source.indexOf('\n}', match.index);
  return source.slice(match.index, end + 2);
}
const noop = () => {};
const fields = {};
const ctx = vm.createContext({
  console, setTimeout, clearTimeout, structuredClone,
  won: new Intl.NumberFormat('ko-KR', { style: 'currency', currency: 'KRW', maximumFractionDigits: 0 }),
  normalizeState: x => x, renderAll: noop, renderCloudStatus: noop,
  saveState: noop, resetExpenseForm: noop, resetIncomeForm: noop,
  getPaymentItem: () => null, newId: () => 'new',
  currentMonthKey: () => '2026-10', currentMonth: () => '2026-10', todayKey: () => '2026-10-26',
  recurringDateForMonth: (r,m) => `${m}-${String(r.day).padStart(2,'0')}`,
  savingsInitialForDetail: () => 0, sum: rows => rows.reduce((a,r) => a+r.amount,0),
  ALLOWANCE_CARD_WON: '원 용돈카드', ALLOWANCE_CARD_SUYEON: '수연 용돈카드', CANCELLATION_CATEGORY: '취소',
  alert: noop, $: id => ({value: fields[id] || '', getAttribute: () => 'false'}),
});
const names = ['clone','valuesEqual','mergeStateValue','mergeBudgetStates','pad2','monthKeyByOffset','monthlyCloseSummary','inMonth','sum','isProxyExpense','isUnconfirmedRecurringExpense','allowanceSourceFor','isCancellationExpense','expenseValue','expenseSum','monthlySettlement','recurringOccurrenceKey','applyRecurringRules','skipRecurringRow','addExpense','addIncome','cloudTimeLabel','stateSyncStats','renderCloudDiagnostics','cloudCheckpointKey','persistCloudCheckpoint','loadCloudState','saveCloudState','refreshCloudState'];
vm.runInContext(names.map(extract).join('\n'),ctx);
vm.runInContext(['daysInMonth', 'installmentExpenseRows', 'clearMonthlyExpenses'].map(extract).join('\n'), ctx);
vm.runInContext(['normalizeCardTarget', 'cardUsageSum', 'cardTargetEntries'].map(extract).join('\n'), ctx);
const plan = ctx.installmentExpenseRows({ id:'plan', date:'2026-12-31', amount:10000 }, 3);
assert.deepEqual(Array.from(plan, row => [row.date, row.amount]), [
  ['2026-12-31', 3333], ['2027-01-31', 3333], ['2027-02-28', 3334],
]);
assert.equal(plan[2].installment.id, 'plan');
const samsungPlan = ctx.installmentExpenseRows({
  id: 'samsung', date: '2026-11-26', amount: 1500000, payment: '삼성(원)', method: '카드(원)',
}, 3);
ctx.state = { settings: { cardTargets: { '삼성(원)': 300000 }, paymentItems: [] } };
assert.deepEqual(Array.from(samsungPlan, row => ctx.cardTargetEntries({ expenses: [row] })[0].used), [1500000, 0, 0]);
assert.deepEqual(Array.from(samsungPlan, row => ctx.expenseSum([row])), [500000, 500000, 500000]);
assert.equal(ctx.monthKeyByOffset('2026-01', -1), '2025-12');
assert.equal(ctx.monthKeyByOffset('2026-12', 1), '2027-01');
assert.match(ctx.monthlyCloseSummary({data:{month:'2026-10',expenseTotal:800000,savingsDepositTotal:300000},previous:{expenseTotal:1000000},expenseChange:-200000}), /₩200,000 덜 쓰고.*₩300,000 저축/);
ctx.sampleState = {expenses:[],incomes:[],savings:[],settings:{}};
const fresh = () => ({expenses:[],incomes:[],savings:[],settings:{recurringRules:[{id:'r',kind:'expense',day:5,amount:100,startMonth:'2026-10'}],recurringSkips:[]}});
ctx.state=fresh();
ctx.applyRecurringRules('2026-09');ctx.applyRecurringRules('2026-11');assert.equal(ctx.state.expenses.length,0);
ctx.state.settings.recurringRules.push({id:'later',day:31,amount:200});
ctx.applyRecurringRules();ctx.applyRecurringRules();assert.equal(ctx.state.expenses.length,1);
const generated=structuredClone(ctx.state.expenses[0]);
ctx.editingExpenseId=generated.id;
Object.assign(fields,{'#expenseDate':'2026-10-05','#expenseAmount':'120','#expenseMemo':'edited'});
ctx.addExpense();ctx.applyRecurringRules();assert.equal(ctx.state.expenses.length,1);assert.equal(ctx.state.expenses[0].recurringRuleId,'r');assert.equal(ctx.state.expenses[0].recurringConfirmed,true);
ctx.skipRecurringRow(ctx.state.expenses[0]);ctx.state.expenses=[];ctx.applyRecurringRules();assert.equal(ctx.state.expenses.length,0);
ctx.state=fresh();ctx.applyRecurringRules();assert.equal(ctx.state.expenses[0].id,generated.id);
ctx.state={
  settings:{recurringRules:[],recurringSkips:[]},
  incomes:[{id:'salary',date:'2026-10-25',type:'급여(원)',amount:3500000}],
  expenses:[
    {id:'card',date:'2026-10-02',method:'카드(원)',payment:'국민(원)',source:'공용',amount:1000000},
    {id:'suyeon-allowance',date:'2026-10-03',method:'카드(원)',payment:'국민(원)',source:'수연 용돈',amount:50000},
    {id:'cancel',date:'2026-10-04',method:'카드(원)',payment:'국민(원)',source:'공용',amount:20000,cancelled:true},
    {id:'transfer',date:'2026-10-05',method:'계좌이체',payment:'원',source:'공용',amount:200000},
    {id:'won-allowance',date:'2026-10-06',method:'카드(원)',payment:'국민(원)',source:'원 용돈',amount:100000},
    {id:'proxy',date:'2026-10-07',method:'카드(원)',payment:'국민(원)',source:'대납',amount:70000},
    {id:'legacy',date:'2026-10-08',method:'카드(원)',payment:'국민(원)',source:'용돈 사용',amount:30000},
    {id:'planned',date:'2026-10-09',method:'카드(원)',payment:'국민(원)',source:'공용',category:'고정',amount:400000,recurringRuleId:'fixed',recurringMonth:'2026-10'},
  ],
  savings:[],
};
const settlement=ctx.monthlySettlement();
assert.equal(settlement.salary,3500000);assert.equal(settlement.cardTotal,1030000);assert.equal(settlement.transferTotal,200000);assert.equal(settlement.toSend,2270000);
assert.equal(settlement.plannedExpenses.length,1);assert.equal(settlement.wonAllowanceExpenses.length,1);assert.equal(settlement.proxyExpenses.length,1);assert.equal(settlement.legacyAllowanceExpenses.length,1);
ctx.state={settings:{recurringRules:[],recurringSkips:[]},incomes:[],savings:[],expenses:[structuredClone(ctx.state.expenses.at(-1))]};ctx.editingExpenseId=null;
Object.assign(fields,{'#expenseDate':'2026-10-10','#expenseCategory':'고정','#expenseAmount':'400000','#expenseMethod':'카드(원)','#expenseCard':'국민(원)','#expenseSource':'공용','#expenseMemo':'실제 결제'});
ctx.addExpense();assert.equal(ctx.state.expenses.length,1);assert.equal(ctx.state.expenses[0].recurringConfirmed,true);assert.equal(ctx.state.expenses[0].date,'2026-10-10');
ctx.state.savings=[{id:'deposit',date:'2026-10-01',type:'적금',detail:'a',amount:1000},{id:'withdraw',date:'2026-10-02',type:'적금',detail:'a',amount:-100,transferId:'t'}];
ctx.state.incomes=[{id:'income',date:'2026-10-02',amount:100,savingsTransferId:'t'}];ctx.editingIncomeId='income';
Object.assign(fields,{'#incomeDate':'2026-10-03','#incomeAmount':'150','#incomeType':'기타(원)','#incomeMemo':'edited'});
ctx.addIncome();assert.equal(ctx.state.incomes[0].savingsTransferId,'t');assert.equal(ctx.state.incomes[0].type,'저금 인출');assert.equal(ctx.state.savings[1].amount,-150);assert.equal(ctx.state.savings[1].date,'2026-10-03');
fields['#incomeAmount']='1500';ctx.addIncome();assert.equal(ctx.state.incomes[0].amount,150);
const storage=new Map();ctx.localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)};
Object.assign(ctx,{STORAGE_KEY:'test',SHARED_STATE_TABLE:'test',sharedSession:{lookupKey:'family'},cloudBaseState:null,cloudRevision:0,cloudLoaded:false,applyingCloudState:false,cloudSaveTimer:null,cloudWriteQueue:Promise.resolve(),cloudSyncPromise:null,decryptSharedState:async x=>x,encryptSharedState:async x=>x,cloudErrorMessage:()=> 'error',confirm:()=>false});
let remote={expenses:[{id:'remote',amount:20}],incomes:[],savings:[],settings:{}};
let writes=0;
ctx.cloudClient={from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{payload:remote,revision:1}})})})}),rpc:async()=>{writes++;return {data:{saved:true,current_revision:2}}}};
ctx.state={...structuredClone(ctx.sampleState),expenses:[{id:'local',amount:10}]};
await ctx.saveCloudState(true);assert.equal(writes,0);
await ctx.loadCloudState();assert.deepEqual(Array.from(ctx.state.expenses,r=>r.id).sort(),['local','remote']);assert.equal(writes,1);assert.ok(storage.has('test-before-cloud-load'));
await ctx.refreshCloudState(true);assert.equal(ctx.cloudSyncPromise,null);
// A reload must retain local offline additions and honor remote deletion of unchanged rows.
ctx.cloudBaseState=null;ctx.state.expenses.push({id:'offline',amount:30});remote={...structuredClone(ctx.sampleState),expenses:[{id:'remote',amount:20}]};
await ctx.loadCloudState();assert.deepEqual(Array.from(ctx.state.expenses,r=>r.id).sort(),['offline','remote']);
// Missing cloud account cannot silently create an empty household.
ctx.cloudClient.from=()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:null})})})});
const before=writes;await ctx.loadCloudState();await ctx.saveCloudState(true);assert.equal(writes,before);assert.equal(ctx.cloudLoaded,false);
console.log('Passed: recurring dates/idempotency/edit/delete, settlement inclusion/exclusion/cancellation, linked withdrawal edit, cloud preservation/reload/deletion/missing account.');

ctx.state = { expenses: [], incomes: [], settings: { recurringSkips: [] } };
ctx.editingExpenseId = null;
Object.assign(fields, {
  '#expenseDate':'2026-10-31', '#expenseAmount':'10000', '#expenseMethod':'카드(원)',
  '#expenseCard':'국민(원)', '#expenseInstallmentMonths':'3', '#expenseSource':'공용',
});
ctx.addExpense();
assert.equal(ctx.state.expenses.length, 3);
assert.equal(ctx.state.expenses[1].date, '2026-11-30');
assert.equal(ctx.monthlySettlement('2026-10').cardTotal, 3333);
assert.equal(ctx.monthlySettlement('2026-11').cardTotal, 3333);
assert.equal(ctx.monthlySettlement('2026-12').cardTotal, 3334);
assert.equal(ctx.expenseSum(ctx.state.expenses.filter(row => ctx.inMonth(row, '2026-11'))), 3333);
ctx.editingExpenseId = ctx.state.expenses[1].id;
Object.assign(fields, { '#expenseAmount':'10001', '#expenseInstallmentMonths':'2' });
ctx.addExpense();
assert.deepEqual(Array.from(ctx.state.expenses, row => row.amount), [5000, 5001]);
ctx.confirm = () => false;
ctx.clearMonthlyExpenses();
assert.equal(ctx.state.expenses.length, 2);
ctx.confirm = message => {
  assert.match(message, /다른 달/);
  return true;
};
ctx.clearMonthlyExpenses();
assert.equal(ctx.state.expenses.length, 0);
console.log('Passed: installment rounding, dates, monthly settlement, series editing and deletion.');

vm.runInContext(['loanPrincipalPaid', 'loanPayments', 'beforeMonth', 'byKey', 'monthlyData'].map(extract).join('\n'), ctx);
Object.assign(ctx, { SAVINGS_TYPES: [], paymentGroup: row => row.method });
ctx.state = {
  settings: { loans: [{ id: 'car', principal: 30000000 }], recurringSkips: [] },
  expenses: [{ id: 'payment', loanId: 'car', loanPrincipal: 500000, amount: 100000,
    date: '2026-10-26', category: '기타', method: '계좌이체', payment: '원', source: '공용' }],
  incomes: [{ type: '급여(원)', amount: 2000000, date: '2026-10-25' }],
  savings: [],
};
assert.equal(ctx.state.settings.loans[0].principal - ctx.loanPrincipalPaid(ctx.loanPayments('car')), 29500000);
assert.equal(ctx.monthlyData('2026-10').expenseTotal, 100000);
assert.equal(ctx.monthlyData('2026-10').balance, 1400000);
assert.equal(ctx.monthlyData('2026-11').carryover, 1400000);
assert.equal(ctx.monthlySettlement('2026-10').toSend, 2000000);
ctx.confirm = () => true;
ctx.clearMonthlyExpenses();
assert.equal(ctx.state.expenses.length, 1);
console.log('Passed: loan principal, interest, cash balance, settlement and bulk-delete protection.');
