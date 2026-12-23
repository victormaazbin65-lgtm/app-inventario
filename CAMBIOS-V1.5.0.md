# SubliCosturas 1.5.0

## Uso diario

- El Panel de Finanzas abre primero en Resumen. El total incluye efectivo y banco. Incluye también las reservas y los anticipos que estén en esas cuentas. La ganancia libre figura por separado.
- La vista sencilla muestra seis indicadores, cuatro accesos rápidos y la consulta por período. En **Ver más indicadores y apartados** puedes consultar el resto temporalmente.
- En **Opciones → Pantallas y resumen**, elige la vista sencilla o completa, o marca y ordena lo que uses. Los dos botones de vista solo cambian Resumen. El restablecimiento general se confirma aparte. Los ajustes se guardan por usuario en este navegador. El Panel de Finanzas permanece primero.
- **¿Qué quieres hacer?** permite abrir tareas y formularios, incluso apartados que se hayan ocultado por preferencia. Las acciones de configuración pasan por el acceso del dueño. Los permisos del empleado se comprueban antes de ofrecer una acción.
- Para interpretar un período, distingue la utilidad de las ventas, lo cobrado acumulado de esas ventas y los movimientos de caja registrados durante las fechas. Una consulta al servidor muestra el corte obtenido. Vuelve a consultar para incluir cambios recientes.

## Cambios comprobables

| Caso | Resultado previsto |
| --- | --- |
| Crédito pendiente antiguo y ventas recientes sin sincronización completa | Combina por ID y revisión. Al confirmarse el servidor, prevalece su lista incluso si está vacía. |
| Venta antigua de Q100 con Q55 pendientes, incluidos Q5 de anticipo en lo ya cobrado, y abono nuevo de Q10 | Quedan Q45 por cobrar. El dinero recibido acumulado es Q50, el anticipo Q5 y el incremento en caja y fondos Q10. |
| Pagos y saldo incompatibles | El abono o la devolución se detienen antes de escribir. Revisa la venta y sus pagos. |
| Dos existencias de 0.5 unidades a Q2.01 por unidad | Inventario de Q2.02, la suma de las dos líneas redondeadas del reporte. Se excluyen servicios. |
| Rango de fechas invertido | Limpia cifras, gráfico y flujo anterior. Deshabilita la consulta hasta corregir las fechas. |
| Cambio de zona horaria del equipo | La vista diaria utiliza el día del negocio en Guatemala. |

La actualización no reescribe ventas antiguas ni ejecuta una migración de saldos. Se mantienen las reglas de cálculo del impuesto configurado, el control de PIN y la actualización manual. Las pruebas usan datos simulados. No sustituyen una conciliación de las cuentas reales ni una prueba en cada teléfono.

## Volver a la versión anterior

1. Con conexión, termina los carritos y espera la confirmación de guardados. Conserva cualquier texto de formularios que aún no hayas guardado.
2. En **Opciones → Volver a la versión anterior**, abre la versión 1.4.4. Si la interfaz nueva no inicia, usa [el acceso directo de recuperación](./restaurar-1.4.4.html) en el mismo sitio publicado.
3. Entra con tu PIN. Utiliza **Volver a la versión actual** para regresar. El acceso anterior corresponde a esa pestaña. El acceso normal sigue abriendo la versión publicada.

Ambas versiones usan los mismos registros. Las operaciones realizadas desde la versión anterior también afectan el negocio. Para volver al código anterior no se debe importar un respaldo de datos. El código original se conserva en la rama `respaldo/v1.4.4-antes-v1.5.0`, en el commit `f7c9d88382c96b2432ad44095dd3d16ce47bf5f0`. Para retirar la versión de todos los dispositivos, revierte el cambio mediante una nueva solicitud de integración, prueba la recuperación y revisa el aviso de versión y la caché de la aplicación.

## Próximas entregas

Antes de cada publicación, conserva una rama de respaldo de la versión activa. Con la referencia origin/main actualizada, incrementa la versión, registra la anterior en build-info.json y ajusta el enlace de recuperación y sus pruebas. El proceso de construcción usa la entrada de la rama principal para preparar el restaurador, verifica los módulos de la versión anterior y requiere la huella revisada del archivo generado. Incluye el HTML de recuperación y sus módulos antes de publicar. Si falta la copia o se altera, la comprobación falla. Ejecuta npm run build, npm test y npm run test:browser, incluida la ida y vuelta desde el restaurador con Firebase simulado.
