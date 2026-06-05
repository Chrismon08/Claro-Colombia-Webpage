// generate-hash.js
// Ejecuta: node generate-hash.js
// Copia el hash generado y pégalo en el SQL para cada usuario

const bcrypt = require('bcrypt');

const passwords = ['1234', 'password', 'admin123'];

(async () => {
    console.log('\n🔐 Generando hashes bcrypt (salt=10):\n');
    for (const p of passwords) {
        const hash = await bcrypt.hash(p, 10);
        console.log(`Contraseña: "${p}"`);
        console.log(`Hash:       ${hash}\n`);
    }
    console.log('Copia el hash de tu contraseña y reemplaza en database.sql');
    console.log('Busca: $2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi\n');
    process.exit(0);
})();
