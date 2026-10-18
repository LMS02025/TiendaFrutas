# Tienda online · Agro Exportadora Rodríguez Alcantara S.R.L.

Tienda web del catálogo de frutas, víveres y vegetales frescos de la República Dominicana.
Un único archivo `index.html` autocontenido (imágenes, logo, estilos y scripts incluidos), sin dependencias ni proceso de compilación.

![Portada](docs/preview-portada.jpg)
![Catálogo](docs/preview-catalogo.jpg)

## Funcionalidades

| Módulo | Descripción |
|---|---|
| Carrusel de marca | Anillo 3D de productos alrededor del logo y franja continua con el nombre de la marca |
| Bandera | Bandera de la República Dominicana ondeando en la esquina inferior izquierda (canvas) |
| Catálogo | 59 productos, filtros por categoría, búsqueda y filtro "En temporada" según el mes actual |
| Calendario de cosecha | Disponibilidad y picos de producción por mes y categoría |
| Pedido | Solicitud de cotización por cajas, envío por WhatsApp o copia al portapapeles |
| Sonido | Efectos sintetizados con Web Audio API, activables desde el botón de altavoz |
| Accesibilidad | Diseño adaptable a móvil y respeto de `prefers-reduced-motion` |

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
├── index.html          Tienda completa (≈0,8 MB, recursos embebidos)
├── .nojekyll           Indica a GitHub Pages servir los archivos sin procesar
├── README.md
└── docs/               Capturas para este README
```

## Mantenimiento

- **Productos:** los datos están en `index.html`, en la constante `RAW` (categoría, nombre, descripción, temporada, meses disponibles, meses pico).
- **Teléfono de WhatsApp:** buscar `18294775951` y reemplazar.
- **Tipografías:** Cormorant Garamond y Manrope (Google Fonts); sin conexión se usan fuentes del sistema.

## Contacto

Agro Exportadora Rodríguez Alcantara S.R.L. · Registro No. 132844513
El Pueblecito, C/ Principal No. 94, San Cristóbal 91000, República Dominicana
Tel. 829 477 5951 · Instagram [@agroexportadora.ra](https://instagram.com/agroexportadora.ra)
