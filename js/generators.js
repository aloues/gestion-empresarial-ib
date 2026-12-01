// Generadores parametrizados de ejercicios de cálculo (puros: sin DOM). Cada ejercicio se resuelve a sí mismo.
import { mulberry32 } from './util.js';

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const COMPANIES = [
  ['Dulce Horno', 'una panadería artesanal', 'S/'], ['Andes Verdes', 'una tienda de productos orgánicos', 'S/'], ['Tejidos Quilla', 'un taller textil', 'S/'],
  ['Ruta Bike', 'un taller de bicicletas', 'S/'], ['Café Alto', 'una cafetería de especialidad', 'S/'], ['Pixel Norte', 'un estudio de diseño gráfico', 'US$'],
  ['Mar Fresco', 'una distribuidora de pescado', 'S/'], ['Lumina Print', 'una imprenta digital', 'US$'], ['Verde Sur', 'un vivero con servicio de jardinería', 'S/'], ['Nube Roja', 'una agencia de viajes', 'US$'],
];
const r = (rnd, a, b) => a + Math.floor(rnd() * (b - a + 1));
const round = (x, d = 1) => { const k = 10 ** d; return Math.round((x + Number.EPSILON) * k) / k; };
const money = (n, cur) => (n < 0 ? '−' : '') + cur + ' ' + new Intl.NumberFormat('es-PE').format(Math.abs(Math.round(n)));

// ---------------- Flujo de caja ----------------
export function calcCashFlow(opening, inRows, outRows, n) {
  const totalIn = Array.from({ length: n }, (_, i) => inRows.reduce((a, row) => a + (Number(row.values[i]) || 0), 0));
  const totalOut = Array.from({ length: n }, (_, i) => outRows.reduce((a, row) => a + (Number(row.values[i]) || 0), 0));
  const net = totalIn.map((v, i) => v - totalOut[i]);
  const openB = [], closeB = [];
  let bal = Number(opening) || 0;
  for (let i = 0; i < n; i++) { openB.push(bal); bal += net[i]; closeB.push(bal); }
  const firstDeficit = closeB.findIndex(v => v < 0);
  return { totalIn, totalOut, net, open: openB, close: closeB, firstDeficit, minBalance: Math.min(...closeB), minIndex: closeB.indexOf(Math.min(...closeB)) };
}

function genCashflow(seed, level = 2) {
  const rnd = mulberry32(seed * 7919 + level);
  const [name, kind, cur] = COMPANIES[r(rnd, 0, COMPANIES.length - 1)];
  const n = level === 1 ? 4 : level === 2 ? 5 : 6;
  const start = r(rnd, 0, 12 - n);
  const months = Array.from({ length: n }, (_, i) => MONTHS[(start + i) % 12]);
  const unit = cur === 'S/' ? 100 : 100;
  const opening = r(rnd, 20, 60) * unit;
  let inRows, outRows;
  const base = r(rnd, 60, 110) * unit;
  const wiggle = () => r(rnd, -8, 8) * unit;
  if (level === 1) {
    inRows = [{ label: 'Entradas (cobros por ventas)', values: Array.from({ length: n }, () => base + wiggle()) }];
    outRows = [{ label: 'Salidas (pagos del negocio)', values: Array.from({ length: n }, () => base + wiggle() - r(rnd, -6, 12) * unit) }];
  } else {
    const cash = months.map(() => Math.round(base * 0.55 / unit + r(rnd, -4, 4)) * unit);
    const coll = months.map(() => Math.round(base * 0.45 / unit + r(rnd, -4, 4)) * unit);
    const mat = months.map(() => Math.round(base * 0.45 / unit + r(rnd, -4, 6)) * unit);
    const sal = months.map(() => Math.round(base * 0.35 / unit + r(rnd, -2, 3)) * unit);
    const rent = months.map(() => Math.round(base * 0.12 / unit) * unit);
    inRows = [{ label: 'Ventas al contado', values: cash }, { label: 'Cobros a clientes', values: coll }];
    outRows = [{ label: 'Materias primas', values: mat }, { label: 'Salarios', values: sal }, { label: 'Alquiler y servicios', values: rent }];
  }
  let cause = 'estacional';
  let capexIndex = -1, capexAmount = 0, loanIndex = -1, loanAmount = 0;
  if (level === 3) {
    cause = 'capex';
    capexIndex = r(rnd, 1, Math.max(1, n - 3));
    const pre = calcCashFlow(opening, inRows, outRows, n);
    capexAmount = Math.max(0, pre.close[capexIndex]) + r(rnd, 15, 40) * unit;
    outRows.push({ label: 'Compra de maquinaria (gasto de capital)', values: months.map((_, i) => (i === capexIndex ? capexAmount : 0)) });
  }
  let cf = calcCashFlow(opening, inRows, outRows, n);
  if (cf.firstDeficit < 0) {         // garantiza un déficit para poder interpretarlo
    const k = r(rnd, 1, n - 1);
    const extra = Math.max(0, cf.close[k]) + r(rnd, 8, 25) * unit;
    const target = outRows[outRows.length - 1];
    if (level === 3) { target.values[k] += extra; } else { outRows[0].values[k] += extra; }
    cf = calcCashFlow(opening, inRows, outRows, n);
    cause = level === 3 ? 'capex' : 'estacional';
  }
  const dm = cf.firstDeficit;
  const deficitMonths = cf.close.filter(v => v < 0).length;
  const maxDeficit = Math.abs(Math.min(0, cf.minBalance));
  const rows = [];
  inRows.forEach(x => rows.push([x.label, ...x.values.map(v => money(v, cur))]));
  outRows.forEach(x => rows.push([x.label, ...x.values.map(v => money(v, cur))]));
  const inputs = [];
  months.forEach((m, i) => inputs.push({ id: `net${i}`, label: `Flujo neto de ${m}`, answer: cf.net[i], tol: 0.5, unit: cur, group: 'net' }));
  months.forEach((m, i) => inputs.push({ id: `bal${i}`, label: `Saldo final de ${m}`, answer: cf.close[i], tol: 0.5, unit: cur, group: 'bal' }));
  const good = cause === 'capex'
    ? { t: 'Un préstamo bancario a varios años o un arrendamiento (leasing) de la maquinaria', e: 'Correcta: el déficit nace de un gasto de capital (largo plazo); conviene una fuente de largo plazo que reparta el pago o evite el desembolso inicial.' }
    : { t: 'Un sobregiro o ampliar el plazo de pago a proveedores (crédito comercial)', e: 'Correcta: el déficit es corto y transitorio (capital circulante); una fuente de corto plazo lo cubre sin comprometer el negocio a largo plazo.' };
  const bad = cause === 'capex'
    ? [{ t: 'Un sobregiro bancario renovado cada mes', e: 'Costosa y arriesgada para una necesidad de largo plazo: el sobregiro tiene intereses altos y puede exigirse en cualquier momento.' },
       { t: 'Retrasar el pago de los salarios del personal', e: 'Perjudica la motivación y la ética laboral, y no resuelve la causa del déficit.' },
       { t: 'Vender las existencias con un gran descuento esta semana', e: 'Una venta forzada reduce el margen y no financia una inversión de varios años.' }]
    : [{ t: 'Un préstamo hipotecario a 20 años', e: 'Desproporcionada: es una fuente de largo plazo para un déficit pasajero y deja deuda durante años.' },
       { t: 'Emitir nuevas acciones para abrir el capital al público', e: 'Cambia la estructura de propiedad y exige ser empresa de capital abierto; no es rápida ni realista para un déficit de pocos meses.' },
       { t: 'Vender el local de la empresa', e: 'Medida extrema (venta de un activo no corriente) para un problema temporal de liquidez.' }];
  const all = [good, ...bad];
  const order = [0, 1, 2, 3].map(i => [rnd(), i]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  const opts = order.map(i => all[i].t);
  const explain = order.map(i => all[i].e);
  const answerIdx = order.indexOf(0);
  const dmName = dm >= 0 ? months[dm] : '—';
  return {
    kind: 'cashflow', seed, level, title: 'Flujo de caja de ' + name,
    scenario: `${name} es ${kind}. Empezó ${months[0]} con un saldo inicial de ${money(opening, cur)}. La tabla muestra sus entradas y salidas previstas (en ${cur}). Calcule el flujo neto y el saldo final de cada mes.`,
    table: { head: ['Concepto', ...months], rows, caption: `Saldo inicial de ${months[0]}: ${money(opening, cur)}` },
    inputs,
    formulas: ['Flujo neto = entradas totales − salidas totales', 'Saldo final = saldo inicial + flujo neto', 'Saldo inicial del mes siguiente = saldo final del mes anterior'],
    extra: {
      firstDeficit: { question: '¿En qué mes aparece por primera vez un saldo final negativo?', options: months, answer: dm },
      minBalance: cf.minBalance, maxDeficit, deficitMonths, cause,
    },
    mcq: { q: `El déficit de ${dmName} es de ${money(maxDeficit, cur)} como máximo y dura ${deficitMonths} mes(es). La causa es ${cause === 'capex' ? 'una compra grande de maquinaria (gasto de capital)' : 'un desfase de cobros y pagos (capital circulante)'}. ¿Qué fuente de financiación es más adecuada?`, options: opts, answer: answerIdx, explain },
    interpretation: `Un saldo final negativo indica que, en ese mes, ${name} no tiene efectivo para pagar todo (problema de liquidez) aunque pueda ser rentable. ${cause === 'capex' ? 'Como el origen es un gasto de capital, la financiación debe ser de largo plazo.' : 'Como el origen es un desfase temporal, basta una fuente de corto plazo.'}`,
    hints: ['Primero suma las entradas del mes y luego las salidas.', 'El saldo final de un mes es el saldo inicial del siguiente.', 'Si el flujo neto es negativo, el saldo baja.'],
    mistakes: ['Olvidar trasladar el saldo final como saldo inicial del mes siguiente.', 'Confundir flujo neto (un mes) con saldo (acumulado).', 'Restar al revés (salidas − entradas) y cambiar el signo.'],
    solution: { cf, months, cur },
  };
}

// ---------------- Cuota y crecimiento del mercado ----------------
function genShare(seed, level = 2) {
  const rnd = mulberry32(seed * 104729 + level * 31);
  const [name, kind] = COMPANIES[r(rnd, 0, COMPANIES.length - 1)];
  const years = [2023, 2024, 2025];
  const mk0 = r(rnd, 40, 200) * 1000;
  const g = [r(rnd, 6, 18) / 100, r(rnd, 4, 16) / 100];
  const mk = [mk0, Math.round(mk0 * (1 + g[0]) / 100) * 100];
  mk.push(Math.round(mk[1] * (1 + g[1]) / 100) * 100);
  const s0 = r(rnd, 10, 28) / 100;
  const co0 = Math.round(mk[0] * s0 / 100) * 100;
  const trend = rnd() < 0.55 ? 'baja' : 'sube';     // la cuota baja aunque las ventas suban (caso didáctico)
  const hg = trend === 'baja' ? [r(rnd, 1, Math.max(2, Math.round(g[0] * 100) - 2)) / 100, r(rnd, 1, Math.max(2, Math.round(g[1] * 100) - 2)) / 100]
    : [Math.round(g[0] * 100 + r(rnd, 2, 8)) / 100, Math.round(g[1] * 100 + r(rnd, 1, 6)) / 100];
  const co = [co0, Math.round(co0 * (1 + hg[0]) / 100) * 100];
  co.push(Math.round(co[1] * (1 + hg[1]) / 100) * 100);
  const share = co.map((c, i) => round((c / mk[i]) * 100, 1));
  const mG = [round(((mk[1] - mk[0]) / mk[0]) * 100, 1), round(((mk[2] - mk[1]) / mk[1]) * 100, 1)];
  const cG = [round(((co[1] - co[0]) / co[0]) * 100, 1), round(((co[2] - co[1]) / co[1]) * 100, 1)];
  const inputs = years.map((y, i) => ({ id: `sh${i}`, label: `Cuota de mercado ${y} (%)`, answer: share[i], tol: 0.1, unit: '%' }));
  if (level >= 2) { inputs.push({ id: 'mg1', label: 'Crecimiento del mercado 2023→2024 (%)', answer: mG[0], tol: 0.1, unit: '%' }); inputs.push({ id: 'mg2', label: 'Crecimiento del mercado 2024→2025 (%)', answer: mG[1], tol: 0.1, unit: '%' }); }
  if (level >= 3) { inputs.push({ id: 'cg2', label: 'Crecimiento de las ventas de la empresa 2024→2025 (%)', answer: cG[1], tol: 0.1, unit: '%' });
    const need = Math.round(share[2] / 100 * mk[2] * 1.1);
    inputs.push({ id: 'need', label: 'Ventas necesarias en 2026 para mantener la cuota de 2025 si el mercado crece 10 %', answer: Math.round(share[2] / 100 * mk[2] * 1.1), tol: Math.max(200, Math.round(mk[2] * 0.0012)), unit: 'unid.' }); }
  const falls = share[2] < share[0];
  const salesUp = co[2] > co[0];
  const optBase = [
    'La cuota bajó aunque las ventas subieron: el mercado creció más rápido que la empresa',
    'La cuota subió porque las ventas de la empresa aumentaron',
    'La cuota no cambió porque las ventas aumentaron cada año',
    'No se puede saber nada sin conocer los costos',
  ];
  const truth = falls && salesUp ? 0 : (!falls && share[2] > share[0] ? 1 : (share[2] === share[0] ? 2 : 3));
  const mcqOpts = optBase.slice();
  // ajusta la redacción para que exista exactamente una opción verdadera
  let answerIdx;
  if (falls && salesUp) answerIdx = 0;
  else if (!falls && share[2] > share[0] && salesUp) { mcqOpts[1] = 'La cuota subió porque las ventas de la empresa crecieron más rápido que el mercado'; answerIdx = 1; }
  else { mcqOpts[0] = 'La cuota bajó porque las ventas de la empresa cayeron o crecieron menos que el mercado'; answerIdx = 0; }
  const explain = mcqOpts.map((o, i) => i === answerIdx ? 'Correcta: la cuota depende del tamaño relativo de las ventas de la empresa frente al total del mercado.' : (i === 3 ? 'Los costos no intervienen en la cuota de mercado: solo ventas propias y ventas totales.' : 'Compara la cuota de 2023 con la de 2025 y recuerda que el mercado también crece.'));
  return {
    kind: 'share', seed, level, title: 'Cuota y crecimiento del mercado: ' + name,
    scenario: `${name} (${kind}) vende en un mercado local. La tabla muestra sus ventas y las ventas totales del mercado (en unidades). Redondee los porcentajes a un decimal.`,
    table: { head: ['', ...years.map(String)], rows: [['Ventas de la empresa (unid.)', ...co.map(v => new Intl.NumberFormat('es-PE').format(v))], ['Ventas totales del mercado (unid.)', ...mk.map(v => new Intl.NumberFormat('es-PE').format(v))]] },
    inputs,
    formulas: ['Cuota de mercado (%) = ventas de la empresa ÷ ventas totales del mercado × 100', 'Crecimiento del mercado (%) = (ventas totales año 2 − año 1) ÷ año 1 × 100'],
    mcq: { q: 'Comparando la cuota de mercado de 2023 y 2025, ¿qué conclusión es correcta?', options: mcqOpts, answer: answerIdx, explain },
    interpretation: falls && salesUp ? `Las ventas de ${name} subieron, pero la cuota bajó de ${share[0]} % a ${share[2]} %: el mercado creció más rápido (${mG[0]} % y ${mG[1]} %). Vender más no es lo mismo que ganar cuota.` : `La cuota pasó de ${share[0]} % a ${share[2]} %.`,
    hints: ['Divide las ventas de la empresa entre las del mercado en el mismo año.', 'Multiplica por 100 para expresarlo en %.', 'Para el crecimiento: (año nuevo − año anterior) ÷ año anterior.'],
    mistakes: ['Dividir entre las ventas del año equivocado.', 'Olvidar multiplicar por 100.', 'Calcular el crecimiento dividiendo entre el año nuevo.'],
    solution: { share, mG, cG, co, mk },
  };
}

// ---------------- Costo medio y economías de escala ----------------
function genScale(seed, level = 2) {
  const rnd = mulberry32(seed * 15485863 + level * 13);
  const [name, kind, cur] = COMPANIES[r(rnd, 0, COMPANIES.length - 1)];
  const fc = r(rnd, 8, 30) * 1000;
  const v = r(rnd, 4, 14);
  const q = [r(rnd, 4, 8) * 500, 0, 0];
  q[1] = q[0] * r(rnd, 2, 3);
  q[2] = q[1] * 2;
  const cap = q[1] + Math.round((q[2] - q[1]) * 0.25 / 100) * 100;     // por encima de cap, costo variable ↑ (deseconomías)
  const bump = r(rnd, 20, 45) / 100;
  const vc = (qq) => (qq <= cap ? v * qq : v * cap + v * (1 + bump) * (qq - cap));
  const tc = q.map(qq => fc + vc(qq));
  const ac = tc.map((t, i) => round(t / q[i], 2));
  const inputs = q.map((qq, i) => ({ id: `ac${i}`, label: `Costo medio por unidad con ${new Intl.NumberFormat('es-PE').format(qq)} unid. (${cur})`, answer: ac[i], tol: 0.02, unit: cur }));
  if (level >= 3) inputs.push({ id: 'save', label: `Ahorro por unidad al pasar de ${new Intl.NumberFormat('es-PE').format(q[0])} a ${new Intl.NumberFormat('es-PE').format(q[1])} unid. (${cur})`, answer: round(ac[0] - ac[1], 2), tol: 0.02, unit: cur });
  const dis = ac[2] > ac[1];
  const opts = ['Economías de escala entre el nivel 1 y el 2; deseconomías de escala entre el 2 y el 3', 'Economías de escala en todos los niveles', 'Deseconomías de escala entre el nivel 1 y el 2; economías de escala entre el 2 y el 3', 'Ninguna: el costo medio se mantiene constante'];
  let answerIdx = 0; let mo = opts.slice();
  if (!dis) { mo[0] = 'Economías de escala entre el nivel 1 y el 2; deseconomías entre el 2 y el 3'; mo[1] = 'Economías de escala en todos los niveles (el costo medio sigue bajando)'; answerIdx = 1; }
  const explain = mo.map((o, i) => i === answerIdx ? 'Correcta: compara el costo medio de cada nivel con el anterior; si baja hay economías de escala y si sube, deseconomías.' : 'Revisa tus tres costos medios: el costo medio sube o baja entre cada par de niveles.');
  return {
    kind: 'scale', seed, level, title: 'Costo medio y escala: ' + name,
    scenario: `${name} (${kind}) tiene costos fijos de ${money(fc, cur)} al mes y un costo variable de ${cur} ${v} por unidad hasta ${new Intl.NumberFormat('es-PE').format(cap)} unidades. Por encima de esa cantidad, el costo variable de las unidades adicionales sube un ${Math.round(bump * 100)} % (horas extras, saturación de la planta). Calcule el costo medio por unidad en tres niveles de producción.`,
    table: { head: ['Producción mensual (unid.)', ...q.map(x => new Intl.NumberFormat('es-PE').format(x))], rows: [['Costo total (se calcula)', '?', '?', '?']] },
    inputs,
    formulas: ['Costo total = costos fijos + costos variables', 'Costo medio por unidad = costo total ÷ unidades producidas'],
    mcq: { q: 'Con tus resultados, ¿qué ocurre cuando la producción aumenta de un nivel al siguiente?', options: mo, answer: answerIdx, explain },
    interpretation: `Al repartir los costos fijos entre más unidades, el costo medio baja (economías de escala). Si la producción crece demasiado y el costo variable por unidad sube, el costo medio puede volver a subir (deseconomías de escala): ${ac.join(' → ')}.`,
    hints: ['Calcula primero el costo total: fijos + (costo variable por unidad × unidades).', 'Si superas la capacidad, las unidades adicionales cuestan más.', 'Divide el costo total entre las unidades.'],
    mistakes: ['Olvidar sumar los costos fijos.', 'Aplicar el costo variable mayor a TODAS las unidades en lugar de solo a las que superan la capacidad.', 'Confundir costo total con costo medio.'],
    solution: { fc, v, cap, bump, q, tc, ac, cur },
  };
}

// ---------------- Beneficio vs liquidez ----------------
function genLiquidity(seed, level = 2) {
  const rnd = mulberry32(seed * 2750159 + level * 17);
  const [name, kind, cur] = COMPANIES[r(rnd, 0, COMPANIES.length - 1)];
  const open = r(rnd, 10, 30) * 100;
  const sales = r(rnd, 80, 160) * 100;
  const cogs = Math.round(sales * r(rnd, 45, 60) / 100 / 100) * 100;
  const wages = r(rnd, 10, 22) * 100;
  const rent = r(rnd, 4, 9) * 100;
  const profit = sales - cogs - wages - rent;
  const cash1 = (open + 0) - cogs - wages - rent;     // ventas a crédito: se cobran el mes siguiente
  const inputs = [
    { id: 'profit', label: 'Beneficio del mes 1', answer: profit, tol: 0.5, unit: cur },
    { id: 'net', label: 'Flujo neto de caja del mes 1', answer: -(cogs + wages + rent), tol: 0.5, unit: cur },
    { id: 'bal', label: 'Saldo final de caja del mes 1', answer: cash1, tol: 0.5, unit: cur },
  ];
  if (level >= 3) { inputs.push({ id: 'bal2', label: 'Saldo final de caja del mes 2 (se cobran las ventas del mes 1 y se repiten los pagos)', answer: cash1 + sales - (cogs + wages + rent), tol: 0.5, unit: cur }); }
  const positive = cash1 >= 0;
  const opts = positive
    ? ['Es rentable y todavía tiene efectivo, pero el efectivo baja porque aún no cobra', 'Tiene pérdidas porque el flujo neto es negativo', 'Tiene el mismo beneficio y flujo de caja porque vende mucho', 'No puede calcularse sin conocer el balance']
    : ['Es rentable pero tiene un déficit de caja: puede quedarse sin efectivo para pagar', 'Tiene pérdidas porque el saldo de caja es negativo', 'Tiene el mismo beneficio y flujo de caja porque vende mucho', 'No puede calcularse sin conocer el balance'];
  const explain = opts.map((o, i) => i === 0 ? 'Correcta: el beneficio mide ingresos − costos (se registra al vender); la caja registra cuándo entra y sale el dinero. Venta a crédito → beneficio sin efectivo todavía.' : 'Recuerda: beneficio (ventas − costos) y flujo de caja (cobros − pagos) miden cosas distintas y pueden tener signos opuestos.');
  return {
    kind: 'liquidity', seed, level, title: 'Beneficio vs. liquidez: ' + name,
    scenario: `${name} (${kind}) empieza el mes 1 con ${money(open, cur)} en caja. Ese mes vende ${money(sales, cur)} **a crédito** (los clientes pagarán el mes 2). Paga al contado ${money(cogs, cur)} de materiales, ${money(wages, cur)} de salarios y ${money(rent, cur)} de alquiler.`,
    table: { head: ['Concepto del mes 1', 'Importe'], rows: [['Ventas (a crédito)', money(sales, cur)], ['Materiales pagados', money(cogs, cur)], ['Salarios pagados', money(wages, cur)], ['Alquiler pagado', money(rent, cur)], ['Saldo inicial de caja', money(open, cur)]] },
    inputs,
    formulas: ['Beneficio = ingresos por ventas − costos del período', 'Flujo neto de caja = cobros − pagos del período', 'Saldo final = saldo inicial + flujo neto'],
    mcq: { q: 'Comparando tu beneficio y tu flujo neto del mes 1, ¿qué se concluye?', options: opts, answer: 0, explain },
    interpretation: `El beneficio del mes 1 es ${money(profit, cur)}, pero el flujo de caja es ${money(-(cogs + wages + rent), cur)}: vender a crédito genera beneficio sin efectivo inmediato. Liquidez y beneficio son conceptos distintos.`,
    hints: ['El beneficio cuenta la venta cuando se hace, aunque no se haya cobrado.', 'La caja solo registra el dinero que entra y sale realmente.', 'Ningún cobro ocurre en el mes 1.'],
    mistakes: ['Sumar las ventas a crédito como entrada de caja del mes 1.', 'Pensar que beneficio positivo garantiza caja positiva.', 'Olvidar el saldo inicial.'],
    solution: { profit, cash1 },
  };
}

export const GENERATORS = { cashflow: genCashflow, share: genShare, scale: genScale, liquidity: genLiquidity };
export const GEN_INFO = {
  cashflow: { label: 'Flujo de caja (varios meses)', block: 'P1-01', levels: [1, 2, 3] },
  liquidity: { label: 'Beneficio vs. liquidez', block: 'P1-01', levels: [1, 2, 3] },
  share: { label: 'Cuota y crecimiento del mercado', block: 'P1-03', levels: [1, 2, 3] },
  scale: { label: 'Costo medio y economías de escala', block: 'P1-05', levels: [1, 2, 3] },
};
export function makeExercise(kind, seed, level = 2) {
  const g = GENERATORS[kind];
  if (!g) throw new Error('Generador desconocido: ' + kind);
  return g(Math.abs(Math.floor(seed)) || 1, level);
}
