import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ThemeProvider } from './lib/themeContext'
import { LiquidOpticalEngine } from './components/ui/LiquidOpticalEngine'
import { LiquidSplashLoader } from './components/ui/LiquidSplashLoader'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <LiquidOpticalEngine />
      <LiquidSplashLoader />
      <App />
    </ThemeProvider>
  </StrictMode>,
)