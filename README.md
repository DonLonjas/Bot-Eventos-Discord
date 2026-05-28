# 🎮 Bot de Eventos y Economía - Discord

Bot completo de Discord para gestión de eventos, sistema de economía y distribución automática de ganancias. Soporta **múltiples servidores** con datos independientes, **comandos traducidos** (Español, English, Português) y **configuración dinámica** sin editar archivos.

[![Discord.js](https://img.shields.io/badge/discord.js-v14.22.1-blue.svg)](https://discord.js.org/)
[![Node.js](https://img.shields.io/badge/node.js-v16+-green.svg)](https://nodejs.org/)
[![MySQL](https://img.shields.io/badge/mysql-compatible-orange.svg)](https://www.mysql.com/)

---

## ✨ Características Principales

### 🌐 Multi-servidor
- ✅ Cada servidor tiene su propia configuración, economía y datos
- ✅ Configuración creada **automáticamente** al invitar el bot
- ✅ Eliminación automática de datos al expulsar el bot
- ✅ Comandos `/set-channel`, `/add-role`, `/remove-role`, `/set-lang` para configurar sin editar archivos

### 🌍 Traducción Completa (i18n)
- ✅ Comandos slash traducidos (nombres y descripciones)
- ✅ Todos los mensajes, botones, modals y embeds en el idioma del servidor
- ✅ Comando `/configurar-idioma` / `/set-language` / `/configurar-idioma`
- ✅ Nombres de comandos diferentes por idioma (ej. `/agregar-dinero` / `/add-money` / `/adicionar-dinheiro`)
- ✅ Soporte para Español, English, Português (Brasil)

### 🎯 Sistema de Eventos Completo
- ✅ Creación de eventos mediante botones interactivos
- ✅ Inscripción automática de participantes
- ✅ Canales privados generados automáticamente por evento
- ✅ Panel de gestión con embeds informativos
- ✅ Cierre de eventos y archivo histórico

### 💰 Sistema de Economía Avanzado
- ✅ Balance personalizado por usuario (MySQL) — una tabla por servidor
- ✅ Distribución automática de ganancias con fórmulas proporcionales
- ✅ **Porcentajes individuales de participación** (0-200%)
- ✅ **Sistema de Guild Balance** con porcentaje configurable
- ✅ **Vincular/desvincular vendedores** con porcentaje asignado
- ✅ Comandos de gestión para administradores
- ✅ Top rankings de dinero

### 🔐 Sistema de Permisos
- ✅ Dos niveles de acceso (basic y admin)
- ✅ Administradores de Discord tienen permiso automáticamente
- ✅ Roles configurables por servidor con `/add-role` y `/remove-role`
- ✅ Validación automática en todos los comandos

---

## 🚀 Instalación y Configuración

### Requisitos Previos

- **Node.js** v16 o superior
- **MySQL** 5.7 o superior
- **Discord Bot Token** ([Crear uno aquí](https://discord.com/developers/applications))

### Paso 1: Instalación

```powershell
git clone <url-del-repositorio>
cd Bot-Eventos
npm install
```

### Paso 2: Configurar Base de Datos

El bot crea automáticamente una tabla por servidor (`balances_{guildId}`). Solo necesitas una base de datos MySQL vacía.

### Paso 3: Configurar config.json

```json
{
    "token": "TU_BOT_TOKEN",
    "dbHost": "localhost",
    "dbUser": "tu_usuario",
    "dbPassword": "tu_contraseña",
    "dbName": "nombre_base_datos"
}
```

### Paso 4: Iniciar el Bot

```powershell
npm start
```

### Paso 5: Configurar el servidor en Discord

Una vez el bot esté en tu servidor, un administrador debe usar los comandos:

- `/configurar-canal tipo:Reloj UTC canal:#canal` — Canal que muestra la hora UTC
- `/configurar-canal tipo:"Información de Eventos" canal:#canal` — Canal con el embed de eventos
- `/configurar-canal tipo:"Creación de Eventos" canal:#canal` — Canal donde se crean los eventos
- `/agregar-rol tipo:Básico rol:@rol` — Agrega rol con permisos básicos
- `/agregar-rol tipo:Administrador rol:@rol` — Agrega rol administrador
- `/configurar-idioma idioma:🇪🇸 Español` — Cambia el idioma del bot

---

## 📋 Comandos Disponibles

Los nombres varían según el idioma configurado. Se muestran en español.

### 🎯 Comandos de Eventos (Via Botones)
- **📅 Crear Evento** — Inicia un nuevo evento
- **✅ Anotarse** — Únete al evento
- **❌ Cancelar** — Retira tu participación
- **🔒 Cerrar** — Cierra evento y crea canal privado

**Panel de Gestión** (en el canal del evento):
- **💰 Definir Dinero** — Establece cantidad total a repartir
- **📊 Definir %** — Configura % vendedor y % guild
- **✅ Confirmar División** — Ejecuta el reparto automático

### 👥 Comandos de Gestión de Participantes

| Español | English | Português | Perfil |
|---------|---------|-----------|--------|
| `/agregar-usuario-evento` | `/add-user-event` | `/adicionar-usuario-evento` | Admin |
| `/quitar-usuario-evento` | `/remove-user-event` | `/remover-usuario-evento` | Admin |
| `/participacion-usuario` | `/set-participation` | `/definir-participacao` | Admin |

### 🏪 Comandos de Vendedores

| Español | English | Português | Perfil |
|---------|---------|-----------|--------|
| `/vincular-vendedor` | `/link-vendor` | `/vincular-vendedor` | Basic |
| `/desvincular-vendedor` | `/unlink-vendor` | `/desvincular-vendedor` | Basic |

### 🏛️ Comandos de Guild Balance

| Español | English | Português | Perfil |
|---------|---------|-----------|--------|
| `/agregar-balance-guild` | `/guild-balance-add` | `/adicionar-saldo-guild` | Admin |
| `/quitar-balance-guild` | `/guild-balance-remove` | `/remover-saldo-guild` | Admin |
| `/balance-guild` | `/guild-balance` | `/saldo-guild` | Basic |

### 💰 Comandos de Economía

| Español | English | Português | Perfil |
|---------|---------|-----------|--------|
| `/agregar-dinero` | `/add-money` | `/adicionar-dinheiro` | Admin |
| `/quitar-dinero` | `/remove-money` | `/remover-dinheiro` | Admin |
| `/agregar-dinero-rol` | `/add-money-role` | `/adicionar-dinheiro-cargo` | Admin |
| `/quitar-dinero-rol` | `/remove-money-role` | `/remover-dinheiro-cargo` | Admin |
| `/saldo` | `/balance` | `/saldo` | Todos |
| `/top-plata` | `/top-balance` | `/top-saldo` | Todos |

### 🎲 Comandos de Entretenimiento

| Español | English | Português | Perfil |
|---------|---------|-----------|--------|
| `/sorteo` | `/giveaway` | `/sorteio` | Admin |
| `/cara-o-cruz` | `/coinflip` | `/cara-ou-coroa` | Todos |
| `/mover` | `/move-users` | `/mover` | Admin |

### ⚙️ Comandos de Configuración

| Español | English | Português | Perfil |
|---------|---------|-----------|--------|
| `/configurar-canal` | `/set-channel` | `/configurar-canal` | Admin |
| `/agregar-rol` | `/add-role` | `/adicionar-cargo` | Admin |
| `/quitar-rol` | `/remove-role` | `/remover-cargo` | Admin |
| `/configurar-idioma` | `/set-language` | `/configurar-idioma` | Admin |

---

## 📖 Flujo de Trabajo de un Evento

### 1️⃣ Creación del Evento
```
Usuario con permisos → Canal Info → Click "📅 Crear Evento" → Ingresa nombre
```

### 2️⃣ Inscripción de Participantes
```
Cualquier usuario → Click "✅ Anotarse"
```

### 3️⃣ Cierre del Evento
```
Creador → Click "🔒 Cerrar Evento"
```
Se crea un canal privado con panel de gestión.

### 4️⃣ Configuración de Ganancias
En el canal privado:
- **💰 Definir Dinero** — Cantidad total a repartir
- **📊 Definir %** — % vendedor, % guild
- Ajustar participaciones individuales con `/participacion-usuario`

### 5️⃣ Confirmación y Distribución
El bot distribuye automáticamente usando fórmula proporcional.

---

## 📂 Estructura de Archivos

```
Bot-Eventos/
├── 📄 config.json                  # Solo token del bot
├── 📄 database.js                  # MySQL con tabla por servidor
├── 📄 index.js                     # Archivo principal
│
├── 📁 configs/                     # Configuración por servidor
│   ├── 1304251249960681482.json    # Config de un servidor
│   └── 📁 lang/                    # Archivos de traducción
│       ├── index.js                # Helper t() con caché
│       ├── es-ESP.json             # ~675 strings en español
│       ├── en-ENG.json             # ~675 strings en inglés
│       └── br-BR.json              # ~675 strings en portugués
│
├── 📁 commands/                    # 22 comandos
│   ├── event.js                    # Sistema principal de eventos
│   ├── addmoney.js, removemoney.js # Economía individual
│   ├── bal.js, top-silver.js       # Consultas
│   ├── addmoney-rol.js, removemoney-rol.js  # Economía por rol
│   ├── add-guild-balance.js, ...   # Guild balance
│   ├── link-seller.js, ...         # Vendedores
│   ├── add-user-to-event.js, ...   # Gestión de participantes
│   ├── sorteo.js, coinflip.js, mover.js  # Entretenimiento
│   ├── set-channel.js, add-role.js, remove-role.js, set-lang.js  # Config
│   └── set-user-participation.js   # Porcentajes individuales
│
├── 📁 local/                       # Datos JSON por servidor
│   └── {guildId}/
│       ├── activeEvents.json
│       ├── eventChannels.json
│       └── guildBalance.json
│
└── 📁 utils/
    └── changeChannelName.js        # Reloj UTC multi-servidor
```

---

## 🔧 Tecnologías Utilizadas

- **[Discord.js](https://discord.js.org/)** v14 — Librería principal
- **[Node.js](https://nodejs.org/)** v16+ — Entorno de ejecución
- **[MySQL2](https://www.npmjs.com/package/mysql2)** — Base de datos (tabla por servidor)
- **JSON** — Almacenamiento local de eventos y guild balance

---

## 🌐 Idiomas Disponibles

| Código | Idioma | Flag |
|--------|--------|------|
| `es-ESP` | Español | 🇪🇸 |
| `en-ENG` | English | 🇺🇸 |
| `br-BR` | Português (Brasil) | 🇧🇷 |

Para agregar un nuevo idioma: crear `configs/lang/{código}.json` con la misma estructura, agregarlo a `commands/set-lang.js` y a las opciones de `set-lang` en cada JSON de idioma.

---

## 📜 Flujo Multi-servidor

1. El bot se une a un servidor → se crea `configs/{guildId}.json` + tabla `balances_{guildId}` en MySQL
2. Se registran comandos slash con nombres en el idioma por defecto (español)
3. El admin configura el bot con `/configurar-canal`, `/agregar-rol`, etc.
4. Al cambiar idioma con `/configurar-idioma`, los comandos se re-registran automáticamente
5. Al expulsar el bot → se elimina config y tabla de balances

---

<div align="center">
  
**Hecho con ❤️ por MrLonjas**

⭐ Si te gusta este proyecto, considera darle una estrella

</div>