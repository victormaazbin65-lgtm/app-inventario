(function (global) {
    'use strict';

    const CLAVES_FONDOS = Object.freeze(['costoProducto', 'costoLuzTinta', 'gananciaLibre', 'fondoImpuestos']);
    const METODOS_PAGO = Object.freeze({
        efectivo: { id: 'efectivo', nombre: 'Efectivo', ubicacion: 'efectivo' },
        transferencia: { id: 'transferencia', nombre: 'Transferencia', ubicacion: 'banco' },
        deposito: { id: 'deposito', nombre: 'Depósito', ubicacion: 'banco' }
    });

    const UNIDADES_BASE = Object.freeze([
        { id: 'pieza', nombre: 'Pieza', abreviatura: 'pza', paso: 1, divisible: false },
        { id: 'unidad', nombre: 'Unidad', abreviatura: 'unid', paso: 1, divisible: false },
        { id: 'par', nombre: 'Par', abreviatura: 'par', paso: 1, divisible: false },
        { id: 'juego', nombre: 'Juego', abreviatura: 'jgo', paso: 1, divisible: false },
        { id: 'docena', nombre: 'Docena', abreviatura: 'doc', paso: 0.01, divisible: true },
        { id: 'metro', nombre: 'Metro', abreviatura: 'm', paso: 0.01, divisible: true },
        { id: 'centimetro', nombre: 'Centímetro', abreviatura: 'cm', paso: 0.01, divisible: true },
        { id: 'milimetro', nombre: 'Milímetro', abreviatura: 'mm', paso: 0.01, divisible: true },
        { id: 'yarda', nombre: 'Yarda', abreviatura: 'yd', paso: 0.01, divisible: true },
        { id: 'pie', nombre: 'Pie', abreviatura: 'ft', paso: 0.01, divisible: true },
        { id: 'pulgada', nombre: 'Pulgada', abreviatura: 'in', paso: 0.01, divisible: true },
        { id: 'metro_cuadrado', nombre: 'Metro cuadrado', abreviatura: 'm²', paso: 0.01, divisible: true },
        { id: 'centimetro_cuadrado', nombre: 'Centímetro cuadrado', abreviatura: 'cm²', paso: 0.01, divisible: true },
        { id: 'kilogramo', nombre: 'Kilogramo', abreviatura: 'kg', paso: 0.001, divisible: true },
        { id: 'gramo', nombre: 'Gramo', abreviatura: 'g', paso: 0.01, divisible: true },
        { id: 'libra', nombre: 'Libra', abreviatura: 'lb', paso: 0.01, divisible: true },
        { id: 'onza', nombre: 'Onza', abreviatura: 'oz', paso: 0.01, divisible: true },
        { id: 'litro', nombre: 'Litro', abreviatura: 'L', paso: 0.01, divisible: true },
        { id: 'mililitro', nombre: 'Mililitro', abreviatura: 'ml', paso: 0.01, divisible: true },
        { id: 'galon', nombre: 'Galón', abreviatura: 'gal', paso: 0.01, divisible: true },
        { id: 'hora', nombre: 'Hora', abreviatura: 'h', paso: 0.01, divisible: true },
        { id: 'minuto', nombre: 'Minuto', abreviatura: 'min', paso: 1, divisible: false }
    ]);

    const CONFIGURACION_PREDETERMINADA = Object.freeze({
        version: 1,
        nombreNegocio: 'SubliCosturas',
        moneda: 'Q',
        porcentajeSAT: 5,
        nombreFondoProduccion: 'Luz y Tinta',
        margenObjetivo: 30,
        nombreManoObra: 'Mano de obra / creación',
        unidadesPersonalizadas: [],
        authPropietario: { habilitado: false, email: '', uid: '' }
    });

    function numeroFinito(valor, predeterminado = 0) {
        const numero = Number(valor);
        return Number.isFinite(numero) ? numero : predeterminado;
    }

    function redondearMoneda(valor) {
        return desdeCentavos(aCentavos(valor));
    }

    function redondearEnteroSimetrico(valor) {
        const numero = Number(valor);
        if (!Number.isFinite(numero)) return numero;
        const signo = Math.sign(numero);
        const magnitud = Math.abs(numero);
        const entero = Math.floor(magnitud);
        const fraccion = magnitud - entero;
        // Corrige únicamente el ruido binario junto a .5. El tope evita que la
        // tolerancia crezca hasta inventar unidades en magnitudes muy grandes.
        const tolerancia = Math.min(1e-7, Number.EPSILON * Math.max(1, magnitud) * 2);
        return signo * (fraccion >= 0.5 - tolerancia ? entero + 1 : entero);
    }

    function aCentavos(valor) {
        const numero = numeroFinito(valor);
        return redondearEnteroSimetrico(numero * 100);
    }

    function desdeCentavos(valor) {
        return numeroFinito(valor) / 100;
    }

    function normalizarMontoMoneda(valor, opciones = {}) {
        const numero = Number(valor);
        const permitirCero = Boolean(opciones && opciones.permitirCero);
        if (!Number.isFinite(numero)) throw new Error('El monto debe ser un número válido.');
        const centavos = aCentavos(numero);
        if (!Number.isSafeInteger(centavos)) throw new Error('Los montos son demasiado grandes para calcularse de forma segura.');
        if (centavos < 0) throw new Error('El monto no puede ser negativo.');
        if (!permitirCero && centavos === 0) throw new Error('El monto debe ser mayor que cero.');
        const normalizado = desdeCentavos(centavos);
        if (Math.abs(numero - normalizado) > 1e-9) throw new Error('El monto admite como máximo dos decimales.');
        return normalizado;
    }

    function redondearCostoUnitario(valor) {
        const numero = Number(valor);
        if (!Number.isFinite(numero) || numero < 0) throw new Error('El costo por unidad debe ser un número válido no negativo.');
        const micros = redondearEnteroSimetrico(numero * 1000000);
        if (!Number.isSafeInteger(micros)) throw new Error('El costo por unidad es demasiado grande para calcularse de forma segura.');
        return micros / 1000000;
    }

    function normalizarCostoUnitario(valor) {
        const numero = Number(valor);
        const normalizado = redondearCostoUnitario(numero);
        if (Math.abs(numero - normalizado) > 1e-12) throw new Error('El costo por unidad admite como máximo seis decimales.');
        return normalizado;
    }

    function aMilesimas(valor) {
        return redondearEnteroSimetrico(numeroFinito(valor) * 1000);
    }

    function desdeMilesimas(valor) {
        return numeroFinito(valor) / 1000;
    }

    function textoSeguro(valor, predeterminado, maximo = 80) {
        const texto = String(valor === undefined || valor === null ? '' : valor).trim();
        return (texto || predeterminado).slice(0, maximo);
    }

    function normalizarSimboloMoneda(valor) {
        const limpio = textoSeguro(valor, CONFIGURACION_PREDETERMINADA.moneda, 8)
            .replace(/[\u0000-\u001f\u007f<>&"'`\\]/g, '')
            .replace(/\s+/g, ' ')
            .trim();
        return limpio || CONFIGURACION_PREDETERMINADA.moneda;
    }

    function limitarPorcentaje(valor, predeterminado, maximo = 100) {
        const numero = Number(valor);
        if (!Number.isFinite(numero) || numero < 0 || numero > maximo) return predeterminado;
        return Math.round(numero * 100) / 100;
    }

    function normalizarConfiguracionNegocio(entrada) {
        const fuente = entrada && typeof entrada === 'object' ? entrada : {};
        const authFuente = fuente.authPropietario && typeof fuente.authPropietario === 'object'
            ? fuente.authPropietario
            : {};
        const personalizadas = Array.isArray(fuente.unidadesPersonalizadas)
            ? fuente.unidadesPersonalizadas.map(normalizarUnidadPersonalizada).filter(Boolean)
            : [];
        return {
            version: 1,
            nombreNegocio: textoSeguro(fuente.nombreNegocio, CONFIGURACION_PREDETERMINADA.nombreNegocio, 60),
            moneda: normalizarSimboloMoneda(fuente.moneda),
            porcentajeSAT: limitarPorcentaje(fuente.porcentajeSAT, CONFIGURACION_PREDETERMINADA.porcentajeSAT, 100),
            nombreFondoProduccion: textoSeguro(fuente.nombreFondoProduccion, CONFIGURACION_PREDETERMINADA.nombreFondoProduccion, 50),
            margenObjetivo: limitarPorcentaje(fuente.margenObjetivo, CONFIGURACION_PREDETERMINADA.margenObjetivo, 95),
            nombreManoObra: textoSeguro(fuente.nombreManoObra, CONFIGURACION_PREDETERMINADA.nombreManoObra, 50),
            unidadesPersonalizadas: personalizadas,
            authPropietario: {
                habilitado: Boolean(authFuente.habilitado && authFuente.uid && authFuente.email),
                email: String(authFuente.email || '').trim().toLowerCase().slice(0, 160),
                uid: String(authFuente.uid || '').trim().slice(0, 160)
            }
        };
    }

    function obtenerTasaSAT(configuracion) {
        return normalizarConfiguracionNegocio(configuracion).porcentajeSAT / 100;
    }

    function normalizarUnidadPersonalizada(unidad) {
        if (!unidad || typeof unidad !== 'object') return null;
        const nombre = textoSeguro(unidad.nombre, '', 40);
        if (!nombre) return null;
        const idBase = String(unidad.id || nombre)
            .replace(/^(personalizada_)+/i, '')
            .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
        if (!idBase) return null;
        const divisible = Boolean(unidad.divisible);
        let paso = divisible ? numeroFinito(unidad.paso, 0.01) : 1;
        const pasoMilesimas = aMilesimas(paso);
        if (pasoMilesimas < 1 || pasoMilesimas > 1000) paso = divisible ? 0.01 : 1;
        else paso = divisible ? desdeMilesimas(pasoMilesimas) : 1;
        return {
            id: `personalizada_${idBase}`,
            nombre,
            abreviatura: textoSeguro(unidad.abreviatura, nombre.slice(0, 6), 10),
            paso,
            divisible
        };
    }

    function listarUnidades(configuracion) {
        const config = normalizarConfiguracionNegocio(configuracion);
        const mapa = new Map();
        [...UNIDADES_BASE, ...config.unidadesPersonalizadas].forEach(unidad => mapa.set(unidad.id, { ...unidad }));
        return Array.from(mapa.values());
    }

    function obtenerUnidad(id, configuracion) {
        const unidades = listarUnidades(configuracion);
        return unidades.find(unidad => unidad.id === id) || unidades.find(unidad => unidad.id === 'pieza');
    }

    function normalizarCantidad(valor, unidad) {
        const cantidad = Number(valor);
        if (!Number.isFinite(cantidad) || cantidad < 0) throw new Error('La cantidad debe ser un número válido no negativo.');
        const definicion = unidad || UNIDADES_BASE[0];
        const cantidadMilesimas = aMilesimas(cantidad);
        if (!Number.isSafeInteger(cantidadMilesimas)) throw new Error('La cantidad es demasiado grande para calcularse de forma segura.');
        if (Math.abs(cantidad - desdeMilesimas(cantidadMilesimas)) > 1e-9) {
            throw new Error('La cantidad admite como máximo tres decimales.');
        }
        if (!definicion.divisible && cantidadMilesimas % 1000 !== 0) {
            throw new Error(`La unidad “${definicion.nombre}” solo admite cantidades enteras.`);
        }
        const pasoMilesimas = definicion.divisible ? Math.max(1, aMilesimas(definicion.paso || 0.01)) : 1000;
        if (cantidadMilesimas % pasoMilesimas !== 0) {
            throw new Error(`La unidad “${definicion.nombre}” admite cantidades en pasos de ${desdeMilesimas(pasoMilesimas)}.`);
        }
        return desdeMilesimas(cantidadMilesimas);
    }

    function calcularIngresoConvertido(cantidadCompra, contenidoPorCompra, costoIngresado, tipoCosto, unidad) {
        const compras = Number(cantidadCompra);
        const contenido = Number(contenidoPorCompra);
        const costo = tipoCosto === 'total'
            ? normalizarMontoMoneda(costoIngresado, { permitirCero: true })
            : normalizarCostoUnitario(costoIngresado);
        if (!Number.isFinite(compras) || compras <= 0) throw new Error('La cantidad de lotes o paquetes debe ser mayor que cero.');
        if (!Number.isInteger(compras)) throw new Error('La cantidad de lotes o paquetes debe ser un número entero.');
        if (!Number.isFinite(contenido) || contenido <= 0) throw new Error('Las unidades por lote o paquete deben ser mayores que cero.');
        if (!Number.isFinite(costo) || costo < 0) throw new Error('El costo no puede ser negativo.');
        const contenidoNormalizado = normalizarCantidad(contenido, unidad);
        const cantidadBase = normalizarCantidad(compras * contenidoNormalizado, unidad);
        if (cantidadBase <= 0) throw new Error('La conversión no produjo existencias válidas.');
        const costoBase = tipoCosto === 'total' ? costo / cantidadBase : costo;
        if (!Number.isFinite(costoBase) || costoBase < 0) throw new Error('El costo convertido no es válido.');
        const costoUnitario = redondearCostoUnitario(costoBase);
        const costoTotalCompra = tipoCosto === 'total' ? costo : redondearMoneda(cantidadBase * costo);
        const residuoCostoTotal = costoTotalCompra - cantidadBase * costoUnitario;
        return { cantidadBase, costoBase:costoUnitario, costoTotalCompra, residuoCostoTotal };
    }

    function validarUnidadRestitucion(linea, producto) {
        if (producto.isService || (linea.unidadId || 'pieza') !== (producto.unidadId || 'pieza')) {
            throw new Error(`La unidad o el tipo de ${linea.nombre || producto.nombre} cambió desde la venta. Revisa el artículo antes de devolver existencias.`);
        }
    }

    function crearReferenciaLineaVenta(item, indice) {
        const linea = item && typeof item === 'object' ? item : {};
        return {
            lineId: String(linea.lineId || ''),
            indice: Number.isInteger(indice) ? indice : -1,
            idProd: String(linea.idProd || ''),
            nombre: String(linea.nombre || ''),
            unidadId: String(linea.unidadId || ''),
            isService: Boolean(linea.isService),
            cantidadMilesimas: aMilesimas(linea.qty),
            cantidadOriginalMilesimas: Math.trunc(numeroFinito(linea.cantidadOriginalMilesimas)),
            ingresoLineaOriginalCentavos: Math.trunc(numeroFinito(linea.ingresoLineaOriginalCentavos)),
            costoLineaOriginalCentavos: Math.trunc(numeroFinito(linea.costoLineaOriginalCentavos)),
            precioCentavos: aCentavos(linea.precioCobrado),
            costoMicros: Math.round(numeroFinito(linea.costoUnitarioReal, numeroFinito(linea.costoBase)) * 1000000)
        };
    }

    function lineaCoincideConReferencia(item, referencia) {
        if (!item || !referencia) return false;
        if (referencia.lineId && String(item.lineId || '') !== String(referencia.lineId)) return false;
        const actual = crearReferenciaLineaVenta(item, referencia.indice);
        return actual.idProd === String(referencia.idProd || '')
            && actual.nombre === String(referencia.nombre || '')
            && actual.unidadId === String(referencia.unidadId || '')
            && actual.isService === Boolean(referencia.isService)
            && actual.cantidadMilesimas === Number(referencia.cantidadMilesimas)
            && actual.cantidadOriginalMilesimas === Number(referencia.cantidadOriginalMilesimas)
            && actual.ingresoLineaOriginalCentavos === Number(referencia.ingresoLineaOriginalCentavos)
            && actual.costoLineaOriginalCentavos === Number(referencia.costoLineaOriginalCentavos)
            && actual.precioCentavos === Number(referencia.precioCentavos)
            && actual.costoMicros === Number(referencia.costoMicros);
    }

    function localizarLineaVenta(detalleItems, referencia) {
        const detalle = Array.isArray(detalleItems) ? detalleItems : [];
        if (!referencia) return -1;
        if (referencia.lineId) return detalle.findIndex(item => lineaCoincideConReferencia(item, referencia));
        const indice = Number(referencia.indice);
        return Number.isInteger(indice) && indice >= 0 && indice < detalle.length
            && lineaCoincideConReferencia(detalle[indice], referencia) ? indice : -1;
    }

    function esDatoReversion(valor) {
        return (typeof valor === 'number' || typeof valor === 'string' && valor.trim() !== '')
            && Number.isFinite(Number(valor)) && Number(valor) >= 0;
    }

    function lineasImagenCotizacion(items, anticipo) {
        const { ingresoTotal } = calcularDesgloseFinanciero(items, 0, 0, false);
        if (aCentavos(anticipo) > aCentavos(ingresoTotal)) throw new Error('El anticipo acordado supera el total cotizado.');
        const pesos = Object.fromEntries(items.map((item, i) => [i, item.qty * item.precioCobrado]));
        const reparto = distribuirCentavos(aCentavos(ingresoTotal), pesos);
        return items.map((item, i) => ({...item, subtotalImagenCentavos: reparto[i]}));
    }

    function tramoProporcionalCentavos(totalCentavos, cantidadOriginalMilesimas, cantidadDisponibleMilesimas, cantidadDevueltaMilesimas, antesHistorico) {
        const total = Math.max(0, Math.trunc(numeroFinito(totalCentavos)));
        const original = Math.trunc(numeroFinito(cantidadOriginalMilesimas));
        const disponible = Math.trunc(numeroFinito(cantidadDisponibleMilesimas));
        const devuelta = Math.trunc(numeroFinito(cantidadDevueltaMilesimas));
        if (original <= 0 || disponible <= 0 || disponible > original || devuelta <= 0 || devuelta > disponible) {
            throw new Error('La cantidad devuelta no coincide con la línea original.');
        }
        const devueltoAntes = original - disponible;
        if (![total, original, disponible, devuelta].every(Number.isSafeInteger)) throw new Error('La línea excede la precisión admitida.');
        const mitadArriba = cantidad => Number((2n * BigInt(total) * BigInt(cantidad) + BigInt(original)) / (2n * BigInt(original)));
        const objetivoAntes = antesHistorico ? Math.round(total * (devueltoAntes / original)) : mitadArriba(devueltoAntes);
        const objetivoDespues = mitadArriba(devueltoAntes + devuelta);
        return Math.max(0, objetivoDespues - objetivoAntes);
    }

    function calcularDevolucionLinea(item, cantidadDevuelta, lineaGuardada = false) {
        if (!item || typeof item !== 'object') throw new Error('La línea de venta no es válida.');
        const disponible = aMilesimas(item.qty);
        const devuelta = aMilesimas(cantidadDevuelta);
        const originalGuardada = Math.trunc(numeroFinito(item.cantidadOriginalMilesimas));
        const original = originalGuardada >= disponible && originalGuardada > 0 ? originalGuardada : disponible;
        // Algunas líneas antiguas guardan un campo vacío en vez de omitirlo.
        const enteroGuardado = valor => typeof valor === 'number' || typeof valor === 'string' && valor.trim() !== '' ? Number(valor) : NaN;
        const ingresoGuardado = enteroGuardado(item.ingresoLineaOriginalCentavos);
        const costoGuardado = enteroGuardado(item.costoLineaOriginalCentavos);
        const ingresoTotal = Number.isSafeInteger(ingresoGuardado) && ingresoGuardado >= 0
            ? ingresoGuardado
            : aCentavos(desdeMilesimas(original) * numeroFinito(item.precioCobrado));
        const costoUnitario = numeroFinito(item.costoUnitarioReal ?? item.costoBase);
        const costoTotal = Number.isSafeInteger(costoGuardado) && costoGuardado >= 0
            ? costoGuardado
            : aCentavos(desdeMilesimas(original) * costoUnitario);
        const ingresoDevueltoCentavos = tramoProporcionalCentavos(ingresoTotal, original, disponible, devuelta, lineaGuardada && item.prorrateoVersion !== 2);
        const costoDevueltoCentavos = tramoProporcionalCentavos(costoTotal, original, disponible, devuelta, lineaGuardada && item.prorrateoVersion !== 2);
        return {
            cantidadOriginalMilesimas: original,
            cantidadDevueltaMilesimas: devuelta,
            cantidadRestante: desdeMilesimas(disponible - devuelta),
            ingresoLineaOriginalCentavos: ingresoTotal,
            costoLineaOriginalCentavos: costoTotal,
            ingresoDevueltoCentavos,
            costoDevueltoCentavos,
            ingresoDevuelto: desdeCentavos(ingresoDevueltoCentavos),
            costoDevuelto: desdeCentavos(costoDevueltoCentavos)
        };
    }

    function calcularIngresoSimple(cantidadIngresada, costoUnitario, unidad) {
        const cantidadBase = normalizarCantidad(cantidadIngresada, unidad);
        const costoBase = normalizarCostoUnitario(costoUnitario);
        if (cantidadBase <= 0) throw new Error('La cantidad que ingresarás debe ser mayor que cero.');
        if (!Number.isFinite(costoBase) || costoBase < 0) throw new Error('El costo por unidad debe ser un número válido no negativo.');
        return { cantidadBase, costoBase: redondearCostoUnitario(costoBase) };
    }

    function calcularDesgloseFinanciero(detalleItems, costoProduccion, costoEnvio, pideFactura, configuracion, costoManoObra = 0) {
        const items = Array.isArray(detalleItems) ? detalleItems : [];
        const produccion = normalizarMontoMoneda(costoProduccion, { permitirCero: true });
        const envio = normalizarMontoMoneda(costoEnvio, { permitirCero: true });
        const manoObra = normalizarMontoMoneda(costoManoObra, { permitirCero: true });
        let ingresoTotal = 0;
        let costosProductos = 0;
        for (const item of items) {
            const cantidad = Number(item.qty);
            const precio = normalizarMontoMoneda(item.precioCobrado, { permitirCero: true });
            const costo = Number(item.costoUnitarioReal === undefined || item.costoUnitarioReal === null ? item.costoBase : item.costoUnitarioReal);
            if (![cantidad, precio, costo].every(Number.isFinite) || cantidad <= 0 || precio < 0 || costo < 0) {
                throw new Error(`Hay cantidades, precios o costos inválidos en “${item.nombre || 'un artículo'}”.`);
            }
            ingresoTotal += cantidad * precio;
            costosProductos += cantidad * costo;
        }
        if (!Number.isFinite(ingresoTotal) || !Number.isFinite(costosProductos)
            || !Number.isSafeInteger(aCentavos(ingresoTotal)) || !Number.isSafeInteger(aCentavos(costosProductos))) {
            throw new Error('Los montos son demasiado grandes para calcularse de forma segura.');
        }
        ingresoTotal = redondearMoneda(ingresoTotal);
        costosProductos = redondearMoneda(costosProductos);
        const costoTinta = redondearMoneda(produccion);
        const costoEnvioNormalizado = redondearMoneda(envio);
        const costoManoObraNormalizado = redondearMoneda(manoObra);
        const config = normalizarConfiguracionNegocio(configuracion);
        const tasaSAT = pideFactura ? config.porcentajeSAT / 100 : 0;
        const impuestoSAT = pideFactura ? redondearMoneda(ingresoTotal * tasaSAT) : 0;
        const centavosGastos = [costosProductos, costoTinta, costoEnvioNormalizado, costoManoObraNormalizado, impuestoSAT]
            .reduce((total, componente) => {
                const siguiente = total + aCentavos(componente);
                if (!Number.isSafeInteger(siguiente)) throw new Error('Los gastos son demasiado grandes para calcularse de forma segura.');
                return siguiente;
            }, 0);
        const centavosGanancia = aCentavos(ingresoTotal) - centavosGastos;
        if (!Number.isSafeInteger(centavosGanancia)) throw new Error('La ganancia excede el límite numérico seguro.');
        const totalGastos = desdeCentavos(centavosGastos);
        const gananciaNeta = desdeCentavos(centavosGanancia);
        const margen = ingresoTotal > 0 ? gananciaNeta / ingresoTotal : 0;
        if (![impuestoSAT, totalGastos, gananciaNeta, margen].every(Number.isFinite)) {
            throw new Error('El resultado financiero excede el límite numérico seguro.');
        }
        return {
            ingresoTotal,
            costosProductos,
            costoTinta,
            costoEnvio: costoEnvioNormalizado,
            costoManoObra: costoManoObraNormalizado,
            impuestoSAT,
            porcentajeSAT: config.porcentajeSAT,
            tasaSAT,
            nombreProduccion: config.nombreFondoProduccion,
            nombreManoObra: config.nombreManoObra,
            totalGastos,
            gananciaNeta,
            margen,
            pideFactura: Boolean(pideFactura)
        };
    }

    function normalizarFondos(fondos) {
        const fuente = fondos && typeof fondos === 'object' ? fondos : {};
        return CLAVES_FONDOS.reduce((salida, clave) => {
            salida[clave] = redondearMoneda(fuente[clave]);
            return salida;
        }, {});
    }

    function totalFondos(fondos) {
        return redondearMoneda(CLAVES_FONDOS.reduce((total, clave) => total + numeroFinito(fondos && fondos[clave]), 0));
    }

    function normalizarSaldosDinero(saldos, totalEsperado) {
        const esperado = redondearMoneda(totalEsperado);
        if (!saldos || typeof saldos !== 'object' || !saldos.inicializado) {
            return { efectivo: esperado, banco: 0, inicializado: true, migradoAutomaticamente: true };
        }
        const efectivo = redondearMoneda(Math.max(0, numeroFinito(saldos.efectivo)));
        const banco = redondearMoneda(Math.max(0, numeroFinito(saldos.banco)));
        return {
            efectivo,
            banco,
            inicializado: true,
            migradoAutomaticamente: Boolean(saldos.migradoAutomaticamente)
        };
    }

    // No perder pendientes antiguos ni revivir ventas saldadas al combinar cachés.
    // Una consulta completa, incluso vacía, sustituye a las dos listas parciales.
    function ventasParaCobros(ventas, pendientes, confirmados = false) {
        if(confirmados && Array.isArray(pendientes)) return pendientes;
        const porId = new Map(), sinId = [];
        for(const lista of [pendientes, ventas]) {
            if(!Array.isArray(lista)) continue;
            for(const v of lista) {
                if(!v) continue;
                const id = String(v.id ?? '');
                if(!id) { sinId.push(v); continue; }
                const anterior = porId.get(id);
                if(!anterior || numeroFinito(v.revision) >= numeroFinito(anterior.revision)) porId.set(id, v);
            }
        }
        return [...sinId, ...porId.values()];
    }

    function valorInventarioActual(productos) {
        // Misma unidad de redondeo que cada renglón del reporte de inventario.
        let centavos = 0;
        for(const p of productos || []) {
            if(!p || p.isService) continue;
            centavos += aCentavos(Math.max(0, numeroFinito(p.stock)) * Math.max(0, numeroFinito(p.costo)));
        }
        return desdeCentavos(centavos);
    }

    function cobroHistorico(venta) {
        const informado = v => v != null && String(v).trim() !== '' && Number.isFinite(Number(v));
        const total = Math.max(0, aCentavos(venta.ingresoTotal));
        const anticipo = Math.max(0, aCentavos(venta.anticipoAplicado));
        const aplicado = informado(venta.montoCobradoTotal) ? aCentavos(venta.montoCobradoTotal)
            : informado(venta.saldoPendiente) ? total - aCentavos(venta.saldoPendiente)
            : informado(venta.montoPagadoDinero) ? aCentavos(venta.montoPagadoDinero) + anticipo : total;
        const cobrado = Math.max(0, Math.min(total, aplicado));
        const dinero = informado(venta.montoPagadoDinero) ? aCentavos(venta.montoPagadoDinero) : cobrado - anticipo;
        return { cobrado:desdeCentavos(cobrado), dinero:desdeCentavos(Math.max(0,dinero)) };
    }

    function calcularCreditoPendiente(clientes, ventas, creditosConfirmados = false) {
        const cuentas = new Map();
        let sinCliente = 0;
        for (const venta of ventas || []) {
            if (!venta || venta.anulada) continue;
            const pendiente = Math.max(0, aCentavos(venta.saldoPendiente));
            const id = String(venta.clienteId || '');
            if (id) cuentas.set(id, (cuentas.get(id) || 0) + pendiente);
            else sinCliente += pendiente;
        }
        // Una consulta completa confirmada es la fuente de verdad, incluso vacía.
        // Sin conexión, usar cada ficha disponible y completar con ventas conocidas.
        if (!creditosConfirmados) {
            for (const cliente of clientes || []) {
                const saldo = cliente?.saldoCredito;
                if (!cliente?.id || saldo === null || saldo === undefined || saldo === '' || !Number.isFinite(Number(saldo))) continue;
                cuentas.set(String(cliente.id), Math.max(0, aCentavos(saldo)));
            }
        }
        return desdeCentavos([...cuentas.values()].reduce((total, saldo) => total + saldo, sinCliente));
    }

    function ubicacionMetodoPago(metodo) {
        return (METODOS_PAGO[metodo] || METODOS_PAGO.efectivo).ubicacion;
    }

    function calcularTramoProporcionalMoneda(total, base, aplicadoAntes, nuevoAplicado) {
        const totalCentavos = aCentavos(normalizarMontoMoneda(total, { permitirCero: true }));
        const baseCentavos = aCentavos(normalizarMontoMoneda(base, { permitirCero: true }));
        const anteriorCentavos = aCentavos(normalizarMontoMoneda(aplicadoAntes, { permitirCero: true }));
        const nuevoCentavos = aCentavos(normalizarMontoMoneda(nuevoAplicado, { permitirCero: true }));
        if (baseCentavos <= 0) {
            if (anteriorCentavos === 0 && nuevoCentavos === 0) return { tramo: 0, aplicadoAcumulado: 0, restante: desdeCentavos(totalCentavos) };
            throw new Error('La base del prorrateo debe ser mayor que cero.');
        }
        if (anteriorCentavos > baseCentavos || nuevoCentavos > baseCentavos - anteriorCentavos) {
            throw new Error('El tramo supera el saldo disponible de la base.');
        }
        const acumuladoCentavos = anteriorCentavos + nuevoCentavos;
        const objetivoAnterior = Math.round(totalCentavos * (anteriorCentavos / baseCentavos));
        const objetivoAcumulado = acumuladoCentavos === baseCentavos
            ? totalCentavos
            : Math.round(totalCentavos * (acumuladoCentavos / baseCentavos));
        return {
            tramo: desdeCentavos(objetivoAcumulado - objetivoAnterior),
            aplicadoAcumulado: desdeCentavos(acumuladoCentavos),
            restante: desdeCentavos(totalCentavos - objetivoAcumulado)
        };
    }

    function calcularReembolsoPagos(pagos, montoEsperado) {
        const esperado = normalizarMontoMoneda(montoEsperado, { permitirCero: true });
        const totales = { efectivo: 0, banco: 0 };
        for (const pago of Array.isArray(pagos) ? pagos : []) {
            if (!pago || typeof pago !== 'object') throw new Error('El historial contiene un pago inválido.');
            const numero = Number(pago.monto);
            if (!Number.isFinite(numero) || numero < 0) throw new Error('El historial contiene un pago inválido.');
            if (numero === 0) continue;
            const monto = normalizarMontoMoneda(numero);
            const ubicacionDeclarada = pago.ubicacion === 'banco' || pago.ubicacion === 'efectivo' ? pago.ubicacion : '';
            const ubicacionMetodo = METODOS_PAGO[String(pago.metodo || '').toLowerCase()]?.ubicacion || '';
            const ubicacion = ubicacionDeclarada || ubicacionMetodo;
            if (!ubicacion || (ubicacionDeclarada && ubicacionMetodo && ubicacionDeclarada !== ubicacionMetodo)) {
                throw new Error('El historial contiene un método o ubicación de pago inválido.');
            }
            totales[ubicacion] += aCentavos(monto);
            if (!Number.isSafeInteger(totales[ubicacion])) throw new Error('El historial de pagos es demasiado grande para calcularse de forma segura.');
        }
        const totalCentavos = totales.efectivo + totales.banco;
        if (!Number.isSafeInteger(totalCentavos)) throw new Error('El historial de pagos es demasiado grande para calcularse de forma segura.');
        if (totalCentavos !== aCentavos(esperado)) {
            throw new Error('El historial de pagos no coincide con el dinero cobrado; la anulación se detuvo para revisión.');
        }
        return {
            efectivo: desdeCentavos(totales.efectivo),
            banco: desdeCentavos(totales.banco),
            total: desdeCentavos(totalCentavos)
        };
    }

    function validarAsignacionFondos(asignacion, montoEsperado) {
        if (!asignacion || typeof asignacion !== 'object' || Array.isArray(asignacion)) {
            throw new Error('La huella de fondos de la venta no existe o es inválida.');
        }
        const normalizada = {};
        let totalCentavos = 0;
        for (const clave of CLAVES_FONDOS) {
            const numero = Number(asignacion[clave]);
            if (!Number.isFinite(numero)) throw new Error(`La huella del fondo ${clave} es inválida.`);
            const centavos = aCentavos(numero);
            if (!Number.isSafeInteger(centavos)) throw new Error('La huella de fondos es demasiado grande para calcularse de forma segura.');
            if (Math.abs(numero - desdeCentavos(centavos)) > 1e-9) throw new Error(`La huella del fondo ${clave} contiene fracciones inválidas de centavo.`);
            totalCentavos += centavos;
            if (!Number.isSafeInteger(totalCentavos)) throw new Error('La huella de fondos es demasiado grande para calcularse de forma segura.');
            normalizada[clave] = desdeCentavos(centavos);
        }
        const esperadoCentavos = aCentavos(normalizarMontoMoneda(montoEsperado, { permitirCero: true }));
        if (totalCentavos !== esperadoCentavos) {
            throw new Error('La huella de fondos no coincide con el dinero cobrado; la operación se detuvo para revisión.');
        }
        return normalizada;
    }

    function distribuirCentavos(totalCentavos, pesos) {
        const entradas = Object.entries(pesos || {});
        const salida = Object.fromEntries(entradas.map(([clave]) => [clave, 0]));
        const objetivo = Math.trunc(numeroFinito(totalCentavos));
        if (!entradas.length || objetivo === 0) return salida;
        const signo = objetivo < 0 ? -1 : 1;
        const magnitud = Math.abs(objetivo);
        let pesosValidos = entradas.map(([, valor]) => Math.abs(numeroFinito(valor)));
        let sumaPesos = pesosValidos.reduce((total, valor) => total + valor, 0);
        if (sumaPesos === 0) {
            pesosValidos = entradas.map(() => 1);
            sumaPesos = entradas.length;
        }
        const cuotas = entradas.map(([clave], indice) => {
            const exacta = magnitud * (pesosValidos[indice] / sumaPesos);
            const entera = Math.floor(exacta);
            salida[clave] = signo * entera;
            return { clave, fraccion: exacta - entera, indice };
        });
        let pendiente = magnitud - cuotas.reduce((total, cuota) => total + Math.abs(salida[cuota.clave]), 0);
        cuotas.sort((a, b) => (b.fraccion - a.fraccion) || (a.indice - b.indice));
        for (let indice = 0; indice < pendiente; indice += 1) {
            salida[cuotas[indice % cuotas.length].clave] += signo;
        }
        return salida;
    }

    function objetivoProporcionalExacto(componentes, acumuladoCentavos, totalCentavos) {
        const objetivo = Math.trunc(numeroFinito(acumuladoCentavos));
        const total = Math.trunc(numeroFinito(totalCentavos));
        const salida = Object.fromEntries(CLAVES_FONDOS.map(clave => [clave, 0]));
        if (total <= 0 || objetivo <= 0) return salida;
        CLAVES_FONDOS.forEach(clave => {
            salida[clave] = Math.round(numeroFinito(componentes && componentes[clave]) * (objetivo / total));
        });
        const asignado = CLAVES_FONDOS.reduce((suma, clave) => suma + salida[clave], 0);
        const diferencia = objetivo - asignado;
        if (diferencia !== 0) {
            const claveMayor = [...CLAVES_FONDOS].sort((a, b) =>
                Math.abs(numeroFinito(componentes && componentes[b])) - Math.abs(numeroFinito(componentes && componentes[a]))
            )[0];
            salida[claveMayor] += diferencia;
        }
        return salida;
    }

    function calcularAsignacionFondos(desglose, montoPagado) {
        const ingresoCentavos = Math.max(0, aCentavos(desglose && desglose.ingresoTotal));
        const pagadoCentavos = Math.min(ingresoCentavos, Math.max(0, aCentavos(montoPagado)));
        const componentesFinales = {
            costoProducto: aCentavos(desglose && desglose.costosProductos),
            costoLuzTinta: aCentavos(
                numeroFinito(desglose && desglose.costoTinta)
                + numeroFinito(desglose && desglose.costoManoObra)
                + numeroFinito(desglose && desglose.costoEnvio)
            ),
            fondoImpuestos: aCentavos(desglose && desglose.impuestoSAT),
            gananciaLibre: aCentavos(desglose && desglose.gananciaNeta)
        };
        if (ingresoCentavos === 0 || pagadoCentavos === 0) {
            return Object.fromEntries(CLAVES_FONDOS.map(clave => [clave, 0]));
        }
        if (pagadoCentavos === ingresoCentavos) {
            return Object.fromEntries(CLAVES_FONDOS.map(clave => [clave, desdeCentavos(componentesFinales[clave])]));
        }
        const objetivo = objetivoProporcionalExacto(componentesFinales, pagadoCentavos, ingresoCentavos);
        return Object.fromEntries(CLAVES_FONDOS.map(clave => [clave, desdeCentavos(objetivo[clave])]));
    }

    function restarAsignaciones(nueva, anterior) {
        return Object.fromEntries(CLAVES_FONDOS.map(clave => [
            clave,
            desdeCentavos(aCentavos(nueva && nueva[clave]) - aCentavos(anterior && anterior[clave]))
        ]));
    }

    function sumarAsignacion(fondos, asignacion, signo = 1) {
        const salida = normalizarFondos(fondos);
        CLAVES_FONDOS.forEach(clave => {
            salida[clave] = desdeCentavos(aCentavos(salida[clave]) + (signo * aCentavos(asignacion && asignacion[clave])));
        });
        return salida;
    }

    function totalAsignacion(asignacion) {
        return desdeCentavos(CLAVES_FONDOS.reduce((total, clave) => total + aCentavos(asignacion && asignacion[clave]), 0));
    }

    function calcularRestitucionPrestamo(desgloseOriginal, montoPrestamo, devueltoAntes, nuevoAbono) {
        const total = aCentavos(montoPrestamo);
        const anterior = Math.max(0, aCentavos(devueltoAntes));
        const acumulado = Math.min(total, anterior + Math.max(0, aCentavos(nuevoAbono)));
        if (total <= 0 || acumulado <= anterior) throw new Error('El abono del préstamo debe ser mayor que cero.');
        const componentes = Object.fromEntries(CLAVES_FONDOS.map(clave => [clave, aCentavos(desgloseOriginal && desgloseOriginal[clave])]));
        const objetivoCentavos = objetivoProporcionalExacto(componentes, acumulado, total);
        const objetivoAnteriorCentavos = objetivoProporcionalExacto(componentes, anterior, total);
        const objetivo = Object.fromEntries(CLAVES_FONDOS.map(clave => [clave, desdeCentavos(objetivoCentavos[clave])]));
        const objetivoAnterior = Object.fromEntries(CLAVES_FONDOS.map(clave => [clave, desdeCentavos(objetivoAnteriorCentavos[clave])]));
        return {
            montoAplicado: desdeCentavos(acumulado - anterior),
            devueltoAcumulado: desdeCentavos(acumulado),
            restauracion: restarAsignaciones(objetivo, objetivoAnterior),
            pagado: acumulado === total
        };
    }

    const PROVEEDOR_SIN_ASIGNAR = 'SIN DISTRIBUIDOR ASIGNADO';

    function normalizarProveedorSurtido(valor) {
        const proveedor = String(valor === undefined || valor === null ? '' : valor)
            .trim()
            .replace(/\s+/g, ' ')
            .toUpperCase()
            .slice(0, 120);
        return !proveedor || proveedor === 'NO ESPECIFICADO' ? PROVEEDOR_SIN_ASIGNAR : proveedor;
    }

    function obtenerPasoSurtidoMilesimas(producto, configuracion) {
        const unidadConfigurada = obtenerUnidad(producto?.unidadId || 'pieza', configuracion);
        const divisible = producto?.unidadDivisible === undefined
            ? Boolean(unidadConfigurada.divisible)
            : Boolean(producto.unidadDivisible);
        if (!divisible) return 1000;
        const pasoDeclarado = producto?.unidadPaso === undefined ? unidadConfigurada.paso : producto.unidadPaso;
        const pasoMilesimas = aMilesimas(pasoDeclarado);
        return pasoMilesimas >= 1 && pasoMilesimas <= 1000 ? pasoMilesimas : 1;
    }

    function crearPlanSurtido(productos, configuracion) {
        const plan = [];
        for (const productoOriginal of Array.isArray(productos) ? productos : []) {
            if (!productoOriginal || typeof productoOriginal !== 'object' || productoOriginal.isService) continue;
            const stock = Number(productoOriginal.stock);
            const minimoEntrada = productoOriginal.min === undefined ? 0 : Number(productoOriginal.min);
            if (!Number.isFinite(stock) || !Number.isFinite(minimoEntrada)) continue;
            const minimo = Math.max(0, minimoEntrada);
            const stockMilesimas = aMilesimas(stock);
            const minimoMilesimas = aMilesimas(minimo);
            if (!Number.isSafeInteger(stockMilesimas) || !Number.isSafeInteger(minimoMilesimas)) continue;
            if (stockMilesimas > minimoMilesimas) continue;

            const pasoMilesimas = obtenerPasoSurtidoMilesimas(productoOriginal, configuracion);
            const faltanteMilesimas = minimoMilesimas + pasoMilesimas - stockMilesimas;
            const cantidadSugeridaMilesimas = Math.ceil(faltanteMilesimas / pasoMilesimas) * pasoMilesimas;
            if (!Number.isSafeInteger(cantidadSugeridaMilesimas) || cantidadSugeridaMilesimas <= 0) continue;
            const stockObjetivoMilesimas = stockMilesimas + cantidadSugeridaMilesimas;
            if (!Number.isSafeInteger(stockObjetivoMilesimas)) continue;

            const costo = Number(productoOriginal.costo);
            const cantidadSugerida = desdeMilesimas(cantidadSugeridaMilesimas);
            const costoEstimadoCentavos = Number.isFinite(costo) && costo >= 0
                ? aCentavos(cantidadSugerida * costo)
                : NaN;
            const costoValido = Number.isSafeInteger(costoEstimadoCentavos) && costoEstimadoCentavos >= 0;
            const estadoSurtido = stockMilesimas <= 0
                ? 'agotado'
                : (stockMilesimas < minimoMilesimas ? 'bajo' : 'minimo');

            plan.push({
                ...productoOriginal,
                proveedorSurtido: normalizarProveedorSurtido(productoOriginal.proveedor),
                stockNormalizado: desdeMilesimas(stockMilesimas),
                minimoNormalizado: desdeMilesimas(minimoMilesimas),
                cantidadSugerida,
                stockObjetivo: desdeMilesimas(stockObjetivoMilesimas),
                costoCompraEstimado: costoValido ? desdeCentavos(costoEstimadoCentavos) : null,
                costoValido,
                estadoSurtido
            });
        }

        const prioridad = { agotado: 0, bajo: 1, minimo: 2 };
        return plan.sort((a, b) =>
            (prioridad[a.estadoSurtido] - prioridad[b.estadoSurtido])
            || (numeroFinito(b.ventasTotales) - numeroFinito(a.ventasTotales))
            || String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es')
        );
    }

    function agruparPlanSurtido(productosPlan) {
        const grupos = new Map();
        for (const producto of Array.isArray(productosPlan) ? productosPlan : []) {
            if (!producto || typeof producto !== 'object') continue;
            const proveedor = normalizarProveedorSurtido(producto.proveedorSurtido || producto.proveedor);
            if (!grupos.has(proveedor)) {
                grupos.set(proveedor, {
                    proveedor,
                    productos: [],
                    agotados: 0,
                    sinCosto: 0,
                    costoEstimadoCentavos: 0
                });
            }
            const grupo = grupos.get(proveedor);
            grupo.productos.push(producto);
            if (producto.estadoSurtido === 'agotado') grupo.agotados += 1;
            if (!producto.costoValido || producto.costoCompraEstimado === null) {
                grupo.sinCosto += 1;
                continue;
            }
            const costoCentavos = aCentavos(producto.costoCompraEstimado);
            const totalNuevo = grupo.costoEstimadoCentavos + costoCentavos;
            if (!Number.isSafeInteger(costoCentavos) || !Number.isSafeInteger(totalNuevo)) {
                grupo.sinCosto += 1;
                continue;
            }
            grupo.costoEstimadoCentavos = totalNuevo;
        }

        return Array.from(grupos.values())
            .map(grupo => ({
                proveedor: grupo.proveedor,
                productos: grupo.productos,
                cantidadProductos: grupo.productos.length,
                agotados: grupo.agotados,
                sinCosto: grupo.sinCosto,
                costoCompraEstimado: desdeCentavos(grupo.costoEstimadoCentavos)
            }))
            .sort((a, b) => {
                if (a.proveedor === PROVEEDOR_SIN_ASIGNAR) return 1;
                if (b.proveedor === PROVEEDOR_SIN_ASIGNAR) return -1;
                return a.proveedor.localeCompare(b.proveedor, 'es');
            });
    }

    function firmaEstadoProducto(producto) {
        const p = producto || {};
        return JSON.stringify(['id','nombre','descripcion','categoria','proveedor','stock','min','costo',
            'unidadId','isService','ventasTotales','lastModified','revisionFicha'].map(k => [k, p[k] ?? null]));
    }

    function claveIdentidadProducto(producto) {
        // Mantiene las claves existentes de indices_nombres para evitar una migración destructiva.
        const valor = `${producto?.categoria || ''}|${producto?.nombre || ''}|${producto?.descripcion || ''}`;
        return valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim()
            .replace(/\s+/g, '-').slice(0, 120) || 'sin-nombre';
    }

    function validarCliente(cliente) {
        const fuente = cliente && typeof cliente === 'object' ? cliente : {};
        const nombres = textoSeguro(fuente.nombres, '', 80);
        const apellidos = textoSeguro(fuente.apellidos, '', 80);
        if (!nombres && !apellidos) throw new Error('Escribe al menos un nombre o apellido del cliente.');
        return {
            id: String(fuente.id || '').trim(),
            nombres,
            apellidos,
            nombreCompleto: `${nombres} ${apellidos}`.trim().toUpperCase(),
            telefono: textoSeguro(fuente.telefono, '', 30),
            direccion: textoSeguro(fuente.direccion, '', 220),
            nit: textoSeguro(fuente.nit, 'C/F', 30),
            notas: textoSeguro(fuente.notas, '', 500),
            limiteCredito: normalizarMontoMoneda(fuente.limiteCredito === '' || fuente.limiteCredito === undefined ? 0 : fuente.limiteCredito, { permitirCero: true })
        };
    }

    // Guatemala usa UTC-06 todo el año. No depender del huso horario del teléfono.
    function fechaDiaNegocio(timestamp = Date.now()) {
        return new Date(Number(timestamp) - 6 * 3600000).toISOString().slice(0,10);
    }

    function rangoDiaNegocio(fecha) {
        if(!/^\d{4}-\d{2}-\d{2}$/.test(String(fecha))) throw new Error('Fecha del negocio inválida.');
        const inicio = Date.parse(`${fecha}T06:00:00.000Z`);
        if(!Number.isFinite(inicio) || fechaDiaNegocio(inicio) !== fecha) throw new Error('Fecha del negocio inválida.');
        return {inicio,fin:inicio + 86400000 - 1};
    }

    function resumirFlujoCaja(movimientos, inicio, fin) {
        const entradas = new Set(['venta_cobrada','abono_credito','anticipo_recibido','prestamo_devuelto','ajuste_venta_antigua_entrada']);
        const salidas = new Set(['anticipo_devuelto','retiro','prestamo_entregado','reembolso_devolucion','reembolso_anulacion','reembolso_anulacion_legacy','ajuste_venta_antigua_salida']);
        let entra = 0, sale = 0, sinClasificar = 0, operaciones = 0;
        for(const m of movimientos || []) {
            if(!m || m.anulado || !Number.isFinite(Number(m.timestamp)) || m.timestamp < inicio || m.timestamp > fin) continue;
            operaciones++;
            if(m.tipo === 'traslado') continue;
            const importe = aCentavos(m.monto);
            if(entradas.has(m.tipo)) entra += importe;
            else if(salidas.has(m.tipo)) sale += importe;
            else sinClasificar++;
        }
        return {entradas:desdeCentavos(entra),salidas:desdeCentavos(sale),neto:desdeCentavos(entra-sale),operaciones,sinClasificar};
    }

    const api = Object.freeze({
        CLAVES_FONDOS,
        CONFIGURACION_PREDETERMINADA,
        METODOS_PAGO,
        PROVEEDOR_SIN_ASIGNAR,
        UNIDADES_BASE,
        aCentavos,
        desdeCentavos,
        normalizarMontoMoneda,
        redondearCostoUnitario,
        normalizarCostoUnitario,
        aMilesimas,
        desdeMilesimas,
        redondearMoneda,
        normalizarConfiguracionNegocio,
        obtenerTasaSAT,
        listarUnidades,
        obtenerUnidad,
        normalizarCantidad,
        calcularIngresoConvertido,
        calcularIngresoSimple,
        validarUnidadRestitucion,
        crearReferenciaLineaVenta,
        localizarLineaVenta,
        esDatoReversion,
        lineasImagenCotizacion,
        calcularDevolucionLinea,
        calcularDesgloseFinanciero,
        normalizarFondos,
        totalFondos,
        normalizarSaldosDinero,
        ventasParaCobros, valorInventarioActual, cobroHistorico,
        calcularCreditoPendiente,
        ubicacionMetodoPago,
        calcularTramoProporcionalMoneda,
        calcularReembolsoPagos,
        validarAsignacionFondos,
        distribuirCentavos,
        calcularAsignacionFondos,
        restarAsignaciones,
        sumarAsignacion,
        totalAsignacion,
        calcularRestitucionPrestamo,
        normalizarProveedorSurtido,
        crearPlanSurtido,
        agruparPlanSurtido,
        validarCliente,
        claveIdentidadProducto,
        firmaEstadoProducto,
        fechaDiaNegocio,
        rangoDiaNegocio,
        resumirFlujoCaja
    });

    global.SubliNegocioCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
