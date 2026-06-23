import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import ScenarioOneApp from './scenario_one/ScenarioOneApp'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ScenarioOneApp />
  </StrictMode>,
)
