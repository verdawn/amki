import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { keycloakify } from "keycloakify/vite-plugin";

export default defineConfig({
  plugins: [
    react(),
    keycloakify({
      themeName: "amki",
      keycloakVersionTargets: {
        "23.0.4": false,
        "all-other-versions": false
      }
    })
  ],
  build: {
    lib: {
      entry: './src/main.tsx',
      name: 'AmkiKeycloakTheme',
      formats: ['es', 'umd'],
      fileName: 'main'
    },
    rollupOptions: {
      external: ['react', 'react-dom'],
      output: {
        globals: {
          react: 'React',
          'react-dom': 'ReactDOM'
        }
      }
    }
  }
})