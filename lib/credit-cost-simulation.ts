// Parâmetros do modelo técnico G8PAY V1.0 (17/11/2026).
const firstScoreBand = { minimum: 350, rate: 1790 };
const scoreBands = [
  { minimum: 1000, rate: 1290 },
  { minimum: 750, rate: 1390 },
  { minimum: 650, rate: 1490 },
  { minimum: 550, rate: 1590 },
  { minimum: 450, rate: 1690 },
  firstScoreBand,
];
const installmentDays = 30;
export const dailyIofRate = 0.000082;
export const additionalIofRate = 0.0038;

export const simulationFees = [
  { label: "Cadastro e formalização", cents: 500 },
  { label: "Originação", cents: 290 },
  { label: "Transferência Pix/TED", cents: 490 },
];

export function simulateCreditCosts({ amount, installments, score, includeFees }: {
  amount: number;
  installments: number | null;
  score: number | null;
  includeFees: boolean;
}) {
  const principal = Math.round(amount * 100);
  if (!Number.isSafeInteger(principal) || principal <= 0) {
    return { ok: false, reason: "Informe um valor de crédito positivo para simular os custos." } as const;
  }
  if (installments === null) {
    return { ok: false, reason: "A proposta está sem quantidade de parcelas informada." } as const;
  }
  if (!Number.isInteger(installments) || installments < 1 || installments > 360) {
    return { ok: false, reason: "A simulação aceita de 1 a 360 parcelas." } as const;
  }
  if (score === null) {
    return { ok: false, reason: "Score oficial indisponível. Consulte a mesa de decisão e análise oficial desta proposta." } as const;
  }
  if (!Number.isFinite(score) || score < 0 || score > 1000) {
    return { ok: false, reason: "Score inválido. O valor esperado é de 0 a 1.000." } as const;
  }
  const matchedBand = scoreBands.find(({ minimum }) => score >= minimum);
  const band = matchedBand ?? firstScoreBand;
  const outsideWorkbookLimits = amount < 100 || amount > 500 || installments > Math.floor(amount / 100);

  const monthlyRate = band.rate / 10_000;
  const growth = Math.log1p(monthlyRate);
  const pricePayment = Math.round(principal * monthlyRate / -Math.expm1(-installments * growth));
  let balance = principal;
  const amortizationSchedule = Array.from({ length: installments }, (_, index) => {
    const number = index + 1;
    const days = number * installmentDays;
    const interest = Math.round(balance * band.rate / 10_000);
    // For extended terms, rounding a payment before updating the balance can compound cent errors.
    const projectedBalance = Math.round(principal * (1 - Math.expm1(number * growth) / Math.expm1(installments * growth)));
    const amortization = number === installments ? balance
      : outsideWorkbookLimits ? balance - projectedBalance
        : pricePayment - interest;
    const dailyIof = Math.round(amortization * Math.min(days, 365) * dailyIofRate);
    balance -= amortization;
    return { number, days, interest, amortization, dailyIof, balance };
  });

  const dailyIof = amortizationSchedule.reduce((total, row) => total + row.dailyIof, 0);
  const totalInterest = amortizationSchedule.reduce((total, row) => total + row.interest, 0);
  const additionalIof = Math.round(principal * additionalIofRate);
  const fees = includeFees ? simulationFees.reduce((total, fee) => total + fee.cents, 0) : 0;
  const charges = dailyIof + additionalIof + fees;
  const regularCharge = Math.round(charges / installments);
  const schedule = amortizationSchedule.map((row) => {
    const installmentCharge = outsideWorkbookLimits
      ? Math.round(charges * row.number / installments) - Math.round(charges * (row.number - 1) / installments)
      : row.number === installments ? charges - regularCharge * (installments - 1) : regularCharge;
    return { ...row, charges: installmentCharge, payment: row.amortization + row.interest + installmentCharge };
  });
  const totalPayment = schedule.reduce((total, row) => total + row.payment, 0);

  // Equivalent to XIRR on the dated flows, since installments are spaced exactly 30 days apart.
  let low = 0;
  let high = totalPayment / principal;
  for (let iteration = 0; iteration < 50; iteration += 1) {
    const rate = (low + high) / 2;
    const presentValue = schedule.reduce((total, row) => total + row.payment / (1 + rate) ** row.number, 0);
    if (presentValue > principal) low = rate;
    else high = rate;
  }
  const annualCet = (1 + (low + high) / 2) ** (365 / installmentDays) - 1;

  return {
    ok: true,
    usesReferenceRate: !matchedBand,
    rateBandMinimum: band.minimum,
    outsideWorkbookLimits,
    monthlyRate,
    annualInterest: (1 + monthlyRate) ** 12 - 1,
    annualCet,
    principal,
    pricePayment,
    totalInterest,
    dailyIof,
    additionalIof,
    fees,
    totalPayment,
    schedule,
  } as const;
}
