require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const db = require('./config');

// Entrar con Google: la cuenta de Google que el dueño enlazó desde Ajustes → Seguridad. Columnas nuevas y vacías:
// no tocan nada de lo que ya hay. google_sub es único: una cuenta de Google abre un solo negocio.
const CAMBIOS = [
    ['negocios.google_sub', 'ALTER TABLE negocios ADD COLUMN google_sub VARCHAR(64) NULL'],
    ['negocios.google_email', 'ALTER TABLE negocios ADD COLUMN google_email VARCHAR(255) NULL'],
    ['índice de google_sub', 'ALTER TABLE negocios ADD UNIQUE INDEX uq_negocios_google_sub (google_sub)'],
];

async function run() {
    try {
        for (const [que, sql] of CAMBIOS) {
            try {
                await db.execute(sql);
                console.log(`[OK] ${que}`);
            } catch (e) {
                if (e.code === 'ER_DUP_FIELDNAME' || e.code === 'ER_DUP_KEYNAME') console.log(`[SKIP] ${que} ya existe`);
                else throw e;
            }
        }
        console.log('\n✅ Migración de Google completada');
        process.exit(0);
    } catch (error) {
        console.error('Error:', error.message);
        process.exit(1);
    }
}

run();
