# SubliCosturas 1.6.0

## Resumen y finanzas

- Al entrar como dueño se abre **Resumen → Panel de Finanzas** con el mes actual. El selector permite consultar también un día o un rango de fechas.
- Las seis cifras principales son utilidad neta, ventas, cobros acumulados de esas ventas, costos de productos, gastos operativos e impuestos registrados (SAT). El margen se calcula sobre las ventas cuando son positivas. Una pérdida tiene signo negativo y fondo rojo.
- **Vista parcial** usa las ventas que ya están cargadas en el equipo. Pulsa **Consultar período completo** con conexión para incluir las ventas y movimientos de todo el período. Comprueba la fecha del corte y pulsa **Actualizar período** si hubo operaciones recientes.
- **Desglose de gastos, caja y gráfica** separa producción, trabajo y envíos. El cobro de las ventas puede incluir anticipos y abonos posteriores. Las entradas y salidas de caja se consultan según la fecha de los movimientos registrados.
- **Saldos y fondos acumulados** conserva los valores actuales al cambiar las fechas. El fondo de impuestos y la ganancia libre representan saldos disponibles, que pueden variar con los retiros.
- La vista sencilla incluye los diez saldos e indicadores. Se respetan las preferencias guardadas. Para recuperar tarjetas ocultas, abre **Opciones → Pantallas y resumen** y márcalas individualmente o elige **Resumen sencillo**.

## Presentación

Se renovaron los accesos, pestañas, búsqueda, títulos, formularios, tarjetas, tablas, avisos y diálogos. La instalación conserva la configuración de temas, la navegación lateral y los permisos. Los iconos de navegación se incluyen con la aplicación.

## Recuperación

Termina o guarda tus operaciones y abre **Opciones → Volver a la versión anterior → Abrir la versión 1.5.0**. También puedes abrir [restaurar-1.5.0.html](./restaurar-1.5.0.html) en el sitio publicado con conexión. La versión anterior usa los datos actuales. Las operaciones que hagas allí también se registran en el negocio. **Volver a la versión actual** abre de nuevo la aplicación actualizada.

Se conserva el código anterior en la rama `respaldo/v1.5.0-antes-v1.6.0`. Para preparar otra actualización, crea una rama de respaldo de la versión activa, actualiza las versiones y la huella del restaurador, ejecuta `npm run build`, `npm test` y `npm run test:browser` antes de publicarla. La construcción verifica la entrada anterior y sus módulos.

## Verificación

Las pruebas de interfaz usan información ficticia. Incluyen consultas parciales y completas con más de 50 ventas, fechas límite, pérdida, anulación, anticipos, desglose de gastos, personalización de saldos y navegación en los dos sentidos entre versiones.
