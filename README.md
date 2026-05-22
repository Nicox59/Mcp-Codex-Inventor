# MCP para Inventor con Codex

Este proyecto expone Autodesk Inventor desde Codex mediante automatizacion COM.

Inventor se expone con estas capacidades:

- controla la sesion abierta de Autodesk Inventor
- abre y crea documentos
- detecta add-ins instalados, los activa y puede ejecutar comandos por `internalName`
- expone comandos dedicados de `3Dfindit` para abrir la integracion, lanzar geosearch y reemplazar piezas
- puede inspeccionar y operar interfaces de escritorio mediante Windows UI Automation
- crea sketchs 2D parametrizados
- inspecciona y edita sketchs existentes en el mismo `.ipt`
- crea work planes, work points y work axes
- genera extrusiones, revoluciones, barridos y solevaciones 3D
- lista bodies y features del documento activo para decidir mejor las operaciones
- permite renombrar, suprimir, borrar y editar algunas features existentes
- crea agujeros, shell, draft, fillets, chamfers, coil, mirror y combine/split de bodies
- crea surface/direct edit utiles como `thicken`, `knit`, `move face`, `delete face` y `replace face`
- crea patrones rectangulares/circulares
- inserta componentes en ensamblajes
- lista ocurrencias con transformaciones y cajas 3D
- lista faces de ocurrencias, constraints y joints de ensamblajes
- revisa grados de libertad remanentes por ocurrencia
- mide distancias minimas entre componentes
- analiza interferencias reales entre componentes
- valida ensamblajes con chequeos compuestos
- valida piezas `.ipt` buscando bodies flotantes o continuidad dudosa
- revisa piezas `.ipt` con hallazgos priorizados y evidencia visual
- puede pedir una auditoria visual multimodal local con Ollama sobre vistas y secciones
- puede ejecutar checkpoints estrictos de modelado con decision explicita antes de seguir
- captura vistas bitmap multivista desde Inventor
- captura vistas con seccion/corte para revisar volumen interno
- revisa que piezas quedan visibles u ocultas por orientacion
- crea constraints `mate`/`flush`
- crea joints `rigid`, `revolute`, `slider`, `cylindrical`, `planar` y `ball`
- crea vistas base en drawings
- crea projected views
- lee iProperties y propiedades personalizadas
- importa `STL`/`OBJ` como malla y resume `MeshFeatureSets`
- exporta a STEP, STL y PDF
- guarda el documento activo

## Requisitos

- Node.js 18 o superior
- Git
- Codex CLI instalado
- Autodesk Inventor instalado localmente en Windows
- Ollama instalado localmente si quieres usar la capa multimodal por defecto

## Add-ins de Inventor recomendados

El MCP funciona con Autodesk Inventor por COM sin requerir add-ins externos para las operaciones base de piezas, ensamblajes, dibujos y exportacion. Algunos flujos avanzados dependen de add-ins instalados en Inventor:

- `3Dfindit`: recomendado para buscar piezas comerciales, usar busqueda geometrica, abrir fichas de referencia y enviar modelos CAD a Inventor.
- `Mesh Enabler`: opcional si necesitas convertir o trabajar con mallas importadas desde `STL`/`OBJ` mas alla de inspeccionarlas como `MeshFeatureSets`.
- Traductores de Inventor: normalmente vienen con Autodesk Inventor y permiten abrir/importar/exportar formatos como `STEP`, `STL`, `OBJ` y `PDF`. El MCP puede listarlos y activarlos si estan disponibles.

Despues de instalar Inventor y sus add-ins, abre Inventor una vez y revisa en `Tools > Add-Ins` que los add-ins necesarios esten cargados o configurados para cargar automaticamente.

Desde Codex puedes validar lo instalado con:

```text
usa inventor_list_addins y dime que add-ins de Inventor estan instalados
```

Para revisar un add-in especifico:

```text
usa inventor_list_addins con search="3Dfindit"
usa inventor_3dfindit_status
```

## Instalacion en un computador nuevo

Estos pasos sirven para alguien que acaba de recibir acceso al proyecto.

1. Instala los requisitos anteriores: Git, Node.js 18 o superior, Codex CLI, Autodesk Inventor y los add-ins de Inventor que necesites.
2. Clona el repositorio:

```bash
git clone https://github.com/Nicox59/mcp-codex.git
cd mcp-codex
```

3. Instala las dependencias exactas del proyecto:

```bash
npm ci
```

4. Crea la configuracion local desde el ejemplo:

```cmd
copy .env.example .env
```

En PowerShell tambien puedes usar:

```powershell
Copy-Item .env.example .env
```

5. Edita `.env` solo si necesitas cambiar el proveedor multimodal. Para usar Ollama local puedes dejar o activar:

```env
MULTIMODAL_PROVIDER=ollama
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=qwen3-vl:30b
```

6. Compila el servidor MCP:

```bash
npm run build
```

7. Registra el MCP en Codex desde la raiz del repo:

```powershell
codex mcp add mcp-codex -- node "$PWD\dist\index.js"
```

Si prefieres dejar la ruta fija, reemplaza `$PWD` por la ruta completa del repositorio:

```powershell
codex mcp add mcp-codex -- node "C:\ruta\al\repo\mcp-codex\dist\index.js"
```

8. Abre Autodesk Inventor en el mismo usuario de Windows y prueba desde Codex:

```text
usa inventor_status y dime si Inventor esta conectado
```

9. Si vas a usar integraciones de Inventor, valida los add-ins instalados:

```text
usa inventor_list_addins y dime si esta 3Dfindit o Mesh Enabler
```

Notas importantes:

- Este proyecto es Node/TypeScript, por eso no usa `requirements.txt`. Las dependencias estan en `package.json` y `package-lock.json`.
- Usa `npm ci` en computadores nuevos para reproducir exactamente las versiones bloqueadas.
- Si cambias la ubicacion del repositorio, vuelve a registrar el MCP en Codex con la nueva ruta a `dist\index.js`.
- Si actualizas el proyecto con `git pull`, ejecuta `npm ci` si cambiaron dependencias y luego `npm run build`.

## Instalar dependencias
```bash
npm install
```

## Variables de entorno

La capa multimodal usa por defecto Ollama local. Puedes crear un archivo `.env` en la raiz del repo:

```env
MULTIMODAL_PROVIDER=ollama
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=qwen3-vl:30b
```

Si quieres volver a OpenAI, puedes usar:

```env
MULTIMODAL_PROVIDER=openai
OPENAI_API_KEY=tu_api_key_aqui
OPENAI_MODEL=gpt-4.1
```

Hay un ejemplo en `.env.example`. El servidor carga `.env` automaticamente al iniciar.
Para Inventor, el MCP intenta cargar `Autodesk.Inventor.Interop.dll` desde la instancia activa de Inventor o desde la version instalada mas nueva detectada en `C:\Program Files\Autodesk\Inventor *`. Solo si necesitas forzar una ruta concreta, agrega `INVENTOR_INTEROP_PATH=C:\ruta\Autodesk.Inventor.Interop.dll` en `.env`.

Nota sobre Autodesk Assistant en Inventor 2027: el MCP puede detectarlo y abrir su panel, pero no lo trata como reemplazo directo de `MULTIMODAL_PROVIDER`. Hoy la capa multimodal del servidor espera respuestas estructuradas y repetibles desde `ollama`, `openai` o `claude`; Autodesk Assistant esta documentado como asistente conversacional in-product y Autodesk no publica en Inventor una API equivalente para pedirle una auditoria visual y recibir JSON estable.

Nota sobre cobertura 2027: el MCP ya expone `Slot`, `Flip Direction`, `Hole Table` con slots, `Point Clouds`, `Autodesk Assistant`, `Assembly Mirror` y `Content Center` para assemblies reutilizables. Algunas mejoras 2027 de drawings, como el soporte especifico de slots dentro de `Automated Centerlines`, siguen sin una propiedad publica equivalente en la API documentada de Inventor, asi que hoy solo pueden usarse desde el propio comando nativo de Inventor y no como ajuste fino estructurado del MCP.

## Build

```bash
npm run build
```

## Registrar el MCP en Codex

```bash
codex mcp add mcp-codex -- node "C:\Users\LabiPC2\Documents\Mcp codex\dist\index.js"
```

## Tools de Inventor

Tambien se exponen estos recursos MCP utiles para guiar al agente:

- `mcp-codex://inventor/playbook`
- `mcp-codex://inventor/intent-templates`
- `mcp-codex://inventor/reference-policy`
- `mcp-codex://inventor/benchmark-prompts`

Estrategia recomendada para referencias de modelo:

- primero intenta las integraciones dentro de Inventor, especialmente `3Dfindit`, con `inventor_3dfindit_find_reference`, `inventor_3dfindit_search_ui` o `inventor_3dfindit_geosearch`
- si el add-in no arroja resultados utiles, queda bloqueado por login o la referencia no sirve, recien entonces pasa a web o a portales del fabricante
- si ya tienes un `IPT` o `IAM` utilizable de la pieza, usalo como referencia principal antes que cualquier `STL` u `OBJ` de la misma fuente
- si la referencia externa termina siendo `STL` u `OBJ`, tratala como guia visual secundaria y no como fuente primaria de cotas exactas
- si el usuario entrega una malla IA o scan en `STL`/`OBJ`, primero importala, captura vistas y compara contra las imagenes de referencia antes de remodelar
- no derives la forma final desde la bounding box o desde medidas web genericas si la malla todavia no fue validada visualmente


### `inventor_status`

Conecta por COM a Inventor y resume:

- version
- visibilidad
- cantidad de documentos
- documento activo

### `inventor_get_active_document`

Devuelve el documento activo actual.

### `inventor_list_documents`

Lista los documentos abiertos en la sesion de Inventor.

### `inventor_list_addins`

Lista los add-ins instalados en Inventor. Sirve para detectar extensiones como `Mesh Enabler`, `3Dfindit`, traductores y otras automatizaciones disponibles en la sesion.

### `inventor_3dfindit_status`

Verifica que `3Dfindit` este cargado en Inventor y lista los comandos expuestos por la integracion.

### `inventor_3dfindit_open`

Abre la integracion principal de `3Dfindit` para buscar piezas y modelos comerciales desde Inventor.

### `inventor_3dfindit_geosearch`

Lanza la busqueda geometrica de `3Dfindit` usando la pieza o ensamblaje activo como referencia.

### `inventor_3dfindit_replace`

Abre el flujo de `3Dfindit` para reemplazar la pieza seleccionada por otra pieza de biblioteca.

### `inventor_3dfindit_support`

Abre la pantalla de soporte e informacion del sistema de `3Dfindit`.

### `inventor_3dfindit_info`

Abre la informacion de la interfaz `3Dfindit` cargada en Inventor.

### `desktop_list_windows`

Lista ventanas visibles del escritorio via Windows UI Automation.

### `desktop_inspect_window`

Inspecciona una ventana y devuelve sus controles accesibles para que el MCP pueda interactuar con interfaces externas.

### `desktop_set_element_value`

Escribe texto en un control accesible del escritorio, por ejemplo una caja de busqueda.

### `desktop_invoke_element`

Invoca o enfoca un control accesible del escritorio, por ejemplo un boton o enlace.

### `inventor_3dfindit_search_ui`

Abre `3Dfindit`, limpia terminos previos de la barra de busqueda, escribe un texto y dispara la busqueda desde la propia interfaz.

### `inventor_3dfindit_list_ui_results`

Lee los resultados visibles de `3Dfindit` desde la WebView embebida. Si la pagina mezcla catalogos/fabricantes y piezas, prioriza resultados de pieza (`digitaltwin`) antes que catalogos.

### `inventor_3dfindit_open_ui_result`

Abre un resultado visible de `3Dfindit` usando el `uiElementIndex` devuelto por `inventor_3dfindit_list_ui_results`.

### `inventor_3dfindit_find_reference`

Busca una referencia en `3Dfindit`, abre el resultado elegido y devuelve la ficha visible con medidas, referencias y acciones de CAD/descarga.

### `inventor_3dfindit_inspect_ui_page`

Lee la ficha visible actual de `3Dfindit` y devuelve la tabla detectada de medidas/datos, enlaces de referencia y acciones visibles como `CAD`, `Send to CAD` o pasos de `login`.

### `inventor_3dfindit_invoke_ui_action`

Dispara una accion visible de la pagina actual de `3Dfindit` usando `uiElementIndex`, `label` o `actionKind`.

### `inventor_3dfindit_send_current_reference_to_cad`

En la ficha actual de `3Dfindit`, selecciona la mejor accion visible de envio a CAD/descarga y luego intenta completar el flujo que abre el add-in: selector de formato, generacion, descarga o envio a Inventor.

Parametros utiles:

- `preferredFormat`: formato CAD preferido para el flujo posterior. Usa `inventor` por defecto; tambien acepta `step`, `sat`, `iges`, `stl` u `obj`.
- `fallbackToDownload`: permite usar una accion de descarga si no aparece envio directo a CAD.
- `waitForCadFlow`: espera y automatiza ventanas/pasos posteriores de 3Dfindit.
- `downloadDirectory`: carpeta donde buscar archivos CAD recientes; por defecto usa `Downloads` del usuario.
- `openDownloadedInInventor`: abre automaticamente en Inventor el primer archivo descargado compatible (`IPT`, `IAM`, `STEP`, `SAT`, `IGES`, `STL`, `OBJ`).

La respuesta incluye `cadFlow.downloadedFiles`, `cadFlow.invokedSteps`, `cadFlow.inventorDocumentDetected`, `openedDownloadedPath`, `openDownloadedError`, `newDocuments` y el estado final para saber si el modelo llego como archivo o como documento nuevo de Inventor.

### `inventor_activate_addin`

Activa un add-in por `classId`/`clientId` o por nombre visible.

### `inventor_autodesk_assistant_status`

Verifica si `Autodesk Assistant` esta disponible en Inventor 2027+, si el add-in esta activo y que comandos del panel aparecen habilitados en la sesion actual.

### `inventor_autodesk_assistant_open`

Activa `Autodesk Assistant` y abre su panel dentro de Inventor. Es util cuando quieres aprovechar su ayuda contextual sobre el modelo actual o sus prompts nativos de Inventor 2027, pero no sustituye el gate automatizado de `inventor_design_with_review`.

### `inventor_assembly_mirror_status`

Inspecciona si los comandos de `Mirror Components` estan disponibles y habilitados en el ensamblaje/contexto activo.

### `inventor_assembly_mirror_open`

Abre el comando nativo de `Mirror Components`. En Inventor 2027 este flujo incluye las mejoras nuevas de asociatividad, exclusiones, `Save Copy As`, `feature tree mirror` y placement asociativo.

### `inventor_content_center_status`

Lista los comandos detectados de `Content Center` para abrir bibliotecas, publicar ensamblajes y reemplazar componentes.

### `inventor_content_center_open`

Abre `Place from Content Center` en el ensamblaje activo. Sirve tambien para insertar assemblies publicados en Content Center, una de las novedades destacadas de Inventor 2027.

### `inventor_content_center_publish_assembly`

Abre el flujo de `Publish Assembly to Content Center` para el ensamblaje activo.

### `inventor_content_center_replace_component`

Abre el reemplazo desde `Content Center` para la ocurrencia seleccionada del ensamblaje activo.

### `inventor_list_commands`

Lista `ControlDefinitions` de Inventor y de add-ins. Puedes filtrar por `clientId`, por add-in o por texto para descubrir el `internalName` de un comando antes de ejecutarlo.

### `inventor_execute_command`

Ejecuta un comando por `internalName`.

Muchos comandos de add-ins dependen del contexto y de la seleccion actual dentro de Inventor, asi que si un comando aparece deshabilitado primero hay que dejar el documento y la seleccion en el estado correcto.

### `inventor_open_document`

Abre un archivo existente en Inventor y lo activa.

Si Inventor tiene traductor disponible para el formato, tambien puede servir para abrir referencias locales en `STEP`, `IGES`, `SAT`, `STL` o `OBJ` antes de reconstruir la geometria desde cero.

### `inventor_import_mesh_file`

Importa un archivo `STL` u `OBJ` como malla y devuelve un resumen de los `MeshFeatureSets` encontrados. Es la via recomendada cuando quieres preparar un flujo con `Mesh Enabler` u otro add-in orientado a mallas.

### `inventor_list_mesh_feature_sets`

Lista los `MeshFeatureSets` del documento de pieza activo para inspeccionar mallas importadas antes de convertirlas o procesarlas.

### `inventor_ensure_document`

Usa el documento activo si coincide el tipo, abre uno por ruta si se indica, o crea uno nuevo solo si hace falta.

Es la tool recomendada para iterar y corregir sobre el mismo `.ipt`.

### `inventor_create_document`

Por defecto reutiliza el documento activo si coincide el tipo, o crea uno nuevo si no hay uno compatible.

Si realmente necesitas otro documento nuevo, usa `forceNew=true`.

Tipos soportados:

- `part`
- `assembly`
- `drawing`

Las piezas nuevas `.ipt` creadas por el MCP se inicializan en milimetros.

### `inventor_close_document`

Cierra un documento por `documentId` o el activo si no se indica uno. Por defecto no descarta cambios de documentos guardados del usuario.

### `inventor_close_mcp_temp_documents`

Cierra los `.ipt` temporales creados por el MCP durante pruebas o exploracion, sin tocar documentos abiertos manualmente por el usuario.

## Estrategia recomendada en Inventor

Para iterar sin abrir otro `.ipt` cada vez:

1. usa `inventor_ensure_document`
2. inspecciona con `inventor_inspect_active_document`
3. revisa `inventor_list_part_features`, `inventor_list_bodies` y `inventor_list_sketches`
4. si el cambio esta en el boceto, usa `inventor_inspect_sketch` y luego `inventor_add_sketch_entities` o `inventor_delete_sketch_entities`
5. si debes mover geometria existente, usa `inventor_edit_sketch_point`, `inventor_edit_sketch_line`, `inventor_edit_sketch_circle` o `inventor_edit_sketch_arc`
6. si el cambio es un traslado o giro de varias entidades, usa `inventor_move_sketch_objects` o `inventor_rotate_sketch_objects`
7. si necesitas paralelas equidistantes, usa `inventor_offset_sketch_entities` o `inventor_offset_sketch_entities_to_point`
8. no asumas que todos los detalles deben dibujarse en `xy`; elige `yz`, `xz` o un work plane segun la direccion real del relieve, corte o saliente
9. si un detalle sobresale de la figura base, como labios, rebordes, orejas, aletas o pliegues, prefiere dibujarlo en un plano ortogonal o auxiliar antes que extruirlo desde la cara frontal por comodidad
10. si el detalle nace sobre un cuerpo curvo, crea primero un `work plane` util y luego dibuja el perfil desde ese plano
11. si el sketch necesita redondear esquinas 2D, usa `inventor_add_sketch_fillet`
12. si el sketch repite geometria 2D, prefiere `inventor_pattern_sketch_rectangular` o `inventor_pattern_sketch_circular`
13. si necesitas parametrizar el sketch, revisa `inventor_list_sketch_constraints` y `inventor_list_sketch_dimensions`
14. agrega o corrige restricciones con `inventor_add_sketch_line_constraint`, `inventor_add_sketch_point_constraint`, `inventor_add_sketch_ground_constraint`, `inventor_add_sketch_coincident_constraint`, `inventor_edit_sketch_dimension` y sus tools de borrado
15. para circulos, arcos, tangencias y relaciones avanzadas, usa `inventor_add_sketch_tangent_constraint`, `inventor_add_sketch_concentric_constraint`, `inventor_add_sketch_equal_radius_constraint`, `inventor_add_sketch_midpoint_constraint`, `inventor_add_sketch_midpoint_to_arc_constraint`, `inventor_add_sketch_smooth_constraint` y `inventor_add_sketch_angular_dimension`
16. si el sketch necesita igualdad, simetria o cotas de referencia, usa `inventor_add_sketch_equal_length_constraint`, `inventor_add_sketch_symmetry_constraint`, `tangent_distance`, `offset` y cotas `driven`
17. si ya existe una extrusion, prefiere `inventor_edit_extrude_feature`
18. si ya existe una revolucion, prefiere `inventor_edit_revolve_feature`
19. si ya existe un shell, prefiere `inventor_edit_shell_feature`
20. si ya existe un draft, prefiere `inventor_edit_face_draft_feature`
21. si ya existe un patron rectangular o circular, prefiere editarlo antes de recrearlo
22. si ya existe un mirror, prefiere `inventor_edit_mirror_feature`
23. si una feature debe quedar fuera temporalmente, prefiere `inventor_set_part_feature_suppressed`
24. borra con `inventor_delete_part_feature` solo cuando realmente deba desaparecer del arbol
25. si necesitas cerrar o consolidar superficies existentes, prefiere `inventor_create_knit` antes de reconstruir geometria compleja desde sketches
26. si necesitas una correccion local rapida sobre caras existentes, prefiere `inventor_move_face` o `inventor_delete_face` antes de rehacer media pieza
27. si necesitas adaptar una zona a otra superficie ya existente, prefiere `inventor_replace_face` antes de rehacer varias features aguas arriba
28. si el usuario pide una forma suave u organica, como domo, cupula, carcasa redondeada, transicion lisa o silueta fluida, no la aproximes con polilineas salvo que el facetado sea intencional
29. para perfiles suaves en sketch, prefiere `circle`, `three_point_arc`, `center_start_end_arc`, `ellipse`, `elliptical_arc`, `fit_spline` o `control_point_spline` antes que cadenas de lineas cortas
30. si una silueta curva ya fue dibujada con muchos segmentos rectos, reemplazala por arcos o splines antes de extruir, hacer shell o validar el acabado
31. si la forma es axialmente simetrica, como domos, cupulas, tapas o botellas, prefiere `inventor_revolve_sketch` a `inventor_extrude_sketch` desde perfiles poligonales
32. si la forma cambia por secciones suaves, como carcasas, morros o transiciones, prefiere `inventor_create_loft` entre perfiles curvos antes que apilar extrusiones escalonadas
33. para paredes suaves, construye primero la forma externa lisa y aplica `inventor_create_shell` despues, en vez de extruir perfiles facetados y esperar que el shell los arregle
34. si necesitas continuidad visual entre curvas, agrega `inventor_add_sketch_tangent_constraint`, `inventor_add_sketch_concentric_constraint`, `inventor_add_sketch_equal_radius_constraint` o `inventor_add_sketch_smooth_constraint` antes de pasar a 3D
35. si necesitas guiar una silueta compleja desde una referencia 2D, prefiere `sketch_image` y curvas editables en el sketch antes que reconstruirla con segmentos rectos
36. si usas referencias externas para geometria compleja, prefiere datasheet, blueprint o CAD neutro como `STEP`, `IGES` o `SAT` antes que `STL`; usa `STL` solo como referencia visual secundaria porque ya viene facetado
37. YouTube y otras plataformas de video pueden servir para entender montaje o movimiento, pero no deben usarse como fuente primaria de geometria o dimensiones
38. si el usuario ya proporciona un archivo local `STEP`, `IGES` o `SAT`, intenta abrirlo con `inventor_open_document` antes de reconstruir la geometria desde cero, siempre que Inventor pueda traducirlo
39. si el usuario pide un objeto real, comercial, historico o de estilo reconocible sin suficientes medidas, no inventes dimensiones exactas
40. antes de modelar un objeto ambiguo, arma una lista minima de dimensiones e interfaces criticas
41. si faltan medidas criticas, busca fuentes confiables en este orden: fabricante o datasheet, norma tecnica, plano o manual oficial, museo o publicacion especializada, y solo despues referencias secundarias
42. no uses fotos sueltas, renders, marketplaces, blogs ni videos de YouTube u otras plataformas como unica base para fijar dimensiones exactas
43. separa siempre medidas confirmadas de medidas estimadas; si una medida no confirmada afecta ajuste o funcionalidad, deten el modelado o declara el riesgo
44. `inventor_validate_part_3d` sirve como chequeo heuristico, pero no como gate final cuando el cambio era visual, de silueta o de parecido con una referencia
45. si quieres una revision mas abierta de la pieza, usa `inventor_review_part_3d`
46. si quieres una auditoria visual mas abierta del modelo, usa `inventor_multimodal_review_part_3d`
47. antes de responder que una pieza .ipt quedo lista o corregida, ejecuta siempre `inventor_design_with_review` como ultima verificacion
48. si la pieza debe parecer un objeto concreto o seguir un estilo reconocible, pasa referencias visuales a `inventor_multimodal_review_part_3d` o `inventor_design_with_review`
49. si el modelo dice haber agregado algo pero no se ve reflejado, usa referencias + review multimodal para detectar esa brecha
50. si `inventor_design_with_review` devuelve `needs_revision` o `blocked`, no reportes exito: corrige primero y vuelve a correrlo
51. si necesitas mirar el interior de una pieza o detectar geometria cortada, usa `inventor_capture_section_views`; en detalles desplazados usa `offset` o `centerOccurrenceName`
52. en ensamblajes, revisa `inventor_list_occurrences` y `inventor_list_assembly_relationships` antes de concluir que el armado esta coherente
53. confirma el documento activo si hay varios abiertos y usa `inventor_analyze_interference` antes de dar por valido un ensamblaje para detectar choques reales 3D
54. usa `inventor_get_occurrence_dof` o `inventor_validate_assembly` para detectar piezas flotando o subdefinidas
55. si necesitas revisar el ajuste entre dos componentes concretos, usa `inventor_measure_min_distance`
56. para confirmar que un pin, eje o gancho cilindrico atraviesa un agujero, usa `inventor_list_occurrence_faces` y `inventor_analyze_cylindrical_fit`; cero interferencia no prueba encaje
57. si sospechas que una pieza queda escondida o internamente tapada, usa `inventor_find_visible_occurrences`
58. si necesitas una revision visual multivista, genera imagenes con `inventor_capture_views`
59. si un sketch auxiliar ya no se reutilizara, borralo con `inventor_delete_sketch`
60. si creaste work planes, work axes o work points auxiliares, borralos con sus tools `delete` para no saturar el `.ipt`
61. al terminar pruebas o exploracion sobre `.ipt` temporales del MCP, usa `inventor_close_mcp_temp_documents`

### `inventor_list_user_parameters`

Lista los parametros de usuario del documento activo.

### `inventor_upsert_user_parameters`

Crea o actualiza parametros de usuario del documento activo.

### `inventor_list_property_sets`

Lista todas las property sets e iProperties del documento activo.

### `inventor_upsert_custom_properties`

Crea o actualiza propiedades personalizadas.

### `inventor_create_planar_sketch`

Crea sketchs 2D sobre `xy`, `xz`, `yz` o un work plane nominal.

Entidades soportadas:

- `point`
- `line`
- `rectangle`
- `two_point_centered_rectangle`
- `three_point_rectangle`
- `circle`
- `three_point_arc`
- `center_start_end_arc`
- `ellipse`
- `elliptical_arc`
- `fit_spline`
- `control_point_spline`
- `text_box_rectangle`
- `text_box_fitted`
- `sketch_image`
- `polygon`
- `straight_slot_center_to_center`
- `straight_slot_overall`
- `straight_slot_slot_center`
- `arc_slot_three_point_arc`
- `arc_slot_center_point_arc`

### `inventor_list_sketches`

Lista los sketches de la pieza activa para elegir cual editar o reutilizar.

### `inventor_inspect_sketch`

Devuelve estado de restricciones, puntos, lineas, circulos, arcos, elipses, splines, textos, imagenes y sketch patterns existentes con indices por coleccion para editarlo.

Ahora tambien expone `profiles[]` del sketch planar con:

- `pathCount`
- `areaCm2`
- `perimeterCm`
- `centroidCm`

Esto sirve para decidir que `profileIndex` usar cuando el sketch se emplea como seccion de loft o extrude.

### `inventor_list_3d_sketches`

Lista los `3D sketches` de la pieza activa para reutilizar perfiles 3D, rails y secciones extraidas desde un body de referencia.

### `inventor_inspect_3d_sketch`

Inspecciona un `3D sketch` y devuelve cuantos `profiles3D` e `intersection curves` tiene antes de usarlo como seccion o rail de un loft.

Ahora tambien expone por cada `profile3D`:

- cantidad de `paths`
- cuantos estan cerrados o abiertos
- `wireCount`

Esto sirve para detectar rapido si una seccion realmente puede entrar a un loft solido o si conviene pasar a `operation=surface`.

### `inventor_create_3d_intersection_curve`

Crea un `3D sketch` a partir de la interseccion entre un body y un work plane. Es la via recomendada para sacar secciones guiadas desde un `IPT` de referencia y despues loftarlas con mas control.

Si `createProfile=true`, ahora acepta `profileMode = auto|solid|surface`:

- `auto` intenta primero un perfil 3D cerrado y si no puede cae a abierto
- `solid` fuerza perfil cerrado
- `surface` fuerza perfil abierto

### `inventor_create_projected_cut_section`

Crea un `sketch` planar con `Project Cut Edges` sobre un `work plane` y luego materializa perfiles 2D seleccionables por indice.

Es la via recomendada cuando:

- una seccion 3D deja multiples loops o paths ambiguos
- necesitas elegir un contorno puntual por `profileIndex` para un loft
- quieres inspeccionar area y centroides de cada perfil antes de loftar

El resultado devuelve:

- `combinedProfileIndex` para el perfil combinado
- `loopProfileIndices` para perfiles por loop
- `profiles[]` con `pathCount`, `areaCm2`, `perimeterCm` y `centroidCm`

### `inventor_rename_sketch`

Renombra un sketch existente para mantener referencias estables entre iteraciones.

### `inventor_delete_sketch`

Borra un sketch completo de la pieza activa.

Si el sketch sigue referenciado por features 3D, Inventor puede rechazar el borrado.

### `inventor_add_sketch_entities`

Agrega `point`, `line`, `rectangle`, `two_point_centered_rectangle`, `three_point_rectangle`, `circle`, `three_point_arc`, `center_start_end_arc`, `ellipse`, `elliptical_arc`, `fit_spline`, `control_point_spline`, `text_box_rectangle`, `text_box_fitted`, `sketch_image`, `polygon` y slots nativos a un sketch existente sin recrear el documento.

## Formas suaves

Si el usuario pide una cupula, un domo, una carcasa redondeada o cualquier forma lisa, no conviene resolverla con cadenas de lineas y luego extruirlas. Eso deja caras planas visibles en paredes y shells.

Para esos casos, la prioridad recomendada es:

1. usa `circle`, `arc`, `ellipse`, `elliptical_arc`, `fit_spline` o `control_point_spline` para la silueta
2. si la pieza es de revolucion, usa `inventor_revolve_sketch`
3. si cambia por secciones, usa `inventor_create_loft`
4. si tienes un body de referencia y necesitas seguir labios, cavidades o relieves, primero extrae secciones con `inventor_create_3d_intersection_curve`
5. si la seccion 3D deja loops ambiguos, pasa a `inventor_create_projected_cut_section` para obtener perfiles 2D seleccionables por indice
6. cuando la transicion lo pida, usa `inventor_create_loft` con `guideRails`
7. si necesitas espesor, aplica `inventor_create_shell` despues de obtener la forma suave principal
8. agrega `tangent`, `concentric`, `equal_radius` o `smooth` constraints para mantener continuidad entre curvas

Para referencias externas:

- prefiere `sketch_image`, blueprints, datasheets o CAD neutro `STEP`/`IGES`/`SAT`
- si ya tienes un archivo local `STEP`/`IGES`/`SAT`, prueba `inventor_open_document` antes de redibujar desde cero
- si lo que tienes es un `STL` u `OBJ`, usa `inventor_import_mesh_file` y despues inspecciona con `inventor_list_mesh_feature_sets`
- no uses `STL` como base principal para geometria lisa; sirve solo como referencia visual secundaria porque ya viene facetado
- no uses YouTube u otras plataformas de video como fuente primaria de geometria o dimensiones

### `inventor_delete_sketch_entities`

Borra puntos, lineas, circulos, arcos, elipses, arcos elipticos, splines, control point splines, textos e imagenes de un sketch existente por indice de coleccion.

### `inventor_edit_sketch_point`

Edita la posicion o el estado `holeCenter` de un punto de sketch existente.

### `inventor_edit_sketch_line`

Mueve los puntos de inicio y fin de una linea existente del sketch activo.

### `inventor_edit_sketch_circle`

Edita centro, radio o `construction` de un circulo existente del sketch activo.

### `inventor_edit_sketch_arc`

Edita centro, inicio, fin o `construction` de un arco existente del sketch activo.

### `inventor_edit_sketch_ellipse`

Edita centro, radios o `construction` de una elipse existente del sketch activo.

### `inventor_edit_sketch_elliptical_arc`

Edita centro, radios o `construction` de un arco eliptico existente del sketch activo.

### `inventor_edit_sketch_spline`

Edita `construction`, `closed` o `tension` de una fit spline existente del sketch activo.

### `inventor_edit_sketch_control_point_spline`

Edita `construction` de una control point spline existente del sketch activo.

### `inventor_edit_sketch_text_box`

Edita texto, origen, tamano o boundaries de un text box existente del sketch activo.

### `inventor_edit_sketch_image`

Edita posicion, tamano, nombre, visibilidad o transparencia de una imagen existente del sketch activo.

Limitaciones confirmadas por COM en Inventor 2026.2:

- `fit_spline` queda validado con `fitMethod="sweet"`; `chord_length` y `centripetal` pueden fallar con `ArgumentException`.
- `control_point_spline` no expone cambio de `closed` por esta via COM; solo se soporta inspeccion y cambio de `construction`.
- `constraintStatus` del sketch puede devolver `unknown` en bocetos que solo contienen texto, imagenes u otras entidades que no forman perfiles 2D normales.

### `inventor_move_sketch_objects`

Mueve una o varias entidades 2D del sketch, opcionalmente copiandolas.

### `inventor_rotate_sketch_objects`

Rota una o varias entidades 2D del sketch alrededor de un punto, opcionalmente copiandolas.

### `inventor_offset_sketch_entities`

Genera offset 2D de entidades existentes del sketch a una distancia fija.

### `inventor_offset_sketch_entities_to_point`

Genera offset 2D de entidades existentes del sketch usando un punto objetivo para definir el lado del offset.

### `inventor_add_sketch_fillet`

Crea un fillet 2D entre dos lineas del sketch activo.

### `inventor_pattern_sketch_rectangular`

Crea un patron rectangular dentro del sketch usando entidades 2D existentes.

### `inventor_edit_sketch_pattern_rectangular`

Edita conteos, separaciones y banderas de un patron rectangular existente del sketch.

### `inventor_pattern_sketch_circular`

Crea un patron circular dentro del sketch usando entidades 2D existentes.

### `inventor_edit_sketch_pattern_circular`

Edita conteo, angulo y banderas de un patron circular existente del sketch.

### `inventor_list_sketch_constraints`

Lista los constraints geometricos existentes del sketch por indice.

### `inventor_add_sketch_line_constraint`

Agrega constraints `horizontal`, `vertical`, `parallel`, `perpendicular` o `collinear` entre lineas.

### `inventor_add_sketch_equal_length_constraint`

Iguala la longitud de dos lineas del sketch.

### `inventor_add_sketch_symmetry_constraint`

Aplica simetria entre dos lineas usando una tercera linea como eje.

### `inventor_add_sketch_tangent_constraint`

Agrega tangencia entre linea-circulo o circulo-circulo.

### `inventor_add_sketch_concentric_constraint`

Agrega concentricidad entre dos circulos.

### `inventor_add_sketch_equal_radius_constraint`

Iguala el radio de dos circulos.

### `inventor_add_sketch_coincident_constraint`

Une dos puntos de sketch de forma estable mediante merge de puntos.

### `inventor_add_sketch_midpoint_constraint`

Fija un punto en el punto medio de una linea existente.

### `inventor_add_sketch_point_constraint`

Agrega alineacion `horizontal_align` o `vertical_align` entre dos puntos del sketch.

### `inventor_add_sketch_ground_constraint`

Fija una entidad del sketch para que no se desplace.

### `inventor_add_sketch_midpoint_to_arc_constraint`

Fija un punto en el punto medio de un arco existente.

### `inventor_add_sketch_smooth_constraint`

Agrega continuidad suave entre dos entidades del sketch, util para perfiles mas limpios y transiciones de curva.

### `inventor_delete_sketch_constraints`

Borra constraints geometricos por indice.

### `inventor_list_sketch_dimensions`

Lista las cotas del sketch con `parameterName` y `expression`.

### `inventor_add_sketch_dimension`

Agrega cotas `two_point_distance`, `three_point_angle`, `circle_radius`, `circle_diameter`, `offset` o `tangent_distance`.

Puede crearlas como `driven`.

### `inventor_add_sketch_angular_dimension`

Agrega una cota angular entre dos lineas del sketch.

Tambien puede crearse como `driven`.

### `inventor_edit_sketch_dimension`

Edita la expresion o el estado `driven` de una cota existente del sketch.

### `inventor_delete_sketch_dimensions`

Borra cotas existentes del sketch por indice.

### `inventor_create_work_plane_offset`

Crea un work plane offset desde `xy`, `xz`, `yz` o un work plane existente.

### `inventor_create_work_plane_three_points`

Crea un work plane a partir de tres puntos 3D.

### `inventor_create_work_plane_two_planes`

Crea un work plane a partir de dos planos o work planes existentes.

### `inventor_create_work_plane_plane_point`

Crea un work plane paralelo a un plano existente y pasado por un punto o work point.

### `inventor_delete_work_plane`

Borra un work plane creado por el usuario.

No permite borrar los planos base `XY`, `XZ` y `YZ`.

### `inventor_create_work_point`

Crea un work point fijo a partir de coordenadas 3D.

### `inventor_delete_work_point`

Borra un work point creado por el usuario.

No permite borrar el punto base del origen.

### `inventor_create_work_axis`

Crea un work axis usando dos work points existentes o dos coordenadas 3D.

### `inventor_delete_work_axis`

Borra un work axis creado por el usuario.

No permite borrar los ejes base `X`, `Y` y `Z`.

### `inventor_extrude_sketch`

Extruye un sketch a 3D con:

- `join`
- `cut`
- `intersect`
- `new_body`

### `inventor_edit_extrude_feature`

Edita una extrusion existente del documento activo sin recrear la pieza.

Sirve para iterar distancia y direccion en el mismo `.ipt`.

### `inventor_edit_revolve_feature`

Edita una revolucion existente del documento activo sin recrear la pieza.

### `inventor_revolve_sketch`

Genera una revolucion 3D desde un sketch y un eje `x`, `y`, `z` o work axis.

### `inventor_create_sweep`

Genera un barrido 3D usando un perfil y un path definidos en sketches existentes.

### `inventor_edit_sweep_feature`

Edita el `profile` y el `path` de un barrido existente dentro del mismo `.ipt`.

No cambia la operacion del barrido; la API COM de Inventor 2026.2 dejo estable la edicion de geometria, pero no el cambio de `join/cut/intersect/new_body` sobre la misma feature.

### `inventor_create_loft`

Genera una solevacion 3D usando dos o mas secciones existentes.

Ahora acepta:

- `sectionSketchNames` clasicos
- `sectionReferences` para mezclar perfiles `planar` y `3d`
- `sectionProfileMode = auto|solid|surface`
- `operation = join|cut|intersect|new_body|surface`
- `guideRails` para lofts guiados

Esto es especialmente util cuando una forma anatomica o ergonomica no sale bien con loft libre entre dos perfiles simples.

Comportamiento relevante:

- si el loft no es `surface`, el MCP ahora prefiere resolver las secciones como perfiles cerrados
- los `guideRails` se resuelven en modo de superficie para evitar usar perfiles cerrados por error como rail
- cuando Inventor falla, el error ahora devuelve el detalle de secciones y rails resueltos para diagnosticar que sketch o profile rompio la operacion

### `inventor_edit_loft_feature`

Edita las secciones y rails de una solevacion existente y puede reconstruir su definicion en el mismo arbol de features.

### `inventor_create_rib`

Crea un `rib` o `web` desde entidades de un sketch existente.

La via COM directa (`RibFeatures.CreateDefinition` + `Add`) queda expuesta en el MCP, pero Inventor 2026.2 sigue siendo sensible a la geometria exacta del sketch y al cuerpo intersectado. Si Inventor devuelve `E_FAIL` o `El valor no estÃ¡ dentro del intervalo esperado`, normalmente el sketch no define una geometria valida para `rib/web` en esa pieza.

### `inventor_list_body_edges`

Lista los edges del body activo para poder referenciarlos por indice.

### `inventor_list_body_faces`

Lista las faces del body activo para poder referenciarlas en `shell`.

### `inventor_list_bodies`

Lista los surface bodies de la pieza activa con conteos y volumen.

### `inventor_validate_part_3d`

Busca inconsistencias 3D en la pieza activa, especialmente:

- bodies separados del cuerpo principal
- cuerpos pequenos sospechosos
- continuidad dudosa por cuerpos tocando pero no unidos
- evidencia visual opcional con vistas y secciones

### `inventor_review_part_3d`

Ejecuta una revision compuesta de la pieza activa y devuelve:

- resumen ejecutivo
- hallazgos priorizados
- proximos pasos sugeridos
- validacion 3D subyacente
- evidencia visual opcional

### `inventor_multimodal_review_part_3d`

Ejecuta la revision 3D de la pieza activa, genera vistas y secciones y luego manda esa evidencia al proveedor multimodal configurado, por defecto Ollama local, para una auditoria visual mas abierta. Devuelve:

- resumen visual multimodal
- ajuste respecto de referencias visuales si se proporcionan
- brechas entre lo prometido y lo que realmente se ve
- hallazgos con severidad y confianza
- mejoras posibles
- notas de incertidumbre
- proximos pasos combinados con la heuristica local

Puede recibir `referenceImagePaths` y `referenceImageUrls` para comparar el modelo contra referencias reales de internet o archivos locales.

### `inventor_design_with_review`

Ejecuta un checkpoint estricto de modelado para la pieza activa y devuelve:

- `decision`: `ready`, `needs_revision` o `blocked`
- resumen del checkpoint
- razones de bloqueo o cautela
- acciones recomendadas
- snapshot de la pieza
- revision heuristica
- auditoria multimodal opcional

Tambien puede recibir referencias visuales para comprobar si el modelo realmente se parece al objeto objetivo. La idea es usarlo como ultima verificacion antes de afirmar que la pieza quedo terminada o corregida. Si devuelve `needs_revision` o `blocked`, la pieza debe corregirse antes de seguir agregando features o de reportar exito.

### `inventor_list_part_features`

Lista las features de la pieza activa con tipo, estado `suppressed` y operacion.

### `inventor_rename_part_feature`

Renombra una feature existente para estabilizar el arbol entre iteraciones.

### `inventor_set_part_feature_suppressed`

Suprime o reactiva una feature existente sin recrear la pieza.

### `inventor_delete_part_feature`

Elimina una feature existente cuando ya no debe seguir formando parte del modelo.

### `inventor_create_drilled_holes`

Crea agujeros perforados a partir de puntos 2D sobre un work plane.

### `inventor_create_shell`

Aplica un vaciado al body activo, con opcion de remover faces por indice.

### `inventor_edit_shell_feature`

Edita espesor y direccion de un shell existente.

### `inventor_create_face_draft`

Aplica draft a faces usando un plano fijo como referencia.

### `inventor_edit_face_draft_feature`

Edita angulo y sentido de un draft existente.

### `inventor_create_thicken`

Genera una feature `thicken` a partir de faces existentes.

### `inventor_create_knit`

Une surface bodies existentes con `knit` para cerrar o consolidar superficies antes de convertirlas o seguir editandolas.

### `inventor_move_face`

Aplica `direct edit` moviendo faces existentes por distancia.

### `inventor_delete_face`

Aplica `direct edit` eliminando faces existentes y opcionalmente curando la geometria restante.

### `inventor_replace_face`

Aplica `direct edit` reemplazando faces existentes por otras faces del documento activo para corregir continuidad o topologia local.

### `inventor_add_edge_fillet`

Aplica un fillet a edges seleccionados por indice.

### `inventor_add_edge_chamfer`

Aplica un chamfer a edges seleccionados por indice.

### `inventor_pattern_features_rectangular`

Crea un patron rectangular a partir de features existentes.

### `inventor_edit_pattern_features_rectangular`

Edita conteos, separaciones y `computeType` de un patron rectangular existente.

### `inventor_pattern_features_circular`

Crea un patron circular a partir de features existentes y un eje de rotacion.

### `inventor_edit_pattern_features_circular`

Edita conteo, angulo, `fitWithinAngle` y `computeType` de un patron circular existente.

### `inventor_mirror_features`

Crea un mirror de features existentes respecto de un plano o work plane.

### `inventor_edit_mirror_feature`

Edita plano, `computeType`, operacion y `removeOriginal` de un mirror existente.

### `inventor_combine_bodies`

Combina bodies existentes con `join`, `cut` o `intersect`.

### `inventor_split_body`

Divide un body usando un plano base o work plane existente.

### `inventor_create_coil`

Crea una bobina 3D a partir de un perfil de sketch y un eje.

### `inventor_list_occurrences`

Lista las ocurrencias del ensamblaje activo.

Ahora cada ocurrencia incluye tambien:

- `visible`
- `transformation`
- `rangeBox`
- `preciseRangeBox`
- `orientedMinimumRangeBox`

### `inventor_list_assembly_relationships`

Lista los `constraints` y `joints` del ensamblaje activo para exponer la logica mecanica del armado.

### `inventor_analyze_interference`

Analiza interferencias entre ocurrencias del ensamblaje activo y devuelve colisiones reales 3D con volumen y centroide.

Usa una coleccion COM de ocurrencias como entrada principal. Si Inventor rechaza el analisis global, cae a un analisis par-a-par con dos `ObjectCollection` y devuelve `interferenceAnalysisErrors` sin tumbar toda la tool.

### `inventor_get_occurrence_dof`

Devuelve los grados de libertad remanentes de las ocurrencias del ensamblaje activo para detectar piezas flotando o con movilidad no prevista.

### `inventor_measure_min_distance`

Mide la distancia minima entre dos ocurrencias del ensamblaje activo.

### `inventor_analyze_cylindrical_fit`

Comprueba un encaje cilindrico entre una cara tipo pin/gancho y una cara tipo agujero:

- radio de pin y agujero
- angulo entre ejes
- offset entre ejes
- holgura radial nominal y minima
- estado `fits`, `too_tight`, `interferes`, `not_parallel` o `invalid_geometry`

Flujo recomendado: primero usa `inventor_list_occurrence_faces` para ubicar las caras cilindricas y luego pasa `pinOccurrenceName`, `pinFaceIndex`, `holeOccurrenceName` y `holeFaceIndex`.

### `inventor_validate_assembly`

Ejecuta una validacion compuesta del ensamblaje activo y resume:

- relaciones de ensamblaje
- DOF remanentes
- ocurrencias sin relaciones
- interferencias
- errores de analisis de interferencia por par, si los hay
- pares con clearance menor al umbral

### `inventor_add_occurrence`

Inserta una pieza o subensamblaje en el ensamblaje activo con traslacion precisa.

### `inventor_list_occurrence_faces`

Lista las faces de una ocurrencia del ensamblaje activo, incluyendo `surfaceTypeName`. Las caras cilindricas incluyen tambien `cylinder.basePointCm`, `cylinder.axisVector` y `cylinder.radiusCm`.

### `inventor_list_occurrence_edges`

Lista los edges de una ocurrencia del ensamblaje activo.

### `inventor_add_face_constraint`

Crea constraints `mate` o `flush` entre faces de ocurrencias.

### `inventor_add_insert_constraint`

Crea un constraint `insert` entre dos edges circulares de ocurrencias.

### `inventor_add_angle_constraint`

Crea un constraint `angle` entre dos faces de ocurrencias.

### `inventor_add_tangent_constraint`

Crea un constraint `tangent` entre una `face` o `edge` y un `edge` circular de ocurrencias.

### `inventor_add_joint`

Crea un `joint` `rigid`, `revolute`, `slider`, `cylindrical`, `planar` o `ball` entre dos origenes geometricos.

### `inventor_edit_joint`

Edita un `joint` existente por nombre.

### `inventor_drive_relationship`

Configura y conduce un `constraint` o `joint` por nombre para revisar pasos, extremos o una animacion simple.

### `inventor_configure_constraint_limits`

Configura limites minimo y maximo de un `constraint` para fijar la carrera permitida antes de usar `drive`.

### `inventor_sweep_relationship_motion`

Recorre un `constraint` o `joint` entre dos valores y mide interferencias y clearances por paso.

### `inventor_capture_views`

Captura vistas bitmap del documento activo en `front`, `back`, `left`, `right`, `top`, `bottom`, `iso_top_right` o `iso_top_left`.

### `inventor_capture_section_views`

Captura vistas bitmap con corte/seccion del documento activo usando un plano base o work plane para inspeccionar volumen interno.

Tambien puede crear planos de seccion temporales con `offset`/`offsetUnits` o centrar el corte en una ocurrencia de ensamblaje con `centerOccurrenceName`. Para cortes `quarter` o `three_quarter`, existen los equivalentes `secondOffset`, `secondOffsetUnits` y `secondCenterOccurrenceName`.

### `inventor_find_visible_occurrences`

Evalua la visibilidad de ocurrencias del ensamblaje activo desde varias orientaciones y reporta:

- visibles por vista
- ocultas por vista
- ocurrencias ocultas en todas las vistas solicitadas

### `inventor_create_drawing_base_view`

Crea una vista base 2D en un drawing activo o nuevo a partir de una pieza o ensamblaje guardado.

### `inventor_create_projected_view`

Crea una projected view a partir de una drawing view ya existente.

### `inventor_export_active_document`

Exporta segun el tipo de documento a:

- `step`
- `stl`
- `pdf`

### `inventor_inspect_active_document`

Inspecciona el documento activo y devuelve:

- estructura de sketchs y features en piezas
- ocurrencias en ensamblajes
- hojas y vistas en drawings
- iProperties del documento

### `inventor_save_active_document_as`

Guarda el documento activo en una ruta indicada.

## Ejemplos de uso en Codex



- `usa inventor_status y dime si Inventor esta conectado`
- `usa inventor_get_active_document y dime que archivo tengo abierto`
- `asegura un documento part en Inventor y reutiliza el activo si existe`
- `crea un documento part en Inventor`
- `abre C:\\inventor\\bench.ipt o reutilizalo si ya esta activo`
- `crea parametros de usuario benchWidth=1800 mm y benchDepth=550 mm`
- `crea un sketch BenchBase en xy con un rectangulo de 1800 x 550 mm`
- `crea un work plane offset de 80 mm desde xy`
- `crea un work plane por tres puntos en [0,0,0], [100,0,0] y [0,100,20] mm`
- `crea un work plane paralelo a xy pasado por [0,0,50] mm`
- `crea un work plane desde dos planos usando yz y SplitPlane50`
- `crea un work point en 0,0,40 mm`
- `crea un work axis entre 0,0,0 y 0,0,120 mm`
- `extruye el sketch BenchBase 40 mm como new_body`
- `crea una revolucion de 180 deg usando el sketch RevolveProfile`
- `crea un barrido usando SweepProfile y SweepPath`
- `crea una solevacion usando los sketches LoftBase y LoftTop`
- `lista las property sets del documento activo`
- `crea una custom property Category=Bench`
- `lista los edges del body 1 del documento activo`
- `lista las faces del body 1 del documento activo`
- `valida la pieza activa en 3D`
- `valida la pieza activa en 3D y guarda vistas/cortes en C:\\inventor\\validacion`
- `haz una revision 3D de la pieza activa y guarda evidencia en C:\\inventor\\review`
- `crea dos agujeros de 12 mm en [40,40] y [160,40] sobre xy`
- `crea un shell de 2 mm removiendo la face 1`
- `aplica 3 deg de draft a la face 1 usando xy como plano fijo`
- `crea una knit con los bodies 2 y 3 con maximumTolerance=0.05 mm`
- `elimina la face 7 del body 1 con heal=true`
- `reemplaza la face 6 del body 1 con la face 2 del body 2`
- `aplica un fillet de 4 mm a los edges 1 y 2`
- `aplica un chamfer de 2 mm al edge 3`
- `crea un patron rectangular de la feature MountingHoles`
- `crea un patron circular de la feature Hole1 alrededor del eje z`
- `crea un mirror de la feature Boss1 sobre yz como new_body`
- `combina el body 1 con el body 2 usando join`
- `divide el body 1 con el work plane SplitPlane50`
- `crea una coil usando CoilProfile, 5 revoluciones y 30 mm de altura`
- `crea un drawing con una vista base del modelo activo`
- `crea una projected view desde VISTA1 en 350,150 mm`
- `exporta el documento activo a STL en C:\\inventor\\bench.stl`
- `exporta el drawing activo a PDF en C:\\inventor\\bench.pdf`
- `crea un ensamblaje e inserta C:\\inventor\\bench.ipt en 250,0,0 mm`
- `lista las ocurrencias y sus cajas 3D del ensamblaje activo`
- `lista constraints y joints del ensamblaje activo`
- `analiza interferencias del ensamblaje activo`
- `revisa los grados de libertad de las ocurrencias del ensamblaje activo`
- `mide la distancia minima entre bench_part:1 y bench_part:2`
- `valida el ensamblaje activo con clearance minimo de 0.05 cm`
- `captura vistas front, right, top e iso_top_right en C:\\inventor\\capturas`
- `captura vistas con seccion half sobre xy en C:\\inventor\\secciones`
- `revisa que ocurrencias quedan ocultas desde front, right, top e iso_top_right`
- `lista las faces de la ocurrencia bench_part:1`
- `lista los edges de la ocurrencia shaft:1`
- `crea un mate entre la face 1 de bench_part:1 y la face 1 de bench_part:2`
- `crea un insert entre el edge 3 de shaft:1 y el edge 2 de wheel:1 con axesOpposed=false`
- `crea un angle entre la face 2 de arm:1 y la face 4 de base:1 con 45 deg y solutionType=directed`
- `crea un tangent entre la face 5 de roller_arm:1 y el edge 2 de cam:1 con insideTangency=false`
- `crea un joint revolute entre dos origenes geometricos de arm:1 y base:1`
- `crea un joint cylindrical entre dos origenes geometricos de shaft:1 y housing:1`
- `edita el joint Revolute1 para bloquearlo o cambiar sus limites`
- `configura el constraint Insert:2 con minimumEnabled=true, minimumExpression=0 mm, maximumEnabled=true y maximumExpression=18 mm`
- `configura el constraint Mate:1 con startValue=0 mm, endValue=25 mm, incrementType=number_of_steps, increment=10 y action=play_forward`
- `haz un sweep del joint Revolute1 desde 0 deg hasta 90 deg en 13 pasos con clearanceThresholdCm=0.05`
- `crea una thicken sobre las faces 3 y 4 del body 1 con 2 mm`
- `mueve la face 6 del body 1 en 1 mm usando su normal`
- `inspecciona el documento activo y dime que contiene`
- `lista los parametros de usuario del documento activo`
- `guarda el documento activo como C:\\inventor\\bench.ipt`

## Desarrollo

```bash
npm run dev
```

## Archivos importantes

- `src/index.ts`: registro de tools MCP
- `src/inventor.ts`: integracion por COM con Autodesk Inventor
