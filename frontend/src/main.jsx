import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Stop-Process -Id 6848 -Force   
// Get-NetTCPConnection -LocalPort 3000 | Select-Object -First 5 LocalAddress,LocalPort,OwningProcess,State | Format-Table -AutoSize