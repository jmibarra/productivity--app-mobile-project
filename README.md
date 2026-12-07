# productivity-app-mobile-project

Aplicación móvil en **React Native + Expo 54 + TypeScript** para gestionar listas, tareas, notas en Markdown, hábitos y cuenta de usuario en paridad con Web y la API REST.

## Requisitos previos

- **Node.js** `>= 20` y `npm`
- **Expo Go** o emulador iOS / Android
- API (`productivity-app-ts-api-project`) ejecutándose localmente (puerto `3000`)

## Instalación y configuración

1. Instala las dependencias:

```bash
npm install
```

2. Crea el archivo `.env` a partir de la plantilla:

```bash
cp .env.example .env
```

3. Configura la URL de la API en `.env`:

| Variable | Descripción | Nota de entorno |
| --- | --- | --- |
| `EXPO_PUBLIC_API_URL` | URL base del servidor API REST | En iOS simulator: `http://localhost:3000`; en emulador Android: `http://10.0.2.2:3000`; en dispositivo físico: `http://<IP_LOCAL>:3000` |

## Scripts disponibles

| Comando | Descripción |
| --- | --- |
| `npm start` | Inicia Metro bundler de Expo |
| `npm run ios` | Inicia en simulador iOS |
| `npm run android` | Inicia en emulador Android |
| `npm run typecheck` | Verifica tipos TypeScript (`tsc --noEmit`) |
| `npm test` | Ejecuta las pruebas con Jest + React Native Testing Library |

## Cómo probar en local

### 1. Pruebas automatizadas y tipado

```bash
npm run typecheck
npm test
```

### 2. Prueba manual integrada con la API y Web

1. Levanta la API (`productivity-app-ts-api-project`) con `npm run dev` en el puerto `3000`.
2. Inicia la app móvil con `npm start` (o `npm run ios` / `npm run android`).
3. Valida:
   - Registro e inicio de sesión (`Authorization: Bearer` + refresh automático en `expo-secure-store`).
   - Gestión de listas (crear, editar, eliminar) y tareas (crear, editar, completar, eliminar).
   - Creación, edición, eliminación y vista previa Markdown de notas con paleta de color compartida.
   - Creación/edición/eliminación de hábitos y registro diario semanal con cálculo de racha.
   - Edición de perfil, cierre de sesión y eliminación de cuenta en la pestaña **Cuenta**.
