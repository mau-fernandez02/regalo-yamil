# 🚀 Guía rápida para subir la página a Vercel

Ya dejé el proyecto listo para producción (con `.vercelignore`, `.gitignore` y `vercel.json` para que **no** se suba el PDF pesado de 130 MB ni archivos duplicados, solo la web y las 12 fotos optimizadas en `assets/photos/`).

---

## Opción 1: Subir directo desde la terminal con Vercel CLI (la más rápida)

1. Abre PowerShell en la carpeta `c:\Users\LENOVO\Downloads\yami`.
2. Inicia sesión en Vercel (solo la primera vez):
   ```powershell
   npx vercel login
   ```
3. Haz el deploy:
   ```powershell
   npx vercel --prod
   ```
4. Cuando te pregunte:
   - **Set up and deploy?** → `Y`
   - **Which scope?** → Tu cuenta
   - **Link to existing project?** → `N`
   - **What's your project's name?** → `regalo-cumple-hogwarts-rock` (o el nombre que prefieras)
   - **In which directory is your code located?** → `.` (presiona Enter)
   - **Want to modify these settings?** → `N`
5. Al terminar, Vercel te dará un link público como `https://regalo-cumple-hogwarts-rock.vercel.app` listo para compartir por WhatsApp.

---

## Opción 2: Subir usando GitHub + Vercel (sin CLI)

1. Crea un repositorio nuevo en GitHub.
2. En la carpeta `c:\Users\LENOVO\Downloads\yami`, sube el proyecto (el `.gitignore` ya ignora el PDF gigante automáticamente):
   ```powershell
   git init
   git add .
   git commit -m "Regalo de cumpleanos Hogwarts Rock"
   git branch -M main
   git remote add origin https://github.com/TU_USUARIO/TU_REPO.git
   git push -u origin main
   ```
3. Entra a [vercel.com](https://vercel.com), haz clic en **Add New → Project**, importa tu repositorio y presiona **Deploy** (Framework Preset: **Other** / estático, sin comando de build).

---

## 💡 Cómo probarlo en tu PC antes de subirlo

Puedes abrir directamente haciendo doble clic en `index.html`, o levantando un servidor local:

```powershell
python -m http.server 8080
```

Y luego abrir en tu navegador: `http://localhost:8080`
