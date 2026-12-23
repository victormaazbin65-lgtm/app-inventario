/* Preferencias de presentación locales. Nunca cambian datos ni permisos del negocio. */
(function(global) {
    'use strict';
    const registros = new Map();
    const nombres = {inicio:'Resumen',ingreso:'Ingreso',inventario:'Inventario',ventas:'Ventas',cotizacion:'Cotización',alertas:'Por surtir',buscador:'Diseños',caja:'Caja',ajustes:'Opciones'};
    let claveActual = '', preferencias = {}, firma = '';
    // La preferencia explícita de una versión anterior prevalece sobre la vista inicial.
    const sencillos = new Set(['panel-inicio-1','inicio-entregas',
        'indicador-dash-total-caja','indicador-dash-ganancia','indicador-dash-efectivo',
        'indicador-dash-banco','indicador-dash-credito-pendiente','indicador-dash-valor-inv',
        'indicador-dash-anticipos-pendientes','indicador-dash-costo-producto',
        'indicador-dash-costo-luz','indicador-dash-fondo-impuestos']);
    const esResumen = r => r.grupo === 'Resumen' || r.grupo === 'Indicadores de finanzas';
    const oculto = r => !r.fijo && (typeof preferencias[r.id]?.oculto === 'boolean'
        ? preferencias[r.id].oculto : esResumen(r) && !sencillos.has(r.id));
    let ampliar = false;
    const usuario = () => typeof currentUserData !== 'undefined' ? currentUserData : null;
    const clave = () => 'subli_pantallas_v1_' + String(usuario()?.id || usuario()?.rol || 'local');
    const escapar = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    function cargar() {
        const k = clave();
        if(k === claveActual) return;
        claveActual = k;
        ampliar = false;
        const finanzas = document.getElementById('panel-inicio-1');
        if(finanzas) finanzas.open = true;
        try { const datos = JSON.parse(localStorage.getItem(k) || '{}'); preferencias = datos && typeof datos === 'object' && !Array.isArray(datos) ? datos : {}; }
        catch(_) { preferencias = {}; }
        firma = '';
    }
    function registrar(nodo, id, grupo, etiqueta, fijo = false) {
        if(!nodo || registros.has(id)) return;
        registros.set(id, {nodo,id,grupo,etiqueta,fijo,original:registros.size});
    }
    function descubrir() {
        Object.entries(nombres).forEach(([sec,nombre]) => {
            registrar(document.getElementById('tab-'+sec), 'nav-'+sec, 'Menú principal', nombre, ['inicio','ajustes'].includes(sec));
            document.querySelectorAll(`#sec-${sec} > details, #sec-${sec} > .management-grid > details, #sec-${sec} [data-pantalla-panel]`).forEach(n => {
                if(!n.id && n.querySelector('#panel-inteligente')) n.id = 'panel-centro-inteligente';
                if(n.id === 'ajuste-pantallas' || !n.id) return;
                registrar(n, n.id, nombre, n.querySelector(':scope > summary')?.textContent.trim() || nombre, ['panel-inicio-1','ajuste-version'].includes(n.id));
            });
        });
        registrar(document.getElementById('inicio-entregas'), 'inicio-entregas', 'Resumen', 'Entregas de hoy');
        document.querySelectorAll('#sec-inicio .dash-card').forEach(n => {
            const id = n.querySelector('[id]')?.id;
            if(id) registrar(n, 'indicador-'+id, 'Indicadores de finanzas', n.querySelector('.dash-title')?.textContent.trim() || id);
        });
    }
    const orden = r => r.id === 'panel-inicio-1' ? -Infinity : Number.isFinite(preferencias[r.id]?.orden) ? preferencias[r.id].orden : r.original;
    function aplicar() {
        cargar(); descubrir();
        const grupos = new Map();
        registros.forEach(r => {
            r.nodo.classList.toggle('subli-panel-oculto', oculto(r) && !(ampliar && esResumen(r)));
            const padre = r.nodo.parentNode;
            if(!padre) return;
            if(!grupos.has(padre)) grupos.set(padre, []);
            grupos.get(padre).push(r);
        });
        const mas = document.getElementById('resumen-mas');
        if(mas) {
            mas.hidden = ![...registros.values()].some(r => esResumen(r) && oculto(r));
            mas.textContent = ampliar ? 'Volver a mi resumen' : 'Ver más indicadores y apartados';
            mas.setAttribute('aria-expanded', String(ampliar));
        }
        document.getElementById('sec-inicio')?.classList.add('resumen-listo');
        grupos.forEach(items => {
            const padre = items[0].nodo.parentNode;
            const actual = Array.from(padre.children).filter(n => items.some(r => r.nodo === n));
            const deseado = [...items].sort((a,b) => orden(a)-orden(b) || a.original-b.original).map(r => r.nodo);
            if(actual.every((n,i) => n === deseado[i])) return;
            // Los controles no configurables conservan exactamente su posición.
            const marcadores = actual.map(n => { const m = document.createComment('panel'); padre.replaceChild(m,n); return m; });
            marcadores.forEach((m,i) => padre.replaceChild(deseado[i],m));
        });
    }
    function guardar() {
        ampliar = false;
        try { localStorage.setItem(claveActual, JSON.stringify(preferencias)); }
        catch(_) { alert('No se pudo guardar la distribución en este dispositivo. Revisa el espacio disponible.'); }
        const foco = document.activeElement;
        aplicar(); renderOpciones();
        if(foco?.dataset.ver || foco?.dataset.mover) {
            const id = foco.dataset.ver || foco.dataset.mover;
            const lista = document.getElementById('pantallas-lista');
            const controles = Array.from(lista.querySelectorAll('[data-ver],[data-mover]'));
            (controles.find(c => !c.disabled && c.dataset.mover === id && c.dataset.paso === foco.dataset.paso)
               || controles.find(c => c.dataset.ver === id))?.focus({preventScroll:true});
        }
    }
    function renderOpciones() {
        const cont = document.getElementById('pantallas-lista');
        if(!cont) return;
        const abiertos = new Set(Array.from(cont.querySelectorAll('details[open] > summary')).map(n => n.textContent));
        const grupos = new Map();
        registros.forEach(r => { if(!grupos.has(r.grupo)) grupos.set(r.grupo,[]); grupos.get(r.grupo).push(r); });
        const prioridad = nombre => ['Resumen','Indicadores de finanzas'].indexOf(nombre) + 1 || 3;
        const ordenados = [...grupos].sort(([a],[b]) => prioridad(a)-prioridad(b));
        cont.innerHTML = ordenados.map(([nombre,items]) => `<details class="pantallas-grupo" data-grupo="${escapar(nombre)}"  ${abiertos.has(nombre) ? 'open' : ''}><summary>${escapar(nombre)}</summary><div>${items.sort((a,b) => orden(a)-orden(b) || a.original-b.original).map(r => {
            const vecinos = items.filter(i => i.nodo.parentNode === r.nodo.parentNode && i.id !== 'panel-inicio-1');
            const pos = vecinos.indexOf(r);
            return `<div class="pantallas-fila"><label><input type="checkbox" data-ver="${escapar(r.id)}" ${!oculto(r) ? 'checked' : ''} ${r.fijo ? 'disabled' : ''}>${escapar(r.etiqueta)}${r.fijo ? ' (siempre accesible)' : ''}</label><span><button type="button" data-mover="${escapar(r.id)}" data-paso="-1" ${pos <= 0 || vecinos.length <= 1 ? 'disabled' : ''} aria-label="Subir ${escapar(r.etiqueta)}">↑</button><button type="button" data-mover="${escapar(r.id)}" data-paso="1" ${pos < 0 || pos === vecinos.length-1 ? 'disabled' : ''} aria-label="Bajar ${escapar(r.etiqueta)}">↓</button></span></div>`;
        }).join('')}</div></details>`).join('');
    }
    function instalarOpciones() {
        const sec = document.getElementById('sec-ajustes');
        if(!sec || document.getElementById('ajuste-pantallas')) return;
        const d = document.createElement('details');
        d.id = 'ajuste-pantallas'; d.className = 'settings-section';
        d.innerHTML = `<summary>Pantallas y resumen</summary><div class="fold-card-content">
            <p>Los resultados del período quedan al inicio. Elige qué saldos y apartados quieres ver debajo. Puedes volver a cambiarlo en este dispositivo sin modificar las ventas ni los permisos.</p>
            <div class="opciones-resumen">
                <button type="button" id="vista-sencilla">Resumen sencillo</button>
                <button type="button" id="vista-completa">Resumen completo</button>
                <button type="button" id="ver-mi-resumen">Ver mi resumen</button>
            </div>
            <p class="compact-note">Marca cada apartado para mostrarlo y usa las flechas para ordenarlo. El Centro inteligente también requiere que sus funciones estén activas en Opciones.</p>
            <div id="pantallas-lista"></div><button type="button" id="pantallas-restablecer">Mostrar todo y restaurar el orden de todas las pantallas</button></div>`;
        document.getElementById('aviso-pantallas')?.remove();
        function vista(completa) {
            registros.forEach(r => {
                if(esResumen(r)) preferencias[r.id] = {oculto:!completa && !sencillos.has(r.id)};
            });
            guardar(); global.abrirOpcionesResumen();
        }
        global.abrirOpcionesResumen = () => {
            aplicar(); renderOpciones();
            d.querySelectorAll('[data-grupo]').forEach(n => { n.open = ['Resumen','Indicadores de finanzas'].includes(n.dataset.grupo); });
        };
        d.querySelector('#vista-sencilla').onclick = () => vista(false);
        d.querySelector('#vista-completa').onclick = () => vista(true);
        d.querySelector('#ver-mi-resumen').onclick = () => global.abrirTareaSubli('inicio','panel-inicio-1');
        const mas = document.getElementById('resumen-mas');
        if(mas) mas.onclick = () => {
            ampliar = !ampliar;
            aplicar();
            if(ampliar) {
                const panel = document.getElementById('panel-inicio-1');
                panel.open = true;
                const primera = [...registros.values()].find(r => r.grupo === 'Indicadores de finanzas' && oculto(r));
                primera?.nodo.scrollIntoView({block:'center'});
            }
        };
        sec.prepend(d);
        d.addEventListener('toggle', () => { if(d.open) { aplicar(); renderOpciones(); } });
        d.addEventListener('change', e => {
            const id = e.target.dataset.ver;
            if(!registros.has(id) || registros.get(id).fijo) return;
            preferencias[id] = {...preferencias[id], oculto:!e.target.checked}; guardar();
        });
        d.addEventListener('click', e => {
            const btn = e.target.closest('button[data-mover]');
            if(!btn) return;
            const r = registros.get(btn.dataset.mover);
            if(!r || r.id === 'panel-inicio-1') return;
            const vecinos = [...registros.values()].filter(i => i.nodo.parentNode === r.nodo.parentNode && i.id !== 'panel-inicio-1').sort((a,b) => orden(a)-orden(b) || a.original-b.original);
            const i = vecinos.indexOf(r), j = i+Number(btn.dataset.paso);
            if(j<0 || j>=vecinos.length) return;
            [vecinos[i],vecinos[j]] = [vecinos[j],vecinos[i]];
            vecinos.forEach((v,k) => { preferencias[v.id] = {...preferencias[v.id],orden:k}; }); guardar();
        });
        document.getElementById('pantallas-restablecer').onclick = () => {
            if(!confirm('¿Mostrar todos los apartados y restaurar su orden en este dispositivo? Tus datos no cambian.')) return;
            preferencias = {};
            registros.forEach(r => { if(esResumen(r)) preferencias[r.id] = {oculto:false}; });
            guardar();
        };
        global.prepararSeccionesConfiguracion?.();
    }
    global.subliAbrirPanel = function(id) {
        let nodo = typeof id === 'string' ? document.getElementById(id) : id;
        while(nodo && nodo !== document.body) {
            nodo.classList?.remove('subli-panel-oculto');
            if(nodo.tagName === 'DETAILS') nodo.open = true;
            nodo = nodo.parentElement;
        }
    };
    const estilo = document.createElement('style');
    estilo.textContent = '.subli-panel-oculto{display:none!important}.pantallas-grupo{margin:10px 0;border:1px solid var(--border-color);border-radius:10px;padding:10px}.pantallas-grupo>summary{cursor:pointer;font-weight:700}.pantallas-fila{display:flex;gap:8px;align-items:center;justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--border-color)}.pantallas-fila label{display:flex;gap:8px;align-items:center;flex:1;min-width:0;font-size:13px}.pantallas-fila input{width:auto;flex:none}.pantallas-fila span{display:flex;gap:4px}.pantallas-fila button{min-width:36px;min-height:36px}.subli-panel>summary{cursor:pointer}.subli-panel .card{margin-bottom:0}';
    estilo.textContent += '.pantallas-fila span:has(button:disabled + button:disabled){display:none}';
    document.head.appendChild(estilo);
    global.prepararInicioSubli = () => {
        ampliar = false;
        aplicar(); renderOpciones();
    };
    instalarOpciones(); aplicar(); renderOpciones();
    global.dispatchEvent(new Event('subli:pantallas-listas'));
    const original = global.cambiarPestaña;
    if(typeof original === 'function') global.cambiarPestaña = function(...args) {
        const resultado = original.apply(this,args);
        // Solo trabajo de presentación al navegar, sin temporizadores ni consultas.
        if(resultado === false) return false;
        descubrir();
        const nuevaFirma = clave() + ':' + registros.size;
        if(firma !== nuevaFirma || args[0] === 'inicio' || args[0] === 'ajustes') {
            aplicar(); firma = nuevaFirma;
        }
        const tab = document.querySelector('.tab-btn.active');
        tab?.classList.remove('subli-panel-oculto');
        return resultado;
    };
    document.addEventListener('click', e => {
        const boton = e.target.closest('button');
        if(!boton) return;
        const accion = boton.getAttribute('onclick') || '';
        const destino = /agregarAlCarritoVenta/.test(accion) ? 'lista-carrito-ventas' : /agregarAlCarritoCotizacion/.test(accion) ? 'lista-carrito-cotizacion' : /agregarAlCarritoIngreso/.test(accion) ? 'lista-ingresos-pendientes' : null;
        if(destino) global.subliAbrirPanel(destino);
    });
})(window);
