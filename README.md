### 📄 Documentación Rápida para el Alumno

Entrega esto junto con el ejercicio del Bloque B.

#### **Base URL:** `http://localhost:3001`

**Usuarios de prueba:**

- `admin@empresa.com` / `1234`
  
- `pepe@empresa.com` / `1234`
  

**Endpoints Principales:**

1. **POST `/auth/login`**:
  
  - Body: `{ "email": "...", "password": "..." }`
    
  - Devuelve: `{ token: "...", user: {...} }`
    
2. **GET `/incidences`** (🔒 Requiere Token):
  
  - Devuelve array de incidencias.
3. **POST `/incidences`** (🔒 Requiere Token):
  
  - Body:
    
    JSON
    
    ```
    {
     "title": "Ratón no funciona",
     "description": "El click derecho va mal",
     "priority": "Media"  // Valores: Baja, Media, Alta
    }
    ```
    
  - Nota: El backend asigna automáticamente el usuario basándose en el token.
    

**Simulación de Errores:**

- La API tiene un retraso de **500ms** para que pruebes los indicadores de carga.
  
- Si envías un token caducado o falso, devuelve **401 Unauthorized** (Para probar tu interceptor de logout).