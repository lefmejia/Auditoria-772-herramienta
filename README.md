# Autoevaluación de la gestión de TI para centros educativos

Aplicación web para que un centro educativo evalúe por su cuenta la gestión de su tecnología. Está basada en el modelo de capacidad de procesos de **COBIT**, las prácticas de **ITIL 4** y los controles del Anexo A de **ISO/IEC 27001:2022**.

El cuestionario básico tiene 56 preguntas sobre 13 procesos de COBIT. Con las respuestas, la herramienta calcula la calificación de cada atributo de proceso (N, P, L o F) y el nivel de capacidad de cada proceso, del 0 al 5. Cuando un proceso alcanza completamente un nivel, aparecen preguntas adicionales para evaluar el siguiente. Al final muestra qué significan los resultados, qué tan satisfactorio es cada nivel para un centro educativo y recomendaciones para mejorar, y permite descargar un resumen en PDF.

- Funciona solo en el navegador: no necesita base de datos, instalación ni conexión a internet.
- No usa librerías externas. Está escrita en HTML, CSS y JavaScript.
- Todo el contenido (procesos, preguntas, recomendaciones, escala y textos) está en `datos.json`, que se puede actualizar sin tocar el código.

## Contenido

- [Archivos](#archivos)
- [Cómo ejecutarla](#cómo-ejecutarla)
- [Cómo publicarla](#cómo-publicarla)
- [Acceso con usuario y contraseña](#acceso-con-usuario-y-contraseña)
- [Procesos evaluados](#procesos-evaluados)
- [Cómo se evalúa](#cómo-se-evalúa)
- [Estructura de datos.json](#estructura-de-datosjson)
- [Cómo actualizar el contenido](#cómo-actualizar-el-contenido)
- [Funcionamiento del código](#funcionamiento-del-código)
- [Limitaciones](#limitaciones)

## Archivos

| Archivo | Contenido | Cuándo modificarlo |
|---|---|---|
| `index.html` | Estructura de la página: pantallas de carga de datos, inicio, cuestionario y resultados. | Para cambiar textos fijos, como el título o las instrucciones. |
| `styles.css` | Apariencia: colores, distribución, versión para celular y formato de impresión. | Para cambiar colores o el diseño. |
| `app.js` | Lógica: pide usuario y contraseña, carga y valida `datos.json`, muestra el cuestionario, calcula los resultados y genera el PDF. | Solo si se quiere cambiar cómo funciona la herramienta. |
| `datos.json` | Todo el contenido de la evaluación. | Cada vez que se actualicen los procesos, las preguntas o la forma de evaluar. |
| `iniciar-servidor.bat` / `iniciar-servidor.sh` | Inician un servidor local con Python y abren la herramienta. | Solo para usarla en una computadora; no se publican. |

## Cómo ejecutarla

Todos los archivos deben estar en la misma carpeta.

### Opción 1: con un servidor local (recomendada)

Los navegadores no permiten que una página abierta con doble clic lea otros archivos por su cuenta. Con un servidor local, `datos.json` se carga solo.

- **Windows:** doble clic en `iniciar-servidor.bat`. Se abre la ventana del servidor y luego el navegador. Para detenerlo, cierre esa ventana.
- **macOS o Linux:** ejecute `./iniciar-servidor.sh` en una terminal. Para detenerlo, presione `Ctrl+C`.
- **Visual Studio Code:** con la extensión Live Server, clic derecho en `index.html` → *Open with Live Server*.

Los archivos de inicio requieren Python 3 y ejecutan:

```sh
python -m http.server 8000
```

La herramienta queda disponible en <http://localhost:8000/index.html>.

### Opción 2: con doble clic en `index.html`

Aparece la pantalla **"Cargar el contenido de la herramienta"**, donde se elige el archivo `datos.json`. La herramienta guarda una copia del último archivo cargado, que se puede reutilizar con el botón **"Usar la última versión cargada"**. Si `datos.json` cambia, hay que volver a elegirlo.

## Cómo publicarla

Cualquier servicio de páginas estáticas sirve (GitHub Pages, Netlify, el servidor de la institución). Solo hay que subir estos cuatro archivos a la misma carpeta:

```
index.html
styles.css
app.js
datos.json
```

Los archivos `iniciar-servidor` no son necesarios al publicar, porque el hosting ya funciona como servidor. Para actualizar el contenido basta con reemplazar `datos.json`: la aplicación lo pide sin caché, así que los usuarios ven la versión nueva al recargar.

## Acceso con usuario y contraseña

Al abrir la herramienta se pide usuario y contraseña. La sesión dura mientras la pestaña esté abierta; el botón **Cerrar sesión** del encabezado la termina antes.

Los usuarios autorizados están al inicio de la parte 9 de `app.js`, en la lista `USUARIOS`. De cada contraseña se guarda solo su huella SHA-256, nunca la contraseña:

```js
const USUARIOS = [
  { usuario: 'admin', huella: '8bd35b46...' },
];
```

Para cambiar una contraseña o agregar un usuario:

1. Abra la herramienta e inicie sesión. Presione **F12** y vaya a la pestaña **Consola**.
2. Escriba `huellaClave('usuario', 'contraseña nueva')` y presione Enter.
3. Copie el resultado en `huella` (con el usuario en minúsculas) y guarde `app.js`.

El usuario no distingue mayúsculas; la contraseña sí.

> Este acceso funciona en el navegador, sin servidor. Evita el uso casual de la herramienta, pero quien tenga los archivos puede saltarlo. Tampoco cifra las respuestas, que quedan guardadas en el navegador. Para una protección real, publíquela detrás de un servidor con autenticación.

## Procesos evaluados

| Proceso COBIT | Tema | Preguntas |
|---|---|---|
| APO01 Gestionar el Marco de Gestión de TI | Organización y políticas | 5 |
| APO07 Gestionar los Recursos Humanos | Personal de TI | 4 |
| APO10 Gestionar los Proveedores | Proveedores | 4 |
| APO12 Gestionar el Riesgo | Riesgos | 3 |
| APO13 Gestionar la Seguridad | Seguridad (gestión) | 3 |
| BAI06 Gestionar los Cambios | Cambios | 3 |
| BAI09 Gestionar los Activos | Inventario y activos | 4 |
| DSS01 Gestionar las Operaciones | Operación de la infraestructura | 3 |
| DSS02 Gestionar las Peticiones y los Incidentes del Servicio | Soporte técnico | 7 |
| DSS03 Gestionar los Problemas | Fallas repetidas | 3 |
| DSS04 Gestionar la Continuidad | Respaldos y continuidad | 5 |
| DSS05 Gestionar los Servicios de Seguridad | Seguridad (práctica) | 7 |
| DSS06 Gestionar los Controles de los Procesos del Negocio | Sistemas y datos | 5 |

Cada pregunta corresponde a una práctica de COBIT y tiene asociada una práctica de ITIL 4, los controles de ISO/IEC 27001 relacionados y una recomendación. Esas referencias no se muestran en el cuestionario; se usan en los resultados.

## Cómo se evalúa

### Tipos de respuesta

Cada pregunta usa el tipo de respuesta que corresponde a lo que pregunta. Todas incluyen además la opción **"No sé"**.

| Tipo | Se usa para | N | P | L | F |
|---|---|---|---|---|---|
| `frecuencia` | Actividades que se realizan | Nunca | A veces o de manera informal | Casi siempre, con algunas fallas | Siempre, de forma sistemática |
| `existencia` | Documentos, listas, inventarios o planes | No existe | Existe, pero está incompleto o desactualizado | Existe y está casi completo, con algunos vacíos | Existe, está completo y actualizado |
| `cobertura` | Medidas para varios equipos, personas o casos | En ningún caso | En algunos casos | En la mayoría de los casos | En todos los casos |
| `grado` | Condiciones que se cumplen en mayor o menor medida | No | Solo en parte | En su mayor parte, con algunas debilidades | Completamente |

### Calificación

Cada respuesta vale un porcentaje de logro, que es el punto medio del rango de su calificación. "No sé" y las preguntas sin responder valen lo mismo que la respuesta más baja, porque no hay evidencia de que se cumpla.

| Calificación | Rango en COBIT | Valor de la respuesta |
|---|---|---|
| N – No alcanzado | 0 a 15 % | 7.5 % |
| P – Parcialmente alcanzado | 15 a 30 % | 22.5 % |
| L – Ampliamente alcanzado | 50 a 85 % | 67.5 % |
| F – Completamente alcanzado | 85 a 100 % | 92.5 % |

El logro de cada atributo es el promedio de sus preguntas, y la calificación se asigna por el mínimo de cada rango: N desde 0 %, P desde 15 %, L desde 50 % y F desde 85 %. Si el porcentaje no llega al mínimo de una calificación, se queda en la anterior; por ejemplo, un 40 % queda en P.

### Niveles de capacidad

| Nivel | Atributos | Valoración para un centro educativo |
|---|---|---|
| 0 Incompleto | — | Insuficiente |
| 1 Ejecutado | PA 1.1 Rendimiento del proceso | Mínimo aceptable |
| 2 Gestionado | PA 2.1 Gestión del rendimiento · PA 2.2 Gestión de los productos de trabajo | Satisfactorio (meta recomendada) |
| 3 Establecido | PA 3.1 Definición del proceso · PA 3.2 Despliegue del proceso | Muy satisfactorio |
| 4 Predecible | PA 4.1 Gestión del proceso · PA 4.2 Control del proceso | Más de lo necesario |
| 5 Optimizado | PA 5.1 Innovación del proceso · PA 5.2 Optimización del proceso | Excepcional |

Reglas, según el modelo de capacidad de COBIT:

1. El **PA 1.1** se mide con las prácticas del proceso. Si queda en L o F, el proceso alcanza el nivel 1.
2. Un proceso alcanza el nivel *n* cuando los atributos de ese nivel están al menos en **L** y todos los de los niveles inferiores están en **F**.
3. Las preguntas de un nivel solo aparecen cuando todos los atributos de los niveles inferiores están en F. Las preguntas de los niveles 2 a 5 (19 en total) son generales y se repiten para cada proceso.

Se recomienda que un centro educativo alcance al menos el nivel 2 en todos los procesos y el nivel 3 en los críticos: seguridad, respaldos y continuidad, y soporte técnico.

### Resultados

- **Perfil de capacidad:** una tabla con una fila por proceso y una columna por atributo, con la calificación de cada uno, el nivel alcanzado y su valoración.
- **Qué significa cada nivel** y qué tan satisfactorio es para un centro educativo.
- **Una tarjeta por proceso** con su nivel, su valoración, la tabla de atributos evaluados, el siguiente paso para subir de nivel, las fortalezas y las recomendaciones, ordenadas de la práctica más débil a la menos débil.
- **Resumen en PDF** con los datos del centro, la tabla de procesos, el significado de cada nivel y hasta tres recomendaciones principales por proceso.

## Estructura de datos.json

```jsonc
{
  "version": "1.2",
  "actualizado": "2026-12-06",
  "descripcion": "...",
  "escala": [ ... ],                  // calificaciones N, P, L, F con su mínimo
  "valores": [ ... ],                 // porcentaje de cada respuesta
  "noSe": { ... },                    // opción "No sé"
  "tiposRespuesta": { ... },          // opciones de cada tipo de respuesta
  "explicacionCalificacion": { ... }, // texto de cada calificación
  "explicacionNivel": { ... },        // texto y valoración de cada nivel
  "notaValoracion": "...",            // meta recomendada para la escuela
  "niveles": [ ... ],                 // preguntas de los niveles 2 a 5
  "procesos": [ ... ]                 // procesos con sus preguntas
}
```

> El formato JSON no admite comentarios; los de este bloque son solo explicativos.

### escala

```json
"escala": [
  { "letra": "F", "nombre": "Completamente alcanzado", "min": 85, "rango": "85 a 100 %" },
  { "letra": "L", "nombre": "Ampliamente alcanzado",   "min": 50, "rango": "50 a 85 %" },
  { "letra": "P", "nombre": "Parcialmente alcanzado",  "min": 15, "rango": "15 a 30 %" },
  { "letra": "N", "nombre": "No alcanzado",            "min": 0,  "rango": "0 a 15 %" }
]
```

Una calificación debe tener `min` 0. Las letras L y F deben mantenerse, porque las reglas de los niveles las usan.

### valores y noSe

```json
"valores": [
  { "valor": "N", "porcentaje": 7.5 },
  { "valor": "P", "porcentaje": 22.5 },
  { "valor": "L", "porcentaje": 67.5 },
  { "valor": "F", "porcentaje": 92.5 },
  { "valor": "X", "porcentaje": 7.5 }
],
"noSe": { "valor": "X", "texto": "No sé" }
```

### tiposRespuesta

```json
"tiposRespuesta": {
  "existencia": {
    "descripcion": "Para documentos, listas o planes...",
    "opciones": [
      { "valor": "N", "texto": "No existe" },
      { "valor": "P", "texto": "Existe, pero está incompleto o desactualizado" },
      { "valor": "L", "texto": "Existe y está casi completo, con algunos vacíos" },
      { "valor": "F", "texto": "Existe, está completo y actualizado" }
    ]
  }
}
```

### explicacionNivel y notaValoracion

```json
"explicacionNivel": {
  "2": {
    "nombre": "Proceso gestionado",
    "texto": "El proceso se planifica, se le da seguimiento y se ajusta...",
    "siguiente": "Para llegar al nivel 3, el proceso debe seguir un procedimiento estándar...",
    "valoracion": "Satisfactorio",
    "tono": "verde",
    "paraEscuela": "Es la meta recomendada para un centro educativo..."
  }
},
"notaValoracion": "Para un centro educativo se recomienda alcanzar al menos el nivel 2..."
```

Los campos `valoracion`, `tono` y `paraEscuela` son opcionales. Tonos disponibles: `rojo`, `naranja`, `verde`, `azul`, `morado` y `gris`.

### niveles

```json
{
  "nivel": 2,
  "nombre": "Proceso gestionado",
  "atributos": [
    {
      "id": "PA 2.1",
      "nombre": "Gestión del rendimiento",
      "preguntas": [
        {
          "id": "PA2.1.1",
          "texto": "¿Están definidos los objetivos de este proceso (qué debe lograr y en qué plazo)?",
          "tipo": "grado",
          "recomendacion": "Defina por escrito qué debe lograr el proceso y en qué plazos."
        }
      ]
    }
  ]
}
```

### procesos

```json
{
  "id": "DSS02",
  "nombre": "Gestionar las Peticiones y los Incidentes del Servicio",
  "tema": "Soporte técnico",
  "descripcion": "Evalúa cómo se reportan, registran, atienden y cierran las fallas...",
  "preguntas": [
    {
      "id": "DSS02.02",
      "practica": "DSS02.02 Registrar, clasificar y priorizar peticiones e incidentes",
      "texto": "¿Las fallas se reportan por un solo canal y quedan registradas con fecha, usuario y descripción?",
      "tipo": "frecuencia",
      "itil": "Centro de servicio",
      "iso": "5.24, 6.8",
      "recomendacion": "Defina un solo canal para reportar fallas y lleve un registro..."
    }
  ]
}
```

| Campo | Obligatorio | Contenido |
|---|---|---|
| `id` | Sí | Identificador único dentro del proceso. Se usa el código de la práctica. |
| `practica` | Sí | Código y nombre de la práctica de COBIT. |
| `texto` | Sí | La pregunta que ve el usuario. |
| `tipo` | Sí | Tipo de respuesta definido en `tiposRespuesta`. |
| `itil` | No | Práctica de ITIL 4 relacionada. |
| `iso` | No | Controles del Anexo A de ISO/IEC 27001:2022. |
| `recomendacion` | Sí | Lo que se recomienda si la respuesta no es la más alta. |

### Identificadores de las preguntas

Las respuestas se guardan con el `id` del proceso y el `id` de la pregunta (por ejemplo, `DSS02|DSS02.02`). Así, si se reordenan o se agregan preguntas, cada respuesta sigue asociada a su pregunta. Si se cambia el `id` de una pregunta, su respuesta anterior se pierde. Los `id` de las preguntas de un proceso no pueden repetirse ni coincidir con los de las preguntas de niveles.

## Cómo actualizar el contenido

Todos estos cambios se hacen en `datos.json`. Después de guardar, recargue la página; si la abrió con doble clic, vuelva a elegir el archivo.

| Cambio | Cómo hacerlo |
|---|---|
| Agregar una pregunta | Agregar un objeto a `preguntas` del proceso con `id`, `practica`, `texto`, `tipo`, `itil`, `iso` y `recomendacion`. |
| Modificar una pregunta | Cambiar `texto` o `recomendacion`, conservando el `id`. |
| Agregar un proceso | Agregar un objeto a `procesos` con `id`, `nombre`, `tema`, `descripcion` y `preguntas`. |
| Cambiar las preguntas de los niveles 2 a 5 | Editar `niveles`. Aplica a todos los procesos. |
| Cambiar las opciones de respuesta | Editar `tiposRespuesta`. Aplica a todas las preguntas de ese tipo. |
| Crear un tipo de respuesta | Agregar un objeto a `tiposRespuesta` con opciones que usen los valores N, P, L y F. |
| Cambiar el valor de una respuesta | Cambiar `porcentaje` en `valores`. |
| Cambiar los rangos de la escala | Cambiar `min` en `escala`. |
| Cambiar la valoración de un nivel | Cambiar `valoracion`, `tono` o `paraEscuela` en `explicacionNivel`, o `notaValoracion`. |
| Registrar la actualización | Cambiar `version` y `actualizado`, que se muestran al pie de la página. |

Reglas del formato JSON que más causan errores:

- Los textos van entre comillas dobles (`"`), nunca simples.
- Los elementos se separan con comas, pero después del último no va coma.
- No se permiten comentarios.
- Las comillas dobles dentro de un texto se escriben `\"`.

Al cargar, la aplicación valida el archivo. Si encuentra errores, no arranca y muestra cada uno, por ejemplo:

```
APO01: el id de pregunta "APO01.01" está repetido.
APO10: falta "tema".
```

## Funcionamiento del código

`app.js` está dividido en diez partes, marcadas con comentarios numerados.

| Parte | Contenido |
|---|---|
| 1. Estado | Variables del contenido cargado y objeto `estado` con los datos del centro, las respuestas, el proceso actual y la pantalla visible. Las respuestas se identifican con `claveDe(idProceso, idPregunta)`. |
| 2. Cálculos | `calificarGrupo` promedia un grupo de preguntas y asigna la calificación; `evaluarProceso` aplica las reglas de los niveles, indica qué niveles están desbloqueados y arma las recomendaciones; `contarProceso` y `contarRespondidas` alimentan el progreso. |
| 3. Utilidades | `$`, `esc` (escapa HTML), `mostrarPantalla`, `htmlPregunta`, `nombreCorto` y `valoracionHTML`. |
| 4. Inicio | Formulario con los datos del centro. |
| 5. Cuestionario | Lista lateral de procesos, preguntas del proceso actual con sus niveles desbloqueados, progreso y navegación. Usa delegación de eventos y redibuja el proceso al responder, porque una respuesta puede desbloquear o bloquear un nivel. |
| 6. Resultados | Perfil de capacidad, tabla de niveles, explicación del cálculo y una tarjeta por proceso. |
| 7. PDF | Generador de PDF propio (clase `DocumentoPDF`), con las fuentes estándar Helvetica y codificación WinAnsi. `construirPDF` arma el resumen y `descargarPDF` lo descarga. |
| 8. Carga de datos | `cargarDatos` pide `datos.json` con `fetch`; si no puede, se usa la carga manual con `FileReader`. `validarDatos` revisa la estructura y `aplicarDatos` asigna el contenido. |
| 9. Acceso | Lista `USUARIOS` con las huellas de las contraseñas, cálculo SHA-256 propio (`sha256` y `huellaClave`, para que funcione también sin https), pantalla de inicio de sesión y botón para cerrarla. La sesión se guarda en `sessionStorage`. |
| 10. Arranque | Al cargar la página se pide el acceso; después se obtienen los datos y se muestran las pantallas. |

Ciclo que determina el nivel de un proceso:

```js
for (const n of NIVELES) {
  if (!todosF) break;                       // no se puede evaluar este nivel
  nivelesDesbloqueados.push(n.nivel);
  const resultadosNivel = ...;              // calificar los atributos del nivel
  if (!resultadosNivel.every(r => alMenosL(r.calificacion.letra))) break;
  nivel = n.nivel;                          // nivel alcanzado
  todosF = resultadosNivel.every(r => r.calificacion.letra === 'F');
}
```

En `styles.css`, los colores principales están en variables de `:root`; las clases `c-N`, `c-P`, `c-L` y `c-F` dan color a las calificaciones y `tono-*` a las valoraciones. En pantallas de menos de 800 píxeles, la lista lateral pasa arriba y las tablas se desplazan de forma horizontal.

## Limitaciones

- Es una autoevaluación: los resultados dependen de quien responde y no sustituyen una auditoría con evidencia.
- La calificación se obtiene con un promedio. En casos límite puede diferir del criterio de un auditor.
- Los niveles 4 y 5 se incluyen para cubrir el modelo completo, pero es poco probable que un centro educativo los alcance.
- Las preguntas de los niveles 2 a 5 son generales para todos los procesos. Una evaluación formal de esos niveles requiere evidencia propia de cada proceso.
- El inicio de sesión no reemplaza la seguridad de un servidor: impide el uso casual, pero no protege los archivos ni las respuestas guardadas en el navegador.
- Al abrirla con doble clic, `datos.json` debe elegirse a mano.
- El resumen en PDF incluye solo las recomendaciones principales de cada proceso; la lista completa está en la pantalla de resultados.
