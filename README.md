# Control Gastos Mobile

Aplicación móvil desarrollada con Expo + React Native para registrar ingresos, gastos, presupuestos, metas de ahorro, recurrencias y reportes financieros.

## Qué mejoró en esta versión

- Interfaz móvil más consistente y legible.
- Navegación principal con pestañas.
- Dashboard útil con KPIs reales.
- Datos separados por usuario en almacenamiento local.
- Sincronización cloud opcional con Supabase.
- Arquitectura mejor organizada: `screens`, `storage`, `services`, `theme`, `ui`.

## Estructura principal

```text
src/
  screens/          Pantallas de la app
  storage/          Persistencia local y sesión
  services/cloud/   Integración cloud con Supabase REST
  theme/            Tokens visuales
  ui/               Componentes reutilizables
  utils/            Formateadores y helpers
supabase/
  setup.sql         Script SQL para habilitar la nube
```

## Ejecutar el proyecto

```bash
npm install
npx expo start
```

Para abrirlo en celular:

```bash
npx expo start --tunnel
```

## Modo local

La app funciona sin configurar la nube.

- Guarda sesión local.
- Separa datos por usuario.
- Mantiene transacciones, presupuestos, metas, categorías y recurrencias en el dispositivo.

## Activar la nube con Supabase

Supabase ofrece Auth, Expo quickstart y una API REST automática para tablas Postgres; Expo también documenta el uso de variables `EXPO_PUBLIC_*` y almacenamiento seguro para apps móviles. citeturn740245view0turn740245view1turn740245view2

### 1. Crear proyecto

Crea un proyecto en Supabase y copia:

- Project URL
- Anon key o publishable key

### 2. Crear archivo `.env`

Usa el archivo `.env.example` como base:

```bash
EXPO_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=tu-anon-o-publishable-key
```

### 3. Crear tablas y políticas

Ejecuta en el SQL Editor de Supabase:

```sql
-- usa el archivo supabase/setup.sql
```

### 4. Consideración importante

Si quieres que el flujo de registro funcione sin correo de confirmación durante la demo, revisa la configuración de confirmación por email en Supabase Auth. La guía oficial de Auth para React Native usa email/password y persiste la sesión del usuario en la app. citeturn740245view1turn825637search4

## Módulos funcionales

- Inicio / dashboard
- Movimientos
- Presupuestos
- Reportes
- Categorías
- Metas de ahorro
- Recurrencias
- Privacidad y sincronización

## Integración cloud

La app usa una estrategia local-first:

- si no hay nube, todo sigue funcionando localmente
- si Supabase está configurado y el usuario inicia sesión en cloud, la app sincroniza:
  - categorías
  - transacciones
  - presupuestos
  - metas
  - recurrencias

## Siguiente paso recomendado

Después de validar funcionalidad visual y cloud, conviene preparar:

- pruebas manuales por caso de uso
- arquitectura en diagrama
- explicación de patrones
- despliegue / distribución
- presentación final en inglés
