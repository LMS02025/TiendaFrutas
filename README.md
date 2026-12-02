# Tienda online · Agro Exportadora Rodríguez Alcantara S.R.L.

Tienda web del catálogo de frutas, víveres y vegetales frescos de la República Dominicana.
Un único archivo `index.html` autocontenido (fotos, logo, estilos y scripts incluidos), sin dependencias ni proceso de compilación. Disponible en español e inglés.

![Portada](docs/preview-portada.jpg)
![Catálogo](docs/preview-catalogo.jpg)
![Panel de nutrición y usos](docs/preview-nutricion.jpg)

## Funcionalidades

| Módulo | Descripción |
|---|---|
| Carrusel de marca | Anillo 3D de productos alrededor del logo y franja continua con el nombre de la marca |
| Bandera | Bandera de la República Dominicana ondeando en la esquina inferior izquierda (canvas) |
| Idioma | Botón ES / EN en el encabezado; traduce toda la interfaz, los 59 productos, la información nutricional y el mensaje de WhatsApp |
| Fotos de estudio | Fotos de catálogo con movimiento (flotación, caída con rebote, brillo y paralaje). Las 8 variedades de aguacate que venían en cajas usan una imagen de estudio referencial |
| Nutrición y usos | Panel desplegable desde el menú superior: información nutricional por 100 g con % de valor diario, principales usos y preparación sugerida; se abre al hacer clic en cualquier producto |
| Recorrido guiado | Avance automático por los 59 productos con barra de progreso, notas musicales y contador "Descubiertos" con hitos sonoros |
| Catálogo | 59 productos, filtros por categoría, búsqueda y filtro "En temporada" según el mes actual |
| Calendario de cosecha | Disponibilidad y picos de producción por mes y categoría |
| Pedido | Solicitud de cotización por cajas, envío por WhatsApp o copia al portapapeles |
| Sonido | Efectos sintetizados con Web Audio API, activables desde el botón de altavoz |
| Accesibilidad | Diseño adaptable a móvil y respeto de `prefers-reduced-motion` |


## Así Trabajamos (galería con candado)

Botón dorado junto a **Calendario de cosecha**. Cualquier visitante ve las fotos; para subir o borrar hay que abrir el candado con la clave.

- **Subir desde el celular:** "Tomar foto" abre la cámara; "Elegir de la galería" permite varias fotos. Cada foto se reduce en el teléfono a 1600 px (JPEG) antes de enviarse.
- **Almacenamiento:** Vercel Blob (`tiendafrutas-asi-trabajamos`), conectado al proyecto con la variable `BLOB_READ_WRITE_TOKEN`.
- **Clave:** variable secreta `ASI_PIN` en Vercel (3 a 32 caracteres, sin distinguir mayúsculas). Se verifica solo en el servidor; no aparece en la página. Para cambiarla: Vercel → proyecto → Settings → Environment Variables → `ASI_PIN`, y volver a publicar.
- **Protección:** comparación en tiempo constante, pausa tras cada intento fallido y bloqueo de 15 minutos tras 5 errores por dirección IP (por instancia del servidor).
- **Fotos de productos (mostrador):** con el candado abierto, el bloque "Fotos de productos" permite elegir un producto y subir su foto real (fondo blanco, una fruta entera y otra partida). Reemplaza la imagen para todos los visitantes; "Restaurar original" vuelve a la del catálogo. Se guardan en Blob bajo `productos/`.
- **Código:** `api/asi-trabajamos.js` (GET lista las fotos y `?productos=1` las fotos de producto; POST `check`, `upload`, `delete`, `product`, `product-reset`).
- **Rapidez y cupo gratuito:** las visitas leen un índice pequeño (`meta/manifest.json`) directamente desde la CDN de Blob, sin listar archivos; solo las subidas y borrados (con clave) listan y reescriben el índice. El plan Hobby incluye 1 GB de almacenamiento y 2.000 operaciones avanzadas al mes (subir y listar cuentan); cada subida usa 3. Con el candado abierto, un indicador muestra el espacio usado, las subidas del mes y cuántas fotos quedan; el servidor bloquea las subidas al 95 % del espacio o al llegar a 1.850 operaciones en el mes.
- **Fotos del catálogo:** están en `img/` como archivos aparte (cacheados 7 días, ver `vercel.json`), por eso `index.html` pesa ~170 KB.
- **Crédito de foto:** Hass — Ivar Leidus, Wikimedia Commons (CC BY-SA 4.0).

## Publicación en GitHub Pages

1. Crear un repositorio nuevo en GitHub (por ejemplo `tienda-rodriguez-alcantara`).
2. Subir el contenido de esta carpeta (`index.html`, `README.md`, `.nojekyll`, `docs/`).
   - Desde la web: **Add file → Upload files**, arrastrar los archivos y **Commit changes**.
   - Desde terminal:
     ```bash
     git init
     git add .
     git commit -m "Tienda online Rodríguez Alcantara"
     git branch -M main
     git remote add origin https://github.com/<usuario>/tienda-rodriguez-alcantara.git
     git push -u origin main
     ```
3. En el repositorio: **Settings → Pages → Build and deployment**, origen **Deploy from a branch**, rama `main`, carpeta `/ (root)` → **Save**.
4. En uno o dos minutos la tienda queda disponible en
   `https://<usuario>.github.io/tienda-rodriguez-alcantara/`

## Estructura

```
├── index.html          Tienda (~170 KB)
├── img/                Fotos del catálogo y logo
├── vercel.json         Caché de las fotos
├── api/asi-trabajamos.js  Función de la galería Así Trabajamos (Vercel)
├── package.json        Dependencia @vercel/blob
├── .nojekyll           Indica a GitHub Pages servir los archivos sin procesar
├── README.md
└── docs/               Capturas para este README
```

## Mantenimiento

- **Productos:** los datos están en `index.html`, en la constante `RAW` (categoría, nombre, descripción, temporada, meses disponibles, meses pico).
- **Nutrición y usos:** constantes `NB` (valores por 100 g) y `NUTRI` (usos y preparación por producto).
- **Traducción al inglés:** constantes `I18N` (interfaz) y `EN` (productos).
- **Teléfono de WhatsApp:** buscar `18294775951` y reemplazar.

## Fuentes de los datos nutricionales

Valores aproximados por 100 g de porción comestible cruda, % VD según FDA (dieta de 2 000 kcal):
USDA FoodData Central (SR Legacy); mamoncillo (limoncillo) y granadillo: J. Morton, *Fruits of Warm Climates*; arracacha (cepa de apio): valores de referencia publicados.
- **Tipografías:** Cormorant Garamond y Manrope (Google Fonts); sin conexión se usan fuentes del sistema.

## Contacto

Agro Exportadora Rodríguez Alcantara S.R.L. · Registro No. 132844513
El Pueblecito, C/ Principal No. 94, San Cristóbal 91000, República Dominicana
Tel. +1 829 477 5951 · Instagram [@agroexportadora.ra](https://instagram.com/agroexportadora.ra)
