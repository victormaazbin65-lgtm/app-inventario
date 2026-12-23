import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';

const sha = datos => crypto.createHash('sha256').update(datos).digest('hex');
const versionValida = /^\d+\.\d+\.\d+$/;

// Se usa el HTML publicado con sus módulos originales. El único cambio funcional en
// el HTML de recuperación es dirigir "Actualizar" de vuelta a la entrada normal.
export function crearEntrada(anterior, origen) {
    if(!versionValida.test(anterior) || !origen.includes('const APP_VERSION = "'+anterior+'"')
        || !origen.includes('./assets/'+anterior+'/negocio-core.js')) throw Error('No se reconoce la versión previa.');
    const inicio = origen.indexOf('async function forzarActualizacionApp(');
    const destino = 'const url = new URL(window.location.href);';
    const posicion = origen.indexOf(destino, inicio);
    if(inicio < 0 || posicion < 0 || !origen.includes('<body>')) throw Error('Comprueba la navegación de regreso del restaurador.');
    const aviso = '<div role="status" id="version-recuperada" style="padding:12px;text-align:center;color:#fff;background:#153c64;border-radius:10px;margin-bottom:12px">Versión anterior '+anterior+' · Usas los datos actuales. <button type="button" style="padding:10px;border-radius:8px;cursor:pointer" id="volver-actual" onclick="forzarActualizacionApp(\'actual\')">Volver a la versión actual</button></div>';
    return (origen.slice(0,posicion) + "const url = new URL('./index.html', window.location.href);" + origen.slice(posicion+destino.length))
        .replace('<body>', '<body>\n'+aviso);
}

export function prepararRestaurador(root, info, html) {
    const anterior = info.anterior;
    if(!versionValida.test(anterior) || anterior === info.build) throw Error('Se necesita la versión anterior para preparar el restaurador.');
    const nombre = 'restaurar-'+anterior+'.html';
    if(!html.includes("./"+nombre)) throw Error('Falta el enlace de recuperación de la versión anterior.');
    const ruta = path.join(root,nombre);
    const manifiesto = path.join(root,'assets',anterior,'manifest.sha256.json');
    const modulos = JSON.parse(fs.readFileSync(manifiesto));
    if(modulos.version !== anterior || !modulos.files['negocio-core.js']) throw Error('Manifiesto anterior incompleto.');
    for(const [archivo, esperado] of Object.entries(modulos.files)) {
        if(sha(fs.readFileSync(path.join(root,'assets',anterior,archivo))) !== esperado) throw Error('Módulo anterior alterado: '+archivo);
    }
    const git = (...args) => execFileSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:5*1024*1024,stdio:['ignore','pipe','pipe']});
    let principal;
    try { principal = JSON.parse(git('show','origin/main:package.json')).version; }
    catch { /* Una copia sin Git solo puede verificar el archivo ya generado. */ }
    if(principal && principal !== info.build) {
        if(principal !== anterior) throw Error('Cambió la versión en producción. Vuelve a preparar la recuperación.');
        const original = git('show','origin/main:index.html');
        const entrada = crearEntrada(anterior, original);
        if(sha(entrada) !== info.sha256Restaurador) throw Error('Verifica el restaurador y registra su SHA-256: '+sha(entrada));
        fs.writeFileSync(ruta,entrada);
    }
    if(sha(fs.readFileSync(ruta)) !== info.sha256Restaurador) throw Error('No se pudo verificar el restaurador anterior.');
    console.log('Restaurador verificado: '+anterior+' con '+Object.keys(modulos.files).length+' módulos.');
}
