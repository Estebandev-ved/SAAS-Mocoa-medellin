require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const db = require('./config');

// Pagos de suscripción por Efipay. Efipay solo sabe de un monto y una referencia,
// así que aquí queda registrado qué negocio y qué plan se pagan: el webhook busca
// el pago en esta tabla y no confía en nada que venga del cliente.
async function run() {
    try {
        await db.execute(`
            CREATE TABLE IF NOT EXISTS pagos_efipay (
                id INT AUTO_INCREMENT PRIMARY KEY,
                negocio_id INT NOT NULL,
                plan VARCHAR(30) NOT NULL,
                monto DECIMAL(12,2) NOT NULL,
                referencia VARCHAR(80) NOT NULL,
                payment_id VARCHAR(80) NULL,
                estado ENUM('pendiente','aprobado','rechazado') NOT NULL DEFAULT 'pendiente',
                efipay_status VARCHAR(40) NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                UNIQUE KEY uq_referencia (referencia),
                INDEX idx_payment_id (payment_id),
                INDEX idx_negocio_estado (negocio_id, estado),
                FOREIGN KEY (negocio_id) REFERENCES negocios(id) ON DELETE CASCADE
            ) ENGINE=InnoDB
        `);
        console.log('[OK] pagos_efipay');

        // Suscripciones recurrentes de Efipay: qué suscripción (UUID de Efipay) pertenece a qué negocio.
        // El primer webhook la enlaza (por correo del suscriptor o por el intento de pago reciente) y
        // desde ahí cada renovación llega con ese mismo id.
        await db.execute(`
            CREATE TABLE IF NOT EXISTS suscripciones_efipay (
                id INT AUTO_INCREMENT PRIMARY KEY,
                efipay_sub_id VARCHAR(64) NOT NULL,
                negocio_id INT NOT NULL,
                plan VARCHAR(30) NOT NULL,
                subscriber_email VARCHAR(255) NULL,
                estado ENUM('activa','cancelada','finalizada','reemplazada') NOT NULL DEFAULT 'activa',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                UNIQUE KEY uq_efipay_sub (efipay_sub_id),
                INDEX idx_negocio_estado (negocio_id, estado),
                FOREIGN KEY (negocio_id) REFERENCES negocios(id) ON DELETE CASCADE
            ) ENGINE=InnoDB
        `);
        console.log('[OK] suscripciones_efipay');

        // Cada aviso del webhook se guarda una vez (event_id): Efipay reintenta hasta 7 veces y un
        // "renew" repetido no puede extender el plan dos veces. Los que no se pudieron asignar a un
        // negocio guardan su cuerpo para revisarlos a mano.
        await db.execute(`
            CREATE TABLE IF NOT EXISTS eventos_efipay (
                id INT AUTO_INCREMENT PRIMARY KEY,
                event_id VARCHAR(80) NOT NULL,
                tipo VARCHAR(40) NOT NULL,
                efipay_sub_id VARCHAR(64) NULL,
                negocio_id INT NULL,
                resultado VARCHAR(40) NOT NULL,
                cuerpo MEDIUMTEXT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE KEY uq_event (event_id),
                INDEX idx_resultado (resultado)
            ) ENGINE=InnoDB
        `);
        console.log('[OK] eventos_efipay');
        console.log('\n✅ Migración efipay completada');
        process.exit(0);
    } catch (error) {
        console.error('Error:', error.message);
        process.exit(1);
    }
}

run();
