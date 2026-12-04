# Encargo

Generador de prompts largos y ordenados en 5 secciones (Rol, Contexto, Instrucción, Restricciones y ejemplos, Formato de salida). Web pública y gratis en Cloudflare Pages + Workers AI.

## Desarrollo

```bash
npm install
cp .dev.vars.example .dev.vars   # llave de prueba pública de Turnstile
npm test
npm run dev                      # http://localhost:8788 (la IA es remota y gasta del cupo diario)
```
