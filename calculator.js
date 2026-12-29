// One document is one print job. Each copy starts on a fresh sheet.
function calculate(input) {
  const {pages,copies,jobs,price,people,mode,sides,layout,target,months} = input;
  const volume = copies * jobs * (mode === 'institution' ? people : 1) * months;
  const goal = Math.max(layout, target);
  const current = Math.ceil(pages / (layout * sides)) * volume;
  const duplex = Math.ceil(pages / (layout * 2)) * volume;
  const after = Math.ceil(pages / (goal * 2)) * volume;
  const saved = current - after;
  // Whole paise avoid floating point errors in cost calculations.
  const paise = Math.round(price * 100);
  if (!Number.isSafeInteger(current * Math.max(paise, 1)) || current > 1e11) {
    throw new RangeError('Please reduce the volume or price to keep the estimate accurate.');
  }
  const priceOf = sheets => sheets * paise / 100;
  return {current, after, duplex, saved, goal,
    reduction: Math.round(1000 * saved / current) / 10,
    cost:priceOf(current), newCost:priceOf(after), savings:priceOf(saved),
    grams:saved * 0.210 * 0.297 * 80
  };
}

const number = value => value.toLocaleString('en-IN', {maximumFractionDigits:2});
const money = value => '₹' + number(value);
const sheets = value => number(value) + (value === 1 ? ' sheet' : ' sheets');
const weight = grams => grams >= 1000000 ? number(grams/1000000)+' t'
  : grams >= 1000 ? number(grams/1000)+' kg' : number(grams)+' g';
const sideText = n => n === 1 ? 'single-sided' : 'double-sided';
const layoutText = n => n + (n === 1 ? ' page' : ' pages') + ' per side';
const periodName = months => months === 1 ? 'Monthly' : 'Yearly';
const optionName = target => ({1:'Double-sided',2:'Optimized',4:'Compact'})[target];

function recommendations(input, result) {
  const tips = [];
  const {current, duplex, after, goal} = result;
  if (current > duplex) {
    tips.push('Print on both sides to save ' + sheets(current-duplex) + ' per ' +
      (input.months === 1 ? 'month' : 'year') + ' without changing the size of the text.');
  }
  if (duplex > after) {
    tips.push('Fit ' + layoutText(goal) + ' on both sides to save ' +
      sheets(duplex-after) + (current > duplex ? ' more' : '') +
      '. Preview a page first to check readability.');
  }
  if (current === after) {
    if (Math.ceil(input.pages / 8) < Math.ceil(input.pages / (input.layout * input.sides))) {
      tips.push('This comparison uses the same number of sheets. Try Compact for handouts that remain readable at four pages per side.');
    } else {
      tips.push('Your current layout already uses the fewest sheets available here. Check print preview for blank pages and unnecessary sections.');
    }
  }
  if (input.copies > 1) {
    tips.push('If one copy can be shared digitally, you could save another ' +
      sheets(after/input.copies) + ' at the proposed layout.');
  } else {
    tips.push('Share draft versions digitally and print only the final submission.');
  }
  if (input.mode === 'institution') tips.push('Set a shared printer to duplex by default and allow exceptions for required submission formats.');
  return tips;
}
