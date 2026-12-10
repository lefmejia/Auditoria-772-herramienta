/*
 * app.js
 * Lógica de la herramienta: pide usuario y contraseña, guarda las respuestas, muestra el cuestionario,
 * calcula la calificación de cada atributo y el nivel de capacidad (0 a 5)
 * de cada proceso, y presenta los resultados.
 * El contenido (escala, valores y tipos de respuesta, explicaciones, niveles y procesos)
 * no está en este archivo: se carga desde datos.json al iniciar la aplicación.
 */

// ---------------------------------------------------------------
// 1. Estado de la aplicación y contenido cargado
// ---------------------------------------------------------------
const ARCHIVO_DATOS = 'datos.json';
const CLAVE_GUARDADO = 'autoevaluacion-ti-respuestas';  // respuestas del usuario
const CLAVE_DATOS = 'autoevaluacion-ti-datos';          // última copia válida de datos.json

// Contenido de datos.json. Se asigna en aplicarDatos() al iniciar.
let INFO, ESCALA, VALORES, NO_SE, TIPOS, EXPLICACION_CALIFICACION, EXPLICACION_NIVEL, NOTA_VALORACION, NIVELES, PROCESOS;

// estado.datos: datos del centro; estado.respuestas: { 'DSS02|DSS02.02': 'N', 'DSS02|PA2.1.1': 'L', ... }
let estado = { datos: {}, respuestas: {}, procesoActual: 0, pantalla: 'inicio' };

// Cada respuesta se identifica con el id del proceso y el id de la pregunta en datos.json.
// Así las respuestas guardadas no se mezclan si se reordenan o se agregan preguntas.
const claveDe = (idProceso, idPregunta) => `${idProceso}|${idPregunta}`;

function guardar() {
  try { localStorage.setItem(CLAVE_GUARDADO, JSON.stringify(estado)); } catch (e) { /* el navegador no permite guardar */ }
}

function cargar() {
  try {
    const texto = localStorage.getItem(CLAVE_GUARDADO);
    if (texto) estado = Object.assign(estado, JSON.parse(texto));
  } catch (e) { /* se empieza sin datos guardados */ }
}

// ---------------------------------------------------------------
// 2. Cálculos
// ---------------------------------------------------------------
// Porcentaje de logro de una respuesta (N, P, L, F o X).
const porcentajeDe = (valor) => VALORES.find(v => v.valor === valor).porcentaje;
// Opciones que se muestran para una pregunta: las de su tipo de respuesta más "No sé".
const opcionesDe = (pregunta) => [...TIPOS[pregunta.tipo].opciones, NO_SE];
// Texto de la respuesta elegida, según el tipo de la pregunta.
const textoRespuesta = (pregunta, valor) => (opcionesDe(pregunta).find(o => o.valor === valor) || NO_SE).texto;
const alMenosL = (letra) => letra === 'L' || letra === 'F';

// Convierte un porcentaje en una calificación de la escala.
// Se recorre de mayor a menor: si no llega al mínimo de una calificación, queda en la anterior.
function calificacionDe(porcentaje) {
  return ESCALA.find(e => porcentaje >= e.min);
}

// Califica un grupo de preguntas (las prácticas del PA 1.1 o las preguntas de un atributo).
// claves: lista de claves de respuesta; preguntas: lista paralela con los datos de cada pregunta.
function calificarGrupo(claves, preguntas) {
  let suma = 0, sinResponder = 0;
  const detalle = claves.map((clave, i) => {
    let valor = estado.respuestas[clave];
    if (!valor) { valor = 'X'; sinResponder++; } // sin respuesta = "No sé"
    suma += porcentajeDe(valor);
    return { pregunta: preguntas[i], valor };
  });
  const porcentaje = suma / claves.length;
  return { porcentaje, calificacion: calificacionDe(porcentaje), detalle, sinResponder };
}

// Evalúa un proceso completo según el modelo de capacidad de COBIT:
// - Nivel 1: el PA 1.1 (las prácticas del proceso) está al menos en L.
// - Nivel n (2 a 5): los atributos del nivel n están al menos en L
//   y todos los atributos de los niveles inferiores están en F.
// Los atributos de un nivel solo se evalúan (y se preguntan) si todos los inferiores están en F.
function evaluarProceso(proceso) {
  const pa11 = calificarGrupo(proceso.preguntas.map(q => claveDe(proceso.id, q.id)), proceso.preguntas);
  const atributos = [{ id: 'PA 1.1', nombre: 'Rendimiento del proceso', nivel: 1, ...pa11 }];
  let nivel = alMenosL(pa11.calificacion.letra) ? 1 : 0;
  let todosF = pa11.calificacion.letra === 'F';
  const nivelesDesbloqueados = []; // niveles cuyas preguntas deben mostrarse

  for (const n of NIVELES) {
    if (!todosF) break;               // no se puede evaluar este nivel
    nivelesDesbloqueados.push(n.nivel);
    const resultadosNivel = n.atributos.map(a => ({
      id: a.id, nombre: a.nombre, nivel: n.nivel,
      ...calificarGrupo(a.preguntas.map(q => claveDe(proceso.id, q.id)), a.preguntas),
    }));
    atributos.push(...resultadosNivel);
    if (!resultadosNivel.every(r => alMenosL(r.calificacion.letra))) break;
    nivel = n.nivel;
    todosF = resultadosNivel.every(r => r.calificacion.letra === 'F');
  }

  // Recomendaciones: todas las preguntas que no están en F, de los atributos evaluados.
  // Se ordenan por nivel y, dentro de cada nivel, de la respuesta más débil a la más fuerte.
  const orden = { N: 0, X: 0, P: 1, L: 2 };
  const mejoras = [];
  atributos.forEach(a => a.detalle.forEach(d => {
    if (d.valor in orden) mejoras.push({ ...d, atributo: a });
  }));
  mejoras.sort((a, b) => a.atributo.nivel - b.atributo.nivel || orden[a.valor] - orden[b.valor]);

  const sinResponder = atributos.reduce((s, a) => s + a.sinResponder, 0);
  return { proceso, pa11, atributos, nivel, nivelesDesbloqueados, mejoras, sinResponder };
}

// Cuenta las preguntas visibles (prácticas y niveles desbloqueados) y cuántas tienen respuesta.
function contarProceso(proceso) {
  const r = evaluarProceso(proceso);
  let total = proceso.preguntas.length;
  let respondidas = proceso.preguntas.filter(q => estado.respuestas[claveDe(proceso.id, q.id)]).length;
  NIVELES.filter(n => r.nivelesDesbloqueados.includes(n.nivel)).forEach(n => n.atributos.forEach(a => a.preguntas.forEach(q => {
    total++;
    if (estado.respuestas[claveDe(proceso.id, q.id)]) respondidas++;
  })));
  return { total, respondidas };
}

function contarRespondidas() {
  return PROCESOS.map(contarProceso).reduce((s, c) => ({ total: s.total + c.total, respondidas: s.respondidas + c.respondidas }), { total: 0, respondidas: 0 });
}

// ---------------------------------------------------------------
// 3. Utilidades de presentación
// ---------------------------------------------------------------
const $ = (id) => document.getElementById(id);

// Escapa texto para insertarlo de forma segura dentro de HTML.
function esc(texto) {
  return String(texto).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function mostrarPantalla(nombre) {
  ['inicio', 'cuestionario', 'resultados'].forEach(p => $(`pantalla-${p}`).classList.toggle('oculto', p !== nombre));
  estado.pantalla = nombre;
  guardar();
  window.scrollTo(0, 0);
}

// Genera el HTML de una pregunta con las opciones de su tipo de respuesta.
function htmlPregunta(clave, numero, pregunta) {
  const opciones = opcionesDe(pregunta).map(o => `
    <label class="opcion ${estado.respuestas[clave] === o.valor ? 'elegida' : ''}">
      <input type="radio" name="${esc(clave)}" value="${o.valor}" ${estado.respuestas[clave] === o.valor ? 'checked' : ''}>
      <span>${esc(o.texto)}</span>
    </label>`).join('');
  return `<fieldset class="pregunta">
    <legend><span class="numero">${numero}.</span> ${esc(pregunta.texto)}</legend>
    <div class="opciones">${opciones}</div>
  </fieldset>`;
}

// ---------------------------------------------------------------
// 4. Pantalla de inicio
// ---------------------------------------------------------------
function iniciarFormulario() {
  const d = estado.datos;
  $('campo-centro').value = d.centro || '';
  $('campo-persona').value = d.persona || '';
  $('campo-cargo').value = d.cargo || '';
  $('campo-fecha').value = d.fecha || new Date().toISOString().slice(0, 10);

  $('form-datos').addEventListener('submit', (ev) => {
    ev.preventDefault();
    estado.datos = {
      centro: $('campo-centro').value.trim(),
      persona: $('campo-persona').value.trim(),
      cargo: $('campo-cargo').value.trim(),
      fecha: $('campo-fecha').value,
    };
    mostrarPantalla('cuestionario');
    dibujarCuestionario();
  });
}

// ---------------------------------------------------------------
// 5. Pantalla del cuestionario
// ---------------------------------------------------------------
function dibujarListaProcesos() {
  $('lista-procesos').innerHTML = PROCESOS.map((p, i) => {
    const { total, respondidas } = contarProceso(p);
    const completo = respondidas === total;
    const clases = ['elemento-proceso', i === estado.procesoActual ? 'activo' : '', completo ? 'completo' : ''].join(' ');
    return `<li><button type="button" class="${clases}" data-indice="${i}">
      <span class="codigo">${p.id}</span>
      <span class="tema">${esc(p.tema)}</span>
      <span class="contador">${respondidas}/${total}</span>
    </button></li>`;
  }).join('');
}

function dibujarProcesoActual() {
  const p = PROCESOS[estado.procesoActual];
  const r = evaluarProceso(p);

  // Nivel 1: prácticas del proceso (atributo PA 1.1).
  let numero = 0;
  const practicas = p.preguntas.map(q =>
    htmlPregunta(claveDe(p.id, q.id), ++numero, q)).join('');

  // Niveles 2 a 5: solo los desbloqueados.
  const superiores = NIVELES.filter(n => r.nivelesDesbloqueados.includes(n.nivel)).map(n => `
    <div class="bloque-nivel">
      <h3>Nivel ${n.nivel}: ${esc(n.nombre)}</h3>
      <p class="nota">Estas preguntas aparecen porque el proceso cumple completamente el nivel anterior.</p>
      ${n.atributos.map(a => a.preguntas.map(q =>
        htmlPregunta(claveDe(p.id, q.id), ++numero, q)).join('')).join('')}
    </div>`).join('');

  $('proceso-actual').innerHTML = `
    <div class="tarjeta">
      <p class="etiqueta">Proceso ${estado.procesoActual + 1} de ${PROCESOS.length} · ${esc(p.tema)}</p>
      <h2>${p.id} ${esc(p.nombre)}</h2>
      <p>${esc(p.descripcion)}</p>
      <div class="bloque-nivel primero"><h3>Nivel 1: Proceso ejecutado</h3>${practicas}</div>
      ${superiores}
    </div>`;

  $('boton-anterior').disabled = estado.procesoActual === 0;
  $('boton-siguiente').classList.toggle('oculto', estado.procesoActual === PROCESOS.length - 1);
}

function actualizarProgreso() {
  const { total, respondidas } = contarRespondidas();
  $('texto-progreso').textContent = `${respondidas} de ${total} respondidas`;
  $('barra-progreso').style.width = `${(respondidas / total) * 100}%`;
}

function dibujarCuestionario() {
  $('aviso-pendientes').classList.add('oculto');
  dibujarListaProcesos();
  dibujarProcesoActual();
  actualizarProgreso();
}

function irAProceso(indice) {
  estado.procesoActual = Math.max(0, Math.min(PROCESOS.length - 1, indice));
  guardar();
  dibujarCuestionario();
  window.scrollTo(0, 0);
}

function iniciarCuestionario() {
  // Guardar cada respuesta al seleccionarla y redibujar, porque puede desbloquear o bloquear niveles.
  $('proceso-actual').addEventListener('change', (ev) => {
    if (ev.target.type !== 'radio') return;
    estado.respuestas[ev.target.name] = ev.target.value;
    guardar();
    dibujarProcesoActual();
    dibujarListaProcesos();
    actualizarProgreso();
  });

  $('lista-procesos').addEventListener('click', (ev) => {
    const boton = ev.target.closest('button[data-indice]');
    if (boton) irAProceso(Number(boton.dataset.indice));
  });

  $('boton-anterior').addEventListener('click', () => irAProceso(estado.procesoActual - 1));
  $('boton-siguiente').addEventListener('click', () => irAProceso(estado.procesoActual + 1));

  $('boton-resultados').addEventListener('click', () => {
    const { total, respondidas } = contarRespondidas();
    const aviso = $('aviso-pendientes');
    // La primera vez que faltan respuestas se avisa; si vuelve a pulsar, se continúa.
    if (respondidas < total && aviso.classList.contains('oculto')) {
      aviso.textContent = `Faltan ${total - respondidas} preguntas por responder. Si continúa, se contarán como "No sé". Pulse "Ver resultados" otra vez para continuar.`;
      aviso.classList.remove('oculto');
      return;
    }
    mostrarPantalla('resultados');
    dibujarResultados();
  });
}

// ---------------------------------------------------------------
// 6. Pantalla de resultados
// ---------------------------------------------------------------
// Nombre corto de un nivel, sin la palabra "Proceso": "Gestionado".
const nombreCorto = (n) => { const t = EXPLICACION_NIVEL[n].nombre.replace(/^Proceso\s+/i, ''); return t.charAt(0).toUpperCase() + t.slice(1); };
// Etiqueta de color con la valoración de un nivel para un centro educativo.
const valoracionHTML = (n) => EXPLICACION_NIVEL[n] && EXPLICACION_NIVEL[n].valoracion
  ? `<span class="valoracion tono-${esc(EXPLICACION_NIVEL[n].tono || 'gris')}">${esc(EXPLICACION_NIVEL[n].valoracion)}</span>` : '';
const sello = (letra, grande) => `<span class="sello ${grande ? 'grande ' : ''}sello-${letra}">${letra}</span>`;

function dibujarResultados() {
  const resultados = PROCESOS.map(evaluarProceso);
  const d = estado.datos;
  const fecha = d.fecha ? new Date(d.fecha + 'T12:00:00').toLocaleDateString('es-HN', { day: 'numeric', month: 'long', year: 'numeric' }) : '';

  // Cuántos procesos hay en cada nivel.
  const porNivel = [0, 1, 2, 3, 4, 5].map(n => ({ n, cantidad: resultados.filter(r => r.nivel === n).length })).filter(x => x.cantidad);
  const textoNiveles = porNivel.map(x => `<strong>${x.cantidad}</strong> en nivel ${x.n} (${EXPLICACION_NIVEL[x.n].nombre.toLowerCase()})`).join(', ');

  // Resumen general: una fila por proceso y una columna fija por atributo (perfil de capacidad).
  const columnas = [{ id: 'PA 1.1', nivel: 1 }, ...NIVELES.flatMap(n => n.atributos.map(a => ({ id: a.id, nivel: n.nivel })))];
  const gruposNivel = [1, ...NIVELES.map(n => n.nivel)].map(n => ({ n, cols: columnas.filter(c => c.nivel === n).length }));
  const celda = (r, c) => {
    const a = r.atributos.find(x => x.id === c.id);
    if (!a) return '<td class="celda vacia" title="No evaluado">–</td>';
    return `<td class="celda c-${a.calificacion.letra}" title="${esc(`${a.id}: ${a.calificacion.nombre} (${a.porcentaje.toFixed(1)} %)`)}">${a.calificacion.letra}</td>`;
  };
  const filas = resultados.map(r => `<tr>
      <td class="proceso"><strong>${r.proceso.id}</strong> ${esc(r.proceso.nombre)}</td>
      ${columnas.map(c => celda(r, c)).join('')}
      <td class="nivel-celda"><span class="nivel-num">${r.nivel}</span> ${nombreCorto(r.nivel)}<br>${valoracionHTML(r.nivel)}</td>
    </tr>`).join('');
  const tablaPerfil = `<div class="tabla-desplazable"><table class="tabla perfil">
    <thead>
      <tr><th rowspan="2">Proceso COBIT</th>${gruposNivel.map(g => `<th colspan="${g.cols}" class="grupo">Nivel ${g.n}</th>`).join('')}<th rowspan="2">Nivel de capacidad</th></tr>
      <tr>${columnas.map(c => `<th class="atributo">${c.id.replace('PA ', '')}</th>`).join('')}</tr>
    </thead>
    <tbody>${filas}</tbody>
  </table></div>
  <p class="leyenda">${ESCALA.map(e => `<span class="celda-leyenda c-${e.letra}">${e.letra}</span> ${e.nombre}`).join(' ')} <span class="celda-leyenda vacia">–</span> No evaluado. Los números de las columnas son los atributos de proceso (por ejemplo, 2.1 = PA 2.1). Pase el cursor sobre una calificación para ver su porcentaje.</p>`;

  // Qué significa cada nivel y qué tan satisfactorio es para un centro educativo.
  const tablaNiveles = `<div class="tabla-desplazable"><table class="tabla niveles">
    <thead><tr><th>Nivel</th><th>Qué significa</th><th>Para un centro educativo</th></tr></thead>
    <tbody>${[0, 1, 2, 3, 4, 5].filter(n => EXPLICACION_NIVEL[n]).map(n => {
      const e = EXPLICACION_NIVEL[n];
      return `<tr><td><strong>${n}</strong> ${esc(e.nombre)}</td><td>${esc(e.texto)}</td><td>${valoracionHTML(n)} ${esc(e.paraEscuela || '')}</td></tr>`;
    }).join('')}</tbody>
  </table></div>
  ${NOTA_VALORACION ? `<p><strong>${esc(NOTA_VALORACION)}</strong></p>` : ''}`;

  // Detalle por proceso
  const tarjetas = resultados.map(r => {
    const tablaAtributos = `<table class="tabla compacta">
      <thead><tr><th>Atributo</th><th>Nivel</th><th>Logro</th><th>Calificación</th></tr></thead>
      <tbody>${r.atributos.map(a => `<tr><td>${a.id} ${esc(a.nombre)}</td><td class="centro">${a.nivel}</td><td class="centro">${a.porcentaje.toFixed(1)} %</td><td class="centro">${sello(a.calificacion.letra)} ${a.calificacion.nombre}</td></tr>`).join('')}</tbody>
    </table>`;
    const fortalezas = r.pa11.detalle.filter(x => alMenosL(x.valor));
    const listaFortalezas = fortalezas.length
      ? `<h4>Fortalezas</h4><ul>${fortalezas.map(f => `<li>${esc(f.pregunta.practica)}</li>`).join('')}</ul>` : '';
    const mejoras = r.mejoras.length
      ? `<h4>Recomendaciones para mejorar</h4><ol class="recomendaciones">${r.mejoras.map(m => {
          const titulo = m.atributo.nivel === 1 ? m.pregunta.practica : `${m.atributo.id} ${m.atributo.nombre}`;
          const iso = m.atributo.nivel === 1 ? `<span class="iso">Control ISO/IEC 27001: ${esc(m.pregunta.iso)}</span>` : '';
          return `<li><strong>${esc(titulo)}</strong> <span class="respuesta">(respuesta: ${esc(textoRespuesta(m.pregunta, m.valor))})</span><br>${esc(m.pregunta.recomendacion)} ${iso}</li>`;
        }).join('')}</ol>`
      : '';
    const info = EXPLICACION_NIVEL[r.nivel];
    return `<article class="tarjeta resultado-proceso">
      <div class="cabecera-resultado">
        <h3>${r.proceso.id} ${esc(r.proceso.nombre)}</h3>
        <span class="nivel-grande">Nivel ${r.nivel}</span>
      </div>
      <p><strong>Nivel ${r.nivel} – ${info.nombre}:</strong> ${info.texto}</p>
      ${info.valoracion ? `<p><strong>Para un centro educativo:</strong> ${valoracionHTML(r.nivel)} ${esc(info.paraEscuela || '')}</p>` : ''}
      <p><strong>Calificación de las prácticas (PA 1.1):</strong> ${sello(r.pa11.calificacion.letra)} ${r.pa11.calificacion.nombre} (${r.pa11.porcentaje.toFixed(1)} %). ${EXPLICACION_CALIFICACION[r.pa11.calificacion.letra]}</p>
      ${tablaAtributos}
      ${r.sinResponder ? `<p class="aviso">${r.sinResponder} pregunta(s) sin responder se contaron como "No sé".</p>` : ''}
      <p><strong>Siguiente paso:</strong> ${info.siguiente}</p>
      ${listaFortalezas}
      ${mejoras}
    </article>`;
  }).join('');

  $('resultados').innerHTML = `
    <div class="tarjeta">
      <h2>Resultados de la autoevaluación</h2>
      <p><strong>${esc(d.centro || 'Centro educativo')}</strong>${fecha ? ' · ' + fecha : ''}</p>
      ${d.persona ? `<p>Respondió: ${esc(d.persona)}${d.cargo ? ', ' + esc(d.cargo) : ''}</p>` : ''}
      <p>De los ${resultados.length} procesos evaluados: ${textoNiveles}.</p>
      ${tablaPerfil}
      <h3>Qué significa cada nivel de capacidad</h3>
      ${tablaNiveles}
      <h3>Cómo se calcula</h3>
      <p>Cada respuesta equivale a una calificación y a un porcentaje de logro: la respuesta más baja (por ejemplo, "Nunca" o "No existe") y "No sé" valen ${porcentajeDe('N')} %, la segunda ${porcentajeDe('P')} %, la tercera ${porcentajeDe('L')} % y la más alta (por ejemplo, "Siempre" o "Completamente") ${porcentajeDe('F')} %. El logro de cada atributo es el promedio de sus preguntas, y la calificación se asigna con la escala de COBIT: N desde 0 %, P desde 15 %, L desde 50 % y F desde 85 %. Si el porcentaje no llega al mínimo de una calificación, se queda en la anterior.</p>
      <p>Un proceso alcanza un nivel cuando los atributos de ese nivel están al menos en L y todos los de los niveles inferiores están en F. El PA 1.1 se mide con las prácticas de cada proceso; los atributos de los niveles 2 a 5 solo se preguntan cuando todos los atributos inferiores están en F.</p>
    </div>
    ${tarjetas}`;
}

function iniciarResultados() {
  $('boton-editar').addEventListener('click', () => { mostrarPantalla('cuestionario'); dibujarCuestionario(); });
  $('boton-pdf').addEventListener('click', descargarPDF);
  $('boton-pdf-final').addEventListener('click', descargarPDF);
  $('boton-nueva').addEventListener('click', () => {
    if (!confirm('Se borrarán todas las respuestas guardadas. ¿Desea continuar?')) return;
    estado = { datos: {}, respuestas: {}, procesoActual: 0, pantalla: 'inicio' };
    guardar();
    limpiarFormulario();
    mostrarPantalla('inicio');
  });
}

function limpiarFormulario() {
  $('campo-centro').value = '';
  $('campo-persona').value = '';
  $('campo-cargo').value = '';
  $('campo-fecha').value = new Date().toISOString().slice(0, 10);
}

// ---------------------------------------------------------------
// 7. Resumen en PDF
// ---------------------------------------------------------------
// Genera un archivo PDF sin librerías externas. Se usan las fuentes estándar
// Helvetica y Helvetica-Bold, que todo lector de PDF incluye, con la codificación
// WinAnsi, que admite las letras del español (á, é, ñ, ¿, etc.).

// Ancho de cada carácter de Helvetica (unidades de 1/1000 del tamaño de letra), del 32 al 126.
const ANCHOS_HELVETICA = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];

// Convierte un carácter al código WinAnsi (las letras con acento coinciden con Latin-1).
const ESPECIALES_WINANSI = { '–': 150, '—': 151, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '…': 133, '€': 128 };
function codigoWinAnsi(ch) {
  if (ESPECIALES_WINANSI[ch]) return ESPECIALES_WINANSI[ch];
  const c = ch.charCodeAt(0);
  return c < 256 ? c : 63; // "?" si no existe en la fuente
}

// Ancho de un texto en puntos.
function anchoTexto(texto, tamano, negrita) {
  let total = 0;
  for (const ch of texto) {
    const base = ch.normalize('NFD')[0];          // "á" se mide como "a"
    const c = base.charCodeAt(0);
    total += (c >= 32 && c <= 126) ? ANCHOS_HELVETICA[c - 32] : 556;
  }
  return total * tamano / 1000 * (negrita ? 1.06 : 1);
}

// Divide un texto en líneas que caben en el ancho indicado.
function partirTexto(texto, tamano, ancho, negrita) {
  const lineas = [];
  let actual = '';
  String(texto).split(/\s+/).filter(Boolean).forEach(palabra => {
    const prueba = actual ? `${actual} ${palabra}` : palabra;
    if (anchoTexto(prueba, tamano, negrita) <= ancho || !actual) actual = prueba;
    else { lineas.push(actual); actual = palabra; }
  });
  if (actual) lineas.push(actual);
  return lineas.length ? lineas : [''];
}

// Prepara un texto para escribirlo dentro de un PDF: códigos WinAnsi y paréntesis escapados.
function textoPDF(texto) {
  let out = '';
  for (const ch of String(texto)) {
    const c = codigoWinAnsi(ch);
    const car = String.fromCharCode(c);
    out += (car === '(' || car === ')' || car === '\\') ? '\\' + car : car;
  }
  return out;
}

// Documento PDF sencillo: páginas tamaño carta con texto, rectángulos y líneas.
class DocumentoPDF {
  constructor() {
    this.ancho = 612; this.alto = 792; this.margen = 50;
    this.paginas = [];
    this.nuevaPagina();
  }
  nuevaPagina() { this.contenido = []; this.paginas.push(this.contenido); this.y = this.alto - this.margen; }
  // Si no caben "alto" puntos más en la página, empieza otra.
  espacio(alto) { if (this.y - alto < this.margen) this.nuevaPagina(); }
  color(rgb) { return rgb.map(v => (v / 255).toFixed(3)).join(' '); }
  texto(x, y, texto, tamano = 10, negrita = false, rgb = [29, 39, 51]) {
    this.contenido.push(`BT /${negrita ? 'F2' : 'F1'} ${tamano} Tf ${this.color(rgb)} rg ${x.toFixed(1)} ${y.toFixed(1)} Td (${textoPDF(texto)}) Tj ET`);
  }
  rectangulo(x, y, w, h, rgb) { this.contenido.push(`${this.color(rgb)} rg ${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re f`); }
  linea(x1, y1, x2, y2, rgb = [201, 211, 221]) { this.contenido.push(`${this.color(rgb)} RG 0.6 w ${x1} ${y1.toFixed(1)} m ${x2} ${y2.toFixed(1)} l S`); }
  // Escribe un párrafo con ajuste de línea y avanza la posición.
  parrafo(texto, { tamano = 10, negrita = false, rgb, sangria = 0, despues = 6 } = {}) {
    const lineas = partirTexto(texto, tamano, this.ancho - 2 * this.margen - sangria, negrita);
    lineas.forEach(l => { this.espacio(tamano + 3); this.y -= tamano + 3; this.texto(this.margen + sangria, this.y, l, tamano, negrita, rgb); });
    this.y -= despues;
  }
  // Arma el archivo: objetos, tabla de referencias (xref) y cola.
  generar() {
    const objetos = [];
    const agregar = (contenido) => { objetos.push(contenido); return objetos.length; };
    const catalogo = agregar(null), raiz = agregar(null);
    const f1 = agregar('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    const f2 = agregar('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    const total = this.paginas.length;
    const idsPaginas = this.paginas.map((c, i) => {
      const pie = `BT /F1 8 Tf 0.4 0.45 0.5 rg ${this.ancho - this.margen - 60} 30 Td (${textoPDF(`Página ${i + 1} de ${total}`)}) Tj ET`;
      const flujo = [...c, pie].join('\n');
      const idFlujo = agregar(`<< /Length ${flujo.length} >>\nstream\n${flujo}\nendstream`);
      return agregar(`<< /Type /Page /Parent ${raiz} 0 R /MediaBox [0 0 ${this.ancho} ${this.alto}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${idFlujo} 0 R >>`);
    });
    objetos[catalogo - 1] = `<< /Type /Catalog /Pages ${raiz} 0 R >>`;
    objetos[raiz - 1] = `<< /Type /Pages /Kids [${idsPaginas.map(id => `${id} 0 R`).join(' ')}] /Count ${total} >>`;
    let pdf = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
    const posiciones = objetos.map((o, i) => { const pos = pdf.length; pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; return pos; });
    const inicioXref = pdf.length;
    pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n` + posiciones.map(p => `${String(p).padStart(10, '0')} 00000 n \n`).join('');
    pdf += `trailer\n<< /Size ${objetos.length + 1} /Root ${catalogo} 0 R >>\nstartxref\n${inicioXref}\n%%EOF`;
    // Cada carácter del texto ya es un byte (0 a 255).
    const bytes = new Uint8Array(pdf.length);
    for (let i = 0; i < pdf.length; i++) bytes[i] = pdf.charCodeAt(i) & 255;
    return new Blob([bytes], { type: 'application/pdf' });
  }
}

// Colores de cada calificación y de la marca (iguales a styles.css).
const COLORES = { N: [179, 38, 30], P: [217, 130, 43], L: [46, 125, 50], F: [31, 78, 121], azul: [31, 78, 121], azulClaro: [220, 230, 240], suave: [91, 104, 118] };
const MAX_RECOMENDACIONES_PDF = 3;
// Colores de las valoraciones de cada nivel (fondo y texto), iguales a styles.css.
const TONOS_PDF = { rojo: [[249, 222, 220], [179, 38, 30]], naranja: [[252, 235, 216], [165, 93, 18]], verde: [[223, 240, 224], [46, 125, 50]], azul: [[219, 231, 243], [31, 78, 121]], morado: [[236, 228, 245], [91, 58, 138]], gris: [[238, 241, 244], [91, 104, 118]] };

// Dibuja la valoración de un nivel como una etiqueta de color.
function valoracionPDF(doc, x, y, n) {
  const e = EXPLICACION_NIVEL[n];
  if (!e || !e.valoracion) return;
  const [fondo, texto] = TONOS_PDF[e.tono] || TONOS_PDF.gris;
  doc.rectangulo(x, y - 3, anchoTexto(e.valoracion, 8, true) + 10, 12, fondo);
  doc.texto(x + 5, y, e.valoracion, 8, true, texto);
}

// Dibuja una calificación como un recuadro de color con la letra.
function selloPDF(doc, x, y, letra) {
  doc.rectangulo(x, y - 3, 14, 12, COLORES[letra] || COLORES.suave);
  doc.texto(x + 7 - anchoTexto(letra, 8, true) / 2, y, letra, 8, true, [255, 255, 255]);
}

function construirPDF() {
  const resultados = PROCESOS.map(evaluarProceso);
  const d = estado.datos;
  const fecha = d.fecha ? new Date(d.fecha + 'T12:00:00').toLocaleDateString('es-HN', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const doc = new DocumentoPDF();
  const m = doc.margen, anchoUtil = doc.ancho - 2 * m;

  // Encabezado
  doc.rectangulo(0, doc.alto - 70, doc.ancho, 70, COLORES.azul);
  doc.texto(m, doc.alto - 38, 'Autoevaluación de la gestión de TI', 18, true, [255, 255, 255]);
  doc.texto(m, doc.alto - 56, 'Resumen de resultados · COBIT, ITIL 4 e ISO/IEC 27001', 10, false, [220, 230, 240]);
  doc.y = doc.alto - 95;
  doc.parrafo(d.centro || 'Centro educativo', { tamano: 13, negrita: true, despues: 2 });
  const datos = [fecha && `Fecha: ${fecha}`, d.persona && `Respondió: ${d.persona}${d.cargo ? ', ' + d.cargo : ''}`].filter(Boolean).join('   ·   ');
  if (datos) doc.parrafo(datos, { tamano: 9.5, rgb: COLORES.suave, despues: 8 });

  const porNivel = [0, 1, 2, 3, 4, 5].map(n => ({ n, cantidad: resultados.filter(r => r.nivel === n).length })).filter(x => x.cantidad);
  doc.parrafo(`De los ${resultados.length} procesos evaluados: ` + porNivel.map(x => `${x.cantidad} en nivel ${x.n} (${EXPLICACION_NIVEL[x.n].nombre.toLowerCase()})`).join(', ') + '.', { despues: 10 });

  // Tabla resumen
  const col = { proceso: m, pa: m + 262, nivel: m + 322, valoracion: m + 420 };
  const encabezadoTabla = () => {
    doc.espacio(40);
    doc.rectangulo(m, doc.y - 16, anchoUtil, 18, COLORES.azulClaro);
    doc.texto(col.proceso + 4, doc.y - 11, 'Proceso COBIT', 9, true);
    doc.texto(col.pa + 4, doc.y - 11, 'PA 1.1', 9, true);
    doc.texto(col.nivel + 4, doc.y - 11, 'Nivel de capacidad', 9, true);
    doc.texto(col.valoracion + 4, doc.y - 11, 'Para la escuela', 9, true);
    doc.y -= 18;
  };
  encabezadoTabla();
  resultados.forEach(r => {
    // Código en negrita y nombre a su derecha, partido en líneas si no cabe.
    const lineas = partirTexto(r.proceso.nombre, 9, col.pa - col.proceso - 52);
    const alto = lineas.length * 11 + 6;
    if (doc.y - alto < doc.margen) { doc.nuevaPagina(); encabezadoTabla(); }
    const arriba = doc.y;
    doc.texto(col.proceso + 4, arriba - 11, r.proceso.id, 9, true);
    lineas.forEach((l, i) => doc.texto(col.proceso + 44, arriba - 11 - i * 11, l, 9));
    selloPDF(doc, col.pa + 4, arriba - 11, r.pa11.calificacion.letra);
    doc.texto(col.pa + 22, arriba - 11, `${r.pa11.porcentaje.toFixed(1)} %`, 8.5, false, COLORES.suave);
    doc.texto(col.nivel + 4, arriba - 11, `${r.nivel} – ${nombreCorto(r.nivel)}`, 9, r.nivel > 0);
    valoracionPDF(doc, col.valoracion + 4, arriba - 11, r.nivel);
    doc.y = arriba - alto;
    doc.linea(m, doc.y, m + anchoUtil, doc.y);
  });
  doc.y -= 8;
  doc.parrafo(`Escala de COBIT: ${ESCALA.map(e => `${e.letra} ${e.nombre.toLowerCase()} (${e.rango})`).join(', ')}. Un proceso alcanza un nivel cuando los atributos de ese nivel están al menos en L y todos los inferiores en F.`, { tamano: 8, rgb: COLORES.suave, despues: 14 });

  // Qué significa cada nivel y qué tan satisfactorio es para un centro educativo
  doc.espacio(60);
  doc.parrafo('Qué significa cada nivel de capacidad', { tamano: 13, negrita: true, rgb: COLORES.azul, despues: 6 });
  [0, 1, 2, 3, 4, 5].filter(n => EXPLICACION_NIVEL[n]).forEach(n => {
    const e = EXPLICACION_NIVEL[n];
    doc.espacio(40);
    const titulo = `Nivel ${n} – ${e.nombre}`;
    doc.y -= 12;
    doc.texto(m, doc.y, titulo, 10, true);
    valoracionPDF(doc, m + anchoTexto(titulo, 10, true) + 8, doc.y, n);
    doc.y -= 3;
    doc.parrafo(`${e.texto} ${e.paraEscuela || ''}`, { tamano: 9, sangria: 10, despues: 6 });
  });
  if (NOTA_VALORACION) doc.parrafo(NOTA_VALORACION, { tamano: 9.5, negrita: true, despues: 14 });

  // Recomendaciones principales por proceso
  doc.espacio(40);
  doc.parrafo('Recomendaciones principales', { tamano: 13, negrita: true, rgb: COLORES.azul, despues: 4 });
  doc.parrafo(`Para cada proceso se muestran hasta ${MAX_RECOMENDACIONES_PDF} recomendaciones, empezando por las prácticas más débiles. La lista completa está en la herramienta.`, { tamano: 9, rgb: COLORES.suave, despues: 8 });
  resultados.forEach(r => {
    doc.espacio(60);
    doc.linea(m, doc.y, m + anchoUtil, doc.y, COLORES.azulClaro);
    doc.y -= 4;
    doc.parrafo(`${r.proceso.id} ${r.proceso.nombre} — Nivel ${r.nivel}`, { tamano: 10.5, negrita: true, despues: 2 });
    const principales = r.mejoras.slice(0, MAX_RECOMENDACIONES_PDF);
    if (!principales.length) doc.parrafo(EXPLICACION_NIVEL[r.nivel].siguiente, { tamano: 9.5, sangria: 10, despues: 8 });
    principales.forEach((mj, i) => {
      const titulo = mj.atributo.nivel === 1 ? mj.pregunta.practica : `${mj.atributo.id} ${mj.atributo.nombre}`;
      const iso = mj.atributo.nivel === 1 && mj.pregunta.iso ? ` (ISO/IEC 27001: ${mj.pregunta.iso})` : '';
      doc.parrafo(`${i + 1}. ${titulo}`, { tamano: 9, negrita: true, sangria: 10, despues: 0 });
      doc.parrafo(mj.pregunta.recomendacion + iso, { tamano: 9.5, sangria: 22, despues: i === principales.length - 1 ? 10 : 4 });
    });
  });
  return doc.generar();
}

// Genera el PDF y lo descarga con un nombre que incluye el centro y la fecha.
function descargarPDF() {
  const blob = construirPDF();
  const limpio = (t) => (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const nombre = ['Autoevaluacion-TI', limpio(estado.datos.centro), estado.datos.fecha].filter(Boolean).join('_') + '.pdf';
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(blob);
  enlace.download = nombre;
  document.body.appendChild(enlace);
  enlace.click();
  setTimeout(() => { URL.revokeObjectURL(enlace.href); enlace.remove(); }, 1000);
}

// ---------------------------------------------------------------
// 8. Carga y validación de datos.json
// ---------------------------------------------------------------

// Revisa que datos.json tenga la estructura que espera la aplicación.
// Devuelve una lista de errores; si está vacía, los datos son válidos.
function validarDatos(d) {
  const errores = [];
  const esTexto = (v) => typeof v === 'string' && v.trim() !== '';
  if (!d || typeof d !== 'object') return ['El archivo no contiene un objeto JSON.'];

  if (!Array.isArray(d.escala) || !d.escala.length) errores.push('Falta "escala" o está vacía.');
  else {
    d.escala.forEach((e, i) => {
      if (!esTexto(e.letra) || !esTexto(e.nombre) || typeof e.min !== 'number') errores.push(`escala[${i}]: debe tener "letra", "nombre" y "min" (número).`);
    });
    if (!d.escala.some(e => e.min === 0)) errores.push('La escala debe tener una calificación con "min": 0.');
  }
  // Valores: porcentaje de logro de cada respuesta. Deben existir N, P, L, F y X ("No sé").
  if (!Array.isArray(d.valores)) errores.push('Falta "valores".');
  else {
    d.valores.forEach((v, i) => { if (!esTexto(v.valor) || typeof v.porcentaje !== 'number') errores.push(`valores[${i}]: debe tener "valor" y "porcentaje" (número).`); });
    ['N', 'P', 'L', 'F', 'X'].forEach(l => { if (!d.valores.some(v => v.valor === l)) errores.push(`valores: falta el porcentaje de "${l}".`); });
  }
  if (!d.noSe || d.noSe.valor !== 'X' || !esTexto(d.noSe.texto)) errores.push('Falta "noSe" con "valor": "X" y su "texto".');
  // Tipos de respuesta: cada uno con sus opciones, que solo pueden usar los valores definidos.
  const tipos = d.tiposRespuesta && typeof d.tiposRespuesta === 'object' ? d.tiposRespuesta : null;
  if (!tipos || !Object.keys(tipos).length) errores.push('Falta "tiposRespuesta".');
  else Object.entries(tipos).forEach(([nombre, t]) => {
    if (!Array.isArray(t.opciones) || t.opciones.length < 2) { errores.push(`Tipo de respuesta "${nombre}": debe tener al menos dos opciones.`); return; }
    t.opciones.forEach((o, i) => {
      if (!esTexto(o.valor) || !esTexto(o.texto)) errores.push(`Tipo "${nombre}", opción ${i + 1}: debe tener "valor" y "texto".`);
      else if (Array.isArray(d.valores) && !d.valores.some(v => v.valor === o.valor)) errores.push(`Tipo "${nombre}", opción ${i + 1}: el valor "${o.valor}" no está en "valores".`);
    });
  });
  const revisarTipo = (q, donde) => { if (tipos && !tipos[q.tipo]) errores.push(`${donde}: el tipo de respuesta "${q.tipo}" no existe en "tiposRespuesta".`); };

  const letras = Array.isArray(d.escala) ? d.escala.map(e => e.letra) : [];
  if (!d.explicacionCalificacion) errores.push('Falta "explicacionCalificacion".');
  else letras.forEach(l => { if (!esTexto(d.explicacionCalificacion[l])) errores.push(`explicacionCalificacion: falta el texto de "${l}".`); });
  if (!d.explicacionNivel) errores.push('Falta "explicacionNivel".');

  const nivelesDisponibles = [0, 1];
  if (!Array.isArray(d.niveles)) errores.push('Falta "niveles" (puede ser una lista vacía).');
  else d.niveles.forEach((n, i) => {
    if (typeof n.nivel !== 'number' || !esTexto(n.nombre)) errores.push(`niveles[${i}]: debe tener "nivel" (número) y "nombre".`);
    else nivelesDisponibles.push(n.nivel);
    if (!Array.isArray(n.atributos) || !n.atributos.length) errores.push(`niveles[${i}]: falta "atributos".`);
    else n.atributos.forEach((a, j) => {
      if (!esTexto(a.id) || !esTexto(a.nombre)) errores.push(`niveles[${i}].atributos[${j}]: debe tener "id" y "nombre".`);
      if (!Array.isArray(a.preguntas) || !a.preguntas.length) errores.push(`Atributo ${a.id || j}: no tiene preguntas.`);
      else a.preguntas.forEach((q, k) => {
        if (!esTexto(q.id) || !esTexto(q.texto) || !esTexto(q.recomendacion)) errores.push(`Atributo ${a.id || j}, pregunta ${k + 1}: debe tener "id", "texto" y "recomendacion".`);
        revisarTipo(q, `Atributo ${a.id || j}, pregunta ${k + 1}`);
      });
    });
  });
  if (d.explicacionNivel) nivelesDisponibles.forEach(n => {
    const e = d.explicacionNivel[n];
    if (!e || !esTexto(e.nombre) || !esTexto(e.texto) || !esTexto(e.siguiente)) errores.push(`explicacionNivel: el nivel ${n} debe tener "nombre", "texto" y "siguiente".`);
  });

  const idsNiveles = Array.isArray(d.niveles) ? d.niveles.flatMap(n => (n.atributos || []).flatMap(a => (a.preguntas || []).map(q => q.id))) : [];
  if (!Array.isArray(d.procesos) || !d.procesos.length) errores.push('Falta "procesos" o está vacía.');
  else {
    const idsProcesos = new Set();
    d.procesos.forEach((p, i) => {
      const nombre = p.id || `procesos[${i}]`;
      ['id', 'nombre', 'tema', 'descripcion'].forEach(c => { if (!esTexto(p[c])) errores.push(`${nombre}: falta "${c}".`); });
      if (idsProcesos.has(p.id)) errores.push(`El id de proceso "${p.id}" está repetido.`);
      idsProcesos.add(p.id);
      if (!Array.isArray(p.preguntas) || !p.preguntas.length) { errores.push(`${nombre}: no tiene preguntas.`); return; }
      const ids = new Set(idsNiveles);
      p.preguntas.forEach((q, k) => {
        ['id', 'practica', 'texto', 'recomendacion'].forEach(c => { if (!esTexto(q[c])) errores.push(`${nombre}, pregunta ${k + 1}: falta "${c}".`); });
        revisarTipo(q, `${nombre}, pregunta ${k + 1}`);
        if (ids.has(q.id)) errores.push(`${nombre}: el id de pregunta "${q.id}" está repetido.`);
        ids.add(q.id);
      });
    });
  }
  return errores;
}

// Asigna el contenido validado a las variables que usa la aplicación.
function aplicarDatos(d) {
  INFO = { version: d.version || '', actualizado: d.actualizado || '' };
  ESCALA = [...d.escala].sort((a, b) => b.min - a.min); // de mayor a menor mínimo
  VALORES = d.valores;
  NO_SE = d.noSe;
  TIPOS = d.tiposRespuesta;
  EXPLICACION_CALIFICACION = d.explicacionCalificacion;
  EXPLICACION_NIVEL = d.explicacionNivel;
  NOTA_VALORACION = d.notaValoracion || '';
  NIVELES = [...d.niveles].sort((a, b) => a.nivel - b.nivel);
  PROCESOS = d.procesos;
  const textoVersion = [INFO.version && `versión ${INFO.version}`, INFO.actualizado && `actualizado el ${INFO.actualizado}`].filter(Boolean).join(', ');
  $('version-datos').textContent = textoVersion ? `Contenido: ${textoVersion}.` : '';
  $('texto-procesos').textContent = PROCESOS.length;
}

// Procesa el texto de un archivo de datos: lo convierte, lo valida y, si es válido, lo aplica.
function usarTextoDatos(texto) {
  let d;
  try { d = JSON.parse(texto); } catch (e) { return [`El archivo no es un JSON válido: ${e.message}`]; }
  const errores = validarDatos(d);
  if (errores.length) return errores;
  aplicarDatos(d);
  try { localStorage.setItem(CLAVE_DATOS, texto); } catch (e) { /* sin copia local */ }
  return [];
}

// Muestra la pantalla para elegir datos.json a mano, con el motivo y los errores encontrados.
function mostrarCargaManual(motivo, errores) {
  ['inicio', 'cuestionario', 'resultados'].forEach(p => $(`pantalla-${p}`).classList.add('oculto'));
  $('pantalla-carga').classList.remove('oculto');
  $('motivo-carga').textContent = motivo;
  $('errores-carga').innerHTML = (errores || []).map(e => `<li>${esc(e)}</li>`).join('');
  $('errores-carga').classList.toggle('oculto', !(errores && errores.length));
  let copia = null;
  try { copia = localStorage.getItem(CLAVE_DATOS); } catch (e) { /* sin copia */ }
  $('boton-copia').classList.toggle('oculto', !copia);
}

// Intenta cargar datos.json desde la misma carpeta. Si el navegador no lo permite
// (por ejemplo, al abrir index.html con doble clic), se pide elegir el archivo.
async function cargarDatos() {
  try {
    const respuesta = await fetch(`${ARCHIVO_DATOS}?v=${Date.now()}`, { cache: 'no-store' });
    if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
    const errores = usarTextoDatos(await respuesta.text());
    if (errores.length) { mostrarCargaManual(`El archivo ${ARCHIVO_DATOS} tiene errores. Corríjalo y vuelva a abrir la página, o elija otro archivo.`, errores); return false; }
    return true;
  } catch (e) {
    mostrarCargaManual(`El navegador no permitió leer ${ARCHIVO_DATOS} automáticamente. Esto es normal cuando la página se abre con doble clic. Elija el archivo ${ARCHIVO_DATOS} de la carpeta de la herramienta.`);
    return false;
  }
}

function iniciarCargaManual(continuar) {
  $('archivo-datos').addEventListener('change', (ev) => {
    const archivo = ev.target.files[0];
    if (!archivo) return;
    const lector = new FileReader();
    lector.onload = () => {
      const errores = usarTextoDatos(lector.result);
      if (errores.length) { mostrarCargaManual(`El archivo ${archivo.name} tiene errores.`, errores); ev.target.value = ''; return; }
      $('pantalla-carga').classList.add('oculto');
      continuar();
    };
    lector.readAsText(archivo, 'UTF-8');
  });
  $('boton-copia').addEventListener('click', () => {
    let copia = null;
    try { copia = localStorage.getItem(CLAVE_DATOS); } catch (e) { /* sin copia */ }
    if (!copia || usarTextoDatos(copia).length) return;
    $('pantalla-carga').classList.add('oculto');
    continuar();
  });
}

// ---------------------------------------------------------------
// 9. Acceso con usuario y contraseña
// ---------------------------------------------------------------
// Usuarios autorizados (el usuario, en minúsculas). De cada contraseña se guarda
// solo su huella SHA-256, nunca la contraseña. Para agregar un usuario o cambiar
// una contraseña: abra la herramienta, presione F12, vaya a la Consola y escriba
//   huellaClave('usuario', 'contraseña nueva')
// Copie el resultado en "huella" y guarde este archivo.
// Este acceso corre en el navegador, sin servidor: impide el uso casual, pero
// quien tenga los archivos puede saltarlo. No cifra las respuestas guardadas.
const USUARIOS = [
  { usuario: 'admin', huella: '8bd35b46b8f5cc2e106a7e0a3a69a0012234bbf13e334806564d1a9782ef81f6' },
];
const CLAVE_SESION = 'autoevaluacion-ti-sesion';  // usuario con sesión abierta; se borra al cerrar la pestaña

// SHA-256 de un texto (UTF-8), en hexadecimal. Se calcula aquí y no con crypto.subtle
// porque el navegador solo ofrece crypto.subtle en https o localhost.
function sha256(texto) {
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const bytes = new TextEncoder().encode(texto);
  const total = Math.ceil((bytes.length + 9) / 64) * 64;  // mensaje + 0x80 + 8 bytes de largo, en bloques de 64
  const mensaje = new Uint8Array(total);
  mensaje.set(bytes);
  mensaje[bytes.length] = 0x80;
  const vista = new DataView(mensaje.buffer);
  vista.setUint32(total - 8, Math.floor(bytes.length / 0x20000000));  // largo en bits, parte alta
  vista.setUint32(total - 4, (bytes.length * 8) >>> 0);               // largo en bits, parte baja
  const rotar = (x, n) => (x >>> n) | (x << (32 - n));
  const W = new Uint32Array(64);
  for (let i = 0; i < total; i += 64) {
    for (let t = 0; t < 16; t++) W[t] = vista.getUint32(i + t * 4);
    for (let t = 16; t < 64; t++) {
      const s0 = rotar(W[t - 15], 7) ^ rotar(W[t - 15], 18) ^ (W[t - 15] >>> 3);
      const s1 = rotar(W[t - 2], 17) ^ rotar(W[t - 2], 19) ^ (W[t - 2] >>> 10);
      W[t] = W[t - 16] + s0 + W[t - 7] + s1;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let t = 0; t < 64; t++) {
      const t1 = (h + (rotar(e, 6) ^ rotar(e, 11) ^ rotar(e, 25)) + ((e & f) ^ (~e & g)) + K[t] + W[t]) | 0;
      const t2 = ((rotar(a, 2) ^ rotar(a, 13) ^ rotar(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    [a, b, c, d, e, f, g, h].forEach((v, j) => { H[j] = (H[j] + v) | 0; });
  }
  return H.map(v => (v >>> 0).toString(16).padStart(8, '0')).join('');
}

// Huella de una contraseña. Incluye el usuario, así dos usuarios con la misma contraseña tienen huellas distintas.
function huellaClave(usuario, clave) {
  return sha256(`autoevaluacion-ti|${usuario.trim().toLowerCase()}|${clave}`);
}

// Usuario con sesión abierta en esta pestaña, si sigue en la lista de usuarios autorizados.
function usuarioEnSesion() {
  let usuario = null;
  try { usuario = sessionStorage.getItem(CLAVE_SESION); } catch (e) { /* sin sesión guardada */ }
  return USUARIOS.some(u => u.usuario === usuario) ? usuario : null;
}

function mostrarSesion(usuario) {
  $('sesion-usuario').textContent = usuario;
  $('sesion').classList.remove('oculto');
}

// Pide usuario y contraseña antes de cargar la herramienta. continuar() se llama al entrar.
function iniciarAcceso(continuar) {
  $('boton-salir').addEventListener('click', () => {
    try { sessionStorage.removeItem(CLAVE_SESION); } catch (e) { /* nada que borrar */ }
    location.reload();
  });

  const usuario = usuarioEnSesion();
  if (usuario) { mostrarSesion(usuario); continuar(); return; }

  $('pantalla-login').classList.remove('oculto');
  $('campo-usuario').focus();
  $('form-login').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const nombre = $('campo-usuario').value.trim().toLowerCase();
    const huella = huellaClave(nombre, $('campo-clave').value);
    const autorizado = USUARIOS.find(u => u.usuario === nombre && u.huella === huella);
    if (!autorizado) {
      $('error-login').classList.remove('oculto');
      $('campo-clave').value = '';
      $('campo-clave').focus();
      return;
    }
    try { sessionStorage.setItem(CLAVE_SESION, autorizado.usuario); } catch (e) { /* la sesión dura hasta recargar */ }
    $('pantalla-login').classList.add('oculto');
    mostrarSesion(autorizado.usuario);
    continuar();
  });
}

// ---------------------------------------------------------------
// 10. Arranque
// ---------------------------------------------------------------
function arrancar() {
  cargar();
  iniciarFormulario();
  iniciarCuestionario();
  iniciarResultados();
  // Volver a la pantalla donde se quedó el usuario.
  if (estado.pantalla === 'cuestionario') { mostrarPantalla('cuestionario'); dibujarCuestionario(); }
  else if (estado.pantalla === 'resultados') { mostrarPantalla('resultados'); dibujarResultados(); }
  else mostrarPantalla('inicio');
}

// Primero se pide el acceso; después se cargan los datos y se muestran las pantallas.
document.addEventListener('DOMContentLoaded', () => {
  iniciarAcceso(async () => {
    iniciarCargaManual(arrancar);
    if (await cargarDatos()) arrancar();
  });
});
