// Diagramas SVG originales, escalables y compatibles con tema claro/oscuro (usan variables CSS).
const NS = 'http://www.w3.org/2000/svg';
function el(tag, attrs = {}, ...kids) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) e.setAttribute(k, v);
  for (const k of kids.flat()) if (k !== null && k !== undefined) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
}
function svg(w, h, title, desc) {
  const s = el('svg', { viewBox: `0 0 ${w} ${h}`, role: 'img', class: 'diagram', 'aria-labelledby': 'dt dd' });
  s.append(el('title', { id: 'dt' }, title), el('desc', { id: 'dd' }, desc));
  return s;
}
function rect(x, y, w, h, cls = 'd-box', rx = 10) { return el('rect', { x, y, width: w, height: h, rx, class: cls }); }
function text(x, y, str, cls = 'd-t', anchor = 'middle') { return el('text', { x, y, class: cls, 'text-anchor': anchor }, str); }
function lines(x, y, arr, cls = 'd-t', lh = 17, anchor = 'middle') {
  const t = el('text', { x, y, class: cls, 'text-anchor': anchor });
  arr.forEach((s, i) => t.append(el('tspan', { x, dy: i === 0 ? 0 : lh }, s)));
  return t;
}
function arrow(x1, y1, x2, y2, cls = 'd-arrow') { return el('line', { x1, y1, x2, y2, class: cls, 'marker-end': 'url(#ah)' }); }
function defs() {
  return el('defs', {}, el('marker', { id: 'ah', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, el('path', { d: 'M0 0L10 5L0 10z', class: 'd-ah' })));
}
const wrap = (svgEl, caption) => {
  const f = document.createElement('figure'); f.className = 'diagram-fig';
  f.append(svgEl);
  if (caption) { const c = document.createElement('figcaption'); c.textContent = caption; f.append(c); }
  return f;
};

const D = {
  maslow() {
    const s = svg(520, 330, 'Pirámide de Maslow', 'Cinco niveles de necesidades: fisiológicas, seguridad, sociales, estima y autorrealización; se satisfacen de abajo hacia arriba.');
    s.append(defs());
    const lv = [
      ['Autorrealización', 'desarrollar el potencial', 's5'], ['Estima', 'reconocimiento, estatus', 's4'], ['Sociales (pertenencia)', 'equipo, amistad', 's3'],
      ['Seguridad', 'empleo estable, protección', 's2'], ['Fisiológicas', 'comida, agua, descanso, salario básico', 's1']];
    lv.forEach(([a, b, c], i) => {
      const y = 12 + i * 58, inset = (4 - i) * 38, w = 400 - (4 - i) * 0 ;
      const x = 20 + inset * 0, ww = 330 + (i * 30);
      s.append(el('rect', { x: 20 + (4 - i) * 0 + (260 - ww / 2) - 20 + 20 - 0, y, width: ww, height: 52, rx: 8, class: 'd-box ' + c }));
      s.append(text(260, y + 22, a, 'd-tb'), text(260, y + 40, b, 'd-ts'));
    });
    s.append(arrow(500, 310, 500, 22, 'd-arrow'), text(500, 322, 'se asciende', 'd-ts'));
    return wrap(s, 'Maslow: una necesidad satisfecha deja de motivar y aparece la siguiente (con matices: no es rígida).');
  },
  herzberg() {
    const s = svg(560, 270, 'Teoría de los dos factores de Herzberg', 'Factores de higiene evitan la insatisfacción; motivadores generan satisfacción.');
    s.append(rect(10, 40, 255, 190, 'd-box s2'), rect(295, 40, 255, 190, 'd-box s4'));
    s.append(text(137, 30, 'Factores de HIGIENE', 'd-tb'), text(422, 30, 'MOTIVADORES', 'd-tb'));
    s.append(lines(137, 75, ['Salario y condiciones', 'Política de la empresa', 'Supervisión', 'Relaciones laborales', 'Seguridad en el empleo'], 'd-t', 24));
    s.append(lines(422, 75, ['Logro', 'Reconocimiento', 'El trabajo en sí', 'Responsabilidad', 'Ascenso y desarrollo'], 'd-t', 24));
    s.append(text(137, 252, 'Si faltan → insatisfacción', 'd-ts'), text(422, 252, 'Si existen → motivación', 'd-ts'));
    return wrap(s, 'Mejorar la higiene no motiva: solo evita que la gente se queje. Para motivar hay que actuar sobre los motivadores.');
  },
  taylor() {
    const s = svg(560, 150, 'Gestión científica de Taylor', 'Cuatro pasos: estudiar tareas, seleccionar y formar, pagar por rendimiento, separar planificación y ejecución.');
    s.append(defs());
    const st = [['1', 'Estudiar la tarea', '(tiempos y movimientos)'], ['2', 'Seleccionar y formar', 'al trabajador adecuado'], ['3', 'Pago por rendimiento', '(destajo)'], ['4', 'Dirigir y supervisar', 'el directivo planifica']];
    st.forEach(([n, a, b], i) => { const x = 8 + i * 138; s.append(rect(x, 22, 124, 96, 'd-box s3'), text(x + 62, 48, n, 'd-big'), text(x + 62, 74, a, 'd-tb'), text(x + 62, 94, b, 'd-ts')); if (i < 3) s.append(arrow(x + 124, 70, x + 138, 70)); });
    s.append(text(280, 142, 'Supuesto: el dinero es el principal motivador', 'd-ts'));
    return wrap(s, 'Taylor: eficiencia mediante método, especialización y dinero. Limita la creatividad y la motivación intrínseca.');
  },
  leadership() {
    const s = svg(560, 170, 'Espectro de estilos de liderazgo', 'De autocrático a laissez-faire según cuánto participan los empleados en la decisión.');
    s.append(defs());
    const st = [['Autocrático', 'el líder decide solo'], ['Paternalista', 'decide pensando en el equipo'], ['Democrático', 'consulta y decide'], ['Laissez-faire', 'delega casi todo']];
    st.forEach(([a, b], i) => { const x = 8 + i * 138; s.append(rect(x, 24, 126, 78, 'd-box s' + (i + 1)), text(x + 63, 56, a, 'd-tb'), lines(x + 63, 78, b.split(' ').reduce((acc, w) => { const l = acc[acc.length - 1]; if ((l + ' ' + w).length > 16) acc.push(w); else acc[acc.length - 1] = (l + ' ' + w).trim(); return acc; }, ['']), 'd-ts', 14)); });
    s.append(arrow(8, 130, 552, 130), text(8, 152, 'Menos participación', 'd-ts', 'start'), text(552, 152, 'Más participación', 'd-ts', 'end'));
    return wrap(s, 'No hay estilo «mejor»: depende de la tarea, la urgencia y la madurez del equipo.');
  },
  swot() {
    const s = svg(520, 300, 'Matriz FODA', 'Fortalezas y debilidades son internas; oportunidades y amenazas son externas.');
    s.append(rect(110, 30, 195, 120, 'd-box s4'), rect(310, 30, 195, 120, 'd-box s2'), rect(110, 155, 195, 120, 'd-box s3'), rect(310, 155, 195, 120, 'd-box s1'));
    s.append(text(207, 56, 'Fortalezas', 'd-tb'), text(407, 56, 'Debilidades', 'd-tb'), text(207, 181, 'Oportunidades', 'd-tb'), text(407, 181, 'Amenazas', 'd-tb'));
    s.append(lines(207, 80, ['marca fuerte', 'personal formado', 'buena liquidez'], 'd-ts', 18), lines(407, 80, ['costos altos', 'poca presencia digital', 'dependencia de 1 cliente'], 'd-ts', 18));
    s.append(lines(207, 205, ['mercado en crecimiento', 'cambio de hábitos', 'apoyo estatal'], 'd-ts', 18), lines(407, 205, ['nuevos competidores', 'subida del dólar', 'nueva ley'], 'd-ts', 18));
    s.append(text(60, 92, 'INTERNO', 'd-ts'), text(60, 217, 'EXTERNO', 'd-ts'));
    return wrap(s, 'Lo interno se puede cambiar; lo externo solo se puede anticipar y aprovechar. Lo importante es la decisión que se deriva.');
  },
  steeple() {
    const s = svg(560, 200, 'Marco STEEPLE', 'Siete factores del macroentorno: sociocultural, tecnológico, económico, ecológico/ambiental, político, legal y ético.');
    const f = [['S', 'Sociocultural', 'demografía, hábitos'], ['T', 'Tecnológico', 'automatización, IA'], ['E', 'Económico', 'inflación, tipo de cambio'], ['E', 'Ecológico', 'clima, residuos'], ['P', 'Político', 'estabilidad, impuestos'], ['L', 'Legal', 'leyes laborales, normas'], ['E', 'Ético', 'prácticas, reputación']];
    f.forEach(([l, a, b], i) => { const x = 6 + (i % 4) * 138, y = i < 4 ? 14 : 106; s.append(rect(x, y, 128, 82, 'd-box s' + ((i % 4) + 1)), text(x + 64, y + 30, l, 'd-big'), text(x + 64, y + 52, a, 'd-tb'), text(x + 64, y + 70, b, 'd-ts')); });
    return wrap(s, 'STEEPLE analiza el entorno externo (equivale a la «O» y la «A» del FODA). Mira qué factores afectan a ESTE caso, no los siete por rutina.');
  },
  ansoff() {
    const s = svg(520, 300, 'Matriz de Ansoff', 'Productos (actuales/nuevos) por mercados (actuales/nuevos): penetración, desarrollo de producto, desarrollo de mercado y diversificación.');
    s.append(rect(120, 40, 190, 100, 'd-box s4'), rect(315, 40, 190, 100, 'd-box s3'), rect(120, 145, 190, 100, 'd-box s2'), rect(315, 145, 190, 100, 'd-box s1'));
    s.append(text(215, 20, 'Productos actuales', 'd-tb'), text(410, 20, 'Productos nuevos', 'd-tb'));
    s.append(el('text', { x: 60, y: 90, class: 'd-tb', 'text-anchor': 'middle', transform: 'rotate(-90 60 90)' }, 'Mercados actuales'));
    s.append(el('text', { x: 60, y: 195, class: 'd-tb', 'text-anchor': 'middle', transform: 'rotate(-90 60 195)' }, 'Mercados nuevos'));
    s.append(text(215, 82, 'Penetración', 'd-tb'), text(215, 104, 'de mercado', 'd-tb'), text(215, 126, 'riesgo bajo', 'd-ts'));
    s.append(text(410, 82, 'Desarrollo', 'd-tb'), text(410, 104, 'de producto', 'd-tb'), text(410, 126, 'riesgo medio', 'd-ts'));
    s.append(text(215, 187, 'Desarrollo', 'd-tb'), text(215, 209, 'de mercado', 'd-tb'), text(215, 231, 'riesgo medio', 'd-ts'));
    s.append(text(410, 187, 'Diversificación', 'd-tb'), text(410, 209, 'relacionada / no rel.', 'd-ts'), text(410, 231, 'riesgo alto', 'd-ts'));
    return wrap(s, 'A mayor distancia de lo que ya haces, mayor riesgo. Elige según recursos y apetito de riesgo del caso.');
  },
  porter() {
    const s = svg(520, 300, 'Estrategias genéricas de Porter (solo NS)', 'Costo bajo o diferenciación, en mercado amplio o nicho: liderazgo en costos, diferenciación, enfoque en costos y enfoque de diferenciación.');
    s.append(rect(120, 40, 190, 100, 'd-box s3'), rect(315, 40, 190, 100, 'd-box s4'), rect(120, 145, 190, 100, 'd-box s2'), rect(315, 145, 190, 100, 'd-box s1'));
    s.append(text(215, 20, 'Menor costo', 'd-tb'), text(410, 20, 'Diferenciación', 'd-tb'));
    s.append(el('text', { x: 60, y: 90, class: 'd-tb', 'text-anchor': 'middle', transform: 'rotate(-90 60 90)' }, 'Mercado amplio'));
    s.append(el('text', { x: 60, y: 195, class: 'd-tb', 'text-anchor': 'middle', transform: 'rotate(-90 60 195)' }, 'Nicho'));
    s.append(text(215, 90, 'Liderazgo en costos', 'd-tb'), text(215, 112, 'economías de escala', 'd-ts'));
    s.append(text(410, 90, 'Diferenciación', 'd-tb'), text(410, 112, 'PVU: marca, calidad', 'd-ts'));
    s.append(text(215, 195, 'Enfoque en costos', 'd-tb'), text(215, 217, 'barato para un nicho', 'd-ts'));
    s.append(text(410, 195, 'Enfoque de dif.', 'd-tb'), text(410, 217, 'especializado, precio premium', 'd-ts'));
    s.append(text(260, 285, '«Atrapado en el medio»: ni barato ni diferenciado → bajos beneficios', 'd-ts'));
    return wrap(s, 'Contenido de ampliación NS: se evalúa en la Prueba 3 (y en el «modo escolar» de Prueba 1). Estas son las estrategias genéricas, no las cinco fuerzas.');
  },
  mix4p() {
    const s = svg(520, 260, 'Mezcla de marketing: 4P', 'Producto, precio, plaza y promoción en torno al cliente objetivo.');
    s.append(rect(190, 95, 140, 70, 'd-box s5'), text(260, 125, 'Cliente', 'd-tb'), text(260, 146, 'objetivo', 'd-tb'));
    s.append(rect(20, 14, 200, 66, 'd-box s4'), text(120, 42, 'Producto', 'd-tb'), text(120, 62, 'qué necesidad satisface', 'd-ts'));
    s.append(rect(300, 14, 200, 66, 'd-box s3'), text(400, 42, 'Precio', 'd-tb'), text(400, 62, 'cuánto valora el cliente', 'd-ts'));
    s.append(rect(20, 180, 200, 66, 'd-box s2'), text(120, 208, 'Plaza', 'd-tb'), text(120, 228, 'dónde y cómo lo consigue', 'd-ts'));
    s.append(rect(300, 180, 200, 66, 'd-box s1'), text(400, 208, 'Promoción', 'd-tb'), text(400, 228, 'cómo se entera y se convence', 'd-ts'));
    return wrap(s, 'Las 4P deben ser coherentes entre sí y con el mercado objetivo (un precio de prestigio con distribución masiva no encaja).');
  },
  segmentation() {
    const s = svg(540, 190, 'Segmentación de mercado', 'Del mercado total a segmentos por criterios y de ahí al mercado objetivo.');
    s.append(defs());
    s.append(rect(10, 40, 130, 110, 'd-box s5'), text(75, 90, 'Mercado', 'd-tb'), text(75, 110, 'total', 'd-tb'));
    s.append(arrow(142, 95, 190, 95));
    ['Demográfico', 'Geográfico', 'Psicográfico', 'Conductual'].forEach((a, i) => s.append(rect(192, 12 + i * 44, 140, 38, 'd-box s' + (i + 1)), text(262, 36 + i * 44, a, 'd-t')));
    s.append(arrow(334, 95, 380, 95));
    s.append(rect(382, 40, 148, 110, 'd-box s4'), text(456, 82, 'Mercado objetivo', 'd-tb'), text(456, 104, '(y nicho)', 'd-ts'), text(456, 126, 'mezcla a medida', 'd-ts'));
    return wrap(s, 'Dividir el mercado en grupos con necesidades parecidas permite ajustar producto, precio, plaza y promoción.');
  },
  stakeholders() {
    const s = svg(520, 320, 'Mapa de partes interesadas', 'Poder o influencia frente a interés: gestionar de cerca, mantener satisfechos, mantener informados, monitorear.');
    s.append(rect(60, 20, 215, 135, 'd-box s2'), rect(280, 20, 215, 135, 'd-box s1'), rect(60, 160, 215, 135, 'd-box s5'), rect(280, 160, 215, 135, 'd-box s4'));
    s.append(text(167, 46, 'Mantener satisfechos', 'd-tb'), text(387, 46, 'Gestionar de cerca', 'd-tb'), text(167, 186, 'Monitorear', 'd-tb'), text(387, 186, 'Mantener informados', 'd-tb'));
    s.append(lines(167, 72, ['gobierno, reguladores', 'bancos'], 'd-ts', 18), lines(387, 72, ['propietarios, gerentes', 'empleados clave, clientes'], 'd-ts', 18));
    s.append(lines(167, 212, ['público en general', 'proveedores menores'], 'd-ts', 18), lines(387, 212, ['comunidad local', 'ONG, empleados'], 'd-ts', 18));
    s.append(text(270, 312, 'INTERÉS en la empresa →', 'd-ts'));
    s.append(el('text', { x: 24, y: 158, class: 'd-ts', 'text-anchor': 'middle', transform: 'rotate(-90 24 158)' }, 'INFLUENCIA ↑'));
    return wrap(s, 'Las partes interesadas pueden tener intereses opuestos (accionistas: beneficio; comunidad: medio ambiente). Pesa cuál importa más en el caso.');
  },
  cashflow() {
    const s = svg(560, 230, 'Flujo de caja de tres meses', 'Tabla con entradas, salidas, flujo neto, saldo inicial y saldo final; el tercer mes muestra un déficit.');
    const cols = ['', 'Enero', 'Febrero', 'Marzo'];
    const rows = [['Entradas', '8 000', '7 000', '5 000'], ['Salidas', '6 000', '7 500', '9 000'], ['Flujo neto', '+2 000', '−500', '−4 000'], ['Saldo inicial', '3 000', '5 000', '4 500'], ['Saldo final', '5 000', '4 500', '500']];
    cols.forEach((c, i) => s.append(rect(10 + i * 135, 8, i === 0 ? 135 : 135, 34, 'd-box s5', 0), text(10 + i * 135 + 67, 30, c, 'd-tb')));
    rows.forEach((r, ri) => r.forEach((c, i) => { const hl = ri === 2 || ri === 4; s.append(rect(10 + i * 135, 44 + ri * 36, 135, 34, hl ? 'd-box s4' : 'd-box', 0), text(10 + i * 135 + 67, 66 + ri * 36, c, i === 0 || hl ? 'd-tb' : 'd-t')); }));
    s.append(text(280, 226, 'Saldo final = saldo inicial + flujo neto · El saldo final de un mes es el saldo inicial del siguiente', 'd-ts'));
    return wrap(s, 'El flujo de caja registra cuándo entra y sale el dinero. Un negocio rentable puede quedarse sin caja (liquidez ≠ beneficio).');
  },
  'finance-sources'() {
    const s = svg(560, 270, 'Mapa de fuentes de financiación', 'Fuentes internas y externas, a corto y largo plazo.');
    s.append(rect(110, 30, 215, 105, 'd-box s4'), rect(330, 30, 220, 105, 'd-box s3'), rect(110, 140, 215, 105, 'd-box s2'), rect(330, 140, 220, 105, 'd-box s1'));
    s.append(text(217, 20, 'Corto plazo', 'd-tb'), text(440, 20, 'Largo plazo', 'd-tb'));
    s.append(el('text', { x: 54, y: 82, class: 'd-tb', 'text-anchor': 'middle', transform: 'rotate(-90 54 82)' }, 'INTERNAS'));
    s.append(el('text', { x: 54, y: 192, class: 'd-tb', 'text-anchor': 'middle', transform: 'rotate(-90 54 192)' }, 'EXTERNAS'));
    s.append(lines(217, 62, ['Venta de activos', '(según el caso)'], 'd-ts', 18), lines(440, 62, ['Fondos personales', 'Beneficio retenido', 'Venta de activos'], 'd-ts', 18));
    s.append(lines(217, 170, ['Sobregiro', 'Crédito comercial'], 'd-ts', 18), lines(440, 170, ['Préstamo / hipoteca', 'Capital social, leasing', 'Crowdfunding, ángeles', 'Microfinanzas'], 'd-ts', 18));
    return wrap(s, 'Elige según costo, rapidez, control, riesgo y tamaño de la necesidad. Una necesidad de largo plazo (un edificio) pide fuente de largo plazo.');
  },
  scale() {
    const s = svg(540, 280, 'Costo medio y escala', 'La curva de costo medio baja con economías de escala y sube con deseconomías de escala.');
    s.append(defs());
    s.append(arrow(50, 245, 520, 245), arrow(50, 245, 50, 20));
    s.append(el('path', { d: 'M70 50 C 130 190, 200 215, 270 218 S 400 190, 490 90', class: 'd-curve', fill: 'none' }));
    s.append(text(530, 262, 'Producción', 'd-ts', 'end'), text(14, 28, 'Costo medio', 'd-ts', 'start'));
    s.append(rect(75, 80, 130, 46, 'd-box s4'), lines(140, 100, ['Economías de escala', 'costo medio baja'], 'd-ts', 14));
    s.append(rect(215, 120, 110, 40, 'd-box s5'), lines(270, 138, ['Escala', 'eficiente'], 'd-ts', 14));
    s.append(rect(370, 40, 140, 46, 'd-box s1'), lines(440, 60, ['Deseconomías de escala', 'costo medio sube'], 'd-ts', 14));
    return wrap(s, 'Crecer abarata el costo por unidad… hasta que la coordinación, la comunicación y la motivación empiezan a fallar.');
  },
  growth() {
    const s = svg(560, 230, 'Crecimiento interno y externo', 'Interno (orgánico) frente a externo (fusiones, adquisiciones, alianzas y franquicias).');
    s.append(rect(10, 30, 260, 180, 'd-box s4'), rect(290, 30, 260, 180, 'd-box s3'));
    s.append(text(140, 22, 'Interno (orgánico)', 'd-tb'), text(420, 22, 'Externo', 'd-tb'));
    s.append(lines(140, 62, ['Nuevos productos o mercados', 'con recursos propios', 'Más lento, menos riesgo', 'Mantiene el control'], 'd-t', 24), lines(420, 62, ['Fusión · Adquisición', 'Empresa conjunta (joint venture)', 'Franquicia', 'Más rápido, más riesgo y costo'], 'd-t', 24));
    return wrap(s, 'La opción depende de velocidad deseada, recursos, riesgo y cultura. Las adquisiciones pueden chocar culturalmente.');
  },
  timeline5() {
    const s = svg(580, 190, 'Cronograma de cinco años', 'Cinco fases con acciones, indicadores y riesgos.');
    s.append(defs());
    s.append(arrow(14, 70, 566, 70));
    ['Año 1', 'Año 2', 'Año 3', 'Año 4', 'Año 5'].forEach((a, i) => { const x = 22 + i * 110; s.append(el('circle', { cx: x + 44, cy: 70, r: 9, class: 'd-dot' }), rect(x, 96, 96, 78, 'd-box s' + ((i % 4) + 1)), text(x + 48, 24, a, 'd-tb')); });
    ['Estabilizar', 'Fortalecer', 'Crecer', 'Consolidar', 'Sostener'].forEach((a, i) => s.append(text(22 + i * 110 + 48, 124, a, 'd-tb'), text(22 + i * 110 + 48, 146, 'acción · KPI', 'd-ts'), text(22 + i * 110 + 48, 164, 'riesgo', 'd-ts')));
    return wrap(s, 'Cada año responde a un diagnóstico, usa evidencia y depende del anterior. Una tabla cronológica vacía no puntúa.');
  },
  bands() {
    const s = svg(540, 220, 'Bandas de puntuación de la Sección B', 'Escalera de seis bandas: 0, 1–2, 3–4, 5–6, 7–8 y 9–10.');
    const b = [['0', 'No alcanza', 10], ['1–2', 'Escasa comprensión', 30], ['3–4', 'Aplicación incorrecta; argumentos sin base', 55], ['5–6', 'Parcial y sesgado', 80], ['7–8', 'Fundamentado, moderadamente equilibrado', 108], ['9–10', 'Claro, equilibrado, con limitaciones', 140]];
    b.forEach(([a, d, h], i) => { const x = 8 + i * 88; s.append(rect(x, 190 - h, 82, h, 'd-box s' + (Math.min(i, 4) + 1), 6), text(x + 41, 186 - h + 18, a, 'd-tb')); });
    s.append(text(270, 212, 'El corrector hace un juicio global de la banda: no suma puntos por palabra, etiqueta o argumento.', 'd-ts'));
    return wrap(s, 'Para llegar a 9–10: enfoque, herramientas correctas, datos del caso, argumentos equilibrados y limitaciones.');
  },
  criteria() {
    const s = svg(540, 190, 'Criterios A–D de la pregunta de 17 puntos', 'A uso del material 4, B herramientas 4, C evaluación 6, D secuenciación 3.');
    [['A', 'Uso del material', 4], ['B', 'Herramientas y teorías', 4], ['C', 'Evaluación', 6], ['D', 'Secuenciación', 3]].forEach(([l, t, p], i) => { const w = p * 21; s.append(rect(150, 12 + i * 42, w, 34, 'd-box s' + (i + 1), 6), text(130, 34 + i * 42, `${l} · ${p} pt`, 'd-tb', 'end'), text(160, 34 + i * 42, t, 'd-t', 'start')); });
    s.append(text(270, 186, '4 + 4 + 6 + 3 = 17', 'd-tb'));
    return wrap(s, 'La evaluación (C) pesa más: valorar impacto en varias áreas y las relaciones entre ellas.');
  },
  'cause-effect'() {
    const s = svg(580, 150, 'Cadena desafío, evidencia, causa y consecuencia', 'Cuatro pasos para explicar un desafío.');
    s.append(defs());
    [['Desafío', 'nombre del problema'], ['Evidencia', 'dato del recurso (R2)'], ['Causa', 'porque…'], ['Consecuencia', 'por lo que la empresa…']].forEach(([a, b], i) => { const x = 8 + i * 144; s.append(rect(x, 30, 128, 80, 'd-box s' + (i + 1)), text(x + 64, 62, a, 'd-tb'), text(x + 64, 84, b, 'd-ts')); if (i < 3) s.append(arrow(x + 128, 70, x + 144, 70)); });
    s.append(text(290, 138, 'Nombrar un problema no es explicarlo: añade evidencia, causa y efecto en el negocio.', 'd-ts'));
    return wrap(s, '«Explicar» exige razones o causas. Usa esta cadena para cada desafío.');
  },
};
export const DIAGRAM_IDS = Object.keys(D);
export function diagram(id) {
  const f = D[id];
  if (!f) { const p = document.createElement('p'); p.className = 'muted'; p.textContent = 'Diagrama no disponible: ' + id; return p; }
  return f();
}
