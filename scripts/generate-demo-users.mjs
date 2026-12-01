import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";

const adminPassword = process.env.DEMO_ADMIN_PASSWORD;
const liderPassword = process.env.DEMO_LIDER_PASSWORD;
const pendingPassword = process.env.DEMO_PENDING_PASSWORD;

if (!adminPassword || !liderPassword || !pendingPassword) {
  console.error(
    "Define DEMO_ADMIN_PASSWORD, DEMO_LIDER_PASSWORD y DEMO_PENDING_PASSWORD en el entorno antes de ejecutar este script (consulta las credenciales demo en README.md).",
  );
  process.exit(1);
}

const SALT_ROUNDS = 10;

const users = [
  {
    id: "usr-admin",
    nombre: "Administración CIMA",
    email: "admin@cima.local",
    rol: "administrador",
    organizacion: "Universidad de Caldas · CIMA",
    status: "activo",
    passwordHash: bcrypt.hashSync(adminPassword, SALT_ROUNDS),
  },
  {
    id: "usr-lider",
    nombre: "Líder Productor Demo",
    email: "lider@cima.local",
    rol: "lider_productor",
    organizacion: "ASORURAL",
    status: "activo",
    passwordHash: bcrypt.hashSync(liderPassword, SALT_ROUNDS),
  },
  {
    id: "usr-demo-1",
    nombre: "Usuario Demo 1",
    email: "demo1@cima.local",
    rol: null,
    organizacion: "Comunidad local",
    status: "pendiente",
    passwordHash: bcrypt.hashSync(pendingPassword, SALT_ROUNDS),
  },
  {
    id: "usr-demo-2",
    nombre: "Usuario Demo 2",
    email: "demo2@cima.local",
    rol: null,
    organizacion: "Comunidad local",
    status: "pendiente",
    passwordHash: bcrypt.hashSync(pendingPassword, SALT_ROUNDS),
  },
];

const outDir = path.resolve(process.cwd(), "src", "server-data");
mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, "usuarios-demo.json");
writeFileSync(outPath, `${JSON.stringify(users, null, 2)}\n`, "utf8");
console.log(`Generated ${outPath} with ${users.length} hashed demo users.`);
