import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import vm from 'node:vm';
import {crearEntrada} from '../scripts/restaurador.mjs';
const leer = p => fs.readFileSync(new URL('../'+p, import.meta.url),'utf8');
const contexto = vm.createContext({});
contexto.window = contexto;
for(const p of ['negocio-core.js','mejoras-core.js','profesional-core-v130.js']) vm.runInContext(leer(p), contexto);
const {SubliNegocioCore:core,SubliMejorasCore:mejoras,SubliProfesionalCore:pro} = contexto;

test('un crédito histórico y otro reciente se combinan sin duplicar ni revivir un saldo', () => {
 const parciales = [{id:'1',saldoPendiente:90,revision:1},{id:'2',saldoPendiente:15,revision:3},{id:'3',saldoPendiente:20}];
 const recientes = [{id:1,saldoPendiente:0,revision:2},{id:2,saldoPendiente:95,revision:1},{id:4,saldoPendiente:35},{id:5,saldoPendiente:999,anulada:true}];
 const fuente = core.ventasParaCobros(recientes,parciales,false);
 assert.equal(core.calcularCreditoPendiente([],fuente,false),70);
 assert.equal(pro.resumenSalud({ventas:recientes,creditosPendientes:parciales}).porCobrar,70);
 assert.equal(core.calcularCreditoPendiente([],core.ventasParaCobros(recientes,[],true),true),0);
 assert.equal(core.ventasParaCobros([{saldoPendiente:3}],[{saldoPendiente:4}]).length,2);
});

test('el dinero pagado no incluye el anticipo ni el crédito pendiente',()=>{
 const v={ingresoTotal:100,anticipoAplicado:30,saldoPendiente:25};
 assert.equal(core.cobroHistorico(v).dinero,45);
 assert.equal(core.cobroHistorico(v).cobrado,75);
 assert.equal(core.cobroHistorico({ingresoTotal:60,montoCobradoTotal:0}).cobrado,0);
 assert.equal(core.cobroHistorico({ingresoTotal:60,montoCobradoTotal:null,saldoPendiente:30}).cobrado,30);
 assert.equal(core.cobroHistorico({ingresoTotal:60}).dinero,60);
 assert.equal(core.cobroHistorico({ingresoTotal:80,montoPagadoDinero:20,anticipoAplicado:10}).cobrado,30);
});

test('el inventario fraccionario coincide con la suma de las líneas de Excel y excluye servicios',()=>{
 const items=[{stock:0.5,costo:2.01},{stock:0.5,costo:2.01},{stock:100,costo:100,isService:true},{stock:-1,costo:20}];
 assert.equal(core.valorInventarioActual(items),2.02);
 assert.equal(pro.resumenSalud({inventario:items}).valorInventario,2.02);
});
test('un período respeta medianoche en Guatemala, centavos negativos y utilidad histórica',()=>{
 const {inicio,fin}=core.rangoDiaNegocio('2026-12-01');
 const ventas=[{timestamp:inicio-1,ingresoTotal:20},{timestamp:inicio, ingresoTotal:10.01,saldoPendiente:6,ganancia:null,gananciaNeta:-1.005},
  {timestamp:fin,ingresoTotal:1.25,montoCobradoTotal:0,ganancia:0.01},{timestamp:fin+1,ingresoTotal:100},{timestamp:fin,ingresoTotal:90,anulada:true}];
 const r=mejoras.resumenVentasRango(ventas,inicio,fin);
 assert.equal(r.ventas,11.26);assert.equal(r.cobrado,4.01);assert.equal(r.utilidad,-1);
 assert.equal(r.operaciones,2);assert.equal(r.dias[0].utilidad,-1);
 assert.equal(pro.resumenSalud({ventas,ahora:inicio}).ventasHoy,11.26);
});
test('la suma por día coincide con el total aun con abonos, anticipos y anulaciones',()=>{
 const {inicio}=core.rangoDiaNegocio('2026-12-01');
 const ventas=Array.from({length:10000},(_,i)=>({timestamp:inicio+(i%31)*86400000,
  ingresoTotal:19.99, saldoPendiente:8.88,anticipoAplicado:1,ganancia:-0.01,costosProductos:19.90,costoTinta:0.1,anulada:i%7===0}));
 const r=mejoras.resumenVentasRango(ventas,inicio,inicio+31*86400000-1);
 assert.equal(core.aCentavos(r.cobrado),r.operaciones*1111);
 for(const k of ['ventas','cobrado','utilidad','produccion','costoProductos','sat']) {
  assert.equal(core.aCentavos(r[k]),r.dias.reduce((s,d)=>s+core.aCentavos(d[k]),0));
 }
});
test('el desglose de gastos suma centavos solo de las ventas incluidas',()=>{
 const {inicio,fin}=core.rangoDiaNegocio('2026-11-08');
 const v={timestamp:inicio, costoTinta:0.105, costoManoObra:0.21, costoEnvio:4.01};
 const r=mejoras.resumenVentasRango([v,v,{...v,anulada:true},{...v,timestamp:fin+1}],inicio,fin);
 assert.deepEqual({...r.gastos},{operacion:0.22,trabajo:0.42,envio:8.02});
 assert.equal(r.produccion,8.66);
 assert.equal(r.dias[0].produccion,r.produccion);
 const vacio=mejoras.resumenVentasRango([v],fin,inicio);
 assert.equal(vacio.produccion,0);
 assert.deepEqual({...vacio.gastos},{operacion:0,trabajo:0,envio:0});
});
test('el restaurador utiliza el paquete anterior verificado y su entrada se mantiene separada de la actual',()=>{
 const info=JSON.parse(leer('build-info.json'));
 const entrada=leer('restaurar-'+info.anterior+'.html');
 assert.equal(crypto.createHash('sha256').update(entrada).digest('hex'),info.sha256Restaurador);
 assert.ok(entrada.includes('const APP_VERSION = "'+info.anterior+'"'));
 assert.ok(entrada.includes('id="volver-actual"'));
 assert.ok(entrada.includes("new URL('./index.html', window.location.href)"));
 assert.ok(!entrada.includes('assets/'+info.build+'/'));
 assert.throws(()=>crearEntrada(info.anterior,leer('index.html')));
 for(const v of [info.anterior,info.build]) {
  const base='assets/'+v+'/';
  const lista=JSON.parse(leer(base+'manifest.sha256.json')).files;
  for(const [archivo,huella] of Object.entries(lista)) {
   assert.equal(crypto.createHash('sha256').update(leer(base+archivo)).digest('hex'),huella,archivo);
   if(v===info.build) assert.equal(leer(archivo),leer(base+archivo));
  }
 }
});

import {env} from './sistema-fixture.mjs';
function credito(campos={}) {
 const {c,base,alerts}=env();
 const venta={id:'v',versionCalculo:3,clienteId:'c',clienteNombre:'Ejemplo',ingresoTotal:100,
  costosProductos:60,ganancia:40,saldoPendiente:55,anticipoAplicado:5,...campos};
 c.ventas=[venta];c.creditosPendientesConfirmados=false;
 base.set('ventas/v',venta);base.set('clientes/c',{id:'c',saldoCredito:55});
 c.monedaNegocio=()=> 'Q';c.escaparHTML=String;c.etiquetaUnidadProducto=()=> 'pieza';
 c.prompt=()=>respuestas.shift();
 const respuestas=['10','efectivo'];
 vm.runInContext(leer('finanzas-negocio.js'),c);
 return {c,base,alerts};
}
test('un abono en una venta antigua conserva lo cobrado y solo incrementa los fondos por el monto recibido',async()=>{
 const {c,base,alerts}=credito();
 await c.registrarAbonoCredito('v');
 const venta=base.get('ventas/v');
 assert.equal(venta.saldoPendiente,45,alerts.join(' '));
 assert.equal(venta.montoCobradoTotal,55);
 assert.equal(venta.montoPagadoDinero,50);
 assert.equal(base.get('clientes/c').saldoCredito,45);
 assert.equal(base.get('sistema/config').saldosDinero.efectivo,210);
 assert.equal(core.totalFondos(base.get('sistema/config').fondos),210);
 assert.equal(venta.pagos.length,1);
});
test('un cobro incompatible con el saldo histórico se detiene antes de escribir',async()=>{
 for (const campos of [{montoCobradoTotal:35},{montoCobradoTotal:45,montoPagadoDinero:44},{montoCobradoTotal:45,ganancia:8,versionCalculo:4}]){
  const {c,base,alerts}=credito(campos);
  const antes=JSON.stringify([...base]);
  await c.registrarAbonoCredito('v');
  assert.equal(JSON.stringify([...base]),antes);
  assert.match(alerts.join(' '),/No se registró el abono/);
 }
});
