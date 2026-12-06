// Comprueba si la Caja publicada acepta tu clave CAJA_JWT_SECRET (la que está en las variables de Railway).
//   node caja-check.js https://caja.tudominio.co
// La clave se pide aquí y NO se envía a ningún lado: con ella solo se firma un acceso de 1 minuto, igual al que
// hace Antigravity, y se le pregunta a la Caja si lo acepta. Solo lee; no cambia nada.
const crypto = require('crypto');
const readline = require('readline');
const jwt = require('jsonwebtoken');

const url = String(process.argv[2] || '').replace(/\/+$/, '');
if (!/^https?:\/\//.test(url)) {
    console.log('Uso: node caja-check.js https://caja.tudominio.co');
    process.exit(1);
}

function preguntarOculto(texto) {
    return new Promise((resolve) => {
        const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
        process.stdout.write(texto);
        rl._writeToOutput = () => {};   // que la clave no se vea en la pantalla
        rl.question('', (r) => { rl.close(); process.stdout.write('\n'); resolve(r); });
    });
}

(async () => {
    const clave = await preguntarOculto('Pega la clave CAJA_JWT_SECRET y pulsa Enter (no se va a ver): ');
    if (!clave) return console.log('No pegaste nada.');
    console.log(`Recibí ${clave.length} caracteres, huella ${crypto.createHash('sha256').update(clave).digest('hex').slice(0, 8)}.`);
    if (clave !== clave.trim()) console.log('⚠ La clave trae espacios al principio o al final. Quítalos en Railway.');
    if (clave.length < 32) console.log('⚠ Debe tener al menos 32 caracteres.');

    const preguntar = (secreto) => {
        const token = jwt.sign(
            { negocio_id: 1, nombre: 'comprobacion', plan: 'emprendedor', estado: 'activo' },
            secreto,
            { algorithm: 'HS256', issuer: 'antigravity', audience: 'caja', expiresIn: '1m' }
        );
        return fetch(`${url}/api/estado`, { headers: { Authorization: `Bearer ${token}` } });
    };

    // ¿La misma clave pegada varias veces seguidas? (como no se ve al pegar, pasa fácil)
    const veces = [4, 3, 2].find((n) => clave.length % n === 0 && clave.slice(0, clave.length / n).repeat(n) === clave);
    const unaSola = veces ? clave.slice(0, clave.length / veces) : null;
    if (veces) console.log(`⚠ Es la misma clave de ${unaSola.length} caracteres repetida ${veces} veces.`);

    let r;
    try {
        r = await preguntar(clave);
        if (r.ok) return console.log('\n✔ La Caja ACEPTA esta clave.');
        if (unaSola && (await preguntar(unaSola)).ok) {
            return console.log('\n✔ La Caja ACEPTA la clave escrita UNA sola vez.\n→ Si en Railway (API) está repetida, déjala una sola vez; si solo la pegaste varias veces aquí, la clave está bien.');
        }
    } catch (e) {
        return console.log(`No pude conectar con ${url}: ${e.message}`);
    }

    const detalle = /error_description="([^"]*)"/.exec(r.headers.get('www-authenticate') || '')?.[1] || '';
    console.log(`\n✘ La Caja rechazó el acceso (HTTP ${r.status}). ${detalle}`);
    if (/Invalid signature/i.test(detalle)) console.log('→ La clave de la Caja es DISTINTA de la que pegaste.');
    else if (!detalle && r.status === 401) console.log('→ La Caja parece tener el acceso de Antigravity apagado (sin CAJA_JWT_SECRET) o no es esa dirección.');
})();
